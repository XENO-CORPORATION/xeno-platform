/**
 * XENO Compute Layer 2 — Encrypted Workspace Secrets, Environment Blueprints,
 * Reusable AWS Snapshots, and Account-Level Git Author Identity.
 *
 * Security invariants:
 *   - Secrets are encrypted at rest with AES-256-GCM via utils/secretBox.js (v1.<iv>.<tag>.<ct>).
 *     Encrypt fails closed when SECRET_BOX_KEY is absent; DB check constraint refuses plaintext.
 *   - Secret values are NEVER returned by any read API (write-only surface: GET returns { name, description, updatedAt }).
 *   - Decrypted secrets are injected strictly server-side into Worker POST /v1/snapshots/build,
 *     POST /v1/machines/:id/start, and POST /v1/waves; never logged or stored in events/machines.
 *   - Agents cannot view, create, update, or delete workspace secrets (human-only editor/admin).
 */
import secretBox from '../utils/secretBox.js';
import { computeBackend } from './computeBackend.js';
import { ComputeError, workspaceFor } from './compute.js';

export const SECRET_NAME_RE = /^[A-Z_][A-Z0-9_]{0,63}$/;
export const SNAPSHOT_ID_RE = /^snp_[0-9a-f]{32}$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BLUEPRINT_SIZES = new Set(['win-cpu', 'gpu-t4', 'gpu-l4', 'gpu-l40s']);
const SNAPSHOT_STATES = new Set(['building', 'ready', 'failed', 'cancelled']);
const MAX_SECRETS_PER_WORKSPACE = 64;
const MAX_SECRET_BYTES = 16 * 1024;
const MAX_YAML_BYTES = 256 * 1024;

export const BLUEPRINT_TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'unreal-engine-5-8-studio',
    name: 'Unreal Engine 5.8 Studio',
    slug: 'unreal-engine-5-8-studio',
    os: 'windows',
    size: 'gpu-l4',
    minFreeGiB: 50,
    summary: 'Windows Server 2022 + NVIDIA L4 (1080p60 NVENC) + UE 5.8 toolchain hydration & NTFS XPRESS8K compaction.',
    yaml: `name: Unreal Engine 5.8 Studio
runs-on: windows
gpu: gpu-l4
root-volume-gb: 150
min-free-gib: 50
timeout-minutes: 45
initialize:
  - name: Install Toolchain & Hydrate UE 5.8
    run: |
      # Workspace secrets (e.g. $env:GH_PAT, $env:R2_TOKEN) are injected in process env only
      Write-Output "Preparing Unreal Engine 5.8 Studio environment..."
  - name: Compact UE 5.8 Engine Tree
    run: |
      if (Test-Path C:\\UE_5.8) { compact.exe /c /s:C:\\UE_5.8 /i /q /exe:xpress8k }
verify:
  - name: Check NVIDIA GPU & Driver
    run: nvidia-smi --query-gpu=name,driver_version --format=csv,noheader
  - name: Check Interactive Display Host
    run: Test-Path C:\\XenoStudio\\xeno-compute-display.exe
knowledge:
  - name: Unreal Cloud Factory
    contents: |
      Always pass -NullRHI for headless automation proofs and compact C:\\UE_5.8 with /exe:xpress8k to preserve >= 50 GiB free space.
`,
  }),
  Object.freeze({
    id: 'blank-windows-gpu',
    name: 'Blank Windows GPU Workstation',
    slug: 'blank-windows-gpu',
    os: 'windows',
    size: 'gpu-l4',
    minFreeGiB: 60,
    summary: 'Clean Layer 1 Windows Server 2022 + MttVDD 1080p60 + zero-copy NVENC Live Screen + xeno-use ready for custom setup.',
    yaml: `name: Blank Windows GPU Workstation
runs-on: windows
gpu: gpu-l4
root-volume-gb: 150
min-free-gib: 60
timeout-minutes: 30
initialize:
  - name: Verify Base Workstation Directories
    run: |
      New-Item -ItemType Directory -Force -Path C:\\XenoStudio\\work | Out-Null
      Write-Output "Windows GPU workstation initialized."
verify:
  - name: Check GPU & Display Stack
    run: nvidia-smi --query-gpu=name,driver_version --format=csv,noheader
knowledge:
  - name: Workstation Notes
    contents: |
      Interactive Session 1 runs under XenoStudio at 1920x1080 @ 60 Hz (100% DPI). Workspace repos live under C:\\XenoStudio\\work.
`,
  }),
  Object.freeze({
    id: 'linux-gpu-cuda',
    name: 'Linux GPU (CUDA + Python)',
    slug: 'linux-gpu-cuda',
    os: 'linux',
    size: 'gpu-l4',
    minFreeGiB: 50,
    summary: 'Ubuntu Linux + NVIDIA L4 CUDA runtime for headless ML, inference, rendering, and Linux container workloads.',
    yaml: `name: Linux GPU (CUDA + Python)
runs-on: linux
gpu: gpu-l4
root-volume-gb: 150
min-free-gib: 50
timeout-minutes: 30
initialize:
  - name: Verify Python & Toolchain
    run: |
      python3 --version || true
      git --version || true
verify:
  - name: Check NVIDIA GPU
    run: nvidia-smi --query-gpu=name,driver_version --format=csv,noheader
knowledge:
  - name: Linux GPU Environment
    contents: |
      Workspace secrets are loaded into the shell environment on boot; keep build artifacts under /home/xeno/work.
`,
  }),
]);

