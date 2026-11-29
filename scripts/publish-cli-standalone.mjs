#!/usr/bin/env node
/**
 * publish-cli-standalone.mjs — gated R2 publisher for standalone XENO Agent CLI binaries
 * and one-command install scripts (Item 4).
 *
 * All uploads pass through R2Publisher (scripts/lib/r2-upload.mjs): secret scan,
 * structural coverage gate, versioned immutability gate, pre-overwrite pointer snapshots,
 * and Cache-Control: no-cache on moving pointers.
 *
 * R2 layout (bucket root: r2:xeno-hub-releases):
 *   apps/agent-cli/v<version>/*                   immutable standalone archives + binaries
 *   apps/agent-cli/v<version>/SHA256SUMS.txt      immutable SHA-256 manifest (verified locally)
 *   apps/agent-cli/v<version>/RUNTIME-BOUNDARY.json  immutable runtime boundary manifest
 *   apps/agent-cli/RUNTIME-BOUNDARY.json          moving pointer (if present in --dir)
 *   apps/agent-cli/standalone.json                moving pointer describing latest standalone builds
 *   apps/agent-cli/install.sh                     moving pointer (POSIX installer)
 *   apps/agent-cli/install.ps1                    moving pointer (PowerShell installer)
 *
 * Safe by default: runs in --dry-run mode unless --execute is explicitly passed.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync, mkdtempSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { updatesOrigin } from '../src/server/config/hosts.js';
import { R2Publisher } from './lib/r2-upload.mjs';
import { sha256Hex } from './lib/feed-integrity.mjs';

const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const DEFAULT_REMOTE = process.env.XENO_R2_REMOTE || 'r2:xeno-hub-releases';
const PUBLIC_BASE = process.env.XENO_UPDATES_BASE || updatesOrigin();

export const USAGE = `Usage: node scripts/publish-cli-standalone.mjs --version <semver> --dir <dist-standalone> --scripts-dir <scripts> [options]

Gate and publish standalone XENO Agent CLI binaries + install scripts to Cloudflare R2.

Required:
  --version <semver>           Release version (e.g. 0.6.0)
  --dir <path>                 Directory containing standalone archives, SHA256SUMS.txt, RUNTIME-BOUNDARY.json
  --scripts-dir <path>         Directory containing install.sh and install.ps1

Options:
  --dry-run                    Validate, gate, and print plan without uploading (default)
  --execute                    Perform actual R2 uploads after all gates pass
  --remote <r2:bucket>         R2 remote (default: ${DEFAULT_REMOTE})
  --allow-unscannable-payload  Acknowledge opaque compressed binaries when no unpacked sidecar exists
  -h, --help                   Show this help and exit`;

export function parseArgs(argv) {
  const opts = {
    help: false,
    dryRun: false,
    execute: false,
    version: null,
    dir: null,
    scriptsDir: null,
    remote: DEFAULT_REMOTE,
    allowUnscannablePayload: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const tok = argv[i];
    if (tok === '-h' || tok === '--help') { opts.help = true; continue; }
    if (tok === '--dry-run') { opts.dryRun = true; continue; }
    if (tok === '--execute') { opts.execute = true; continue; }
    if (tok === '--allow-unscannable-payload') { opts.allowUnscannablePayload = true; continue; }
    if (tok === '--version' || tok === '--dir' || tok === '--scripts-dir' || tok === '--remote') {
      const val = argv[i + 1];
      if (!val || val.startsWith('-')) throw new Error(`${tok} requires a value`);
      if (tok === '--version') opts.version = val.trim();
      else if (tok === '--dir') opts.dir = val;
      else if (tok === '--scripts-dir') opts.scriptsDir = val;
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

/** Parse a standard GNU `sha256sum` file into Map<filename, sha256>. */
export function parseSha256Sums(text) {
  const map = new Map();
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = /^([a-fA-F0-9]{64})\s+\*?(.+)$/.exec(line);
    if (!m) throw new Error(`malformed SHA256SUMS.txt line: "${line.slice(0, 80)}"`);
    const name = basename(m[2].trim());
    map.set(name, m[1].toLowerCase());
  }
  return map;
}

/** Verify every entry in SHA256SUMS.txt matches the local file bytes in `dir`. */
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

