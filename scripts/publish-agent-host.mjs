#!/usr/bin/env node
/**
 * publish-agent-host.mjs — gated R2 publisher for XENO Agent Host bundles (Item 9).
 *
 * All uploads pass through R2Publisher (scripts/lib/r2-upload.mjs): secret scan,
 * structural coverage gate, immutable v<version>/ gate, pre-overwrite pointer snapshots,
 * and Cache-Control: no-cache on moving pointers.
 *
 * R2 layout (bucket root: r2:xeno-hub-releases):
 *   apps/agent-host/v<version>/*               immutable bundle files
 *   apps/agent-host/v<version>/SHA256SUMS.txt  immutable SHA-256 manifest (verified locally)
 *   apps/agent-host/version.json               moving pointer (latest agent-host bundle)
 *   apps/agent-host/releases.json              prepend-only merged release history
 *
 * Safe by default: runs in --dry-run mode unless --execute is explicitly passed.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { updatesOrigin } from '../src/server/config/hosts.js';
import { compareVersions } from '../src/server/utils/semverPrecedence.js';
import { R2Publisher } from './lib/r2-upload.mjs';
import { sha256Hex } from './lib/feed-integrity.mjs';

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const DEFAULT_REMOTE = process.env.XENO_R2_REMOTE || 'r2:xeno-hub-releases';
const PUBLIC_BASE = process.env.XENO_UPDATES_BASE || updatesOrigin();

export const USAGE = `Usage: node scripts/publish-agent-host.mjs --version <semver> --dir <dist/agent-host-bundle> [options]

Gate and publish XENO Agent Host bundle releases to Cloudflare R2.

Required:
  --version <semver>           Release version (e.g. 0.4.0)
  --dir <path>                 Directory containing bundle artifacts and optional SHA256SUMS.txt

Options:
  --dry-run                    Validate, gate, and print plan without uploading (default)
  --execute                    Perform actual R2 uploads after all gates pass
  --notes <text>               Release notes text for version.json / releases.json
  --remote <r2:bucket>         R2 remote (default: ${DEFAULT_REMOTE})
  --allow-new-feed             Permit creating apps/agent-host/releases.json when none exists live
  --allow-unscannable-payload  Acknowledge opaque compressed artifacts when no unpacked sidecar exists
  -h, --help                   Show this help and exit`;

export function parseArgs(argv) {
  const opts = {
    help: false,
    dryRun: false,
    execute: false,
    version: null,
    dir: null,
    notes: '',
    remote: DEFAULT_REMOTE,
    allowNewFeed: false,
    allowUnscannablePayload: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '-h' || tok === '--help') { opts.help = true; continue; }
    if (tok === '--dry-run') { opts.dryRun = true; continue; }
    if (tok === '--execute') { opts.execute = true; continue; }
    if (tok === '--allow-new-feed') { opts.allowNewFeed = true; continue; }
    if (tok === '--allow-unscannable-payload') { opts.allowUnscannablePayload = true; continue; }
    if (tok === '--version' || tok === '--dir' || tok === '--notes' || tok === '--remote') {
      const val = argv[i + 1];
      if (!val || val.startsWith('-')) throw new Error(`${tok} requires a value`);
      if (tok === '--version') opts.version = val.trim();
      else if (tok === '--dir') opts.dir = val;
      else if (tok === '--notes') opts.notes = val;
      else if (tok === '--remote') opts.remote = val.trim();
      i += 1;
      continue;
    }
    throw new Error(`unknown argument: ${tok}`);
  }
  if (opts.dryRun && opts.execute) {
    throw new Error('cannot pass both --dry-run and --execute');
  }
  opts.dryRun = !opts.execute;
  return opts;
}

export function parseSha256Sums(text) {
  const map = new Map();
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([a-fA-F0-9]{64})\s+\*?(.+)$/.exec(line);
    if (!m) throw new Error(`malformed SHA256SUMS.txt line: "${line.slice(0, 80)}"`);
    map.set(basename(m[2].trim()), m[1].toLowerCase());
  }
  return map;
}

export function verifySha256Sums(dir, sumsMap) {
  if (sumsMap.size === 0) throw new Error('SHA256SUMS.txt contains no entries');
  for (const [name, expected] of sumsMap.entries()) {
    const full = join(dir, name);
    if (!existsSync(full)) throw new Error(`SHA256SUMS.txt references missing file: ${name}`);
    const actual = sha256Hex(full);
    if (actual !== expected) {
      throw new Error(`SHA-256 mismatch for ${name}: declared ${expected}, actual ${actual}`);
    }
  }
}

function buildSha256SumsText(files) {
  return files
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((f) => `${f.sha256}  ${f.name}`)
    .join('\n') + '\n';
}

/** Prepend-only merge over live releases.json; refuses if any live version would be dropped. */
export function mergeAgentHostFeed({ entry, existing = [] }) {
  const live = Array.isArray(existing) ? existing : Array.isArray(existing?.releases) ? existing.releases : [];
  const kept = live.filter((r) => r && r.version && r.version !== entry.version);
  const feed = [entry, ...kept].sort((a, b) => compareVersions(b.version, a.version));
  const after = new Set(feed.map((r) => r.version));
  const dropped = live.map((r) => r?.version).filter((v) => v && !after.has(v));
  const newestStable = feed.find((r) => (r.channel ?? 'stable') === 'stable') || feed[0] || null;
  for (const r of feed) r.latest = r === newestStable;
  return { feed, dropped, latest: newestStable };
}

