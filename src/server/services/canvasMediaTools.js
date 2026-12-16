/**
 * Canvas Native Media Tools — runs XENO's own Rust `xeno-edit` binary (with ffmpeg fallback for
 * video container operations) against ReBAC-authorized XENO Library files, persisting the processed
 * result directly back into the caller's XENO Library & sovereign object store.
 *
 * Operations:
 *   Image: bg-remove-wand | bg-remove-chroma | crop-content | vectorize-svg | image-filter
 *   Video: grab-frame | extract-audio | video-to-gif
 */
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as canvases from './canvases.js';
import { revisionFor } from './storageVersions.js';
import { getAuthorizedLibraryFile, registerManagedLibraryFile } from './libraryAssets.js';
import { localLibraryPath, storeFileObject } from './storageObjects.js';
import { moveToProject } from './libraryCopies.js';

const execFileAsync = promisify(execFile);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const XENO_EDIT = process.env.XENO_EDIT_BIN || '/opt/xeno-bin/xeno-edit';

export const ALLOWED_MEDIA_OPERATIONS = new Set([
  'bg-remove-wand',
  'bg-remove-chroma',
  'crop-content',
  'vectorize-svg',
  'image-filter',
  'grab-frame',
  'extract-audio',
  'video-to-gif',
]);

function resolveUploadsDir() {
  for (const dir of [path.resolve(process.cwd(), 'src/server/uploads'), path.resolve(process.cwd(), 'uploads')]) {
    if (existsSync(dir)) return dir;
  }
  return path.resolve(process.cwd(), 'src/server/uploads');
}

const clamp = (v, min, max, fb) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fb;
};

