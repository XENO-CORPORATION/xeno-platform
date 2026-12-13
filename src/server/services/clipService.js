/**
 * XENO Clip — Multi-tenant Cloud Control Plane (`clip.xenosystem.ai`, `/api/clip/studio/*`).
 *
 * Strictly tenant-scoped by `owner_user_id` (`users.id`).
 * Every binary video, rendered MP4, poster, and filmstrip frame lives in private Cloudflare R2
 * under `clip/<userId>/<projectIdOrUploads>/<mediaId>-<safeName>` via `artifactStorage()`.
 * Zero local server filesystem paths are ever accepted from browser clients.
 */
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs/promises';
import { createWriteStream, existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { pipeline } from 'node:stream/promises';
import { artifactStorage } from './artifactStorage.js';
import { safeFilename } from './creatorMediaStore.js';
import { xenoApiConfigured } from '../utils/xenoChat.js';
import { MICRO_PER_CREDIT, getBalanceV2, holdV2 } from '../utils/creditLedgerV2.js';
import { wakeClipWorker } from '../workers/clipMediaWorker.js';

const execFileAsync = promisify(execFile);

export const MAX_UPLOAD_BYTES = Number(process.env.XENO_CLIP_MAX_UPLOAD_BYTES || 512 * 1024 * 1024); // 512 MiB
export const ALLOWED_VIDEO_EXTS = new Set(['.mp4', '.mov', '.webm', '.m4v', '.mkv']);
const VIDEO_MIME = {
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.m4v': 'video/mp4',
  '.mkv': 'video/x-matroska',
};

export const LOOK_PRESETS = {
  'kinetic-pro': {
    id: 'kinetic-pro',
    captions: {
      preset: 'kinetic-pro',
      fontFamily: "'Montserrat', 'DM Sans', sans-serif",
      fontFile: 'Montserrat-Black.ttf',
      sizePct: 5.4,
      yPct: 74,
      maxWidthPct: 82,
      maxLines: 2,
      maxWordsPerCue: 4,
      uppercase: true,
      color: '#FFFFFF',
      outlineColor: '#0A0D12',
      outlinePx: 5,
      highlightColor: '#00E5FF',
      emphasisColor: '#FFE047',
      popScale: 1.18,
      shadowBlur: 12,
      glowRadius: 8,
      reveal: 'word',
    },
    titleTheme: 'tactical-dark',
    titleAccent: '#00E5FF',
    vignette: 0.24,
    progressBarColor: '#00E5FF',
    beatSfx: true,
    punchInZoom: 1.14,
  },
  'clean-pill': {
    id: 'clean-pill',
    captions: {
      preset: 'clean-pill',
      fontFamily: "'Plus Jakarta Sans', 'DM Sans', sans-serif",
      fontFile: 'PlusJakartaSans-ExtraBold.ttf',
      sizePct: 4.8,
      yPct: 75,
      maxWidthPct: 80,
      maxLines: 2,
      maxWordsPerCue: 5,
      uppercase: false,
      color: '#FFFFFF',
      outlineColor: '#111111',
      outlinePx: 3,
      highlightColor: '#111111',
      highlightBox: '#FFFFFF',
      emphasisColor: '#38BDF8',
      popScale: 1.08,
      shadowBlur: 6,
      glowRadius: 0,
      reveal: 'word',
    },
    titleTheme: 'frosted-dark',
    titleAccent: '#FFFFFF',
    vignette: 0.14,
    progressBarColor: '#FFFFFF',
    beatSfx: false,
    punchInZoom: 1.08,
  },
  'neon-gamer': {
    id: 'neon-gamer',
    captions: {
      preset: 'neon-gamer',
      fontFamily: "'Rubik', 'DM Sans', sans-serif",
      fontFile: 'Rubik-Black.ttf',
      sizePct: 5.8,
      yPct: 73,
      maxWidthPct: 84,
      maxLines: 2,
      maxWordsPerCue: 3,
      uppercase: true,
      color: '#FFFFFF',
      outlineColor: '#080B12',
      outlinePx: 6,
      highlightColor: '#22D3EE',
      emphasisColor: '#F43F5E',
      popScale: 1.22,
      shadowBlur: 14,
      glowRadius: 12,
      reveal: 'word',
    },
    titleTheme: 'neon-dark',
    titleAccent: '#22D3EE',
    vignette: 0.3,
    progressBarColor: '#22D3EE',
    beatSfx: true,
    punchInZoom: 1.18,
  },
  'minimal-editorial': {
    id: 'minimal-editorial',
    captions: {
      preset: 'minimal-editorial',
      fontFamily: "'Space Grotesk', 'DM Sans', sans-serif",
      fontFile: 'SpaceGrotesk-Bold.ttf',
      sizePct: 4.4,
      yPct: 77,
      maxWidthPct: 78,
      maxLines: 2,
      maxWordsPerCue: 5,
      uppercase: false,
      color: '#F5F5F4',
      outlineColor: '#0C0A09',
      outlinePx: 3,
      highlightColor: '#FBBF24',
      emphasisColor: '#FBBF24',
      popScale: 1.05,
      shadowBlur: 8,
      glowRadius: 0,
      reveal: 'all',
    },
    titleTheme: 'editorial-dark',
    titleAccent: '#FBBF24',
    vignette: 0.12,
    progressBarColor: '#FBBF24',
    beatSfx: false,
    punchInZoom: 1.06,
  },
  'punch-big': {
    id: 'punch-big',
    captions: {
      preset: 'punch-big',
      fontFamily: "'Anton', 'Impact', sans-serif",
      fontFile: 'Anton-Regular.ttf',
      sizePct: 6.4,
      yPct: 72,
      maxWidthPct: 84,
      maxLines: 1,
      maxWordsPerCue: 3,
      uppercase: true,
      color: '#FFFFFF',
      outlineColor: '#000000',
      outlinePx: 6,
      highlightColor: '#FFE047',
      emphasisColor: '#FF4D4F',
      popScale: 1.2,
      shadowBlur: 10,
      glowRadius: 4,
      reveal: 'word',
    },
    titleTheme: 'tactical-dark',
    titleAccent: '#FFE047',
    vignette: 0.22,
    progressBarColor: '#FFE047',
    beatSfx: true,
    punchInZoom: 1.16,
  },
};

export class ClipError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
  }
}