export function slugifyBlueprint(name, fallback = 'blueprint') {
  const s = String(name || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || fallback;
}

/**
 * Zero-dependency parser matching xeno-compute/gpu-orchestrator/src/blueprints.mjs.
 * Validates schema fields and extracts metadata + knowledge docs for DB storage.
 */
export function parseBlueprintYaml(yamlText) {
  if (typeof yamlText !== 'string' || !yamlText.trim()) {
    throw new ComputeError('Blueprint YAML must be a non-empty string', 'invalid_blueprint', 400);
  }
  if (Buffer.byteLength(yamlText, 'utf8') > MAX_YAML_BYTES) {
    throw new ComputeError('Blueprint YAML exceeds 256 KiB limit', 'blueprint_too_large', 400);
  }
  const lines = yamlText.replace(/\r\n/g, '\n').split('\n');
  const root = {};
  let section = null;
  let currentItem = null;
  let blockKey = null;
  let blockIndent = null;
  let blockLines = [];

  const flushBlock = () => {
    if (blockKey && currentItem) {
      currentItem[blockKey] = blockLines.join('\n').replace(/\n+$/, '');
    }
    blockKey = null;
    blockIndent = null;
    blockLines = [];
  };

  const unquote = (v) => {
    const t = String(v ?? '').trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return t.slice(1, -1);
    }
    return t;
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (blockKey) {
      if (!trimmed) { blockLines.push(''); continue; }
      const indent = raw.match(/^ */)[0].length;
      if (blockIndent == null) {
        if (indent > 2) { blockIndent = indent; blockLines.push(raw.slice(blockIndent)); continue; }
        flushBlock();
      } else if (indent >= blockIndent) {
        blockLines.push(raw.slice(blockIndent));
        continue;
      } else {
        flushBlock();
      }
    }

    if (!trimmed || trimmed.startsWith('#')) continue;
    const indent = raw.match(/^ */)[0].length;

    if (indent === 0) {
      currentItem = null;
      const m = trimmed.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
      if (!m) {
        throw new ComputeError(`Invalid Blueprint YAML at line ${i + 1}: ${trimmed}`, 'invalid_blueprint_yaml', 400);
      }
      const lower = m[1].toLowerCase();
      if (lower === 'initialize' || lower === 'steps') { section = 'steps'; root.steps = root.steps || []; continue; }
      if (lower === 'verify') { section = 'verify'; root.verify = root.verify || []; continue; }
      if (lower === 'knowledge') { section = 'knowledge'; root.knowledge = root.knowledge || []; continue; }
      section = null;
      root[lower] = unquote(m[2]);
      continue;
    }

    if (!section) continue;

    if (trimmed.startsWith('- ')) {
      const rest = trimmed.slice(2).trim();
      const item = {};
      root[section].push(item);
      currentItem = item;
      const kv = rest.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) {
        const k = kv[1].toLowerCase();
        const v = kv[2].trim();
        if (v === '|' || v === '|-') { blockKey = k; blockIndent = null; blockLines = []; }
        else { item[k] = unquote(v); }
      } else if (rest) {
        item.name = `Step ${root[section].length}`;
        item.run = unquote(rest);
      }
      continue;
    }

    if (currentItem) {
      const kv = trimmed.match(/^([a-zA-Z0-9_-]+)\s*:\s*(.*)$/);
      if (kv) {
        const k = kv[1].toLowerCase();
        const v = kv[2].trim();
        if (v === '|' || v === '|-') { blockKey = k; blockIndent = null; blockLines = []; }
        else { currentItem[k] = unquote(v); }
      }
    }
  }
  flushBlock();

  const name = String(root.name || '').trim().slice(0, 120);
  if (!name) throw new ComputeError('Blueprint YAML must declare a "name:" field', 'invalid_blueprint', 400);
  const os = String(root['runs-on'] || root.os || 'windows').trim().toLowerCase();
  if (os !== 'windows' && os !== 'linux') {
    throw new ComputeError('Blueprint runs-on/os must be "windows" or "linux"', 'invalid_blueprint', 400);
  }
  const size = String(root.gpu || root.size || 'gpu-l4').trim().toLowerCase();
  if (!BLUEPRINT_SIZES.has(size)) {
    throw new ComputeError(`Blueprint gpu/size must be one of: ${[...BLUEPRINT_SIZES].join(', ')}`, 'invalid_blueprint', 400);
  }
  const rawMinFree = root['min-free-gib'] != null && root['min-free-gib'] !== '' ? Number(root['min-free-gib']) : 50;
  if (!Number.isFinite(rawMinFree) || rawMinFree < 1 || rawMinFree > 2000) {
    throw new ComputeError('Blueprint min-free-gib must be between 1 and 2000', 'invalid_blueprint', 400);
  }
  const knowledge = (root.knowledge || [])
    .map((k, idx) => ({
      name: String(k?.name || `note-${idx + 1}`).trim().slice(0, 80),
      contents: String(k?.contents || k?.content || '').trim(),
    }))
    .filter((k) => k.contents.length > 0);

  return {
    name,
    slug: slugifyBlueprint(name),
    os,
    size,
    minFreeGiB: Math.trunc(rawMinFree),
    steps: root.steps || [],
    verify: root.verify || [],
    knowledge,
  };
}

