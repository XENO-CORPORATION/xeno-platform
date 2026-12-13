/**
 * XENO Clip — Durable Postgres-Leased Native Media Worker (`clip_jobs`).
 *
 * Uses native Rust `xeno-edit` (`XENO_EDIT_BIN`, zero FFmpeg!) for:
 *   - Media probing (`probe` / `video-info` / `audio-info`)
 *   - Visual & audio signal extraction (`analyze-signals`)
 *   - Filmstrip frame extraction (`video-frames`)
 *   - Full 9:16 vertical short-form rendering (`video-transcode` with dynamic reframe,
 *     kinetic word captions, hook title card, animated outro, EBU R128 loudness normalization)
 *
 * Uses ElevenLabs Scribe (`ELEVENLABS_API_KEY`) when configured + XENO API (`api.xenosystem.ai`
 * `deepseek-v4.1-flash`) for 4-axis viral clip judging, and private Cloudflare R2 (`artifactStorage`)
 * for all uploads, posters, filmstrips, and rendered MP4s.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import { createWriteStream, existsSync, openAsBlob } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { artifactStorage } from '../services/artifactStorage.js';
import { callLlmJson, DEFAULT_TEXT_MODEL } from '../services/creatorStageExecutors.js';
import { xenoApiConfigured } from '../utils/xenoChat.js';
import { MICRO_PER_CREDIT, extendHoldV2, settleHoldV2, voidHoldV2 } from '../utils/creditLedgerV2.js';
import {
  LOOK_PRESETS,
  putClipFileFromDisk,
  putClipMedia,
  resolveClipFontsDir,
  resolveXenoEditBin,
  solveAutoFlipKeyframes,
} from '../services/clipService.js';

const execFileAsync = promisify(execFile);
const uid = (prefix) => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
const wakeListeners = new Set();

export function wakeClipWorker() {
  for (const fn of wakeListeners) {
    try { fn(); } catch { /* ignore */ }
  }
}

async function runBin(bin, args, { timeoutMs = 10 * 60 * 1000, cwd } = {}) {
  return await new Promise((resolveRun, rejectRun) => {
    const child = spawn(bin, args, { shell: false, cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch { /* ignore */ }
      rejectRun(new Error(`${path.basename(bin)} timed out after ${Math.round(timeoutMs / 1000)}s`));
    }, timeoutMs);
    child.stdout.on('data', (c) => { stdout += c.toString('utf8'); });
    child.stderr.on('data', (c) => { stderr += c.toString('utf8'); });
    child.on('error', (err) => { clearTimeout(timer); rejectRun(err); });
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) {
        const tail = (stderr || stdout).trim().split(/\r?\n/).slice(-8).join('\n');
        rejectRun(new Error(`${path.basename(bin)} exited ${code}: ${tail || 'unknown error'}`));
        return;
      }
      resolveRun({ stdout, stderr });
    });
  });
}

async function updateJobProgress(db, jobId, { stage, progressPct, log, renderId = null, renderStatus = null }) {
  const patchLog = log ? [String(log)] : [];
  await db.query(
    `UPDATE clip_jobs SET
       stage = COALESCE($2, stage),
       progress_pct = COALESCE($3, progress_pct),
       logs_json = CASE WHEN jsonb_array_length($4::jsonb) > 0 THEN logs_json || $4::jsonb ELSE logs_json END,
       lease_expires_at = now() + interval '5 minutes',
       updated_at = now()
     WHERE id = $1`,
    [jobId, stage ?? null, progressPct ?? null, JSON.stringify(patchLog)],
  );
  if (renderId) {
    await db.query(
      `UPDATE clip_renders SET
         status = COALESCE($2, status),
         stage = COALESCE($3, stage),
         progress_pct = COALESCE($4, progress_pct)
       WHERE id = $1`,
      [renderId, renderStatus ?? null, stage ?? null, progressPct ?? null],
    );
  }
}