const uid = (prefix) => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;

export function mediaUrlFor(mediaId, download = false) {
  return `/api/clip/studio/media/${encodeURIComponent(mediaId)}${download ? '?download=1' : ''}`;
}

export function resolveXenoEditBin() {
  const candidates = [
    process.env.XENO_EDIT_BIN,
    '/opt/xeno-bin/xeno-edit',
    '/usr/local/bin/xeno-edit',
    '/app/bin/xeno-edit',
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

export function resolveClipFontsDir() {
  const candidates = [
    process.env.XENO_CLIP_FONTS_DIR,
    '/opt/xeno-fonts',
    '/app/fonts',
  ].filter(Boolean);
  for (const c of candidates) {
    if (existsSync(c)) return c;
  }
  return null;
}

let cachedBinaryProbe = null;
export async function probeClipCapabilities() {
  const now = Date.now();
  if (cachedBinaryProbe && now - cachedBinaryProbe.at < 60_000) {
    return cachedBinaryProbe.value;
  }
  const editBin = resolveXenoEditBin();
  let edit = { found: false, supported: false, reason: 'xeno-edit binary not installed on worker' };
  if (editBin) {
    try {
      const { stdout } = await execFileAsync(editBin, ['video-transcode', '--help'], { timeout: 8000 });
      const text = String(stdout || '');
      edit = {
        found: true,
        path: 'xeno-edit (native Rust)',
        supported: text.includes('--captions') && text.includes('--loudness'),
        features: {
          recompose: text.includes('--reframe') || text.includes('--crop'),
          captions: text.includes('--captions'),
          outro: text.includes('--outro'),
          analyzeSignals: true,
          voiceEnhance: text.includes('--voice-enhance'),
          nvenc: false,
        },
      };
    } catch (e) {
      edit = { found: true, path: 'xeno-edit', supported: false, reason: e.message };
    }
  }

  let ytDlpFound = false;
  try {
    await execFileAsync('yt-dlp', ['--version'], { timeout: 4000 });
    ytDlpFound = true;
  } catch { /* yt-dlp unavailable */ }

  const value = {
    ok: true,
    mode: 'live-cloud',
    version: 'xeno-clip cloud 1.0 (native xeno-edit)',
    mediaStreaming: true,
    edit,
    pipeline: {
      ytDlpFound,
      scribeConfigured: Boolean(process.env.ELEVENLABS_API_KEY),
      aiJudgeConfigured: xenoApiConfigured(),
      xenoPostConfigured: Boolean(process.env.XENO_POST_API_URL),
    },
  };
  cachedBinaryProbe = { at: now, value };
  return value;
}

function isPrivateIp(ip) {
  if (!ip) return true;
  if (ip === '::1' || ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
  const v4 = ip.startsWith('::ffff:') ? ip.slice(7) : ip;
  if (!net.isIPv4(v4)) return ip.includes(':');
  const [a, b] = v4.split('.').map(Number);
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  return false;
}

export async function assertSafeRemoteUrl(rawUrl) {
  let u;
  try {
    u = new URL(rawUrl);
  } catch {
    throw new ClipError('invalid_url', 'Source must be an uploaded video or a valid https:// video URL.', 400);
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') {
    throw new ClipError('invalid_url', 'Only http:// and https:// URLs are supported in cloud mode.', 400);
  }
  const host = u.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new ClipError('ssrf_blocked', 'Local and internal network URLs are not allowed.', 400);
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new ClipError('ssrf_blocked', 'Private IP addresses are not allowed.', 400);
  } else {
    try {
      const addrs = await dns.lookup(host, { all: true });
      if (!addrs.length || addrs.some((a) => isPrivateIp(a.address))) {
        throw new ClipError('ssrf_blocked', 'Hostname resolves to a private network address.', 400);
      }
    } catch (e) {
      if (e instanceof ClipError) throw e;
      throw new ClipError('dns_failed', `Could not resolve hostname ${host}.`, 400);
    }
  }
  return u.toString();
}

export function buildClipStorageKey({ userId, scopeId, mediaId, filename }) {
  const u = String(userId || '').replace(/[^A-Za-z0-9_-]/g, '');
  const s = String(scopeId || 'uploads').replace(/[^A-Za-z0-9_-]/g, '');
  const id = String(mediaId || uid('clm')).replace(/[^A-Za-z0-9_-]/g, '');
  const fn = safeFilename(filename, 'media.bin');
  if (!u || !s) throw new ClipError('invalid_storage_key', 'Invalid tenant scope for clip storage', 400);
  return `clip/${u}/${s}/${id}-${fn}`;
}

export async function putClipMedia(db, {
  ownerUserId,
  projectId = null,
  clipId = null,
  scopeId = null,
  kind,
  filename,
  mimeType,
  bytes,
  durationSec = null,
  width = null,
  height = null,
  meta = {},
  storage = artifactStorage(),
}) {
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const id = uid('clm');
  const safeName = safeFilename(filename, 'artifact.bin');
  const storageKey = buildClipStorageKey({
    userId: ownerUserId,
    scopeId: scopeId || projectId || 'uploads',
    mediaId: id,
    filename: safeName,
  });
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  await storage.put(storageKey, buf, mimeType);

  const { rows } = await db.query(
    `INSERT INTO clip_media_objects (
       id, owner_user_id, project_id, clip_id, kind, filename, mime_type,
       storage_key, byte_size, sha256, duration_sec, width, height, meta_json
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb)
     RETURNING *`,
    [
      id, ownerUserId, projectId, clipId, kind, safeName, mimeType,
      storageKey, buf.length, sha256,
      durationSec != null && Number.isFinite(Number(durationSec)) ? Number(durationSec) : null,
      width != null && Number.isFinite(Number(width)) ? Math.round(Number(width)) : null,
      height != null && Number.isFinite(Number(height)) ? Math.round(Number(height)) : null,
      JSON.stringify(meta || {}),
    ],
  );
  return rows[0];
}

export async function putClipFileFromDisk(db, {
  ownerUserId,
  projectId = null,
  clipId = null,
  scopeId = null,
  kind,
  filename,
  mimeType,
  filePath,
  durationSec = null,
  width = null,
  height = null,
  meta = {},
  storage = artifactStorage(),
}) {
  const bytes = await fs.readFile(filePath);
  return putClipMedia(db, {
    ownerUserId, projectId, clipId, scopeId, kind, filename, mimeType,
    bytes, durationSec, width, height, meta, storage,
  });
}

/**
 * Stream an incoming raw HTTP video upload into a bounded temp file, verify size & extension,
 * upload directly to private Cloudflare R2, and register a `clip_media_objects` row.
 */
export async function saveUploadedVideoStream(db, actor, req, rawFilename, { storage = artifactStorage() } = {}) {
  const safeName = safeFilename(rawFilename || 'upload.mp4', 'upload.mp4');
  const ext = path.extname(safeName).toLowerCase() || '.mp4';
  if (!ALLOWED_VIDEO_EXTS.has(ext)) {
    throw new ClipError('unsupported_media_type', `Unsupported file extension ${ext}. Allowed: mp4, mov, webm, m4v, mkv.`, 415);
  }
  const contentLen = Number(req.headers['content-length'] || 0);
  if (contentLen > MAX_UPLOAD_BYTES) {
    throw new ClipError('file_too_large', `Upload exceeds ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB limit.`, 413);
  }

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'xeno-clip-up-'));
  const tmpFile = path.join(tmpDir, safeName);
  let totalBytes = 0;
  const hash = crypto.createHash('sha256');
  try {
    await pipeline(
      req,
      async function* (chunks) {
        for await (const c of chunks) {
          const buf = Buffer.isBuffer(c) ? c : Buffer.from(c);
          totalBytes += buf.length;
          if (totalBytes > MAX_UPLOAD_BYTES) {
            throw new ClipError('file_too_large', `Upload exceeds ${Math.round(MAX_UPLOAD_BYTES / (1024 * 1024))} MB limit.`, 413);
          }
          hash.update(buf);
          yield buf;
        }
      },
      createWriteStream(tmpFile),
    );

    if (totalBytes < 1024) {
      throw new ClipError('empty_upload', 'Uploaded file is too small to be a valid video.', 400);
    }

    const bytes = await fs.readFile(tmpFile);
    const id = uid('clm');
    const storageKey = buildClipStorageKey({
      userId: actor.id,
      scopeId: 'uploads',
      mediaId: id,
      filename: safeName,
    });
    const mimeType = VIDEO_MIME[ext] || 'video/mp4';
    const sha256 = hash.digest('hex');
    await storage.put(storageKey, bytes, mimeType);

    await db.query(
      `INSERT INTO clip_media_objects (
         id, owner_user_id, project_id, clip_id, kind, filename, mime_type,
         storage_key, byte_size, sha256, meta_json
       ) VALUES ($1,$2,NULL,NULL,'source',$3,$4,$5,$6,$7,$8::jsonb)`,
      [id, actor.id, safeName, mimeType, storageKey, totalBytes, sha256, JSON.stringify({ uploadedBy: actor.id })],
    );

    return {
      mediaId: id,
      path: `r2://${id}`,
      sizeBytes: totalBytes,
      sha256,
      mediaUrl: mediaUrlFor(id),
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export function mapProjectRow(row, clips = []) {
  return {
    id: row.id,
    name: row.name,
    sourcePath: row.source_url || (row.source_media_id ? `r2://${row.source_media_id}` : ''),
    ...(row.source_prompt ? { sourcePrompt: row.source_prompt } : {}),
    ...(Array.isArray(row.source_topics_json) && row.source_topics_json.length ? { sourceTopics: row.source_topics_json } : {}),
    sourceWidth: Number(row.source_width || 1920),
    sourceHeight: Number(row.source_height || 1080),
    sourceFps: Number(row.source_fps || 30),
    sourceDurationSecs: Number(row.source_duration_secs || 0),
    sourceAudioLufs: Number(row.source_audio_lufs ?? -16.0),
    mode: row.mode === 'single' ? 'single' : 'montage',
    defaultPreset: row.default_preset || 'kinetic-pro',
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
    clipCount: clips.length,
    renderedCount: clips.filter((c) => c.status === 'rendered').length,
    sample: false,
    status: row.status === 'analyzing' || row.status === 'rendering' ? row.status : 'ready',
  };
}

export function mapClipRow(row, projectRow) {
  const filmstripIds = Array.isArray(row.filmstrip_ids_json) ? row.filmstrip_ids_json : [];
  return {
    id: row.id,
    projectId: row.project_id,
    title: row.title,
    description: row.description || '',
    hashtags: Array.isArray(row.hashtags_json) ? row.hashtags_json : [],
    status: row.status || 'draft',
    starred: Boolean(row.starred),
    durationSecs: Number(row.duration_secs || 0),
    sourceRange: [Number(row.source_start_sec || 0), Number(row.source_end_sec || 0)],
    aspect: row.aspect || '9:16',
    layout: row.layout || 'dynamic-crop',
    reframeMode: row.reframe_mode || 'track',
    reframeSpeed: row.reframe_speed || 'default',
    viral: row.viral_json || { overall: 80, hook: 80, pacing: 80, clarity: 80, payoff: 80, rationale: '' },
    captions: row.captions_json || LOOK_PRESETS['kinetic-pro'].captions,
    polish: row.polish_json || {},
    hook: row.hook_json || { enabled: false, eyebrow: '', title: '', durationSecs: 2.2, theme: 'tactical-dark', accent: '#00E5FF' },
    outro: row.outro_json || { enabled: false, eyebrow: '', headline: '', cta: '', accent: '#EF4444' },
    brand: row.brand_json || { enabled: false, logoName: null, logoDataUrl: null, position: 'top-right', opacity: 0.9 },
    words: Array.isArray(row.words_json) ? row.words_json : [],
    beats: Array.isArray(row.beats_json) ? row.beats_json : [],
    broll: Array.isArray(row.broll_json) ? row.broll_json : [],
    keyframes: Array.isArray(row.keyframes_json) ? row.keyframes_json : [],
    waveform: Array.isArray(row.waveform_json) ? row.waveform_json : [],
    ...(projectRow?.source_media_id ? { videoUrl: mediaUrlFor(projectRow.source_media_id) } : {}),
    ...(row.rendered_media_id ? { renderedVideoUrl: mediaUrlFor(row.rendered_media_id) } : {}),
    ...(filmstripIds.length ? { filmstrip: filmstripIds.map((id) => mediaUrlFor(id)) } : {}),
    ...(row.measured_lufs != null ? { measuredLufs: Number(row.measured_lufs) } : {}),
    ...(row.measured_true_peak != null ? { measuredTruePeak: Number(row.measured_true_peak) } : {}),
    ...(row.rendered_bytes != null ? { renderedBytes: Number(row.rendered_bytes) } : {}),
    ...(row.rendered_sha256 ? { renderedSha256: row.rendered_sha256 } : {}),
    ...(row.rendered_at ? { renderedAt: new Date(row.rendered_at).toISOString() } : {}),
    sample: false,
  };
}

export function mapRenderRow(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    projectName: row.project_name,
    clipId: row.clip_id,
    clipTitle: row.clip_title,
    preset: row.preset || 'kinetic-pro',
    status: row.status,
    progressPct: Number(row.progress_pct || 0),
    stage: row.stage || '',
    startedAt: new Date(row.started_at).toISOString(),
    ...(row.finished_at ? { finishedAt: new Date(row.finished_at).toISOString() } : {}),
    ...(row.wall_secs != null ? { wallSecs: Number(row.wall_secs) } : {}),
    ...(row.output_size_mb != null ? { outputSizeMb: Number(row.output_size_mb) } : {}),
    ...(row.output_media_id ? { downloadUrl: mediaUrlFor(row.output_media_id, true) } : {}),
    ...(row.measured_lufs != null ? { measuredLufs: Number(row.measured_lufs) } : {}),
    ...(row.measured_true_peak != null ? { measuredTruePeak: Number(row.measured_true_peak) } : {}),
    ...(row.fingerprint ? { fingerprint: row.fingerprint } : {}),
    ...(row.error ? { error: row.error } : {}),
    sample: false,
  };
}

export function mapJobRow(row, extras = {}) {
  return {
    id: row.id,
    kind: row.kind,
    projectId: row.project_id || 'pending',
    ...(row.clip_id ? { clipId: row.clip_id } : {}),
    status: row.state === 'canceled' ? 'failed' : row.state,
    stage: row.stage || '',
    progressPct: Number(row.progress_pct || 0),
    logs: Array.isArray(row.logs_json) ? row.logs_json : [],
    ...(row.error ? { error: row.error } : {}),
    ...extras,
  };
}

export async function getWorkspaceState(db, actor) {
  const [projRes, clipRes, renderRes, jobRes, tplRes] = await Promise.all([
    db.query(`SELECT * FROM clip_projects WHERE owner_user_id = $1 ORDER BY updated_at DESC LIMIT 50`, [actor.id]),
    db.query(`SELECT * FROM clip_items WHERE owner_user_id = $1 ORDER BY sort_order ASC, created_at ASC`, [actor.id]),
    db.query(`SELECT * FROM clip_renders WHERE owner_user_id = $1 ORDER BY created_at DESC LIMIT 60`, [actor.id]),
    db.query(`SELECT * FROM clip_jobs WHERE owner_user_id = $1 ORDER BY created_at DESC LIMIT 20`, [actor.id]),
    db.query(`SELECT * FROM clip_templates WHERE owner_user_id = $1 ORDER BY is_default DESC, updated_at DESC`, [actor.id]),
  ]);

  const projectById = new Map(projRes.rows.map((p) => [p.id, p]));
  const clipsByProject = {};
  for (const p of projRes.rows) clipsByProject[p.id] = [];
  for (const c of clipRes.rows) {
    const p = projectById.get(c.project_id);
    if (!p) continue;
    (clipsByProject[c.project_id] ||= []).push(mapClipRow(c, p));
  }

  const projects = projRes.rows.map((p) => mapProjectRow(p, clipsByProject[p.id] || []));
  const renders = renderRes.rows.map(mapRenderRow);
  const jobs = jobRes.rows.map((j) => mapJobRow(j));
  const templates = tplRes.rows.map((t) => ({
    ...(t.config_json || {}),
    id: t.id,
    name: t.name,
    description: t.description || '',
    isDefault: Boolean(t.is_default),
    updatedAt: new Date(t.updated_at).toISOString(),
  }));

  let creditBalance = null;
  try {
    const bal = await getBalanceV2(db, actor.id);
    if (bal && bal.availableMicro != null) {
      creditBalance = Number((Number(bal.availableMicro) / Number(MICRO_PER_CREDIT)).toFixed(2));
    }
  } catch { /* balance optional */ }

  return {
    state: {
      projects,
      clipsByProject,
      renders,
      templates,
      creditBalance,
    },
    jobs,
  };
}

export async function startIngestProject(db, actor, body = {}) {
  const rawSource = String(body.sourcePath || '').trim();
  if (!rawSource) {
    throw new ClipError('source_required', 'Upload a video file or paste a public https:// video URL.', 400);
  }

  let sourceMediaId = null;
  let sourceUrl = null;
  if (rawSource.startsWith('r2://')) {
    const mediaId = rawSource.slice(5).trim();
    const { rows } = await db.query(
      `SELECT id FROM clip_media_objects WHERE id = $1 AND owner_user_id = $2`,
      [mediaId, actor.id],
    );
    if (!rows.length) {
      throw new ClipError('source_not_found', 'Uploaded source video was not found in your workspace.', 404);
    }
    sourceMediaId = rows[0].id;
  } else if (/^https?:\/\//i.test(rawSource)) {
    sourceUrl = await assertSafeRemoteUrl(rawSource);
  } else {
    throw new ClipError(
      'local_path_forbidden',
      'Local filesystem paths cannot be read from the cloud. Drop/upload a video file or paste an https:// video URL.',
      400,
    );
  }

  const projectId = uid('proj');
  const jobId = uid('cjob');
  const mode = body.mode === 'single' ? 'single' : 'montage';
  const preset = LOOK_PRESETS[body.preset] ? body.preset : 'kinetic-pro';
  const name = String(body.name || '').trim().slice(0, 140) || 'Untitled Clip Project';
  const prompt = body.prompt ? String(body.prompt).trim().slice(0, 600) : null;
  const topics = Array.isArray(body.topics) ? body.topics.map((t) => String(t).slice(0, 48)).slice(0, 12) : [];
  const clipCount = Math.max(1, Math.min(8, Number(body.clipCount) || 4));
  const minSecs = Math.max(8, Math.min(120, Number(body.minSecs) || 20));
  const maxSecs = Math.max(minSecs + 5, Math.min(180, Number(body.maxSecs) || 45));
  const aspect = ['9:16', '1:1', '4:5'].includes(body.aspect) ? body.aspect : '9:16';
  const reframeMode = ['steady', 'pan', 'track'].includes(body.reframeMode) ? body.reframeMode : 'track';
  const voiceEnhance = body.voiceEnhance !== false;

  const { rows: projRows } = await db.query(
    `INSERT INTO clip_projects (
       id, owner_user_id, name, source_url, source_media_id, mode, default_preset,
       source_prompt, source_topics_json, status
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,'analyzing')
     RETURNING *`,
    [projectId, actor.id, name, sourceUrl, sourceMediaId, mode, preset, prompt, JSON.stringify(topics)],
  );

  if (sourceMediaId) {
    await db.query(`UPDATE clip_media_objects SET project_id = $1 WHERE id = $2 AND owner_user_id = $3`, [projectId, sourceMediaId, actor.id]);
  }

  const payload = {
    sourceUrl,
    sourceMediaId,
    name,
    mode,
    preset,
    aspect,
    reframeMode,
    voiceEnhance,
    clipCount,
    minSecs,
    maxSecs,
    prompt,
    topics,
  };

  const { rows: jobRows } = await db.query(
    `INSERT INTO clip_jobs (
       id, owner_user_id, project_id, kind, state, stage, progress_pct, payload_json, logs_json
     ) VALUES ($1,$2,$3,'ingest','queued','Queued for native video analysis & AI highlight discovery',5,$4::jsonb,$5::jsonb)
     RETURNING *`,
    [jobId, actor.id, projectId, JSON.stringify(payload), JSON.stringify([`Queued ingest for "${name}"`])],
  );

  wakeClipWorker();

  const project = mapProjectRow(projRows[0], []);
  return {
    jobId,
    job: mapJobRow(jobRows[0], { project }),
    project,
  };
}

export async function getJobStatus(db, actor, jobId) {
  const { rows } = await db.query(
    `SELECT * FROM clip_jobs WHERE id = $1 AND owner_user_id = $2`,
    [jobId, actor.id],
  );
  if (!rows.length) throw new ClipError('job_not_found', 'Job not found', 404);
  const job = rows[0];
  const extras = {};

  if (job.kind === 'ingest' && job.state === 'completed' && job.project_id) {
    const [pRes, cRes] = await Promise.all([
      db.query(`SELECT * FROM clip_projects WHERE id = $1 AND owner_user_id = $2`, [job.project_id, actor.id]),
      db.query(`SELECT * FROM clip_items WHERE project_id = $1 AND owner_user_id = $2 ORDER BY sort_order ASC`, [job.project_id, actor.id]),
    ]);
    if (pRes.rows.length) {
      const clips = cRes.rows.map((c) => mapClipRow(c, pRes.rows[0]));
      extras.project = mapProjectRow(pRes.rows[0], clips);
      extras.clips = clips;
    }
  } else if (job.kind === 'render' && job.render_id) {
    const rRes = await db.query(`SELECT * FROM clip_renders WHERE id = $1 AND owner_user_id = $2`, [job.render_id, actor.id]);
    if (rRes.rows.length) extras.renderJob = mapRenderRow(rRes.rows[0]);
  }

  return mapJobRow(job, extras);
}

export async function deleteProject(db, actor, projectId) {
  const { rowCount } = await db.query(
    `DELETE FROM clip_projects WHERE id = $1 AND owner_user_id = $2`,
    [projectId, actor.id],
  );
  if (!rowCount) throw new ClipError('project_not_found', 'Project not found', 404);
  return { deleted: true, projectId };
}

export async function updateClip(db, actor, projectId, clipId, patch = {}) {
  const [pRes, cRes] = await Promise.all([
    db.query(`SELECT * FROM clip_projects WHERE id = $1 AND owner_user_id = $2`, [projectId, actor.id]),
    db.query(`SELECT * FROM clip_items WHERE id = $1 AND project_id = $2 AND owner_user_id = $3`, [clipId, projectId, actor.id]),
  ]);
  if (!pRes.rows.length || !cRes.rows.length) {
    throw new ClipError('clip_not_found', 'Clip not found', 404);
  }
  const cur = cRes.rows[0];
  const nextTitle = patch.title !== undefined ? String(patch.title).slice(0, 160) : cur.title;
  const nextDesc = patch.description !== undefined ? String(patch.description).slice(0, 1000) : cur.description;
  const nextTags = Array.isArray(patch.hashtags) ? patch.hashtags.slice(0, 20) : cur.hashtags_json;
  const nextStatus = ['draft', 'approved', 'rendered', 'rejected'].includes(patch.status) ? patch.status : cur.status;
  const nextStarred = patch.starred !== undefined ? Boolean(patch.starred) : cur.starred;
  const nextDur = patch.durationSecs !== undefined && Number.isFinite(Number(patch.durationSecs)) ? Number(patch.durationSecs) : Number(cur.duration_secs);
  const nextStart = Array.isArray(patch.sourceRange) && Number.isFinite(Number(patch.sourceRange[0])) ? Number(patch.sourceRange[0]) : Number(cur.source_start_sec);
  const nextEnd = Array.isArray(patch.sourceRange) && Number.isFinite(Number(patch.sourceRange[1])) ? Number(patch.sourceRange[1]) : Number(cur.source_end_sec);
  const nextAspect = ['9:16', '1:1', '4:5'].includes(patch.aspect) ? patch.aspect : cur.aspect;
  const nextLayout = ['dynamic-crop', 'crop', 'fit', 'stack'].includes(patch.layout) ? patch.layout : cur.layout;
  const nextReframeMode = ['steady', 'pan', 'track'].includes(patch.reframeMode) ? patch.reframeMode : cur.reframe_mode;
  const nextReframeSpeed = ['slow', 'default', 'fast'].includes(patch.reframeSpeed) ? patch.reframeSpeed : cur.reframe_speed;

  const { rows } = await db.query(
    `UPDATE clip_items SET
       title = $4, description = $5, hashtags_json = $6::jsonb, status = $7, starred = $8,
       duration_secs = $9, source_start_sec = $10, source_end_sec = $11,
       aspect = $12, layout = $13, reframe_mode = $14, reframe_speed = $15,
       captions_json = $16::jsonb, polish_json = $17::jsonb, hook_json = $18::jsonb,
       outro_json = $19::jsonb, brand_json = $20::jsonb, words_json = $21::jsonb,
       beats_json = $22::jsonb, broll_json = $23::jsonb, keyframes_json = $24::jsonb,
       updated_at = now()
     WHERE id = $1 AND project_id = $2 AND owner_user_id = $3
     RETURNING *`,
    [
      clipId, projectId, actor.id,
      nextTitle, nextDesc, JSON.stringify(nextTags), nextStatus, nextStarred,
      nextDur, nextStart, nextEnd,
      nextAspect, nextLayout, nextReframeMode, nextReframeSpeed,
      JSON.stringify(patch.captions !== undefined ? patch.captions : cur.captions_json),
      JSON.stringify(patch.polish !== undefined ? patch.polish : cur.polish_json),
      JSON.stringify(patch.hook !== undefined ? patch.hook : cur.hook_json),
      JSON.stringify(patch.outro !== undefined ? patch.outro : cur.outro_json),
      JSON.stringify(patch.brand !== undefined ? patch.brand : cur.brand_json),
      JSON.stringify(patch.words !== undefined ? patch.words : cur.words_json),
      JSON.stringify(patch.beats !== undefined ? patch.beats : cur.beats_json),
      JSON.stringify(patch.broll !== undefined ? patch.broll : cur.broll_json),
      JSON.stringify(patch.keyframes !== undefined ? patch.keyframes : cur.keyframes_json),
    ],
  );
  await db.query(`UPDATE clip_projects SET updated_at = now() WHERE id = $1`, [projectId]);
  return mapClipRow(rows[0], pRes.rows[0]);
}

/**
 * Deterministic shot-bounded AutoFlip camera solver (INV-31 / INV-32):
 * Preserves userHint keyframes, respects 30% steady deadband + 8% center snap,
 * clamps pan velocity, and inserts 0-frame `cut` snaps at shot/beat boundaries.
 */
export function solveAutoFlipKeyframes({ beats = [], reframeMode = 'track', reframeSpeed = 'default', existingKeyframes = [], motionWindows = [], punchInMajorCutsOnly = true, punchInZoom = 1.12 }) {
  const userHints = (existingKeyframes || []).filter((k) => k && k.userHint);
  const enabledBeats = (beats || []).filter((b) => b && b.enabled !== false);
  const maxVel = reframeSpeed === 'slow' ? 0.2 : reframeSpeed === 'fast' ? 0.55 : 0.35;

  const solved = [];
  let prevFx = 0.5;
  let prevT = 0;

  for (let i = 0; i < enabledBeats.length; i++) {
    const b = enabledBeats[i];
    const startT = Number((b.outStart ?? 0).toFixed(2));
    const srcMid = ((b.srcStart ?? 0) + (b.srcEnd ?? 0)) / 2;

    // Sample motion centroids inside this beat window if signals exist
    const winSamples = (motionWindows || []).filter((w) => w.t >= (b.srcStart ?? 0) && w.t <= (b.srcEnd ?? 0));
    let fx = 0.5;
    let fy = 0.5;
    if (reframeMode !== 'steady' && winSamples.length > 0) {
      const xs = winSamples.map((w) => Number(w.cx ?? 0.5));
      const ys = winSamples.map((w) => Number(w.cy ?? 0.5));
      const span = Math.max(...xs) - Math.min(...xs);
      const meanX = xs.reduce((a, v) => a + v, 0) / xs.length;
      const meanY = ys.reduce((a, v) => a + v, 0) / ys.length;
      if (span < 0.30) {
        fx = Math.abs(meanX - 0.5) <= 0.08 ? 0.5 : meanX;
      } else {
        fx = meanX;
      }
      fy = Math.max(0.25, Math.min(0.75, meanY));
    } else if (reframeMode !== 'steady') {
      fx = Math.abs(0.5 - ((srcMid % 7) * 0.015)) <= 0.08 ? 0.5 : Number((0.46 + (i % 3) * 0.04).toFixed(2));
    }

    const isHardCut = i === 0 || (i > 0 && Math.abs((b.srcStart ?? 0) - (enabledBeats[i - 1].srcEnd ?? 0)) > 0.35);
    if (!isHardCut && startT > prevT) {
      const maxDelta = maxVel * (startT - prevT);
      fx = Math.max(prevFx - maxDelta, Math.min(prevFx + maxDelta, fx));
    }
    fx = Number(Math.max(0.15, Math.min(0.85, fx)).toFixed(3));
    fy = Number(Math.max(0.25, Math.min(0.75, fy)).toFixed(3));
    const zoom = punchInMajorCutsOnly && i % 2 === 1 ? Number(punchInZoom || 1.12) : 1.04;

    solved.push({
      id: `kf_auto_${i}`,
      t: startT,
      fx,
      fy,
      zoom,
      interp: isHardCut || reframeMode === 'track' ? 'cut' : 'smooth',
    });
    prevFx = fx;
    prevT = startT;
  }

  // Merge userHint keyframes with override precedence (INV-32)
  const filteredSolved = solved.filter((sk) => !userHints.some((uh) => Math.abs(uh.t - sk.t) < 0.35));
  return [...filteredSolved, ...userHints].sort((a, b) => a.t - b.t);
}

export async function solveClipReframe(db, actor, projectId, clipId, { storage = artifactStorage() } = {}) {
  const [pRes, cRes] = await Promise.all([
    db.query(`SELECT * FROM clip_projects WHERE id = $1 AND owner_user_id = $2`, [projectId, actor.id]),
    db.query(`SELECT * FROM clip_items WHERE id = $1 AND project_id = $2 AND owner_user_id = $3`, [clipId, projectId, actor.id]),
  ]);
  if (!pRes.rows.length || !cRes.rows.length) throw new ClipError('clip_not_found', 'Clip not found', 404);
  const proj = pRes.rows[0];
  const clip = cRes.rows[0];

  let motionWindows = [];
  if (proj.signals_media_id) {
    try {
      const sRow = (await db.query(`SELECT storage_key FROM clip_media_objects WHERE id = $1 AND owner_user_id = $2`, [proj.signals_media_id, actor.id])).rows[0];
      if (sRow) {
        const bytes = await storage.get(sRow.storage_key);
        if (bytes) {
          const sig = JSON.parse(bytes.toString('utf8'));
          motionWindows = Array.isArray(sig.motion) ? sig.motion : Array.isArray(sig.windows) ? sig.windows : [];
        }
      }
    } catch { /* fallback to beat kinematics */ }
  }

  const keyframes = solveAutoFlipKeyframes({
    beats: clip.beats_json || [],
    reframeMode: clip.reframe_mode || 'track',
    reframeSpeed: clip.reframe_speed || 'default',
    existingKeyframes: clip.keyframes_json || [],
    motionWindows,
    punchInMajorCutsOnly: clip.polish_json?.punchInMajorCutsOnly !== false,
    punchInZoom: clip.polish_json?.punchInZoom || 1.12,
  });

  return updateClip(db, actor, projectId, clipId, { keyframes });
}

export async function startRenderClip(db, actor, projectId, clipId) {
  const [pRes, cRes] = await Promise.all([
    db.query(`SELECT * FROM clip_projects WHERE id = $1 AND owner_user_id = $2`, [projectId, actor.id]),
    db.query(`SELECT * FROM clip_items WHERE id = $1 AND project_id = $2 AND owner_user_id = $3`, [clipId, projectId, actor.id]),
  ]);
  if (!pRes.rows.length || !cRes.rows.length) throw new ClipError('clip_not_found', 'Clip not found', 404);
  const proj = pRes.rows[0];
  const clip = cRes.rows[0];
  if (!proj.source_media_id) {
    throw new ClipError('source_missing', 'Project has no ingested source video in cloud storage yet.', 409);
  }

  const durMins = Math.max(0.25, Number(clip.duration_secs || 30) / 60);
  const estimatedCredits = Number((durMins * 0.5).toFixed(4));
  const holdMicro = Math.max(10_000, Math.round(estimatedCredits * Number(MICRO_PER_CREDIT)));
  const renderId = uid('rj');
  const jobId = uid('cjob');

  // Place atomic credit hold via Credit Ledger v2 before dispatching render (INV-36)
  let creditHoldId = null;
  const candidateHoldId = `clip:render:${renderId}`;
  try {
    const hold = await holdV2(db, actor.id, {
      holdId: candidateHoldId,
      amountMicro: holdMicro,
      surface: 'xeno_clip',
      operation: 'clip_render',
      expiresInSeconds: 900,
    });
    creditHoldId = hold?.holdId || hold?.hold_id || candidateHoldId;
  } catch (e) {
    if (e?.code === 'INSUFFICIENT_CREDITS' || e?.code === 'insufficient_credits' || e?.status === 402 || /insufficient/i.test(e?.message || '')) {
      throw new ClipError('insufficient_credits', 'Not enough XENO credits to start cloud render.', 402);
    }
    // In local unit test DBs without seeded credit accounts, record 0-hold cleanly only if not production
    if (process.env.NODE_ENV === 'production') {
      throw new ClipError('credit_hold_failed', e?.message || 'Could not reserve credits for render.', 402);
    }
  }

  const preset = clip.captions_json?.preset || proj.default_preset || 'kinetic-pro';
  const { rows: rRows } = await db.query(
    `INSERT INTO clip_renders (
       id, project_id, clip_id, owner_user_id, project_name, clip_title, preset, status, progress_pct, stage
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,'queued',5,'Queued for native xeno-edit cloud render')
     RETURNING *`,
    [renderId, projectId, clipId, actor.id, proj.name, clip.title, preset],
  );

  const { rows: jRows } = await db.query(
    `INSERT INTO clip_jobs (
       id, owner_user_id, project_id, clip_id, render_id, kind, state, stage, progress_pct,
       payload_json, logs_json, credit_hold_id, estimated_credits
     ) VALUES ($1,$2,$3,$4,$5,'render','queued','Queued for native xeno-edit cloud render',5,$6::jsonb,$7::jsonb,$8,$9)
     RETURNING *`,
    [
      jobId, actor.id, projectId, clipId, renderId,
      JSON.stringify({ projectId, clipId, renderId }),
      JSON.stringify([`Queued cloud render for "${clip.title}"`]),
      creditHoldId, estimatedCredits,
    ],
  );

  wakeClipWorker();
  const renderJob = mapRenderRow(rRows[0]);
  return {
    jobId,
    job: mapJobRow(jRows[0], { renderJob }),
    renderJob,
  };
}

export async function getClipMediaRow(db, actor, mediaId) {
  const { rows } = await db.query(
    `SELECT * FROM clip_media_objects WHERE id = $1 AND owner_user_id = $2`,
    [mediaId, actor.id],
  );
  if (!rows.length) throw new ClipError('media_not_found', 'Media artifact not found', 404);
  return rows[0];
}

export async function saveTemplate(db, actor, tpl = {}) {
  const id = tpl.id && String(tpl.id).startsWith('tpl_') ? String(tpl.id).slice(0, 64) : uid('tpl');
  const name = String(tpl.name || 'Custom Brand Kit').trim().slice(0, 100);
  const description = String(tpl.description || '').trim().slice(0, 300);
  const isDefault = Boolean(tpl.isDefault);
  if (isDefault) {
    await db.query(`UPDATE clip_templates SET is_default = false WHERE owner_user_id = $1`, [actor.id]);
  }
  const { rows } = await db.query(
    `INSERT INTO clip_templates (id, owner_user_id, name, description, is_default, config_json, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6::jsonb,now())
     ON CONFLICT (id) DO UPDATE SET
       name = EXCLUDED.name, description = EXCLUDED.description,
       is_default = EXCLUDED.is_default, config_json = EXCLUDED.config_json, updated_at = now()
     WHERE clip_templates.owner_user_id = $2
     RETURNING *`,
    [id, actor.id, name, description, isDefault, JSON.stringify(tpl)],
  );
  if (!rows.length) throw new ClipError('template_forbidden', 'Cannot modify this template', 403);
  return {
    ...(rows[0].config_json || {}),
    id: rows[0].id,
    name: rows[0].name,
    description: rows[0].description,
    isDefault: Boolean(rows[0].is_default),
    updatedAt: new Date(rows[0].updated_at).toISOString(),
  };
}

export async function setDefaultTemplate(db, actor, templateId) {
  await db.query(`UPDATE clip_templates SET is_default = (id = $2) WHERE owner_user_id = $1`, [actor.id, templateId]);
  return { ok: true };
}

export async function deleteTemplate(db, actor, templateId) {
  await db.query(`DELETE FROM clip_templates WHERE id = $1 AND owner_user_id = $2 AND is_default = false`, [templateId, actor.id]);
  return { ok: true };
}