// ─────────────────────────────────────────── Encrypted Workspace Secrets (write-only)

function shapeSecretMeta(row) {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: row.name,
    description: row.description || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listWorkspaceSecrets(db, actor, { workspace } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  if (ctx.agentId) throw new ComputeError('Agents cannot list workspace secrets directly', 'human_only', 403);
  const rows = (await db.query(
    `SELECT id, workspace_id, name, description, created_at, updated_at
       FROM compute_workspace_secrets
      WHERE workspace_id = $1
      ORDER BY name ASC`,
    [ctx.workspaceId],
  )).rows;
  return rows.map(shapeSecretMeta);
}

export async function upsertWorkspaceSecret(db, actor, { workspace, name, value, description = null } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  if (ctx.agentId) throw new ComputeError('Only a person can manage workspace secrets', 'human_only', 403);
  const key = String(name || '').trim();
  if (!SECRET_NAME_RE.test(key)) {
    throw new ComputeError('Secret name must match ^[A-Z_][A-Z0-9_]{0,63}$ (e.g. GH_PAT, R2_TOKEN)', 'invalid_secret_name', 400);
  }
  if (typeof value !== 'string' || value.length === 0) {
    throw new ComputeError('Secret value must be a non-empty string', 'invalid_secret_value', 400);
  }
  if (Buffer.byteLength(value, 'utf8') > MAX_SECRET_BYTES) {
    throw new ComputeError(`Secret value exceeds ${MAX_SECRET_BYTES} bytes`, 'secret_too_large', 400);
  }
  if (!secretBox.isConfigured()) {
    throw new ComputeError('Workspace secret encryption key is not configured on this server', 'secret_encryption_unavailable', 503);
  }
  const countRes = await db.query(
    `SELECT count(*)::int AS n, bool_or(name = $2) AS exists
       FROM compute_workspace_secrets WHERE workspace_id = $1`,
    [ctx.workspaceId, key],
  );
  if (!countRes.rows[0]?.exists && Number(countRes.rows[0]?.n || 0) >= MAX_SECRETS_PER_WORKSPACE) {
    throw new ComputeError(`At most ${MAX_SECRETS_PER_WORKSPACE} secrets are allowed per workspace`, 'too_many_secrets', 409);
  }
  const encryptedValue = secretBox.encrypt(value);
  if (!secretBox.isEncrypted(encryptedValue)) {
    throw new ComputeError('Refusing to persist unencrypted secret value', 'secret_encryption_failed', 500);
  }
  const cleanDesc = description == null || String(description).trim() === ''
    ? null
    : String(description).trim().slice(0, 240);
  const row = (await db.query(
    `INSERT INTO compute_workspace_secrets
       (workspace_id, name, encrypted_value, description, created_by_user_id, updated_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $5)
     ON CONFLICT (workspace_id, name) DO UPDATE
       SET encrypted_value = EXCLUDED.encrypted_value,
           description = COALESCE(EXCLUDED.description, compute_workspace_secrets.description),
           updated_by_user_id = EXCLUDED.updated_by_user_id,
           updated_at = now()
     RETURNING id, workspace_id, name, description, created_at, updated_at`,
    [ctx.workspaceId, key, encryptedValue, cleanDesc, ctx.userId],
  )).rows[0];
  return shapeSecretMeta(row);
}

export async function deleteWorkspaceSecret(db, actor, secretName, { workspace } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  if (ctx.agentId) throw new ComputeError('Only a person can delete workspace secrets', 'human_only', 403);
  const key = String(secretName || '').trim();
  if (!SECRET_NAME_RE.test(key)) throw new ComputeError('Invalid secret name', 'invalid_secret_name', 400);
  const res = await db.query(
    'DELETE FROM compute_workspace_secrets WHERE workspace_id = $1 AND name = $2 RETURNING name',
    [ctx.workspaceId, key],
  );
  if (!res.rowCount) throw new ComputeError('Secret not found', 'secret_not_found', 404);
  return { name: key, deleted: true };
}

/**
 * INTERNAL ONLY — decrypts workspace secrets for server-side injection into Worker requests.
 * Never call from a response serializer or log the returned object.
 */
export async function decryptWorkspaceSecretsMap(db, workspaceId, { keys = null } = {}) {
  if (!workspaceId) return {};
  const args = [String(workspaceId)];
  let where = 'workspace_id = $1';
  if (Array.isArray(keys)) {
    if (keys.length === 0) return {};
    const valid = keys.map((k) => String(k || '').trim()).filter((k) => SECRET_NAME_RE.test(k));
    if (valid.length === 0) return {};
    args.push(valid);
    where += ' AND name = ANY($2::text[])';
  }
  let rows;
  try {
    rows = (await db.query(`SELECT name, encrypted_value FROM compute_workspace_secrets WHERE ${where} ORDER BY name ASC`, args)).rows;
  } catch (e) {
    if (e?.code === '42P01') return {};
    throw e;
  }
  if (!rows.length) return {};
  if (!secretBox.isConfigured()) {
    throw new ComputeError('Workspace secret decryption key is not configured on this server', 'secret_encryption_unavailable', 503);
  }
  const out = {};
  for (const r of rows) {
    if (!secretBox.isEncrypted(r.encrypted_value)) {
      throw new ComputeError(`Refusing non-encrypted secret row "${r.name}"`, 'secret_integrity_error', 500);
    }
    out[r.name] = secretBox.decrypt(r.encrypted_value);
  }
  return out;
}

// ─────────────────────────────────────────── Account-Level Git Author

export async function resolveGitAuthor(db, userId) {
  if (!userId) return null;
  try {
    const row = (await db.query(
      'SELECT git_author_name, git_author_email, display_name, username, email FROM users WHERE id = $1',
      [userId],
    )).rows[0];
    if (!row) return null;
    const name = String(row.git_author_name || row.display_name || row.username || '').replace(/[\r\n]/g, ' ').trim().slice(0, 120);
    const email = String(row.git_author_email || row.email || '').replace(/[\r\n]/g, '').trim().slice(0, 160);
    if (!name || !email || !email.includes('@')) return null;
    return { name, email };
  } catch (e) {
    // Graceful fallback if test schema lacks git_author_* columns
    if (e?.code === '42703') {
      const row = (await db.query('SELECT display_name, username, email FROM users WHERE id = $1', [userId])).rows[0];
      if (!row) return null;
      const name = String(row.display_name || row.username || '').replace(/[\r\n]/g, ' ').trim().slice(0, 120);
      const email = String(row.email || '').replace(/[\r\n]/g, '').trim().slice(0, 160);
      return name && email && email.includes('@') ? { name, email } : null;
    }
    return null;
  }
}

export async function getGitAuthor(db, actor) {
  const ctx = await workspaceFor(db, actor, null, 'viewer');
  const row = (await db.query(
    'SELECT git_author_name, git_author_email, display_name, username, email FROM users WHERE id = $1',
    [ctx.userId],
  )).rows[0];
  const resolved = await resolveGitAuthor(db, ctx.userId);
  return {
    name: resolved?.name || '',
    email: resolved?.email || '',
    custom: Boolean(row?.git_author_name || row?.git_author_email),
    fallbackName: String(row?.display_name || row?.username || '').trim(),
    fallbackEmail: String(row?.email || '').trim(),
  };
}

export async function setGitAuthor(db, actor, { name, email } = {}) {
  const ctx = await workspaceFor(db, actor, null, 'viewer');
  if (ctx.agentId) throw new ComputeError('Only a person can change their Git author identity', 'human_only', 403);
  const cleanName = name == null || String(name).trim() === '' ? null : String(name).trim().slice(0, 120);
  const cleanEmail = email == null || String(email).trim() === '' ? null : String(email).trim().slice(0, 160);
  if ((cleanName && /[\r\n]/.test(cleanName)) || (cleanEmail && /[\r\n]/.test(cleanEmail))) {
    throw new ComputeError('Git author fields must not contain newlines', 'invalid_git_author', 400);
  }
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new ComputeError('Git author email must be a valid email address', 'invalid_git_author', 400);
  }
  await db.query(
    'UPDATE users SET git_author_name = $2, git_author_email = $3 WHERE id = $1',
    [ctx.userId, cleanName, cleanEmail],
  );
  return getGitAuthor(db, actor);
}

