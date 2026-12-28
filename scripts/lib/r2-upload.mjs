/**
 * r2-upload.mjs — THE choke point. Every write to Cloudflare R2 goes through here.
 *
 * WHY THIS EXISTS
 * ---------------
 * Before this module there were FIVE independent `rclone` call sites across
 * xeno-release.mjs, publish-cli-releases.mjs, publish-extension-releases.mjs,
 * seed-releases.mjs and publish-local-model-catalog.mjs — and no choke point.
 * A gate added to any one of them covered none of the others. The 2026-07 key
 * leak went out through `publish-extension-releases.mjs`, which does
 * `rclone copy <downloaded dir> r2:…/apps/extension/<tag>/` and never looks at
 * a single byte it is uploading.
 *
 * The fix is structural, not procedural: **there is no exported way to invoke
 * rclone that does not scan first.** The scan is inside the uploader, so an
 * agent cannot forget it, cannot sequence it wrongly, and cannot publish past a
 * finding. `runRclone` is module-private on purpose. If you find yourself adding
 * an "unchecked" export, you are re-creating the incident.
 *
 * POLICY (fail-closed)
 * --------------------
 *  - Any secret-shaped match in an artifact  → hard refusal, always.
 *  - An artifact whose payload could not be opened structurally → refusal,
 *    unless the caller passes `allowUnscannablePayload` (a deliberate, logged,
 *    per-run decision). NSIS/dmg/AppImage payloads are LZMA/squashfs; the honest
 *    answer is that a raw byte scan does not cover them, so the publisher demands
 *    the adjacent `*-unpacked/` tree (which electron-builder always emits) or an
 *    explicit acknowledgement.
 *  - `v<version>/` keys are immutable: if the key already exists with different
 *    bytes, refuse. "Never overwrite an installer" was prose in the runbook and
 *    `rclone copyto` happily clobbers.
 *  - Moving pointers (JSON/YML) always get `Cache-Control: no-cache` — the header
 *    is applied by the method, so it cannot be forgotten (publish-local-model-catalog
 *    forgot it, and its manifest ships cacheable to this day).
 */
import { execFileSync } from 'node:child_process';
import { statSync, existsSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, basename } from 'node:path';
import { loadPatterns, scanArtifact, formatScanResult, walkFiles } from './secret-scan.mjs';
import { describeArtifact, sha256Hex } from './feed-integrity.mjs';

export const DEFAULT_UPDATES_REMOTE = 'r2:xeno-hub-releases';

/**
 * Resolve the rclone destination `<remote>:<bucket>` for release artifacts, feeds,
 * model bundles, and tool packages. Precedence:
 *   1. Explicit override (e.g. CLI `--remote`)
 *   2. `XENO_UPDATES_REMOTE` (vendor-neutral canonical env var — S3, Hetzner, B2, R2, MinIO)
 *   3. `XENO_R2_REMOTE` / `R2_REMOTE` (legacy env vars kept for backwards compatibility)
 *   4. `DEFAULT_UPDATES_REMOTE` (`r2:xeno-hub-releases`)
 */
export function defaultUpdatesRemote(override) {
  const raw =
    override
    || process.env.XENO_UPDATES_REMOTE
    || process.env.XENO_R2_REMOTE
    || process.env.R2_REMOTE
    || DEFAULT_UPDATES_REMOTE;
  return String(raw).trim().replace(/\/+$/, '');
}

/** PRIVATE. Never export this. See the header. */
function runRclone(args, { dryRun, label }) {
  if (dryRun) {
    console.log(`  [dry-run] rclone ${args.join(' ')}`);
    return;
  }
  execFileSync('rclone', args, { stdio: 'inherit' });
  if (label) console.log(`  ↑ ${label}`);
}

/**
 * Classify fatal Cloudflare R2 entitlement / auth failures so publishers fail
 * fast with an actionable remediation message before scanning or partially
 * uploading artifacts.
 */
export function classifyR2Failure(text) {
  const raw = String(text ?? '');
  if (/NotEntitled|Please enable R2/i.test(raw)) {
    return {
      code: 'R2_NOT_ENTITLED',
      actionable:
        'Cloudflare R2 is not entitled on this account (HTTP 403 NotEntitled). ' +
        'Enable R2 in the Cloudflare Dashboard for the configured account before retrying any publish.',
    };
  }
  if (/403\s+Forbidden|AccessDenied|InvalidAccessKeyId|SignatureDoesNotMatch/i.test(raw)) {
    return {
      code: 'R2_AUTH_DENIED',
      actionable:
        'Cloudflare R2 rejected credentials (HTTP 403 / AccessDenied). ' +
        'Check rclone.conf [r2] credentials, endpoint, and bucket write scope.',
    };
  }
  return null;
}