export function buildStandaloneManifest({ version, artifacts, publicBase = PUBLIC_BASE, hasBoundary = false }) {
  const baseUrl = `${publicBase.replace(/\/+$/, '')}/apps/agent-cli/v${version}`;
  return {
    schemaVersion: 1,
    product: 'agent-cli',
    version,
    publishedAt: new Date().toISOString(),
    baseUrl,
    checksumsUrl: `${baseUrl}/SHA256SUMS.txt`,
    ...(hasBoundary ? { runtimeBoundaryUrl: `${baseUrl}/RUNTIME-BOUNDARY.json` } : {}),
    installers: {
      sh: `${publicBase.replace(/\/+$/, '')}/apps/agent-cli/install.sh`,
      ps1: `${publicBase.replace(/\/+$/, '')}/apps/agent-cli/install.ps1`,
    },
    files: artifacts
      .slice()
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((a) => ({
        name: a.name,
        size: a.size,
        sha256: a.sha256,
        url: `${baseUrl}/${encodeURIComponent(a.name)}`,
      })),
  };
}

function fail(msg) {
  console.error(`publish-cli-standalone: ${msg}`);
  process.exit(1);
}

export async function runPublish(argv, { publisherFactory } = {}) {
  const opts = parseArgs(argv);
  if (opts.help) {
    console.log(USAGE);
    return { help: true };
  }
  if (!opts.version || !SEMVER_RE.test(opts.version)) {
    throw new Error(`--version must be a valid SemVer string (got ${opts.version ?? 'none'})`);
  }
  if (!opts.dir) throw new Error('--dir <dist-standalone> is required');
  if (!opts.scriptsDir) throw new Error('--scripts-dir <scripts> is required');

  const distDir = resolve(opts.dir);
  const scriptsDir = resolve(opts.scriptsDir);
  if (!existsSync(distDir) || !statSync(distDir).isDirectory()) {
    throw new Error(`--dir not found or not a directory: ${distDir}`);
  }
  if (!existsSync(scriptsDir) || !statSync(scriptsDir).isDirectory()) {
    throw new Error(`--scripts-dir not found or not a directory: ${scriptsDir}`);
  }

  const installShPath = join(scriptsDir, 'install.sh');
  const installPs1Path = join(scriptsDir, 'install.ps1');
  if (!existsSync(installShPath)) throw new Error(`missing installer script: ${installShPath}`);
  if (!existsSync(installPs1Path)) throw new Error(`missing installer script: ${installPs1Path}`);
  const installShText = readFileSync(installShPath, 'utf8');
  const installPs1Text = readFileSync(installPs1Path, 'utf8');
  if (!installShText.trim() || !installShText.startsWith('#!')) {
    throw new Error(`install.sh must be non-empty and begin with a shebang (#!): ${installShPath}`);
  }
  if (!installPs1Text.trim()) {
    throw new Error(`install.ps1 must be non-empty: ${installPs1Path}`);
  }

  const POINTER_ONLY = new Set(['standalone.json']);
  const META_FILES = new Set(['SHA256SUMS.txt', 'RUNTIME-BOUNDARY.json']);
  const entries = readdirSync(distDir)
    .filter((name) => statSync(join(distDir, name)).isFile())
    .sort();

  const binaryFiles = entries.filter((name) => !POINTER_ONLY.has(name) && !META_FILES.has(name));
  if (!binaryFiles.length) {
    throw new Error(`no standalone release artifacts found in ${distDir}`);
  }

  const described = binaryFiles.map((name) => {
    const full = join(distDir, name);
    return { name, path: full, size: statSync(full).size, sha256: sha256Hex(full) };
  });

  // Verify or synthesize SHA256SUMS.txt
  const sumsPathInDir = join(distDir, 'SHA256SUMS.txt');
  let sumsPath = sumsPathInDir;
  if (existsSync(sumsPathInDir)) {
    const parsedSums = parseSha256Sums(readFileSync(sumsPathInDir, 'utf8'));
    verifySha256Sums(distDir, parsedSums);
    for (const art of described) {
      if (!parsedSums.has(art.name)) {
        throw new Error(`SHA256SUMS.txt is missing entry for artifact ${art.name}`);
      }
    }
  } else {
    const tmp = mkdtempSync(join(tmpdir(), 'xeno-cli-sums-'));
    sumsPath = join(tmp, 'SHA256SUMS.txt');
    writeFileSync(sumsPath, buildSha256SumsText(described), 'utf8');
  }

  // Validate RUNTIME-BOUNDARY.json if present
  const boundaryPath = join(distDir, 'RUNTIME-BOUNDARY.json');
  const hasBoundary = existsSync(boundaryPath);
  let boundaryText = null;
  if (hasBoundary) {
    boundaryText = readFileSync(boundaryPath, 'utf8');
    try { JSON.parse(boundaryText); } catch (e) { throw new Error(`invalid RUNTIME-BOUNDARY.json: ${e.message}`); }
  }

  // Validate or synthesize standalone.json
  const standalonePath = join(distDir, 'standalone.json');
  let standaloneText;
  if (existsSync(standalonePath)) {
    standaloneText = readFileSync(standalonePath, 'utf8');
    let parsed;
    try { parsed = JSON.parse(standaloneText); } catch (e) { throw new Error(`invalid standalone.json: ${e.message}`); }
    if (parsed.version && parsed.version !== opts.version) {
      throw new Error(`standalone.json declares version ${parsed.version} but --version is ${opts.version}`);
    }
  } else {
    standaloneText = JSON.stringify(
      buildStandaloneManifest({ version: opts.version, artifacts: described, hasBoundary }),
      null,
      2,
    ) + '\n';
  }

  const r2 = publisherFactory
    ? publisherFactory({ remote: opts.remote, dryRun: opts.dryRun, allowUnscannablePayload: opts.allowUnscannablePayload })
    : new R2Publisher({ remote: opts.remote, dryRun: opts.dryRun, allowUnscannablePayload: opts.allowUnscannablePayload });

  console.log(`\npublish-cli-standalone v${opts.version}${opts.dryRun ? ' [DRY RUN]' : ' [EXECUTE]'}`);
  console.log(`  remote:      ${opts.remote}`);
  console.log(`  artifacts:   ${described.length} file(s) → apps/agent-cli/v${opts.version}/`);
  console.log(`  boundary:    ${hasBoundary ? 'RUNTIME-BOUNDARY.json' : '(absent)'}`);
  console.log(`  pointers:    standalone.json, install.sh, install.ps1`);

  // Phase A: Gate EVERY file up front before uploading a single byte.
  for (const art of described) {
    await r2.gate(art.path, { requireStructural: true });
  }
  await r2.gate(sumsPath, { requireStructural: false });
  if (hasBoundary) await r2.gate(boundaryPath, { requireStructural: false });
  await r2.gate(installShPath, { requireStructural: false });
  await r2.gate(installPs1Path, { requireStructural: false });

  // Phase B: Upload immutable versioned artifacts.
  const vPrefix = `apps/agent-cli/v${opts.version}`;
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
  if (hasBoundary) {
    await r2.putArtifact(boundaryPath, `${vPrefix}/RUNTIME-BOUNDARY.json`, {
      requireStructural: false,
      label: `${vPrefix}/RUNTIME-BOUNDARY.json`,
    });
  }

  // Phase C: Upload moving pointers (Cache-Control: no-cache + pre-overwrite snapshot).
  if (hasBoundary) {
    await r2.putPointer(boundaryText, 'apps/agent-cli/RUNTIME-BOUNDARY.json', { label: 'apps/agent-cli/RUNTIME-BOUNDARY.json' });
  }
  await r2.putPointer(standaloneText, 'apps/agent-cli/standalone.json', { label: 'apps/agent-cli/standalone.json' });
  await r2.putPointer(installShText, 'apps/agent-cli/install.sh', { label: 'apps/agent-cli/install.sh' });
  await r2.putPointer(installPs1Text, 'apps/agent-cli/install.ps1', { label: 'apps/agent-cli/install.ps1' });

  console.log(`\n✓ ${opts.dryRun ? 'DRY RUN OK' : 'Published'} agent-cli standalone v${opts.version}`);
  if (typeof r2.coverageSummary === 'function') console.log(`  ${r2.coverageSummary()}`);
  if (opts.dryRun) console.log('  (dry-run — pass --execute to upload to R2)');

  return {
    version: opts.version,
    dryRun: opts.dryRun,
    artifacts: described.map((a) => `${vPrefix}/${a.name}`),
    uploads: r2.uploads,
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  runPublish(process.argv.slice(2)).catch((e) => fail(e?.message || String(e)));
}