// ─────────────────────────────────────────── Environment Blueprints

function shapeBlueprint(row) {
  return {
    id: String(row.id),
    workspaceId: String(row.workspace_id),
    name: row.name,
    slug: row.slug,
    yaml: row.yaml,
    os: row.os,
    size: row.size,
    minFreeGiB: Number(row.min_free_gib),
    knowledge: Array.isArray(row.knowledge_json) ? row.knowledge_json : [],
    latestSnapshotId: row.latest_snapshot_id || null,
    latestAmiId: row.latest_ami_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listBlueprints(db, actor, { workspace } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  const rows = (await db.query(
    'SELECT * FROM compute_blueprints WHERE workspace_id = $1 ORDER BY updated_at DESC LIMIT 200',
    [ctx.workspaceId],
  )).rows;
  return {
    blueprints: rows.map(shapeBlueprint),
    templates: BLUEPRINT_TEMPLATES,
  };
}

export async function saveBlueprint(db, actor, { workspace, id = null, name = null, slug = null, yaml } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  const parsed = parseBlueprintYaml(yaml);
  const finalName = name && String(name).trim() ? String(name).trim().slice(0, 120) : parsed.name;
  const finalSlug = slug && String(slug).trim() ? slugifyBlueprint(slug) : slugifyBlueprint(finalName);

  if (id) {
    if (!UUID_RE.test(String(id))) throw new ComputeError('Invalid blueprint id', 'invalid_blueprint_id', 400);
    const existing = (await db.query(
      'SELECT * FROM compute_blueprints WHERE id = $1 AND workspace_id = $2',
      [id, ctx.workspaceId],
    )).rows[0];
    if (!existing) throw new ComputeError('Blueprint not found', 'blueprint_not_found', 404);
    try {
      const updated = (await db.query(
        `UPDATE compute_blueprints
            SET name = $3, slug = $4, yaml = $5, os = $6, size = $7,
                min_free_gib = $8, knowledge_json = $9::jsonb,
                updated_by_user_id = $10, updated_at = now()
          WHERE id = $1 AND workspace_id = $2
          RETURNING *`,
        [id, ctx.workspaceId, finalName, finalSlug, yaml, parsed.os, parsed.size, parsed.minFreeGiB, JSON.stringify(parsed.knowledge), ctx.userId],
      )).rows[0];
      return shapeBlueprint(updated);
    } catch (e) {
      if (e?.code === '23505') throw new ComputeError(`A blueprint with slug "${finalSlug}" already exists`, 'blueprint_slug_exists', 409);
      throw e;
    }
  }

  const row = (await db.query(
    `INSERT INTO compute_blueprints
       (workspace_id, name, slug, yaml, os, size, min_free_gib, knowledge_json, created_by_user_id, updated_by_user_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $9)
     ON CONFLICT (workspace_id, slug) DO UPDATE
       SET name = EXCLUDED.name,
           yaml = EXCLUDED.yaml,
           os = EXCLUDED.os,
           size = EXCLUDED.size,
           min_free_gib = EXCLUDED.min_free_gib,
           knowledge_json = EXCLUDED.knowledge_json,
           updated_by_user_id = EXCLUDED.updated_by_user_id,
           updated_at = now()
     RETURNING *`,
    [ctx.workspaceId, finalName, finalSlug, yaml, parsed.os, parsed.size, parsed.minFreeGiB, JSON.stringify(parsed.knowledge), ctx.userId],
  )).rows[0];
  return shapeBlueprint(row);
}

export async function deleteBlueprint(db, actor, blueprintId, { workspace } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  if (!UUID_RE.test(String(blueprintId || ''))) throw new ComputeError('Invalid blueprint id', 'invalid_blueprint_id', 400);
  const res = await db.query(
    'DELETE FROM compute_blueprints WHERE id = $1 AND workspace_id = $2 RETURNING id',
    [blueprintId, ctx.workspaceId],
  );
  if (!res.rowCount) throw new ComputeError('Blueprint not found', 'blueprint_not_found', 404);
  return { id: String(blueprintId), deleted: true };
}

// ─────────────────────────────────────────── Snapshot Builds & Live Sync

function extractFreeGiB(manifest) {
  if (!manifest || typeof manifest !== 'object') return null;
  const v = manifest.freeGiB ?? manifest.free_gib ?? manifest.diskFreeGiB ?? null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function shapeSnapshot(row) {
  const manifest = row.manifest_json && typeof row.manifest_json === 'object' ? row.manifest_json : null;
  return {
    snapshotId: row.snapshot_id,
    blueprintId: row.blueprint_id ? String(row.blueprint_id) : null,
    workspaceId: String(row.workspace_id),
    blueprintName: row.blueprint_name || null,
    blueprintSlug: row.blueprint_slug || null,
    os: row.os || null,
    size: row.size || null,
    state: row.state,
    stage: row.stage || row.state,
    amiId: row.ami_id || null,
    amiName: row.ami_name || null,
    manifest,
    freeGiB: extractFreeGiB(manifest),
    error: row.error || null,
    secretKeys: Array.isArray(row.secret_keys) ? row.secret_keys : [],
    estimatedBuildUsd: row.estimated_build_usd != null ? Number(row.estimated_build_usd) : null,
    startedAt: row.started_at,
    finishedAt: row.finished_at || null,
    updatedAt: row.updated_at,
  };
}

async function upsertSnapshotFromRemote(db, workspaceId, remote, { blueprintId = null, userId = null } = {}) {
  if (!remote || !SNAPSHOT_ID_RE.test(String(remote.snapshotId || ''))) return null;
  const state = SNAPSHOT_STATES.has(remote.state) ? remote.state : 'building';
  const stage = String(remote.stage || state).slice(0, 40);
  const os = remote.os === 'linux' || remote.os === 'windows' ? remote.os : null;
  const secretKeys = Array.isArray(remote.secretKeys) ? remote.secretKeys.map((k) => String(k)) : [];
  const estUsd = remote.estimatedBuildUsd != null && Number.isFinite(Number(remote.estimatedBuildUsd))
    ? Number(remote.estimatedBuildUsd)
    : null;
  const row = (await db.query(
    `INSERT INTO compute_snapshots (
       snapshot_id, blueprint_id, workspace_id, blueprint_name, blueprint_slug, os, size,
       state, stage, ami_id, ami_name, manifest_json, error, secret_keys,
       estimated_build_usd, created_by_user_id, started_at, finished_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,$14,$15,$16,COALESCE($17::timestamptz, now()),$18::timestamptz)
     ON CONFLICT (snapshot_id) DO UPDATE
       SET state = EXCLUDED.state,
           stage = EXCLUDED.stage,
           ami_id = COALESCE(EXCLUDED.ami_id, compute_snapshots.ami_id),
           ami_name = COALESCE(EXCLUDED.ami_name, compute_snapshots.ami_name),
           manifest_json = COALESCE(EXCLUDED.manifest_json, compute_snapshots.manifest_json),
           error = EXCLUDED.error,
           estimated_build_usd = COALESCE(EXCLUDED.estimated_build_usd, compute_snapshots.estimated_build_usd),
           finished_at = COALESCE(EXCLUDED.finished_at, compute_snapshots.finished_at),
           updated_at = now()
     RETURNING *`,
    [
      remote.snapshotId,
      blueprintId,
      workspaceId,
      remote.blueprintName ? String(remote.blueprintName).slice(0, 120) : null,
      remote.blueprintSlug ? String(remote.blueprintSlug).slice(0, 64) : null,
      os,
      remote.size ? String(remote.size).slice(0, 32) : null,
      state,
      stage,
      remote.amiId ? String(remote.amiId).slice(0, 64) : null,
      remote.amiName ? String(remote.amiName).slice(0, 160) : null,
      remote.manifest ? JSON.stringify(remote.manifest) : null,
      remote.error ? String(remote.error).slice(0, 1000) : null,
      secretKeys,
      estUsd,
      userId,
      remote.startedAt || null,
      remote.finishedAt || null,
    ],
  )).rows[0];

  if (row && row.blueprint_id) {
    if (row.state === 'ready' && row.ami_id) {
      await db.query(
        'UPDATE compute_blueprints SET latest_snapshot_id = $2, latest_ami_id = $3, updated_at = now() WHERE id = $1',
        [row.blueprint_id, row.snapshot_id, row.ami_id],
      );
    } else if (row.state === 'building') {
      await db.query(
        'UPDATE compute_blueprints SET latest_snapshot_id = $2, updated_at = now() WHERE id = $1 AND latest_snapshot_id IS NULL',
        [row.blueprint_id, row.snapshot_id],
      );
    }
  }
  return row;
}

export async function buildSnapshot(db, actor, { workspace, blueprintId = null, blueprint = null, yaml = null, secretKeys = null } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'editor');
  let bpRow = null;
  let blueprintPayload = yaml ?? blueprint;

  if (blueprintId) {
    if (!UUID_RE.test(String(blueprintId))) throw new ComputeError('Invalid blueprintId', 'invalid_blueprint_id', 400);
    bpRow = (await db.query('SELECT * FROM compute_blueprints WHERE id = $1 AND workspace_id = $2', [blueprintId, ctx.workspaceId])).rows[0];
    if (!bpRow) throw new ComputeError('Blueprint not found in this workspace', 'blueprint_not_found', 404);
    if (!blueprintPayload) blueprintPayload = bpRow.yaml;
  }

  if (typeof blueprintPayload === 'string') {
    parseBlueprintYaml(blueprintPayload);
  } else if (!blueprintPayload || typeof blueprintPayload !== 'object') {
    throw new ComputeError('Either blueprintId or blueprint YAML is required', 'invalid_blueprint', 400);
  }

  // Server-side secret injection (decrypted in memory only, never echoed back).
  const secrets = await decryptWorkspaceSecretsMap(db, ctx.workspaceId, {
    keys: Array.isArray(secretKeys) ? secretKeys : null,
  });

  let remote;
  try {
    remote = await computeBackend().buildSnapshot({
      workspaceId: ctx.workspaceId,
      blueprint: blueprintPayload,
      ...(Object.keys(secrets).length > 0 ? { secrets } : {}),
    });
  } catch (e) {
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409, 503].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'snapshot_build_failed', status);
  }

  const row = await upsertSnapshotFromRemote(db, ctx.workspaceId, remote, {
    blueprintId: bpRow ? bpRow.id : null,
    userId: ctx.userId,
  });
  return row ? shapeSnapshot(row) : {
    snapshotId: remote.snapshotId,
    blueprintId: bpRow ? String(bpRow.id) : null,
    workspaceId: ctx.workspaceId,
    blueprintName: remote.blueprintName || bpRow?.name || null,
    blueprintSlug: remote.blueprintSlug || bpRow?.slug || null,
    os: remote.os || bpRow?.os || null,
    size: remote.size || bpRow?.size || null,
    state: remote.state || 'building',
    stage: remote.stage || 'launching',
    amiId: remote.amiId || null,
    amiName: remote.amiName || null,
    manifest: remote.manifest || null,
    freeGiB: extractFreeGiB(remote.manifest),
    error: remote.error || null,
    secretKeys: Array.isArray(remote.secretKeys) ? remote.secretKeys : Object.keys(secrets),
    estimatedBuildUsd: remote.estimatedBuildUsd ?? null,
    startedAt: remote.startedAt || new Date().toISOString(),
    finishedAt: remote.finishedAt || null,
    updatedAt: new Date().toISOString(),
  };
}