/**
 * Read-only R2 bucket health/entitlement probe. Runs a shallow listing so
 * `NotEntitled` (HTTP 403) and broken credentials fail before any slow scan or
 * partial multi-artifact upload begins.
 *
 * @returns {{ok:true, remote:string}|{ok:false, remote:string, code:string, reason:string, actionable:string}}
 */
export function probeR2Entitlement(remote) {
  try {
    execFileSync('rclone', ['lsjson', '--max-depth', '1', remote], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 20_000,
    });
    return { ok: true, remote };
  } catch (e) {
    const text = `${e.stderr ?? ''}${e.message ?? ''}`;
    const classified = classifyR2Failure(text);
    const reason = (text.split('\n').find(Boolean) ?? 'rclone entitlement probe failed').trim().slice(0, 240);
    return {
      ok: false,
      remote,
      code: classified?.code ?? 'R2_UNREACHABLE',
      reason,
      actionable:
        classified?.actionable ??
        `Cannot reach Cloudflare R2 remote '${remote}' (${reason}). Verify rclone configuration and network access.`,
    };
  }
}

/**
 * Read-only R2 probe for the immutability check; safe in dry-run.
 *
 * Distinguishes "the object is not there" (the normal case — proceed) from "the probe
 * itself failed" (rclone missing, remote misconfigured, permissions). The second must
 * NOT be silently treated as "not there": that turns the immutability gate into a
 * no-op exactly when the environment is broken.
 *
 * @returns {{status:'found', entry:object}|{status:'absent'}|{status:'entitlement_error', code:string, reason:string, actionable:string}|{status:'unknown', reason:string}}
 */