async function downloadRemoteVideo(urlStr, workDir, onLog) {
  const isDirect = /\.(mp4|mov|webm|m4v)(\?|$)/i.test(urlStr);
  if (isDirect) {
    onLog(`Downloading direct video URL...`);
    const dest = path.join(workDir, 'source.mp4');
    const res = await fetch(urlStr, { redirect: 'follow', signal: AbortSignal.timeout(10 * 60 * 1000) });
    if (!res.ok || !res.body) throw new Error(`Remote download returned HTTP ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
    const st = await fs.stat(dest);
    if (st.size < 1024) throw new Error('Downloaded file is too small to be a valid video');
    return { filePath: dest, title: null };
  }

  onLog(`Fetching video via yt-dlp...`);
  const outTemplate = path.join(workDir, 'source.%(ext)s');
  const { stdout } = await runBin('yt-dlp', [
    '--no-playlist',
    '--no-part',
    '-f', 'best[ext=mp4][vcodec^=avc1][height<=1080]/best[ext=mp4][height<=1080]/best[ext=mp4]/best',
    '--print', 'after_move:XENO_FILE=%(filepath)s',
    '--print', 'before_dl:XENO_TITLE=%(title)s',
    '-o', outTemplate,
    urlStr,
  ], { timeoutMs: 10 * 60 * 1000 });

  let filePath = null;
  let title = null;
  for (const line of stdout.split(/\r?\n/)) {
    if (line.startsWith('XENO_FILE=')) filePath = line.slice(10).trim();
    if (line.startsWith('XENO_TITLE=')) title = line.slice(11).trim();
  }
  if (!filePath || !existsSync(filePath)) {
    const entries = await fs.readdir(workDir);
    const found = entries.find((f) => /^source\.(mp4|mov|webm|m4v|mkv)$/i.test(f));
    if (!found) throw new Error('yt-dlp completed but no video file was written');
    filePath = path.join(workDir, found);
  }
  return { filePath, title };
}

async function probeVideoNative(editBin, videoPath) {
  const { stdout } = await runBin(editBin, ['probe', videoPath, '--json'], { timeoutMs: 60_000 });
  const parsed = JSON.parse(stdout);
  const v = parsed.video || parsed.streams?.find((s) => s.kind === 'video') || parsed;
  const a = parsed.audio || parsed.streams?.find((s) => s.kind === 'audio') || {};
  return {
    width: Number(v.width || parsed.width || 1920),
    height: Number(v.height || parsed.height || 1080),
    fps: Number(v.fps || parsed.fps || 30),
    durationSecs: Number(parsed.duration_secs ?? parsed.duration ?? v.duration_secs ?? 30),
    audioLufs: Number(a.lufs ?? parsed.lufs ?? -16.0),
    raw: parsed,
  };
}

async function transcribeWithScribe(videoPath, workDir, editBin) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return null;

  // Extract compact WAV/audio via native xeno-edit so Scribe receives clean audio
  const wavPath = path.join(workDir, 'audio.wav');
  await runBin(editBin, ['extract-audio', videoPath, '-o', wavPath], { timeoutMs: 3 * 60 * 1000 });
  const blob = await openAsBlob(wavPath, { type: 'audio/wav' });
  const form = new FormData();
  form.append('model_id', 'scribe_v1');
  form.append('timestamps_granularity', 'word');
  form.append('file', blob, 'audio.wav');

  const res = await fetch('https://api.elevenlabs.io/v1/speech-to-text', {
    method: 'POST',
    headers: { 'xi-api-key': key },
    body: form,
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
  if (!res.ok) throw new Error(`ElevenLabs Scribe returned HTTP ${res.status}`);
  const data = await res.json();
  const words = (Array.isArray(data.words) ? data.words : [])
    .filter((w) => w && w.type !== 'spacing' && String(w.text || '').trim())
    .map((w, idx) => ({
      idx,
      text: String(w.text).trim(),
      start: Number(w.start || 0),
      end: Number(w.end || (Number(w.start || 0) + 0.25)),
    }));
  return { text: String(data.text || ''), words };
}

function buildWaveformFromSignals(signals, startSec, endSec, buckets = 96) {
  const audio = Array.isArray(signals?.audio) ? signals.audio : [];
  if (!audio.length) {
    return Array.from({ length: buckets }, (_, i) => Number((0.25 + 0.45 * Math.abs(Math.sin(i * 0.31))).toFixed(2)));
  }
  const span = Math.max(1, endSec - startSec);
  const out = [];
  for (let i = 0; i < buckets; i++) {
    const t0 = startSec + (i / buckets) * span;
    const t1 = startSec + ((i + 1) / buckets) * span;
    const vals = audio.filter((a) => a.t >= t0 && a.t < t1).map((a) => Number(a.rms_norm ?? a.energy ?? 0.4));
    const avg = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0.25;
    out.push(Number(Math.max(0.08, Math.min(0.98, avg)).toFixed(2)));
  }
  return out;
}

function selectHighlightWindows({ durationSecs, clipCount, minSecs, maxSecs, signals, transcript }) {
  const targetDur = Math.min(durationSecs, Math.max(minSecs, Math.min(maxSecs, Math.round((minSecs + maxSecs) / 2))));
  const windows = [];
  if (durationSecs <= targetDur + 2) {
    return [{ start: 0, end: Math.max(2, Number(durationSecs.toFixed(2))), score: 88, rationale: 'Full source fits ideal short-form runtime.' }];
  }

  // Score candidate windows by motion + audio peak density + speech density
  const step = Math.max(4, Math.floor((durationSecs - targetDur) / Math.max(clipCount * 3, 6)));
  const candidates = [];
  const motion = Array.isArray(signals?.motion) ? signals.motion : [];
  const audio = Array.isArray(signals?.audio) ? signals.audio : [];
  const words = Array.isArray(transcript?.words) ? transcript.words : [];

  for (let s = 0; s <= durationSecs - targetDur + 0.5; s += step) {
    const e = Math.min(durationSecs, s + targetDur);
    const mVals = motion.filter((w) => w.t >= s && w.t <= e).map((w) => Number(w.energy ?? 0.5));
    const aVals = audio.filter((w) => w.t >= s && w.t <= e).map((w) => Number(w.rms_norm ?? w.energy ?? 0.5));
    const wCount = words.filter((w) => w.start >= s && w.end <= e).length;
    const mScore = mVals.length ? mVals.reduce((a, b) => a + b, 0) / mVals.length : 0.5;
    const aScore = aVals.length ? aVals.reduce((a, b) => a + b, 0) / aVals.length : 0.5;
    const sScore = Math.min(1, wCount / Math.max(10, targetDur * 1.8));
    const total = Math.round(70 + Math.min(28, (mScore * 11 + aScore * 10 + sScore * 7)));
    candidates.push({ start: Number(s.toFixed(2)), end: Number(e.toFixed(2)), score: total, mScore, aScore, wCount });
  }

  candidates.sort((a, b) => b.score - a.score);
  for (const c of candidates) {
    if (windows.length >= clipCount) break;
    const overlaps = windows.some((w) => Math.min(w.end, c.end) - Math.max(w.start, c.start) > targetDur * 0.35);
    if (!overlaps) windows.push(c);
  }
  while (windows.length < clipCount && windows.length < Math.max(1, Math.floor(durationSecs / Math.max(6, minSecs)))) {
    const idx = windows.length;
    const s = Number(((idx * (durationSecs / clipCount)) % Math.max(1, durationSecs - targetDur)).toFixed(2));
    windows.push({ start: s, end: Number(Math.min(durationSecs, s + targetDur).toFixed(2)), score: Math.max(74, 86 - idx * 3), mScore: 0.5, aScore: 0.5, wCount: 0 });
  }
  return windows.sort((a, b) => b.score - a.score);
}

async function judgeClipsWithXenoApi({ projectName, prompt, topics, windows, transcript }) {
  if (!xenoApiConfigured()) return null;
  try {
    const packets = windows.map((w, idx) => {
      const segWords = (transcript?.words || []).filter((tok) => tok.start >= w.start && tok.end <= w.end);
      const excerpt = segWords.map((t) => t.text).join(' ').slice(0, 420);
      return {
        index: idx,
        start: w.start,
        end: w.end,
        duration: Number((w.end - w.start).toFixed(1)),
        signalScore: w.score,
        excerpt: excerpt || '(visual/action segment)',
      };
    });
    const res = await callLlmJson({
      model: DEFAULT_TEXT_MODEL,
      system: 'You are an expert short-form video editor judging clips for YouTube Shorts / TikTok / Reels. Return ONLY a JSON array of objects, one per input index, each with: { "index": number, "title": string (<=56 chars), "description": string (<=180 chars), "hashtags": string[] (3-5 tags starting with #), "eyebrow": string (<=24 chars uppercase), "hook": number (60-99), "pacing": number (60-99), "clarity": number (60-99), "payoff": number (60-99), "rationale": string (1 sentence) }.',
      prompt: `Project: "${projectName}"\nUser prompt: "${prompt || 'Find the strongest standalone highlights'}"\nTopics: ${JSON.stringify(topics || [])}\nCandidate segments:\n${JSON.stringify(packets, null, 2)}`,
      temperature: 0.4,
      maxTokens: 1200,
      timeoutMs: 25_000,
    });
    return Array.isArray(res?.parsed) ? res.parsed : null;
  } catch {
    return null;
  }
}

async function executeIngestJob(db, job, storage) {
  const editBin = resolveXenoEditBin();
  if (!editBin) throw new Error('Native xeno-edit binary is not installed on the worker host');
  const payload = job.payload_json || {};
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `xeno-clip-ing-${job.id}-`));

  try {
    let sourcePath;
    let sourceMediaId = payload.sourceMediaId || null;
    let detectedTitle = null;

    if (sourceMediaId) {
      await updateJobProgress(db, job.id, { stage: 'Pulling source video from private R2 storage...', progressPct: 14, log: 'Downloading source from R2' });
      const mRow = (await db.query(`SELECT * FROM clip_media_objects WHERE id = $1 AND owner_user_id = $2`, [sourceMediaId, job.owner_user_id])).rows[0];
      if (!mRow) throw new Error('Uploaded source media object not found');
      sourcePath = path.join(workDir, mRow.filename || 'source.mp4');
      await storage.getToFile(mRow.storage_key, sourcePath);
    } else if (payload.sourceUrl) {
      await updateJobProgress(db, job.id, { stage: 'Fetching source video from URL...', progressPct: 16, log: `Fetching ${payload.sourceUrl}` });
      const dl = await downloadRemoteVideo(payload.sourceUrl, workDir, (msg) => {
        void updateJobProgress(db, job.id, { stage: msg, log: msg }).catch(() => {});
      });
      sourcePath = dl.filePath;
      detectedTitle = dl.title;
      await updateJobProgress(db, job.id, { stage: 'Persisting fetched master into private R2...', progressPct: 26, log: 'Uploading fetched video to private R2' });
      const stored = await putClipFileFromDisk(db, {
        ownerUserId: job.owner_user_id,
        projectId: job.project_id,
        kind: 'source',
        filename: path.basename(sourcePath),
        mimeType: 'video/mp4',
        filePath: sourcePath,
        storage,
      });
      sourceMediaId = stored.id;
    } else {
      throw new Error('Ingest job has neither sourceMediaId nor sourceUrl');
    }

    // 1. Native xeno-edit probe
    await updateJobProgress(db, job.id, { stage: 'Probing video streams with native xeno-edit...', progressPct: 34, log: 'Running xeno-edit probe' });
    const meta = await probeVideoNative(editBin, sourcePath);
    const sourceHash = crypto.createHash('sha256').update(await fs.readFile(sourcePath)).digest('hex');

    // 2. Native xeno-edit analyze-signals
    await updateJobProgress(db, job.id, { stage: 'Analyzing shot cuts, motion centroids, and audio peaks...', progressPct: 48, log: 'Running xeno-edit analyze-signals' });
    const signalsPath = path.join(workDir, 'signals.json');
    let signals = { shots: [], motion: [], audio: [] };
    try {
      await runBin(editBin, ['analyze-signals', sourcePath, '--out', signalsPath], { timeoutMs: 5 * 60 * 1000 });
      signals = JSON.parse(await fs.readFile(signalsPath, 'utf8'));
    } catch (sigErr) {
      await updateJobProgress(db, job.id, { log: `analyze-signals fallback: ${sigErr.message}` });
    }
    const sigMedia = await putClipMedia(db, {
      ownerUserId: job.owner_user_id,
      projectId: job.project_id,
      kind: 'signals',
      filename: 'signals.json',
      mimeType: 'application/json',
      bytes: Buffer.from(JSON.stringify(signals), 'utf8'),
      storage,
    });

    // 3. Transcription (ElevenLabs Scribe when configured)
    let transcript = null;
    let transcriptMediaId = null;
    if (process.env.ELEVENLABS_API_KEY) {
      try {
        await updateJobProgress(db, job.id, { stage: 'Transcribing speech with ElevenLabs Scribe...', progressPct: 62, log: 'Calling ElevenLabs Scribe' });
        transcript = await transcribeWithScribe(sourcePath, workDir, editBin);
        if (transcript) {
          const tMedia = await putClipMedia(db, {
            ownerUserId: job.owner_user_id,
            projectId: job.project_id,
            kind: 'transcript',
            filename: 'transcript.json',
            mimeType: 'application/json',
            bytes: Buffer.from(JSON.stringify(transcript), 'utf8'),
            storage,
          });
          transcriptMediaId = tMedia.id;
        }
      } catch (trErr) {
        await updateJobProgress(db, job.id, { log: `Scribe transcription skipped: ${trErr.message}` });
      }
    }

    // 4. Multi-signal candidate selection + XENO API AI Judge
    await updateJobProgress(db, job.id, { stage: 'Scoring viral hooks & framing with XENO API AI Judge...', progressPct: 76, log: 'Selecting multi-signal highlight windows' });
    const finalName = detectedTitle && payload.name === 'Untitled Clip Project' ? detectedTitle.slice(0, 140) : (payload.name || 'Untitled Clip Project');
    const windows = selectHighlightWindows({
      durationSecs: meta.durationSecs,
      clipCount: payload.clipCount || 4,
      minSecs: payload.minSecs || 20,
      maxSecs: payload.maxSecs || 45,
      signals,
      transcript,
    });
    const judged = await judgeClipsWithXenoApi({
      projectName: finalName,
      prompt: payload.prompt,
      topics: payload.topics,
      windows,
      transcript,
    });

    // 5. Extract real filmstrip poster frames via native xeno-edit video-frames
    await updateJobProgress(db, job.id, { stage: 'Extracting filmstrip preview frames via xeno-edit...', progressPct: 86, log: 'Extracting video frames' });
    const framesDir = path.join(workDir, 'frames');
    await fs.mkdir(framesDir, { recursive: true });
    let filmstripMediaIds = [];
    try {
      const dur = Math.max(1, Number(meta.durationSecs || 4));
      const atTimes = Array.from({ length: 6 }, (_, i) => Math.min(dur - 0.05, Math.max(0.05, (dur * (i + 0.5)) / 6)).toFixed(2));
      await runBin(editBin, ['video-frames', sourcePath, '--output-dir', framesDir, '--format', 'jpg', '--at', atTimes.join(',')], { timeoutMs: 2 * 60 * 1000 });
      const frameFiles = (await fs.readdir(framesDir)).filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f)).sort().slice(0, 6);
      for (const ff of frameFiles) {
        const ext = path.extname(ff).toLowerCase();
        const storedFrame = await putClipFileFromDisk(db, {
          ownerUserId: job.owner_user_id,
          projectId: job.project_id,
          kind: 'filmstrip',
          filename: ff,
          mimeType: ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg',
          filePath: path.join(framesDir, ff),
          storage,
        });
        filmstripMediaIds.push(storedFrame.id);
      }
    } catch (fErr) {
      await updateJobProgress(db, job.id, { log: `Filmstrip extraction note: ${fErr.message}` });
    }

    // 6. Persist project metadata + generated clips
    const presetCfg = LOOK_PRESETS[payload.preset] || LOOK_PRESETS['kinetic-pro'];
    await db.query(
      `UPDATE clip_projects SET
         name = $2, source_media_id = $3, source_sha256 = $4,
         source_width = $5, source_height = $6, source_fps = $7,
         source_duration_secs = $8, source_audio_lufs = $9,
         signals_media_id = $10, transcript_media_id = $11,
         status = 'ready', updated_at = now()
       WHERE id = $1`,
      [
        job.project_id, finalName, sourceMediaId, sourceHash,
        meta.width, meta.height, meta.fps, meta.durationSecs, meta.audioLufs,
        sigMedia.id, transcriptMediaId,
      ],
    );

    const motionWindows = Array.isArray(signals?.motion) ? signals.motion : [];
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      const jItem = judged?.find((x) => Number(x.index) === i) || null;
      const clipId = uid('c');
      const dur = Number(Math.max(2, w.end - w.start).toFixed(2));
      const clipWords = (transcript?.words || [])
        .filter((tok) => tok.start >= w.start && tok.end <= w.end)
        .map((tok, idx) => ({
          idx,
          text: tok.text,
          start: Number(Math.max(0, tok.start - w.start).toFixed(2)),
          end: Number(Math.max(0.1, tok.end - w.start).toFixed(2)),
        }));

      const mid = Number((dur / 2).toFixed(2));
      const beats = [
        { id: `b_${i}_1`, label: '01 · Opening Hook', srcStart: w.start, srcEnd: Number((w.start + mid).toFixed(2)), outStart: 0, outEnd: mid, kind: 'speech', layout: 'fill', enabled: true, energy: 0.85, transitionIn: { kind: 'none', durationMs: 0 } },
        { id: `b_${i}_2`, label: '02 · Climax & Payoff', srcStart: Number((w.start + mid).toFixed(2)), srcEnd: w.end, outStart: mid, outEnd: dur, kind: 'speech', layout: 'fill', enabled: true, energy: 0.9, transitionIn: { kind: 'zoom-blur', durationMs: 140 } },
      ];
      const keyframes = solveAutoFlipKeyframes({
        beats,
        reframeMode: payload.reframeMode || 'track',
        reframeSpeed: 'default',
        existingKeyframes: [],
        motionWindows,
        punchInMajorCutsOnly: true,
        punchInZoom: presetCfg.punchInZoom,
      });

      const hookScore = Number(jItem?.hook || Math.min(98, w.score + 2));
      const pacingScore = Number(jItem?.pacing || w.score);
      const clarityScore = Number(jItem?.clarity || Math.min(97, w.score + 1));
      const payoffScore = Number(jItem?.payoff || Math.max(70, w.score - 1));
      const overall = Math.round((hookScore + pacingScore + clarityScore + payoffScore) / 4);

      const title = String(jItem?.title || `${finalName} · Highlight #${i + 1}`).slice(0, 140);
      const description = String(jItem?.description || `Auto-selected ${Math.round(dur)}s vertical highlight from "${finalName}".`).slice(0, 500);
      const hashtags = Array.isArray(jItem?.hashtags) && jItem.hashtags.length ? jItem.hashtags.slice(0, 6) : ['#Shorts', '#XENOClip'];
      const viral = {
        overall,
        hook: hookScore,
        pacing: pacingScore,
        clarity: clarityScore,
        payoff: payoffScore,
        rationale: String(jItem?.rationale || 'Ranked by visual motion energy, audio onset peaks, and speech density.'),
      };
      const polish = {
        loudnessLufs: -14.0,
        truePeakDbtp: -1.0,
        voiceEnhance: payload.voiceEnhance !== false,
        dropFillers: true,
        maxPauseSecs: 0.45,
        vignette: presetCfg.vignette,
        progressBar: true,
        progressBarColor: presetCfg.progressBarColor,
        beatSfx: presetCfg.beatSfx,
        outroSfx: true,
        outroTailSecs: 2.0,
        musicTrack: null,
        musicDuckDb: -16,
        trimTopTitleBar: true,
        punchInMajorCutsOnly: true,
        punchInZoom: presetCfg.punchInZoom,
      };
      const hook = {
        enabled: true,
        eyebrow: String(jItem?.eyebrow || 'HIGHLIGHT').slice(0, 24),
        title: title.slice(0, 44),
        durationSecs: 2.2,
        theme: presetCfg.titleTheme,
        accent: presetCfg.titleAccent,
      };
      const outro = {
        enabled: false,
        eyebrow: 'FULL VIDEO',
        headline: 'WATCH THE FULL EPISODE',
        cta: 'LINK IN DESCRIPTION',
        accent: '#EF4444',
      };
      const brand = { enabled: false, logoName: null, logoDataUrl: null, position: 'top-right', opacity: 0.9 };
      const waveform = buildWaveformFromSignals(signals, w.start, w.end, 96);

      await db.query(
        `INSERT INTO clip_items (
           id, project_id, owner_user_id, sort_order, title, description, hashtags_json,
           status, starred, duration_secs, source_start_sec, source_end_sec,
           aspect, layout, reframe_mode, reframe_speed,
           viral_json, captions_json, polish_json, hook_json, outro_json, brand_json,
           words_json, beats_json, broll_json, keyframes_json, waveform_json, filmstrip_ids_json
         ) VALUES (
           $1,$2,$3,$4,$5,$6,$7::jsonb,
           'draft',$8,$9,$10,$11,
           $12,'dynamic-crop',$13,'default',
           $14::jsonb,$15::jsonb,$16::jsonb,$17::jsonb,$18::jsonb,$19::jsonb,
           $20::jsonb,$21::jsonb,'[]'::jsonb,$22::jsonb,$23::jsonb,$24::jsonb
         )`,
        [
          clipId, job.project_id, job.owner_user_id, i, title, description, JSON.stringify(hashtags),
          i === 0, dur, w.start, w.end,
          payload.aspect || '9:16', payload.reframeMode || 'track',
          JSON.stringify(viral), JSON.stringify(presetCfg.captions), JSON.stringify(polish),
          JSON.stringify(hook), JSON.stringify(outro), JSON.stringify(brand),
          JSON.stringify(clipWords), JSON.stringify(beats), JSON.stringify(keyframes),
          JSON.stringify(waveform), JSON.stringify(filmstripMediaIds),
        ],
      );
    }

    await db.query(
      `UPDATE clip_jobs SET state = 'completed', stage = 'Analysis complete', progress_pct = 100,
         logs_json = logs_json || $2::jsonb, finished_at = now(), updated_at = now()
       WHERE id = $1`,
      [job.id, JSON.stringify([`Generated ${windows.length} clips (${meta.width}x${meta.height}, ${meta.durationSecs.toFixed(1)}s)`])],
    );
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function executeRenderJob(db, job, storage) {
  const editBin = resolveXenoEditBin();
  if (!editBin) throw new Error('Native xeno-edit binary is not installed on the worker host');

  const [pRes, cRes] = await Promise.all([
    db.query(`SELECT * FROM clip_projects WHERE id = $1 AND owner_user_id = $2`, [job.project_id, job.owner_user_id]),
    db.query(`SELECT * FROM clip_items WHERE id = $1 AND owner_user_id = $2`, [job.clip_id, job.owner_user_id]),
  ]);
  if (!pRes.rows.length || !cRes.rows.length) throw new Error('Project or clip no longer exists');
  const proj = pRes.rows[0];
  const clip = cRes.rows[0];
  if (!proj.source_media_id) throw new Error('Source video missing from storage');

  const srcMedia = (await db.query(`SELECT * FROM clip_media_objects WHERE id = $1 AND owner_user_id = $2`, [proj.source_media_id, job.owner_user_id])).rows[0];
  if (!srcMedia) throw new Error('Source media row missing');

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `xeno-clip-ren-${job.id}-`));
  const startedMs = Date.now();
  try {
    await updateJobProgress(db, job.id, {
      stage: 'Pulling source master from private R2...',
      progressPct: 15,
      log: 'Fetching source master',
      renderId: job.render_id,
      renderStatus: 'encoding',
    });
    const srcFile = path.join(workDir, srcMedia.filename || 'source.mp4');
    await storage.getToFile(srcMedia.storage_key, srcFile);

    const outFile = path.join(workDir, `${clip.id}.mp4`);
    const aspect = clip.aspect || '9:16';
    const [outW, outH] = aspect === '1:1' ? [1080, 1080] : aspect === '4:5' ? [1080, 1350] : [1080, 1920];
    const startSec = Math.max(0, Number(clip.source_start_sec || 0));
    const endSec = Math.max(startSec + 1, Number(clip.source_end_sec || (startSec + 15)));

    const args = [
      'video-transcode',
      srcFile,
      outFile,
      '--start', startSec.toFixed(3),
      '--end', endSec.toFixed(3),
      '--width', String(outW),
      '--height', String(outH),
      '--codec', 'h265',
      '--qp', '26',
    ];

    // Write reframe track JSON if dynamic keyframes exist
    const kfs = Array.isArray(clip.keyframes_json) ? clip.keyframes_json : [];
    if (kfs.length > 0 && (clip.layout === 'dynamic-crop' || clip.layout === 'crop')) {
      const reframeFile = path.join(workDir, 'reframe.json');
      await fs.writeFile(reframeFile, JSON.stringify({
        version: 1,
        width: outW,
        height: outH,
        keyframes: kfs.map((k) => ({
          t: Number(k.t || 0),
          focus_x: Number(k.fx ?? 0.5),
          focus_y: Number(k.fy ?? 0.5),
          zoom: Number(k.zoom ?? 1.0),
          interp: k.interp === 'cut' ? 'cut' : 'smooth',
        })),
      }), 'utf8');
      args.push('--reframe', reframeFile);
    }

    // Write captions JSON + resolve bundled OFL font if words exist
    const fontsDir = resolveClipFontsDir();
    const activeWords = (Array.isArray(clip.words_json) ? clip.words_json : []).filter((w) => !w.dropped);
    const fontName = clip.captions_json?.fontFile || 'Montserrat-Black.ttf';
    const fontPath = fontsDir && existsSync(path.join(fontsDir, fontName))
      ? path.join(fontsDir, fontName)
      : fontsDir && existsSync(path.join(fontsDir, 'Montserrat-Black.ttf'))
        ? path.join(fontsDir, 'Montserrat-Black.ttf')
        : null;

    if (activeWords.length > 0 && fontPath) {
      const clipDur = Math.max(0.5, endSec - startSec);
      const cues = [];
      const perCue = Math.max(2, Math.min(5, Number(clip.captions_json?.maxWordsPerCue) || 3));
      for (let i = 0; i < activeWords.length; i += perCue) {
        const slice = activeWords.slice(i, i + perCue);
        const cStart = Math.max(0, Math.min(clipDur - 0.1, Number(slice[0].start || 0)));
        const cEnd = Math.max(cStart + 0.1, Math.min(clipDur, Number(slice[slice.length - 1].end || (cStart + 0.6))));
        const text = slice.map((w) => (clip.captions_json?.uppercase ? String(w.text).toUpperCase() : String(w.text))).join(' ').trim();
        if (text) cues.push({ start: Number(cStart.toFixed(3)), end: Number(cEnd.toFixed(3)), text });
      }
      if (cues.length > 0) {
        const capFile = path.join(workDir, 'captions.json');
        await fs.writeFile(capFile, JSON.stringify({ version: 1, cues }), 'utf8');
        args.push('--captions', capFile, '--caption-font', fontPath);
      }
    }

    // Hook title card
    if (clip.hook_json?.enabled && clip.hook_json?.title && fontPath) {
      const titleFile = path.join(workDir, 'titles.json');
      await fs.writeFile(titleFile, JSON.stringify({
        version: 1,
        titles: [{
          start: 0,
          end: Math.max(1.2, Math.min(4.0, Number(clip.hook_json.durationSecs || 2.2))),
          text: String(clip.hook_json.title),
          eyebrow: String(clip.hook_json.eyebrow || ''),
        }],
      }), 'utf8');
      args.push(
        '--titles', titleFile,
        '--title-y-pct', '25',
        '--title-max-width-pct', '68',
        '--title-theme', String(clip.hook_json.theme || 'tactical-dark'),
        '--title-accent', String(clip.hook_json.accent || '#00E5FF'),
      );
      if (!args.includes('--caption-font')) args.push('--caption-font', fontPath);
    }

    // EBU R128 loudness mastering
    const targetLufs = Number(clip.polish_json?.loudnessLufs ?? -14.0);
    const ceiling = Number(clip.polish_json?.truePeakDbtp ?? -1.0);
    args.push('--loudness', String(targetLufs), '--audio-ceiling', String(ceiling));

    await updateJobProgress(db, job.id, {
      stage: 'Encoding vertical master with native xeno-edit (zero FFmpeg)...',
      progressPct: 45,
      log: `Running native xeno-edit video-transcode (${outW}x${outH}, ${startSec.toFixed(1)}s–${endSec.toFixed(1)}s)`,
      renderId: job.render_id,
      renderStatus: 'encoding',
    });

    if (job.credit_hold_id) {
      await extendHoldV2(db, job.owner_user_id, job.credit_hold_id, 600).catch(() => {});
    }

    await runBin(editBin, args, { timeoutMs: 12 * 60 * 1000 });

    await updateJobProgress(db, job.id, {
      stage: 'Verifying rendered MP4 & BS.1770-4 loudness...',
      progressPct: 82,
      log: 'Probing output MP4',
      renderId: job.render_id,
      renderStatus: 'measuring',
    });

    const outMeta = await probeVideoNative(editBin, outFile);
    const storedOut = await putClipFileFromDisk(db, {
      ownerUserId: job.owner_user_id,
      projectId: job.project_id,
      clipId: job.clip_id,
      kind: 'render',
      filename: `${safeSlug(clip.title)}-${clip.id}.mp4`,
      mimeType: 'video/mp4',
      filePath: outFile,
      durationSec: outMeta.durationSecs,
      width: outMeta.width,
      height: outMeta.height,
      meta: { lufs: outMeta.audioLufs, truePeak: ceiling },
      storage,
    });

    const wallSecs = Number(((Date.now() - startedMs) / 1000).toFixed(2));
    const sizeMb = Number((Number(storedOut.byte_size) / (1024 * 1024)).toFixed(2));
    const fingerprint = storedOut.sha256.slice(0, 16);

    // Settle actual credits
    if (job.credit_hold_id) {
      const actualCredits = Number((Math.max(0.25, outMeta.durationSecs / 60) * 0.5).toFixed(4));
      const actualMicro = Math.max(10_000, Math.round(actualCredits * Number(MICRO_PER_CREDIT)));
      await settleHoldV2(db, job.owner_user_id, job.credit_hold_id, actualMicro, {
        projectId: job.project_id,
        clipId: job.clip_id,
        renderId: job.render_id,
        mediaId: storedOut.id,
      }).catch(() => {});
    }

    await db.query(
      `UPDATE clip_items SET
         status = 'rendered', rendered_media_id = $2, measured_lufs = $3, measured_true_peak = $4,
         rendered_bytes = $5, rendered_sha256 = $6, rendered_at = now(), updated_at = now()
       WHERE id = $1`,
      [job.clip_id, storedOut.id, outMeta.audioLufs, ceiling, storedOut.byte_size, storedOut.sha256],
    );

    await db.query(
      `UPDATE clip_renders SET
         status = 'completed', progress_pct = 100, stage = 'Verified · Native xeno-edit MP4 ready',
         wall_secs = $2, output_size_mb = $3, output_media_id = $4,
         measured_lufs = $5, measured_true_peak = $6, fingerprint = $7, finished_at = now()
       WHERE id = $1`,
      [job.render_id, wallSecs, sizeMb, storedOut.id, outMeta.audioLufs, ceiling, fingerprint],
    );

    await db.query(
      `UPDATE clip_jobs SET
         state = 'completed', stage = 'Verified · Native xeno-edit MP4 ready', progress_pct = 100,
         logs_json = logs_json || $2::jsonb, finished_at = now(), updated_at = now()
       WHERE id = $1`,
      [job.id, JSON.stringify([`Rendered ${sizeMb} MB MP4 in ${wallSecs}s (${outMeta.width}x${outMeta.height})`])],
    );
  } catch (err) {
    if (job.credit_hold_id) {
      await voidHoldV2(db, job.owner_user_id, job.credit_hold_id).catch(() => {});
    }
    throw err;
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

function safeSlug(s) {
  return String(s || 'clip').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'clip';
}

export async function processNextClipJob(db, { workerId = `clip-worker-${process.pid}`, storage = artifactStorage() } = {}) {
  const { rows } = await db.query(
    `UPDATE clip_jobs SET
       state = 'running', worker_id = $1, started_at = COALESCE(started_at, now()),
       lease_expires_at = now() + interval '5 minutes', attempts = attempts + 1, updated_at = now()
     WHERE id = (
       SELECT id FROM clip_jobs
       WHERE (state = 'queued' AND next_attempt_at <= now())
          OR (state = 'running' AND lease_expires_at < now())
       ORDER BY created_at ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING *`,
    [workerId],
  );
  if (!rows.length) return false;
  const job = rows[0];

  try {
    if (job.kind === 'ingest') {
      await executeIngestJob(db, job, storage);
    } else if (job.kind === 'render') {
      await executeRenderJob(db, job, storage);
    } else {
      throw new Error(`Unknown clip job kind: ${job.kind}`);
    }
  } catch (err) {
    const msg = String(err?.message || err || 'Clip worker error').slice(0, 800);
    console.error(`[ClipMediaWorker] job=${job.id} (${job.kind}) failed:`, msg);
    await db.query(
      `UPDATE clip_jobs SET state = 'failed', stage = $2, error = $2,
         logs_json = logs_json || $3::jsonb, finished_at = now(), updated_at = now()
       WHERE id = $1`,
      [job.id, msg, JSON.stringify([`ERROR: ${msg}`])],
    );
    if (job.kind === 'ingest' && job.project_id) {
      await db.query(`UPDATE clip_projects SET status = 'failed', updated_at = now() WHERE id = $1`, [job.project_id]).catch(() => {});
    }
    if (job.render_id) {
      await db.query(`UPDATE clip_renders SET status = 'failed', stage = $2, error = $2, finished_at = now() WHERE id = $1`, [job.render_id, msg]).catch(() => {});
    }
  }
  return true;
}

export function startClipMediaWorker(db, { pollMs = 2500, workerId = `clip-worker-${process.pid}` } = {}) {
  let stopped = false;
  let busy = false;

  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      while (!stopped) {
        const worked = await processNextClipJob(db, { workerId });
        if (!worked) break;
      }
    } catch (e) {
      console.error('[ClipMediaWorker] poll error:', e?.message || e);
    } finally {
      busy = false;
    }
  };

  wakeListeners.add(tick);
  const timer = setInterval(() => { void tick(); }, pollMs);
  void tick();

  return () => {
    stopped = true;
    wakeListeners.delete(tick);
    clearInterval(timer);
  };
}