export async function listSnapshots(db, actor, { workspace, blueprintId = null } = {}) {
  const ctx = await workspaceFor(db, actor, workspace, 'viewer');
  // Best-effort sync with Worker so building -> ready transitions and CLI-built snapshots appear immediately.
  try {
    const live = await computeBackend().listSnapshots(ctx.workspaceId);
    const items = Array.isArray(live?.snapshots) ? live.snapshots : [];
    for (const remote of items) {
      if (remote?.workspaceId && String(remote.workspaceId) !== ctx.workspaceId) continue;
      await upsertSnapshotFromRemote(db, ctx.workspaceId, remote).catch(() => {});
    }
  } catch { /* backend offline: return Postgres records */ }

  const args = [ctx.workspaceId];
  let where = 'workspace_id = $1';
  if (blueprintId) {
    if (!UUID_RE.test(String(blueprintId))) throw new ComputeError('Invalid blueprintId', 'invalid_blueprint_id', 400);
    args.push(blueprintId);
    where += ' AND blueprint_id = $2';
  }
  const rows = (await db.query(
    `SELECT * FROM compute_snapshots WHERE ${where} ORDER BY started_at DESC LIMIT 200`,
    args,
  )).rows;
  return rows.map(shapeSnapshot);
}

async function resolveSnapshotCtx(db, actor, snapshotId, need, workspace) {
  const id = String(snapshotId || '');
  if (!SNAPSHOT_ID_RE.test(id)) throw new ComputeError('snapshotId must be snp_<32 hex>', 'invalid_snapshot_id', 400);
  let row = (await db.query('SELECT * FROM compute_snapshots WHERE snapshot_id = $1', [id])).rows[0] || null;
  const targetWs = row ? String(row.workspace_id) : workspace;
  const ctx = await workspaceFor(db, actor, targetWs, need);
  if (row && String(row.workspace_id) !== ctx.workspaceId) {
    throw new ComputeError('Snapshot not found', 'snapshot_not_found', 404);
  }
  return { ctx, row, id };
}