function statRemote(remoteKey) {
  try {
    const out = execFileSync('rclone', ['lsjson', remoteKey], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const list = JSON.parse(out);
    return Array.isArray(list) && list.length ? { status: 'found', entry: list[0] } : { status: 'absent' };
  } catch (e) {
    const text = `${e.stderr ?? ''}${e.message ?? ''}`;
    const classified = classifyR2Failure(text);
    if (classified) {
      return {
        status: 'entitlement_error',
        code: classified.code,
        reason: (text.split('\n').find(Boolean) ?? classified.code).trim().slice(0, 240),
        actionable: classified.actionable,
      };
    }
    if (/not found|doesn't exist|does not exist/i.test(text)) return { status: 'absent' };
    return { status: 'unknown', reason: (text.split('\n').find(Boolean) ?? 'rclone probe failed').trim().slice(0, 200) };
  }
}

export class GateError extends Error {
  constructor(message, detail) {
    super(message);
    this.name = 'GateError';
    this.detail = detail;
  }
}

export class R2Publisher {
  /**
   * @param {object} o
   * @param {string} o.remote                 e.g. 'r2:xeno-hub-releases'
   * @param {boolean} o.dryRun
   * @param {boolean} [o.allowUnscannablePayload]
   * @param {boolean} [o.allowOverwrite]      escape hatch for the immutability rule
   */
  constructor({ remote, dryRun = false, allowUnscannablePayload = false, allowOverwrite = false }) {
    this.remote = remote;
    this.dryRun = dryRun;
    this.allowUnscannablePayload = allowUnscannablePayload;
    this.allowOverwrite = allowOverwrite;
    this.patterns = loadPatterns();
    this.scanned = [];
    this.uploads = [];
    /**
     * Clearances, keyed by path + size + mtime. This exists so a caller can gate
     * everything UP FRONT (before any upload) and then upload, without paying for a
     * second scan of a 180 MB installer. It does NOT weaken the invariant: putArtifact
     * still calls gate(), and gate() only returns a cached clearance for bytes that
     * have not changed since they were cleared.
     */
    this.cleared = new Map();
    this.entitlementVerified = false;
  }

  /**
   * Fail fast before any slow scan or partial upload if Cloudflare R2 is not
   * entitled (HTTP 403 NotEntitled) or rejects credentials. Safe in dry-run
   * (warns instead of throwing so offline dry-runs still inspect gates).
   */
  preflightEntitlement() {
    if (this.entitlementVerified) return { ok: true, remote: this.remote, cached: true };
    const probe = probeR2Entitlement(this.remote);
    if (probe.ok) {
      this.entitlementVerified = true;
      return probe;
    }
    if (this.dryRun) {
      console.warn(`  [dry-run] R2 preflight failed (${probe.code}): ${probe.actionable}`);
      return probe;
    }
    throw new GateError(
      `R2 PREFLIGHT GATE (${probe.code}) — ${probe.actionable} [detail: ${probe.reason}]`,
      probe,
    );
  }

  /**
   * Run the secret gate over one local path. Throws GateError on any finding.
   * Returns the scan result so the caller can report coverage.
   */
  async gate(path, { requireStructural = true } = {}) {
    let stamp = '';
    try {
      const st = statSync(path);
      stamp = `${path}|${st.size}|${st.mtimeMs}|${requireStructural}`;
      const hit = this.cleared.get(stamp);
      if (hit) return hit;
    } catch { /* fall through to a full scan */ }

    const result = await scanArtifact(path, { patterns: this.patterns });
    this.scanned.push(result);

    if (result.findings.length) {
      console.error(`\n✖ SECRET GATE — refusing to upload ${path}`);
      console.error(formatScanResult(result));
      console.error(
        '\n  This artifact carries a secret-shaped string. It is NOT publishable.\n' +
        '  Removing the secret from SOURCE is not enough — a pre-existing artifact keeps it\n' +
        '  (2026-03-13 build + 2026-07-10 source fix + 2026-07-14 upload = a live key on the CDN).\n' +
        '  REBUILD the artifact from clean source, then re-run. If the match is a false positive,\n' +
        '  narrow the pattern in scripts/lib/secret-patterns.json — do not bypass the gate.',
      );
      throw new GateError(`secret-shaped string in ${basename(path)}`, result);
    }

    if (requireStructural && result.coverage !== 'structural') {
      const why = result.unscanned.length
        ? result.unscanned.map((u) => `      ${u.entry} — ${u.reason}`).join('\n')
        : '      the artifact is an opaque compressed installer (NSIS / dmg / AppImage);\n' +
          '      a raw byte scan does NOT see its compressed payload.';
      if (!this.allowUnscannablePayload) {
        console.error(`\n✖ COVERAGE GATE — refusing to upload ${path} (coverage: ${result.coverage})`);
        console.error(why);
        console.error(
          '\n  Fix, in order of preference:\n' +
          '    1. Publish from the packager output directory so the adjacent unpacked tree\n' +
          "       (release/win-unpacked/, mac/<App>.app, linux-unpacked/) sits next to the\n" +
          '       installer. It contains resources/app.asar, which IS scanned.\n' +
          '    2. If the payload genuinely cannot be opened, re-run with\n' +
          '       --allow-unscannable-payload and record WHY in the release notes.\n' +
          '  This is fail-closed by design: an unscanned payload is how the extension leak shipped.',
        );
        throw new GateError(`payload of ${basename(path)} could not be scanned structurally`, result);
      }
      console.warn(`  ⚠ coverage ${result.coverage} for ${basename(path)} — ACKNOWLEDGED via --allow-unscannable-payload`);
      console.warn(why);
    }
    if (stamp) this.cleared.set(stamp, result);
    return result;
  }

  /** Immutability: refuse to replace an existing versioned artifact with different bytes. */
  assertNotClobbering(localPath, key) {
    if (this.allowOverwrite) return;
    // Immutable key shapes:
    //   `.../v<version>/...`  installers, blockmaps, mirrored release assets
    //   `models/...`          ONNX/GGUF weights — a filename like
    //                         `models/whisper-base.onnx` carries no version, so the
    //                         name IS the identity and re-uploading different bytes
    //                         silently changes what every client resolves. Model keys
    //                         matched NEITHER this guard nor a snapshot (putArtifact
    //                         does not snapshot; only putPointer does), so a model
    //                         overwrite was ungated AND irrecoverable — the same shape
    //                         as the 2026-07-26 releases.json loss, in a path that had
    //                         simply never been exercised. R2 has no object versioning.
    //                         Publish a NEW filename to change weights.
    if (!/\/v[^/]+\//.test(`/${key}`) && !/^models\//.test(key)) return;
    const probe = statRemote(`${this.remote}/${key}`);
    if (probe.status === 'entitlement_error') {
      if (this.dryRun) {
        console.warn(`  [dry-run] R2 entitlement error for ${key} (${probe.code}); a real publish will refuse`);
        return;
      }
      throw new GateError(
        `R2 PREFLIGHT GATE (${probe.code}) — ${probe.actionable} [detail: ${probe.reason}]`,
        probe,
      );
    }
    if (probe.status === 'unknown') {
      if (this.dryRun) {
        console.warn(`  [dry-run] remote identity unverified for ${key}; a real publish will refuse`);
        return;
      }
      throw new GateError(`IMMUTABILITY GATE — cannot prove ${key} absent (${probe.reason}); refusing write`);
    }
    if (probe.status === 'absent') return;
    const localSize = statSync(localPath).size;
    if (probe.entry.Size === localSize) {
      // Preserve preflight callers: identical content is permitted, but the
      // caller receives 'exists' and must SKIP, never overwrite, that object.
      const output = execFileSync('rclone', ['hashsum', 'SHA256', `${this.remote}/${key}`, '--download'],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60 * 60 * 1000 });
      const remoteHash = output.trim().split(/\s+/)[0];
      if (/^[a-f0-9]{64}$/i.test(remoteHash) && remoteHash.toLowerCase() === sha256Hex(localPath)) return 'exists';
    }
    throw new GateError(`IMMUTABILITY GATE — ${key} already exists with unverified or different content; publish a new identity`,
      { key, remoteSize: probe.entry.Size, localSize, exists: true });
  }

  /**
   * Upload an immutable artifact (installer, blockmap, mirrored asset).
   * Scans, checks immutability, then uploads. There is no path that skips step one.
   */
  async putArtifact(localPath, key, { requireStructural = true, label } = {}) {
    await this.gate(localPath, { requireStructural });
    if (this.assertNotClobbering(localPath, key) === 'exists') {
      this.uploads.push({ key, path: localPath, kind: 'artifact', skipped: true, verified: true });
      return describeArtifact(localPath);
    }
    runRclone(['copyto', localPath, `${this.remote}/${key}`, '--no-traverse', '--immutable'], { dryRun: this.dryRun, label });
    this.uploads.push({ key, path: localPath, kind: 'artifact' });
    return describeArtifact(localPath);
  }

  /**
   * Upload a moving pointer (releases.json, version.json, <channel>.yml).
   * `Cache-Control: no-cache` is applied by this method — callers cannot forget it.
   */
  /**
   * Snapshot the CURRENT remote object before it is overwritten.
   *
   * WHY THIS EXISTS — R2 has NO object versioning. Verified 2026-07-26 against an
   * account-admin R2 token: there is no `/versioning` route, the bucket object exposes
   * only {name, creation_date, location, storage_class, jurisdiction}, and Cloudflare's
   * own S3-compatibility table marks PutBucketVersioning / GetBucketVersioning ❌.
   * So an overwritten POINTER is gone — and pointers are the only objects we overwrite
   * (installers live under an immutable `v<version>/`, enforced by the immutability gate).
   *
   * On 2026-07-26 a stray `import()` of seed-releases.mjs replaced releases.json for
   * hub/pixel/motion/sound. Only a stale local copy made partial reconstruction possible;
   * some entries carry placeholder notes permanently. See
   * `docs/engineering-learnings.md` → "Importing a module to check its syntax EXECUTES it".
   *
   * Snapshots are keyed `_snapshots/<key>/<ISO8601>.<ext>` inside the same bucket. They are
   * bytes-only copies, cost pennies (pointers are KB), and are NOT gated — the bytes are
   * already live, so scanning them would refuse a rescue of an already-published object.
   * A snapshot failure NEVER blocks the publish: losing history is bad, being unable to
   * ship a fix is worse.
   */
  async snapshotPointer(key, { label } = {}) {
    const probe = statRemote(`${this.remote}/${key}`);
    if (probe.status === 'entitlement_error') {
      if (this.dryRun) {
        console.warn(`  [dry-run] R2 entitlement error snapshotting ${key} (${probe.code}); a real write will refuse`);
        return null;
      }
      throw new GateError(
        `R2 PREFLIGHT GATE (${probe.code}) — ${probe.actionable} [detail: ${probe.reason}]`,
        probe,
      );
    }
    if (probe.status === 'absent') {
      console.log(`  snapshot: ${key} does not exist yet (first publish) — nothing to preserve`);
      return null;
    }
    if (probe.status === 'unknown') {
      // Same discipline as the immutability gate: a BROKEN probe must not read as "nothing
      // to back up". Warn explicitly so a failed backup is never mistaken for a skipped one.
      if (this.dryRun) {
        console.warn(`  [dry-run] snapshot unverified for ${key}; a real write will refuse`);
        return null;
      }
      throw new GateError(`Cannot snapshot ${key}: remote probe failed (${probe.reason}); refusing pointer write`);
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dot = key.lastIndexOf('.');
    const ext = dot > key.lastIndexOf('/') ? key.slice(dot) : '';
    const dest = `_snapshots/${key}/${stamp}${ext}`;
    try {
      // Server-side copy: no download, no re-upload of bytes that are already live.
      runRclone(['copyto', `${this.remote}/${key}`, `${this.remote}/${dest}`, '--no-traverse'], {
        dryRun: this.dryRun,
        label: label ?? `snapshot ${key}`,
      });
      console.log(`  snapshot: ${key} → ${dest}`);
      return dest;
    } catch (err) {
      throw new GateError(`Snapshot of ${key} failed; refusing irreversible overwrite: ${err?.message ?? err}`);
    }
  }

  /**
   * Retire a MOVING POINTER (version.json / latest*.yml / releases.json): snapshot it to
   * `_snapshots/`, then delete it. Refuses anything that is not a pointer — installers under
   * `v<version>/` are immutable by convention and this must never be the tool that removes one.
   * Added 2026-09-03 to retire apps/3d/version.json when the modeler became XENO Form.
   */
  async retirePointer(key, { label } = {}) {
    if (!/\.(json|yml|yaml)$/.test(key) || /\/v\d+\.\d+\.\d+[^/]*\//.test(key)) {
      throw new GateError(`retirePointer refuses ${key}: only a top-level pointer file may be retired`);
    }
    const probe = statRemote(`${this.remote}/${key}`);
    if (probe.status === 'entitlement_error') {
      throw new GateError(
        `R2 PREFLIGHT GATE (${probe.code}) — ${probe.actionable} [detail: ${probe.reason}]`,
        probe,
      );
    }
    if (probe.status === 'absent') { console.log(`  retire: ${key} is already absent`); return null; }
    if (probe.status === 'unknown') {
      throw new GateError(`retirePointer: cannot probe ${key} (${probe.reason}); refusing to delete blind`);
    }
    const snap = await this.snapshotPointer(key, { label: label ? `${label} (pre-retire)` : undefined });
    if (!snap && !this.dryRun) {
      throw new GateError(`retirePointer: snapshot of ${key} failed; a delete without a backup is not undoable`);
    }
    runRclone(['deletefile', `${this.remote}/${key}`], { dryRun: this.dryRun, label: label ?? `retire ${key}` });
    this.uploads.push({ key, kind: 'retired', snapshot: snap });
    return snap;
  }

  async putPointer(contents, key, { label, contentType } = {}) {
    const tmp = mkdtempSync(join(tmpdir(), 'xeno-r2-'));
    const file = join(tmp, basename(key));
    writeFileSync(file, contents);
    await this.gate(file, { requireStructural: false }); // JSON/YML/SH/PS1: text, always fully scanned
    // Preserve the outgoing bytes BEFORE clobbering them. R2 gives us no undo.
    await this.snapshotPointer(key, { label: label ? `${label} (pre-overwrite)` : undefined });
    const resolvedContentType = contentType
      ?? (/\.(ps1|sh)$/i.test(key) ? 'text/plain; charset=utf-8' : undefined);
    const args = ['copyto', file, `${this.remote}/${key}`, '--header-upload', 'Cache-Control: no-cache'];
    if (resolvedContentType) args.push('--ignore-times', '--metadata', '--metadata-set', `content-type=${resolvedContentType}`);
    args.push('--no-traverse');
    runRclone(args, { dryRun: this.dryRun, label });
    this.uploads.push({ key, path: file, kind: 'pointer', snapshotted: true });
    return file;
  }

  /**
   * Mirror a whole local directory (the extension release-asset path). EVERY file
   * is scanned individually — this is the exact call site that leaked the key.
   */
  async putDirectory(localDir, keyPrefix, { requireStructural = true } = {}) {
    if (!existsSync(localDir)) throw new GateError(`directory not found: ${localDir}`);
    const files = [...walkFiles(localDir)];
    if (!files.length) throw new GateError(`refusing to mirror an empty directory: ${localDir}`);
    for (const f of files) await this.gate(f, { requireStructural });
    runRclone(['copy', localDir, `${this.remote}/${keyPrefix}`, '--no-traverse'], {
      dryRun: this.dryRun,
      label: `${files.length} file(s) → ${keyPrefix}`,
    });
    for (const f of files) this.uploads.push({ key: `${keyPrefix}${basename(f)}`, path: f, kind: 'artifact' });
    return files;
  }

  /** Summary line for the release report. */
  coverageSummary() {
    const by = { structural: 0, raw: 0, partial: 0 };
    for (const s of this.scanned) by[s.coverage] = (by[s.coverage] ?? 0) + 1;
    const entries = this.scanned.reduce((n, s) => n + s.entriesScanned, 0);
    return `secret gate: ${this.scanned.length} artifact(s), ${entries} entr(ies) scanned ` +
      `(structural ${by.structural}, raw ${by.raw}, partial ${by.partial}) — 0 findings`;
  }
}