async function fetchLiveReleases({ allowMissing = false, dryRun = false, publicBase = PUBLIC_BASE } = {}) {
  const url = `${publicBase.replace(/\/+$/, '')}/apps/agent-host/releases.json`;
  let res;
  try {
    res = await fetch(url, { cache: 'no-store' });
  } catch (err) {
    if (allowMissing || dryRun) return [];
    throw new Error(`Could not read live ${url} (${err?.message || err}). Pass --allow-new-feed only if the feed does not exist yet.`);
  }
  if (res.status === 404) {
    if (allowMissing || dryRun) return [];
    throw new Error(`Live ${url} returned 404. Pass --allow-new-feed for the very first publish.`);
  }
  if (!res.ok) {
    if (allowMissing || dryRun) return [];
    throw new Error(`Live ${url} returned HTTP ${res.status}. Refusing to overwrite unread history.`);
  }
  const parsed = await res.json();
  return Array.isArray(parsed) ? parsed : Array.isArray(parsed?.releases) ? parsed.releases : [];
}

function fail(msg) {
  console.error(`publish-agent-host: ${msg}`);
  process.exit(1);
}

export async function runPublish(argv, { publisherFactory, fetchExisting } = {}) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log(USAGE);
    return { help: true };
  }
  if (!opts.version || !SEMVER_RE.test(opts.version)) {
    throw new Error(`--version must be a valid SemVer string (got ${opts.version ?? 'none'})`);
  }
  if (!opts.dir) throw new Error('--dir <dist/agent-host-bundle> is required');

  const distDir = resolve(opts.dir);
  if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
    throw new Error(`--dir not found or not a directory: ${distDir}`);
  }

  const POINTER_ONLY = new Set(['version.json', 'releases.json']);
  const META_FILES = new Set(['SHA256SUMS.txt']);
  const entries = readdirSync(distDir)
    .filter((name) => statSync(join(distDir, name)).isFile())
    .sort();
  const bundleFiles = entries.filter((name) => !POINTER_ONLY.has(name) && !META_FILES.has(name));
  if (!bundleFiles.length) {
    throw new Error(`no agent-host bundle files found in ${distDir}`);
  }

  const described = bundleFiles.map((name) => {
    const full = join(distDir, name);
    return { name, path: full, size: statSync(full).size, sha256: sha256Hex(full) };
  });

  const sumsPathInDir = join(distDir, 'SHA256SUMS.txt');
  let sumsPath = sumsPathInDir;
  if (existsSync(sumsPathInDir)) {
    const parsedSums = parseSha256Sums(readFileSync(sumsPathInDir, 'utf8'));
    verifySha256Sums(distDir, parsedSums);
    for (const art of described) {
      if (!parsedSums.has(art.name)) {
        throw new Error(`SHA256SUMS.txt is missing entry for bundle file ${art.name}`);
      }
    }
  } else {
    const tmp = mkdtempSync(join(tmpdir(), 'xeno-host-sums-'));
    sumsPath = join(tmp, 'SHA256SUMS.txt');
    writeFileSync(sumsPath, buildSha256SumsText(described), 'utf8');
  }

  const today = new Date().toISOString().slice(0, 10);
  const vPrefix = `apps/agent-host/v${opts.version}`;
  const baseUrl = `${PUBLIC_BASE.replace(/\/+$/, '')}/${vPrefix}`;
  const isPrerelease = opts.version.includes('-');
  const notesText = opts.notes ? String(opts.notes).trim() : `XENO Agent Host v${opts.version}`;

  const filesSummary = described.map((f) => ({
    name: f.name,
    size: f.size,
    sha256: f.sha256,
    url: `${baseUrl}/${encodeURIComponent(f.name)}`,
  }));

  const releaseEntry = {
    version: opts.version,
    date: today,
    latest: false,
    type: 'release',
    channel: isPrerelease ? 'beta' : 'stable',
    severity: 'normal',
    notes: notesText,
    checksumsUrl: `${baseUrl}/SHA256SUMS.txt`,
    files: filesSummary,
  };

  const existing = fetchExisting
    ? await fetchExisting()
    : await fetchLiveReleases({ allowMissing: opts.allowNewFeed, dryRun: opts.dryRun });
  const { feed, dropped, latest } = mergeAgentHostFeed({ entry: releaseEntry, existing });
  if (dropped.length) {
    throw new Error(`REFUSING to publish: ${dropped.length} live version(s) would be dropped (${dropped.join(', ')})`);
  }

  const versionJson = {
    version: latest.version,
    date: latest.date,
    channel: latest.channel,
    checksumsUrl: latest.checksumsUrl,
    notes: latest.notes,
    files: latest.files,
  };

  const r2 = publisherFactory
    ? publisherFactory({ remote: opts.remote, dryRun: opts.dryRun, allowUnscannablePayload: opts.allowUnscannablePayload })
    : new R2Publisher({ remote: opts.remote, dryRun: opts.dryRun, allowUnscannablePayload: opts.allowUnscannablePayload });

  console.log(`\npublish-agent-host v${opts.version}${opts.dryRun ? ' [DRY RUN]' : ' [EXECUTE]'}`);
  console.log(`  remote:    ${opts.remote}`);
  console.log(`  bundle:    ${described.length} file(s) → ${vPrefix}/`);
  console.log(`  releases:  ${existing.length} live → ${feed.length} merged (0 dropped)`);

  // Phase A: Gate EVERY file up front before uploading a single byte.
  for (const art of described) {
    await r2.gate(art.path, { requireStructural: true });
  }
  await r2.gate(sumsPath, { requireStructural: false });

  // Phase B: Upload immutable versioned artifacts.
  for (const art of described) {
    await r2.putArtifact(art.path, `${vPrefix}/${art.name}`, {
      requireStructural: true,
      label: `${vPrefix}/${art.name}`,
    });
  }
  await r2.putArtifact(sumsPath, `${vPrefix}/SHA256SUMS.txt`, {
    requireStructural: false,
    label: `${vPrefix}/SHA256SUMS.txt`,
  });

  // Phase C: Upload moving pointers.
  await r2.putPointer(JSON.stringify(versionJson, null, 2) + '\n', 'apps/agent-host/version.json', { label: 'apps/agent-host/version.json' });
  await r2.putPointer(JSON.stringify(feed, null, 2) + '\n', 'apps/agent-host/releases.json', { label: 'apps/agent-host/releases.json' });

  console.log(`\n✓ ${opts.dryRun ? 'DRY RUN OK' : 'Published'} agent-host v${opts.version}`);
  if (typeof r2.coverageSummary === 'function') console.log(`  ${r2.coverageSummary()}`);
  if (opts.dryRun) console.log('  (dry-run — pass --execute to upload to R2)');

  return {
    version: opts.version,
    dryRun: opts.dryRun,
    artifacts: described.map((a) => `${vPrefix}/${a.name}`),
    feedLength: feed.length,
    uploads: r2.uploads,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runPublish(process.argv.slice(2)).catch((e) => fail(e?.message || String(e)));
}
