/**
 * XENO Creator — R2-backed Media & Stage Artifact Object Store.
 *
 * Every binary media file (audio WAV/MP3, keyframes PNG, carousel slides PNG/PDF,
 * rendered H.264/AAC MP4, thumbnails, WebVTT/SRT captions, exports) and large JSON/Markdown
 * stage output is stored in Cloudflare R2 via `artifactStorage.js` under:
 *   `creator/<workspaceId>/<runIdOrChannelId>/<stageCode>/<objectId>-<safeFilename>`
 *
 * Postgres (`creator_media_objects`) holds ONLY small indexed metadata + pointers
 * so Postgres TOAST is never bloated by media blobs.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { artifactStorage } from './artifactStorage.js';

const uid = (prefix) => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;

export function safeFilename(name, fallback = 'artifact.bin') {
  const cleaned = String(name || fallback)
    .replace(/[^A-Za-z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '.')
    .replace(/^_+|_+$/g, '')
    .slice(0, 96);
  return cleaned || fallback;
}

export function buildCreatorStorageKey({ workspaceId, scopeId, stageCode = '00', objectId, filename }) {
  const ws = String(workspaceId || '').replace(/[^A-Za-z0-9_-]/g, '');
  const sc = String(scopeId || '').replace(/[^A-Za-z0-9_-]/g, '');
  const st = String(stageCode || '00').replace(/[^A-Za-z0-9_-]/g, '') || '00';
  const id = String(objectId || uid('cmo')).replace(/[^A-Za-z0-9_-]/g, '');
  const fn = safeFilename(filename);
  if (!ws || !sc) throw new Error('Invalid workspace or scope id for creator storage key');
  return `creator/${ws}/${sc}/${st}/${id}-${fn}`;
}

export function mapMediaObject(row) {
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    runId: row.run_id || null,
    channelId: row.channel_id || null,
    stageCode: row.stage_code,
    kind: row.kind,
    filename: row.filename,
    mimeType: row.mime_type,
    storageKey: row.storage_key,
    byteSize: Number(row.byte_size || 0),
    sha256: row.sha256,
    durationSec: row.duration_sec != null ? Number(row.duration_sec) : null,
    width: row.width != null ? Number(row.width) : null,
    height: row.height != null ? Number(row.height) : null,
    meta: row.meta_json || {},
    url: `/api/creator/w/${encodeURIComponent(row.workspace_id)}/media/${encodeURIComponent(row.id)}`,
    downloadUrl: `/api/creator/w/${encodeURIComponent(row.workspace_id)}/media/${encodeURIComponent(row.id)}?download=1`,
    createdAt: new Date(row.created_at).getTime(),
  };
}

/**
 * Store bytes in R2 (or local fs fallback in dev/CI) and register the indexed metadata row in Postgres.
 */