export async function getSnapshot(db, actor, snapshotId, { workspace } = {}) {
  const { ctx, row: existing, id } = await resolveSnapshotCtx(db, actor, snapshotId, 'viewer', workspace);
  let row = existing;
  if (!row || row.state === 'building') {
    try {
      const remote = await computeBackend().getSnapshot(id);
      if (remote && (!remote.workspaceId || String(remote.workspaceId) === ctx.workspaceId)) {
        row = (await upsertSnapshotFromRemote(db, ctx.workspaceId, remote, { blueprintId: row?.blueprint_id || null })) || row;
      }
    } catch (e) {
      if (!row) {
        const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
        throw new ComputeError(e.message, e.code || 'snapshot_not_found', status);
      }
    }
  }
  if (!row) throw new ComputeError('Snapshot not found', 'snapshot_not_found', 404);
  return shapeSnapshot(row);
}

export async function getSnapshotLog(db, actor, snapshotId, { workspace } = {}) {
  const { ctx, row, id } = await resolveSnapshotCtx(db, actor, snapshotId, 'viewer', workspace);
  if (!row) {
    // Confirm the snapshot belongs to this workspace before streaming logs
    await getSnapshot(db, actor, id, { workspace: ctx.workspaceId });
  }
  try {
    const out = await computeBackend().getSnapshotLog(id);
    if (out?.manifest && row) {
      await db.query(
        'UPDATE compute_snapshots SET manifest_json = $2::jsonb, updated_at = now() WHERE snapshot_id = $1',
        [id, JSON.stringify(out.manifest)],
      ).catch(() => {});
    }
    return {
      snapshotId: id,
      available: Boolean(out?.available),
      log: typeof out?.log === 'string' ? out.log : '',
      bytes: out?.bytes ?? (typeof out?.log === 'string' ? Buffer.byteLength(out.log, 'utf8') : 0),
      updatedAt: out?.updatedAt || null,
      manifest: out?.manifest || row?.manifest_json || null,
    };
  } catch (e) {
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'snapshot_log_failed', status);
  }
}