/** Pure argument builder (exported for unit tests). Never interpolates into a shell. */
export function buildMediaToolPlan(operation, params = {}, inputPath = 'input.png', tmpDir = '/tmp/out') {
  if (!ALLOWED_MEDIA_OPERATIONS.has(operation)) {
    throw new canvases.CanvasError(`Unsupported media tool: ${String(operation).slice(0, 32)}`, 'unsupported_operation', 400);
  }
  const p = params && typeof params === 'object' ? params : {};

  if (operation === 'bg-remove-wand') {
    const outPath = path.join(tmpDir, 'cutout.png');
    const tol = Math.round(clamp(p.tolerance, 1, 180, 32));
    const feather = Math.round(clamp(p.feather, 0, 8, 1));
    return {
      bin: XENO_EDIT,
      args: ['bg-remove-wand', '--tolerance', String(tol), '--feather', String(feather), '-o', outPath, '-q', inputPath],
      outPath,
      mime: 'image/png',
      ext: '.png',
      suffix: 'cutout',
    };
  }

  if (operation === 'bg-remove-chroma') {
    const outPath = path.join(tmpDir, 'chroma.png');
    const colorRaw = String(p.color || '').trim().toLowerCase();
    const color = colorRaw === 'green' || colorRaw === 'blue' || /^#[0-9a-f]{6}$/.test(colorRaw) ? colorRaw : '';
    const sim = clamp(p.similarity, 0.05, 0.95, 0.4).toFixed(2);
    const smooth = clamp(p.smoothness, 0, 0.5, 0.1).toFixed(2);
    return {
      bin: XENO_EDIT,
      args: ['bg-remove-chroma', ...(color ? ['--color', color] : []), '--similarity', sim, '--smoothness', smooth, '-o', outPath, '-q', inputPath],
      outPath,
      mime: 'image/png',
      ext: '.png',
      suffix: 'chroma',
    };
  }

  if (operation === 'crop-content') {
    const outPath = path.join(tmpDir, 'trimmed.png');
    return {
      bin: XENO_EDIT,
      args: ['crop-content', '-o', outPath, '-q', inputPath],
      outPath,
      mime: 'image/png',
      ext: '.png',
      suffix: 'trimmed',
    };
  }

  if (operation === 'vectorize-svg') {
    const outDir = path.join(tmpDir, 'svg-out');
    return {
      bin: XENO_EDIT,
      args: ['image-filter', '-f', 'svg', '-o', outDir, '-Q', inputPath],
      outDir,
      mime: 'image/svg+xml',
      ext: '.svg',
      suffix: 'vector',
    };
  }

  if (operation === 'image-filter') {
    const fmtRaw = String(p.format || 'png').toLowerCase();
    const fmt = ['png', 'jpeg', 'webp'].includes(fmtRaw) ? fmtRaw : 'png';
    const mime = fmt === 'jpeg' ? 'image/jpeg' : fmt === 'webp' ? 'image/webp' : 'image/png';
    const ext = fmt === 'jpeg' ? '.jpg' : `.${fmt}`;
    const outDir = path.join(tmpDir, 'flt-out');
    const args = ['image-filter', '-f', fmt, '-o', outDir, '-Q'];
    const br = Math.round(clamp(p.brightness, -100, 100, 0));
    const ct = Math.round(clamp(p.contrast, -100, 100, 0));
    const sa = Math.round(clamp(p.saturation, -100, 100, 0));
    const vb = Math.round(clamp(p.vibrance, -100, 100, 0));
    const tp = Math.round(clamp(p.temperature, -100, 100, 0));
    const bl = Math.round(clamp(p.blur, 0, 20, 0));
    const sh = Math.round(clamp(p.sharpen, 0, 10, 0));
    const vg = clamp(p.vignette, 0, 2, 0);
    const px = Math.round(clamp(p.pixelate, 0, 64, 0));
    const gl = clamp(p.glitch, 0, 1, 0);
    const sc = Math.round(clamp(p.scanlines, 0, 16, 0));
    const w = Math.round(clamp(p.width, 0, 4096, 0));
    const rot = [0, 90, 180, 270].includes(Number(p.rotate)) ? Number(p.rotate) : 0;
    const flip = ['none', 'h', 'v', 'hv'].includes(String(p.flip)) ? String(p.flip) : 'none';
    if (br !== 0) args.push(`--brightness=${br}`);
    if (ct !== 0) args.push(`--contrast=${ct}`);
    if (sa !== 0) args.push(`--saturation=${sa}`);
    if (vb !== 0) args.push(`--vibrance=${vb}`);
    if (tp !== 0) args.push(`--temperature=${tp}`);
    if (bl > 0) args.push(`--blur=${bl}`);
    if (sh > 0) args.push(`--sharpen=${sh}`);
    if (vg > 0) args.push(`--vignette=${vg.toFixed(2)}`);
    if (px >= 2) args.push(`--pixelate=${px}`);
    if (gl > 0) args.push(`--glitch=${gl.toFixed(2)}`);
    if (sc >= 2) args.push(`--scanlines=${sc}`);
    if (w >= 32) args.push(`--width=${w}`);
    if (rot) args.push(`--rotate=${rot}`);
    if (flip !== 'none') args.push(`--flip=${flip}`);
    if (p.grayscale) args.push('--grayscale');
    if (p.sepia) args.push('--sepia');
    if (p.invert) args.push('--invert');
    args.push(inputPath);
    return { bin: XENO_EDIT, args, outDir, mime, ext, suffix: 'edited' };
  }

  if (operation === 'grab-frame') {
    const outPath = path.join(tmpDir, 'frame.png');
    const atSec = clamp(p.atSec, 0, 3600, 0.5).toFixed(2);
    return {
      bin: 'ffmpeg',
      args: ['-y', '-ss', atSec, '-i', inputPath, '-vframes', '1', '-f', 'image2', outPath],
      outPath,
      mime: 'image/png',
      ext: '.png',
      suffix: 'frame',
    };
  }

  if (operation === 'extract-audio') {
    const outPath = path.join(tmpDir, 'audio.mp3');
    return {
      bin: 'ffmpeg',
      args: ['-y', '-i', inputPath, '-vn', '-c:a', 'libmp3lame', '-q:a', '2', outPath],
      outPath,
      mime: 'audio/mpeg',
      ext: '.mp3',
      suffix: 'audio',
    };
  }

  // video-to-gif: try native xeno-edit video-to-gif first, with ffmpeg palettegen fallback for arbitrary containers
  const outPath = path.join(tmpDir, 'loop.gif');
  const width = Math.round(clamp(p.width, 160, 960, 540));
  const fps = Math.round(clamp(p.fps, 4, 24, 12));
  return {
    bin: XENO_EDIT,
    args: ['video-to-gif', '-w', String(width), '--fps', String(fps), '-q', inputPath, outPath],
    fallbackBin: 'ffmpeg',
    fallbackArgs: [
      '-y', '-t', '12', '-i', inputPath,
      '-vf', `fps=${fps},scale=${width}:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=192[p];[s1][p]paletteuse=dither=bayer`,
      '-loop', '0', outPath,
    ],
    outPath,
    mime: 'image/gif',
    ext: '.gif',
    suffix: 'gif',
  };
}