export async function putCreatorMedia(db, {
  workspaceId,
  runId = null,
  channelId = null,
  stageCode = '00',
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
  const id = uid('cmo');
  const safeName = safeFilename(filename);
  const scopeId = runId || channelId || 'shared';
  const storageKey = buildCreatorStorageKey({ workspaceId, scopeId, stageCode, objectId: id, filename: safeName });
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

  await storage.put(storageKey, buf, mimeType);

  const { rows } = await db.query(
    `INSERT INTO creator_media_objects (
       id, workspace_id, run_id, channel_id, stage_code, kind, filename, mime_type,
       storage_key, byte_size, sha256, duration_sec, width, height, meta_json
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15::jsonb)
     RETURNING *`,
    [
      id, workspaceId, runId, channelId, String(stageCode || '00'), kind, safeName, mimeType,
      storageKey, buf.length, sha256,
      durationSec != null && Number.isFinite(Number(durationSec)) ? Number(durationSec) : null,
      width != null && Number.isFinite(Number(width)) ? Math.round(Number(width)) : null,
      height != null && Number.isFinite(Number(height)) ? Math.round(Number(height)) : null,
      JSON.stringify(meta || {}),
    ],
  );
  return mapMediaObject(rows[0]);
}

/**
 * Convenience wrapper to store a UTF-8 JSON object in R2 (never inline Postgres TOAST).
 */
export async function putCreatorJson(db, opts) {
  const bytes = Buffer.from(JSON.stringify(opts.data, null, 2), 'utf8');
  return putCreatorMedia(db, {
    ...opts,
    kind: opts.kind || 'json',
    mimeType: 'application/json; charset=utf-8',
    bytes,
  });
}

/**
 * Convenience wrapper to store a file from disk into R2.
 */
export async function putCreatorFile(db, opts) {
  const bytes = await fs.readFile(opts.filePath);
  return putCreatorMedia(db, { ...opts, bytes });
}

/**
 * Read a tenant-verified media metadata row.
 */
export async function getCreatorMediaRow(db, workspaceId, mediaId) {
  const { rows } = await db.query(
    `SELECT * FROM creator_media_objects WHERE id = $1 AND workspace_id = $2`,
    [mediaId, workspaceId],
  );
  return rows[0] || null;
}

/**
 * Read full media bytes from R2 for server-side pipeline stages or XENO Post upload.
 */
export async function readCreatorMediaBytes(db, workspaceId, mediaId, { storage = artifactStorage() } = {}) {
  const row = await getCreatorMediaRow(db, workspaceId, mediaId);
  if (!row) return null;
  const bytes = await storage.get(row.storage_key);
  if (!bytes) return null;
  return { object: mapMediaObject(row), bytes };
}

/**
 * Download an R2 media object directly to a local temp file for FFmpeg processing.
 */
export async function downloadCreatorMediaToFile(db, workspaceId, mediaId, destPath, { storage = artifactStorage() } = {}) {
  const row = await getCreatorMediaRow(db, workspaceId, mediaId);
  if (!row) return null;
  const info = await storage.getToFile(row.storage_key, destPath);
  if (!info) return null;
  return { object: mapMediaObject(row), ...info };
}

/**
 * Read and parse a JSON artifact from R2.
 */
export async function readCreatorJson(db, workspaceId, mediaId, { storage = artifactStorage() } = {}) {
  const res = await readCreatorMediaBytes(db, workspaceId, mediaId, { storage });
  if (!res) return null;
  return { object: res.object, data: JSON.parse(res.bytes.toString('utf8')) };
}

/**
 * List all R2 media objects belonging to a run (ordered chronologically).
 */
export async function listRunMediaObjects(db, workspaceId, runId) {
  const { rows } = await db.query(
    `SELECT * FROM creator_media_objects
      WHERE workspace_id = $1 AND run_id = $2
      ORDER BY stage_code ASC, created_at ASC`,
    [workspaceId, runId],
  );
  return rows.map(mapMediaObject);
}

/**
 * Build a compact fast-read `media_summary_json` object from all R2 objects of a run.
 * Stored on `creator_runs.media_summary_json` so the UI immediately renders real playable
 * `<video>`, `<audio>`, `<track>`, thumbnail, keyframes, slides, and QA report without extra queries.
 */
export async function refreshRunMediaSummary(db, workspaceId, runId) {
  const objects = await listRunMediaObjects(db, workspaceId, runId);
  const latestOf = (kind, pred = () => true) => {
    const matches = objects.filter((o) => o.kind === kind && pred(o));
    return matches.length ? matches[matches.length - 1] : null;
  };
  const video = latestOf('video', (o) => o.meta?.role === 'master') || latestOf('video');
  const audio = latestOf('audio', (o) => o.meta?.role === 'master') || latestOf('audio');
  const thumbnail = latestOf('thumbnail');
  const captionsVtt = latestOf('captions', (o) => o.filename.endsWith('.vtt')) || latestOf('captions');
  const captionsSrt = latestOf('captions', (o) => o.filename.endsWith('.srt'));
  const qaReport = latestOf('qa_report');
  const scriptObj = latestOf('script', (o) => o.filename.endsWith('.md')) || latestOf('script');
  const beatsObj = latestOf('json', (o) => o.filename === 'beats.json');
  const briefObj = latestOf('brief');
  const pdfObj = latestOf('pdf');
  const images = objects.filter((o) => o.kind === 'image');
  const slides = objects.filter((o) => o.kind === 'slide');

  const summary = {
    videoId: video?.id || null,
    videoUrl: video?.url || null,
    videoDurationSec: video?.durationSec ?? null,
    videoWidth: video?.width ?? null,
    videoHeight: video?.height ?? null,
    audioId: audio?.id || null,
    audioUrl: audio?.url || null,
    audioDurationSec: audio?.durationSec ?? null,
    audioLufs: audio?.meta?.lufs ?? null,
    waveform: Array.isArray(audio?.meta?.waveform) ? audio.meta.waveform : null,
    thumbnailId: thumbnail?.id || null,
    thumbnailUrl: thumbnail?.url || null,
    captionsVttId: captionsVtt?.id || null,
    captionsVttUrl: captionsVtt?.url || null,
    captionsSrtId: captionsSrt?.id || null,
    qaReportId: qaReport?.id || null,
    qaSummary: qaReport?.meta?.summary || null,
    scriptId: scriptObj?.id || null,
    beatsId: beatsObj?.id || null,
    briefId: briefObj?.id || null,
    pdfId: pdfObj?.id || null,
    pdfUrl: pdfObj?.url || null,
    images: images.map((img) => ({
      id: img.id,
      url: img.url,
      filename: img.filename,
      beatIndex: img.meta?.beatIndex ?? null,
      width: img.width,
      height: img.height,
    })),
    slides: slides.map((s) => ({
      id: s.id,
      url: s.url,
      filename: s.filename,
      slideIndex: s.meta?.slideIndex ?? null,
      width: s.width,
      height: s.height,
    })),
    totalObjects: objects.length,
    totalBytes: objects.reduce((acc, o) => acc + o.byteSize, 0),
  };

  await db.query(
    `UPDATE creator_runs SET media_summary_json = $2::jsonb, updated_at = now() WHERE id = $1 AND workspace_id = $3`,
    [runId, JSON.stringify(summary), workspaceId],
  );
  return summary;
}

/**
 * Stream an R2 media object to an Express response with full HTTP Range support (206 Partial Content)
 * for smooth `<video>` and `<audio>` scrubbing in the browser.
 */
export async function streamCreatorMediaResponse(req, res, row, { storage = artifactStorage() } = {}) {
  const totalSize = Number(row.byte_size || 0);
  const etag = `"${row.sha256}"`;
  res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('ETag', etag);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  const disposition = req.query.download === '1' || req.query.download === 'true' ? 'attachment' : 'inline';
  res.setHeader('Content-Disposition', `${disposition}; filename="${safeFilename(row.filename)}"`);

  if (req.headers['if-none-match'] === etag && !req.headers.range) {
    return res.status(304).end();
  }

  const rangeHeader = req.headers.range;
  if (rangeHeader && totalSize > 0) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
    if (!match) {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      return res.status(416).end();
    }
    let start = match[1] ? Number(match[1]) : 0;
    let end = match[2] ? Number(match[2]) : totalSize - 1;
    if (!match[1] && match[2]) {
      // suffix range: bytes=-500
      const suffix = Number(match[2]);
      start = Math.max(0, totalSize - suffix);
      end = totalSize - 1;
    }
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= totalSize || start > end) {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      return res.status(416).end();
    }
    end = Math.min(end, totalSize - 1);
    // Cap each single range slice to 4 MiB so streaming stays bounded in memory
    const sliceEnd = Math.min(end, start + 4 * 1024 * 1024 - 1);
    const chunk = await storage.getRange(row.storage_key, start, sliceEnd);
    if (!chunk) return res.status(404).json({ success: false, code: 'media_missing', error: 'Media object not found in storage' });
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${start + chunk.length - 1}/${totalSize}`);
    res.setHeader('Content-Length', String(chunk.length));
    return res.send(chunk);
  }

  const bytes = await storage.get(row.storage_key);
  if (!bytes) return res.status(404).json({ success: false, code: 'media_missing', error: 'Media object not found in storage' });
  res.status(200);
  res.setHeader('Content-Length', String(bytes.length));
  return res.send(bytes);
}
