/**
 * Canvas Timeline MP4 Export — renders a Canvas Timeline node (video/image clips, trims, speed,
 * text overlays, and optional music) into a real H.264 MP4 using ffmpeg + native xeno-edit mp4-faststart,
 * then registers it into the caller's XENO Library (and project folder when on a project canvas).
 *
 * Security: every source clip and music track is resolved strictly by Library UUID through
 * `getAuthorizedLibraryFile` + `localLibraryPath` (never trusting any client path, enforcing ReBAC
 * and malware scan clearance).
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

const DIMENSIONS = {
  '16:9': [1280, 720],
  '9:16': [720, 1280],
  '1:1': [1080, 1080],
  '4:3': [960, 720],
  '3:4': [720, 960],
};

function resolveUploadsDir() {
  const candidates = [
    path.resolve(process.cwd(), 'src/server/uploads'),
    path.resolve(process.cwd(), 'uploads'),
  ];
  for (const dir of candidates) {
    if (existsSync(dir)) return dir;
  }
  return candidates[0];
}

function escapeDrawtext(value) {
  return String(value || '')
    .replace(/\\/g, '\\\\')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'")
    .replace(/%/g, '\\%')
    .replace(/\r?\n/g, ' ');
}

function pickFontFile() {
  const dirs = [process.env.XENO_CLIP_FONTS_DIR || '/opt/xeno-fonts', '/usr/share/fonts'];
  const preferred = ['PlusJakartaSans-ExtraBold.ttf', 'Inter-SemiBold.ttf', 'Montserrat-Black.ttf', 'DejaVuSans-Bold.ttf', 'DejaVuSans.ttf'];
  for (const d of dirs) {
    for (const f of preferred) {
      const p = path.join(d, f);
      if (existsSync(p)) return p;
    }
  }
  return null;
}

async function probeHasAudio(filePath) {
  try {
    const { stdout } = await execFileAsync('ffprobe', [
      '-v', 'error', '-select_streams', 'a',
      '-show_entries', 'stream=codec_type', '-of', 'csv=p=0',
      filePath,
    ], { timeout: 15000 });
    return stdout.trim().length > 0;
  } catch {
    return false;
  }
}

function buildAtempoChain(speed) {
  const parts = [];
  let s = Math.max(0.25, Math.min(4, Number(speed) || 1));
  while (s > 2.0) { parts.push('atempo=2.0'); s /= 2.0; }
  while (s < 0.5) { parts.push('atempo=0.5'); s /= 0.5; }
  parts.push(`atempo=${s.toFixed(3)}`);
  return parts.join(',');
}

export async function exportCanvasTimeline(db, me, canvasId, { nodeId = null, timeline: supplied = null, name: customName = null } = {}) {
  const cv = await canvases.getCanvas(db, me, canvasId);
  let rawTimeline = supplied;
  if (!rawTimeline && nodeId) {
    const node = cv.content.nodes.find((n) => n.id === String(nodeId) && n.type === 'timeline');
    if (!node) throw new canvases.CanvasError('Timeline node not found on this canvas', 'timeline_not_found', 404);
    rawTimeline = node.timeline;
  }
  const tl = canvases.cleanTimeline(rawTimeline);
  if (!tl.clips.length) throw new canvases.CanvasError('Add at least one clip to the timeline before exporting', 'empty_timeline', 400);

  const [width, height] = DIMENSIONS[tl.ratio] || DIMENSIONS['16:9'];
  const fps = tl.fps || 30;
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'xeno-cv-tl-'));

  try {
    // 1) Authorize and resolve every clip file + music file
    const resolveAsset = async (fileId) => {
      const rev = await revisionFor(db, fileId);
      const file = await getAuthorizedLibraryFile(db, { type: 'user', id: me.id }, rev);
      if (!file) throw new canvases.CanvasError('One of the clips is missing or not shared with you', 'clip_not_found', 404);
      if (file.ingestion_safe === false) throw new canvases.CanvasError('A clip is still being security checked; try again in a moment', 'asset_quarantined', 423);
      const disk = await localLibraryPath(db, file);
      if (!disk) throw new canvases.CanvasError('Clip file bytes are unavailable', 'clip_unavailable', 404);
      return { file, disk };
    };

    const resolvedClips = [];
    for (const c of tl.clips.slice(0, 32)) {
      const a = await resolveAsset(c.fileId);
      const isImage = /^image\//.test(String(a.file.mime_type || '')) || c.kind === 'image';
      const hasAudio = isImage ? false : await probeHasAudio(a.disk);
      resolvedClips.push({ clip: c, ...a, isImage, hasAudio });
    }
    const resolvedMusic = [];
    for (const m of tl.music.filter((x) => !x.muted).slice(0, 4)) {
      const a = await resolveAsset(m.fileId);
      resolvedMusic.push({ track: m, ...a });
    }

    // 2) Render each normalized segment to a uniform TS/MP4 segment so arbitrary mixed images/videos/codecs concat deterministically
    const segPaths = [];
    let totalDuration = 0;
    for (let i = 0; i < resolvedClips.length; i += 1) {
      const item = resolvedClips[i];
      const c = item.clip;
      const trimIn = Math.max(0, c.trimIn || 0);
      const rawLen = Math.max(0.25, (c.trimOut > trimIn ? c.trimOut - trimIn : c.duration) || 5);
      const speed = Math.max(0.25, Math.min(4, c.speed || 1));
      const outDur = Math.max(0.25, Math.round((rawLen / speed) * 1000) / 1000);
      totalDuration += outDur;
      const segOut = path.join(tmpDir, `seg-${String(i).padStart(3, '0')}.mp4`);
      const scaleFilter = `scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:color=black,setsar=1,fps=${fps},format=yuv420p`;

      const args = ['-y', '-hide_banner', '-loglevel', 'error'];
      if (item.isImage) {
        args.push(
          '-loop', '1', '-t', String(outDur), '-i', item.disk,
          '-f', 'lavfi', '-t', String(outDur), '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
          '-vf', scaleFilter,
          '-map', '0:v:0', '-map', '1:a:0',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
          '-shortest', segOut,
        );
      } else if (item.hasAudio && !c.muted) {
        const vol = Math.max(0, Math.min(2, c.volume ?? 1));
        args.push(
          '-ss', String(trimIn), '-t', String(rawLen), '-i', item.disk,
          '-vf', `${scaleFilter},setpts=PTS/${speed.toFixed(3)}`,
          '-af', `${buildAtempoChain(speed)},volume=${vol.toFixed(2)},aresample=48000`,
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
          segOut,
        );
      } else {
        args.push(
          '-ss', String(trimIn), '-t', String(rawLen), '-i', item.disk,
          '-f', 'lavfi', '-t', String(outDur), '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
          '-vf', `${scaleFilter},setpts=PTS/${speed.toFixed(3)}`,
          '-map', '0:v:0', '-map', '1:a:0',
          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p',
          '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-ac', '2',
          '-shortest', segOut,
        );
      }
      await execFileAsync('ffmpeg', args, { timeout: 120000 });
      segPaths.push(segOut);
    }

    // 3) Concatenate segments
    const concatList = path.join(tmpDir, 'concat.txt');
    await fs.writeFile(concatList, segPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    const joinedPath = path.join(tmpDir, 'joined.mp4');
    await execFileAsync('ffmpeg', [
      '-y', '-hide_banner', '-loglevel', 'error',
      '-f', 'concat', '-safe', '0', '-i', concatList,
      '-c', 'copy', joinedPath,
    ], { timeout: 120000 });

    // 4) Apply timed text overlays and/or background music mix when present
    let finalTmp = joinedPath;
    if (tl.texts.length || resolvedMusic.length) {
      const composedPath = path.join(tmpDir, 'composed.mp4');
      const args = ['-y', '-hide_banner', '-loglevel', 'error', '-i', joinedPath];
      for (const m of resolvedMusic) args.push('-i', m.disk);

      const fontFile = pickFontFile();
      const vFilters = [];
      for (const tx of tl.texts) {
        const start = Math.max(0, tx.start);
        const end = start + Math.max(0.2, tx.duration);
        const fontSize = Math.max(14, Math.min(120, Math.round(tx.size * (height / 720))));
        const xExpr = `(w*${(tx.x / 100).toFixed(3)})-(text_w/2)`;
        const yExpr = `(h*${(tx.y / 100).toFixed(3)})-(text_h/2)`;
        const fontArg = fontFile ? `fontfile='${fontFile.replace(/:/g, '\\:')}':` : '';
        vFilters.push(`drawtext=${fontArg}text='${escapeDrawtext(tx.text)}':fontsize=${fontSize}:fontcolor=${tx.color}:borderw=2:bordercolor=0x000000@0.75:x=${xExpr}:y=${yExpr}:enable='between(t,${start.toFixed(2)},${end.toFixed(2)})'`);
      }

      const fc = [];
      let vMap = '0:v';
      if (vFilters.length) {
        fc.push(`[0:v]${vFilters.join(',')}[vout]`);
        vMap = '[vout]';
      }
      let aMap = '0:a';
      if (resolvedMusic.length) {
        const mixInputs = ['[0:a]'];
        resolvedMusic.forEach((m, idx) => {
          const delayMs = Math.round(Math.max(0, m.track.start || 0) * 1000);
          const vol = Math.max(0, Math.min(2, m.track.volume ?? 0.7));
          fc.push(`[${idx + 1}:a]atrim=0:${Math.max(0.5, m.track.duration || totalDuration).toFixed(2)},adelay=${delayMs}|${delayMs},volume=${vol.toFixed(2)},aresample=48000[ma${idx}]`);
          mixInputs.push(`[ma${idx}]`);
        });
        fc.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:dropout_transition=2[aout]`);
        aMap = '[aout]';
      }

      if (fc.length) args.push('-filter_complex', fc.join(';'));
      args.push(
        '-map', vMap, '-map', aMap,
        '-c:v', vFilters.length ? 'libx264' : 'copy',
        ...(vFilters.length ? ['-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p'] : []),
        '-c:a', resolvedMusic.length ? 'aac' : 'copy',
        ...(resolvedMusic.length ? ['-b:a', '160k', '-ar', '48000', '-ac', '2'] : []),
        '-shortest', composedPath,
      );
      await execFileAsync('ffmpeg', args, { timeout: 180000 });
      finalTmp = composedPath;
    }

    // 5) Faststart atom placement with native XENO xeno-edit (fallback to ffmpeg faststart)
    const fastPath = path.join(tmpDir, 'export-faststart.mp4');
    const xenoEditBin = process.env.XENO_EDIT_BIN || '/opt/xeno-bin/xeno-edit';
    if (existsSync(xenoEditBin)) {
      try {
        await execFileAsync(xenoEditBin, ['mp4-faststart', finalTmp, fastPath], { timeout: 30000 });
        if (existsSync(fastPath)) finalTmp = fastPath;
      } catch {
        // fall back cleanly to ffmpeg faststart below
      }
    }
    if (finalTmp !== fastPath) {
      await execFileAsync('ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', finalTmp, '-c', 'copy', '-movflags', '+faststart', fastPath], { timeout: 30000 });
      finalTmp = fastPath;
    }

    // 6) Move into managed uploads dir & register in XENO Library + Sovereign Object Store
    const uploadsDir = resolveUploadsDir();
    await fs.mkdir(uploadsDir, { recursive: true });
    const safeBase = String(customName || tl.label || 'Canvas Timeline').replace(/[^\w .-]+/g, '_').trim().slice(0, 80) || 'Canvas_Timeline';
    const originalName = `${safeBase}.mp4`;
    const diskName = `canvas-tl-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.mp4`;
    const destPath = path.join(uploadsDir, diskName);
    await fs.copyFile(finalTmp, destPath);
    const stat = await fs.stat(destPath);

    const stored = await registerManagedLibraryFile(db, {
      userId: me.id,
      enforceAllowance: true,
      filename: diskName,
      originalName,
      mimeType: 'video/mp4',
      fileSize: stat.size,
      storagePath: destPath,
      metadata: { source: 'canvas-timeline-export', canvasId, nodeId, clips: tl.clips.length, duration: Math.round(totalDuration * 100) / 100 },
      area: cv.area || null,
    });
    await storeFileObject(db, { id: stored.id, storage_path: destPath, content_sha256: stored.content_sha256 }).catch((e) => console.warn('[canvas-timeline] object store sync deferred:', e.message));
    if (cv.project?.id) {
      await moveToProject(db, me.id, 'file', stored.id, cv.project.id).catch(() => {});
    }

    const fileId = String(stored.file_id || stored.id).toLowerCase();
    const versionId = String(stored.id).toLowerCase();
    // Dev › Automate & Overview SSE: notify workflows listening for canvas.exported (fail-safe, non-blocking)
    try {
      const wf = await import('./xenoWorkflow.js');
      await wf.onCanvasExported(db, {
        canvas: { id: canvasId, name: cv.title || cv.name || null, project: cv.project || null },
        file: { id: versionId, name: originalName, bytes: stat.size },
        workspaceId: cv.workspaceId || null,
        userId: me.id,
      });
    } catch {}
    try { (await import('./commandCenter.js')).emitWorkspaceEvent(me.id, { type: 'command_center_dirty', source: 'canvas_exported', ref: versionId }); } catch {}
    return {
      file: {
        id: versionId,
        fileId,
        versionId,
        name: originalName,
        type: 'video/mp4',
        bytes: stat.size,
        duration: Math.round(totalDuration * 100) / 100,
        contentUrl: `/api/library/assets/${versionId}/content`,
        downloadUrl: `/api/library/assets/${versionId}/content?download=1`,
      },
    };
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}