export async function processCanvasMedia(db, me, canvasId, { fileId, operation, params = {} } = {}) {
  const cv = await canvases.getCanvas(db, me, canvasId);
  if (!cv.can?.edit) throw new canvases.CanvasError('Only canvas editors can process media', 'forbidden', 403);
  const fid = String(fileId || '').replace(/^(file|asset):/i, '').toLowerCase();
  if (!UUID.test(fid)) throw new canvases.CanvasError('Valid source file id required', 'invalid_file', 400);

  const rev = await revisionFor(db, fid);
  const srcFile = await getAuthorizedLibraryFile(db, { type: 'user', id: me.id }, rev);
  if (!srcFile) throw new canvases.CanvasError('Source media not found or not shared with you', 'file_not_found', 404);
  if (srcFile.ingestion_safe === false) throw new canvases.CanvasError('Source media is still clearing security scan; try again in a moment', 'asset_quarantined', 423);
  const disk = await localLibraryPath(db, srcFile);
  if (!disk) throw new canvases.CanvasError('Source media bytes are unavailable', 'file_unavailable', 404);

  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'xeno-cv-tool-'));
  try {
    const plan = buildMediaToolPlan(operation, params, disk, tmpDir);
    if (plan.outDir) await fs.mkdir(plan.outDir, { recursive: true });

    let toolUsed = path.basename(plan.bin);
    try {
      await execFileAsync(plan.bin, plan.args, { timeout: 90_000, maxBuffer: 8 * 1024 * 1024 });
    } catch (primaryErr) {
      if (plan.fallbackBin) {
        toolUsed = path.basename(plan.fallbackBin);
        await execFileAsync(plan.fallbackBin, plan.fallbackArgs, { timeout: 90_000, maxBuffer: 8 * 1024 * 1024 });
      } else {
        const stderr = String(primaryErr?.stderr || primaryErr?.message || '').slice(-300);
        throw new canvases.CanvasError(
          operation === 'extract-audio' && /does not contain any stream|Output file #0 does not contain/i.test(stderr)
            ? 'This video has no audio track to extract'
            : `Media tool failed (${operation}): ${stderr || 'check input format'}`,
          'media_tool_failed',
          422
        );
      }
    }

    let producedPath = plan.outPath;
    if (plan.outDir) {
      const files = await fs.readdir(plan.outDir);
      if (!files.length) throw new canvases.CanvasError('Media tool produced no output file', 'media_tool_empty', 500);
      producedPath = path.join(plan.outDir, files[0]);
    }
    const stat = await fs.stat(producedPath).catch(() => null);
    if (!stat || stat.size < 16) throw new canvases.CanvasError('Media tool produced an empty output', 'media_tool_empty', 500);

    const uploadsDir = resolveUploadsDir();
    await fs.mkdir(uploadsDir, { recursive: true });
    const baseStem = String(srcFile.original_name || srcFile.name || 'asset').replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._ -]+/g, '').trim().slice(0, 56) || 'asset';
    const outName = `${baseStem}-${plan.suffix}${plan.ext}`;
    const storedName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${plan.suffix}${plan.ext}`;
    const finalPath = path.join(uploadsDir, storedName);
    await fs.copyFile(producedPath, finalPath);

    const stored = await registerManagedLibraryFile(db, {
      userId: me.id,
      enforceAllowance: true,
      filename: storedName,
      originalName: outName,
      mimeType: plan.mime,
      fileSize: stat.size,
      storagePath: finalPath,
      metadata: { source: 'canvas-media-tool', operation, tool: toolUsed, canvasId },
      area: cv.area || null,
    });
    await storeFileObject(db, { id: stored.id, storage_path: finalPath, content_sha256: stored.content_sha256 }).catch((e) => console.warn('[canvas-media-tool] object store sync deferred:', e.message));

    if (cv.project?.id) {
      await moveToProject(db, me.id, 'file', stored.id, cv.project.id).catch(() => {});
    }

    const outFileId = String(stored.file_id || stored.id).toLowerCase();
    const outVerId = String(stored.id).toLowerCase();
    return {
      operation,
      tool: toolUsed,
      file: {
        id: outVerId,
        fileId: outFileId,
        versionId: outVerId,
        name: outName,
        type: plan.mime,
        bytes: stat.size,
        contentUrl: `/api/library/assets/${outVerId}/content`,
        downloadUrl: `/api/library/assets/${outVerId}/content?download=1`,
      },
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