export async function cancelSnapshot(db, actor, snapshotId, { workspace } = {}) {
  const { ctx, row, id } = await resolveSnapshotCtx(db, actor, snapshotId, 'editor', workspace);
  if (!row) throw new ComputeError('Snapshot not found', 'snapshot_not_found', 404);
  let remote = null;
  try {
    remote = await computeBackend().cancelSnapshot(id);
  } catch (e) {
    const status = e.code === 'compute_unavailable' ? 503 : (e.statusCode && [400, 403, 404, 409].includes(e.statusCode) ? e.statusCode : 502);
    throw new ComputeError(e.message, e.code || 'snapshot_cancel_failed', status);
  }
  const updated = (await upsertSnapshotFromRemote(db, ctx.workspaceId, {
    ...remote,
    snapshotId: id,
    state: remote?.state || 'cancelled',
    stage: remote?.stage || 'cancelled',
    finishedAt: remote?.finishedAt || new Date().toISOString(),
  }, { blueprintId: row.blueprint_id })) || row;
  return shapeSnapshot(updated);
}

/**
 * Resolve snapshot AMI + blueprint knowledge docs for machine creation / wave launch.
 */
export async function resolveLaunchBlueprintContext(db, workspaceId, { snapshotId = null, blueprintId = null, image = null, knowledge = null } = {}) {
  let resolvedImage = image ? String(image).slice(0, 200) : null;
  let resolvedSnapshotId = null;
  let resolvedBlueprintId = null;
  let resolvedOs = null;
  let resolvedSize = null;
  let resolvedKnowledge = Array.isArray(knowledge) ? knowledge : null;

  if (snapshotId) {
    const snpId = String(snapshotId).trim();
    if (!SNAPSHOT_ID_RE.test(snpId)) throw new ComputeError('snapshotId must be snp_<32 hex>', 'invalid_snapshot_id', 400);
    const snp = (await db.query(
      'SELECT * FROM compute_snapshots WHERE snapshot_id = $1 AND workspace_id = $2',
      [snpId, workspaceId],
    )).rows[0];
    if (!snp) throw new ComputeError('Snapshot not found in this workspace', 'snapshot_not_found', 404);
    if (snp.state !== 'ready' || !snp.ami_id) {
      throw new ComputeError(`Snapshot ${snpId} is ${snp.state} and has no ready AMI yet`, 'snapshot_not_ready', 409);
    }
    resolvedSnapshotId = snp.snapshot_id;
    resolvedImage = resolvedImage || snp.ami_id;
    resolvedOs = snp.os || null;
    resolvedSize = snp.size || null;
    if (snp.blueprint_id) resolvedBlueprintId = String(snp.blueprint_id);
  }

  const bpId = blueprintId || resolvedBlueprintId;
  if (bpId) {
    if (!UUID_RE.test(String(bpId))) throw new ComputeError('Invalid blueprintId', 'invalid_blueprint_id', 400);
    const bp = (await db.query(
      'SELECT * FROM compute_blueprints WHERE id = $1 AND workspace_id = $2',
      [bpId, workspaceId],
    )).rows[0];
    if (!bp) throw new ComputeError('Blueprint not found in this workspace', 'blueprint_not_found', 404);
    resolvedBlueprintId = String(bp.id);
    if (!resolvedImage && bp.latest_ami_id) resolvedImage = bp.latest_ami_id;
    if (!resolvedSnapshotId && bp.latest_snapshot_id) resolvedSnapshotId = bp.latest_snapshot_id;
    if (!resolvedOs && bp.os) resolvedOs = bp.os;
    if (!resolvedSize && bp.size) resolvedSize = bp.size;
    if (!resolvedKnowledge && Array.isArray(bp.knowledge_json) && bp.knowledge_json.length > 0) {
      resolvedKnowledge = bp.knowledge_json;
    }
  }

  return {
    image: resolvedImage,
    snapshotId: resolvedSnapshotId,
    blueprintId: resolvedBlueprintId,
    os: resolvedOs,
    size: resolvedSize,
    knowledge: resolvedKnowledge,
  };
}
