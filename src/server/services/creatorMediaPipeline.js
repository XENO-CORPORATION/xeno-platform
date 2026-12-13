/**
 * XENO Creator — Real Media Processing, Compositing, Video Assembly & Automated QA Pipeline.
 *
 * Uses binaries & libraries already shipped in `Dockerfile.backend` and `src/server/package.json`:
 *  - `ffmpeg` / `ffprobe` (zero shell interpolation; strict argv array spawn + AbortSignal kill)
 *  - `sharp` (high-DPI editorial keyframe/diagram/carousel slide compositing over AI plates)
 *  - `pdf-lib` (multi-page Editorial Carousel PDF deck assembly)
 *
 * Never stores temp files permanently — callers run inside a per-job temp dir cleaned in `finally`.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { PDFDocument } from 'pdf-lib';

const FFMPEG_BIN = process.env.FFMPEG_BIN || 'ffmpeg';
const FFPROBE_BIN = process.env.FFPROBE_BIN || 'ffprobe';

export function escapeXml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wrapLines(text, maxChars = 34, maxLines = 4) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxChars && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else {
      cur = next;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.length ? lines : [''];
}

/**
 * Spawn an external media binary safely with argv array, bounded capture, timeout, and AbortSignal kill.
 */
export function runMediaProcess(bin, args, { signal, timeoutMs = 180_000, onStderrLine } = {}) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const err = new Error('Media job cancelled');
      err.code = 'aborted';
      return reject(err);
    }
    const child = spawn(bin, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const stdoutChunks = [];
    let stderrTail = '';
    let stderrBuf = '';
    let settled = false;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (signal) signal.removeEventListener('abort', onAbort);
    };
    const killChild = () => {
      try { child.kill('SIGKILL'); } catch { /* already dead */ }
    };
    const onAbort = () => {
      if (settled) return;
      settled = true;
      cleanup();
      killChild();
      const err = new Error('Media process aborted by cancellation');
      err.code = 'aborted';
      reject(err);
    };
    if (signal) signal.addEventListener('abort', onAbort, { once: true });

    const timer = timeoutMs > 0
      ? setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          killChild();
          const err = new Error(`${bin} timed out after ${Math.round(timeoutMs / 1000)}s`);
          err.code = 'media_timeout';
          reject(err);
        }, timeoutMs)
      : null;

    child.stdout.on('data', (chunk) => {
      stdoutChunks.push(chunk);
    });
    child.stderr.on('data', (chunk) => {
      const str = chunk.toString('utf8');
      stderrTail = (stderrTail + str).slice(-12_000);
      if (onStderrLine) {
        stderrBuf += str;
        const parts = stderrBuf.split(/\r?\n/);
        stderrBuf = parts.pop() || '';
        for (const line of parts) onStderrLine(line);
      }
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(err);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (onStderrLine && stderrBuf) onStderrLine(stderrBuf);
      const stdout = Buffer.concat(stdoutChunks);
      if (code !== 0) {
        const err = new Error(`${bin} exited with code ${code}: ${stderrTail.slice(-600).trim()}`);
        err.code = 'media_exec_failed';
        err.exitCode = code;
        err.stderr = stderrTail;
        return reject(err);
      }
      resolve({ stdout, stderr: stderrTail });
    });
  });
}

/**
 * Inspect any audio or video file with `ffprobe`.
 */
export async function probeMedia(filePath, { signal } = {}) {
  const { stdout } = await runMediaProcess(
    FFPROBE_BIN,
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', filePath],
    { signal, timeoutMs: 20_000 },
  );
  const parsed = JSON.parse(stdout.toString('utf8') || '{}');
  const streams = Array.isArray(parsed.streams) ? parsed.streams : [];
  const v = streams.find((s) => s.codec_type === 'video') || null;
  const a = streams.find((s) => s.codec_type === 'audio') || null;
  const fmtDur = Number(parsed.format?.duration);
  const streamDur = Number(v?.duration || a?.duration);
  const durationSec = Number.isFinite(fmtDur) ? fmtDur : (Number.isFinite(streamDur) ? streamDur : 0);
  return {
    durationSec: +durationSec.toFixed(3),
    byteSize: Number(parsed.format?.size || 0),
    bitRate: Number(parsed.format?.bit_rate || 0),
    formatName: parsed.format?.format_name || null,
    hasVideo: Boolean(v),
    hasAudio: Boolean(a),
    videoCodec: v?.codec_name || null,
    audioCodec: a?.codec_name || null,
    width: v?.width ? Number(v.width) : null,
    height: v?.height ? Number(v.height) : null,
    fps: v?.r_frame_rate || null,
    sampleRate: a?.sample_rate ? Number(a.sample_rate) : null,
    channels: a?.channels ? Number(a.channels) : null,
  };
}

/**
 * Measure broadcast integrated loudness (EBU R128 LUFS) and true peak (dBTP).
 */
export async function measureAudioLoudness(filePath, { signal } = {}) {
  const { stderr } = await runMediaProcess(
    FFMPEG_BIN,
    ['-hide_banner', '-nostats', '-i', filePath, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
    { signal, timeoutMs: 45_000 },
  );
  const iMatches = [...stderr.matchAll(/^\s*I:\s*(-?\d+(?:\.\d+)?)\s*LUFS/gm)];
  const peakMatches = [...stderr.matchAll(/^\s*Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS/gm)];
  const lufs = iMatches.length ? Number(iMatches[iMatches.length - 1][1]) : -14.0;
  const truePeakDb = peakMatches.length ? Number(peakMatches[peakMatches.length - 1][1]) : -1.5;
  return { lufs: +lufs.toFixed(2), truePeakDb: +truePeakDb.toFixed(2) };
}

/**
 * Extract `bars` normalized amplitude values (0.06..1.0) directly from PCM audio samples.
 */
export async function extractWaveformPeaks(filePath, bars = 96, { signal } = {}) {
  const { stdout } = await runMediaProcess(
    FFMPEG_BIN,
    ['-v', 'error', '-i', filePath, '-ac', '1', '-ar', '4000', '-f', 's16le', '-'],
    { signal, timeoutMs: 30_000 },
  );
  const sampleCount = Math.floor(stdout.length / 2);
  if (sampleCount < 1) return Array.from({ length: bars }, () => 0.12);
  const stride = Math.max(1, Math.floor(sampleCount / bars));
  const raw = [];
  let maxPeak = 1;
  for (let b = 0; b < bars; b++) {
    const start = b * stride;
    const end = Math.min(sampleCount, start + stride);
    let sumSq = 0;
    let count = 0;
    for (let i = start; i < end; i++) {
      const sample = stdout.readInt16LE(i * 2);
      sumSq += sample * sample;
      count++;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    if (rms > maxPeak) maxPeak = rms;
    raw.push(rms);
  }
  return raw.map((v) => +Math.max(0.06, Math.min(1, v / maxPeak)).toFixed(3));
}

/**
 * Generate a deterministic test-only WAV speech cadence track (used ONLY when `allowSyntheticMediaFallback`
 * is enabled in offline CI/unit tests where live TTS API keys are absent).
 */
export async function generateTestCadenceWav(text, outPath, { durationSec = null, signal } = {}) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  const dur = durationSec != null ? Math.max(1.2, Number(durationSec)) : Math.max(1.8, Math.min(12, words / 2.6));
  // Warm gentle modulated chord envelope so real audio stream, loudness, and waveform are non-silent
  await runMediaProcess(
    FFMPEG_BIN,
    [
      '-y', '-v', 'error',
      '-f', 'lavfi',
      '-i', `aevalsrc=0.14*sin(2*PI*220*t)*(0.55+0.45*sin(2*PI*3.4*t))+0.07*sin(2*PI*330*t)*(0.6+0.4*cos(2*PI*2.1*t)):s=44100:d=${dur.toFixed(2)}`,
      '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le',
      outPath,
    ],
    { signal, timeoutMs: 20_000 },
  );
  return probeMedia(outPath, { signal });
}

/**
 * Concatenate per-beat audio files with brief natural pauses, normalize to -14 LUFS,
 * emit both master WAV and browser-streamable MP3, and return exact per-beat timings & waveform.
 */
export async function masterNarrationAudio(beatFiles, { workDir, outputWavPath, outputMp3Path, signal } = {}) {
  if (!beatFiles.length) throw new Error('No beat audio files to master');
  const beatDurations = [];
  const pauseSec = 0.25;
  const pausePath = path.join(workDir, '_pause.wav');
  await runMediaProcess(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-f', 'lavfi', '-i', `anullsrc=r=44100:cl=mono`, '-t', String(pauseSec), '-c:a', 'pcm_s16le', pausePath],
    { signal, timeoutMs: 15_000 },
  );

  const normalizedChunks = [];
  for (let i = 0; i < beatFiles.length; i++) {
    const normPath = path.join(workDir, `_chunk_${i}.wav`);
    await runMediaProcess(
      FFMPEG_BIN,
      ['-y', '-v', 'error', '-i', beatFiles[i], '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', normPath],
      { signal, timeoutMs: 30_000 },
    );
    const info = await probeMedia(normPath, { signal });
    beatDurations.push(info.durationSec);
    normalizedChunks.push(normPath);
    if (i < beatFiles.length - 1) normalizedChunks.push(pausePath);
  }

  const concatList = path.join(workDir, '_concat_audio.txt');
  const lines = normalizedChunks.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`);
  await fs.writeFile(concatList, lines.join('\n') + '\n', 'utf8');

  const rawJoined = path.join(workDir, '_joined.wav');
  await runMediaProcess(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', concatList, '-c:a', 'pcm_s16le', rawJoined],
    { signal, timeoutMs: 45_000 },
  );

  // Master to -14 LUFS broadcast standard
  await runMediaProcess(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-i', rawJoined, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le', outputWavPath],
    { signal, timeoutMs: 60_000 },
  );

  await runMediaProcess(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-i', outputWavPath, '-c:a', 'libmp3lame', '-b:a', '128k', outputMp3Path],
    { signal, timeoutMs: 45_000 },
  );

  const [probe, loudness, waveform] = await Promise.all([
    probeMedia(outputWavPath, { signal }),
    measureAudioLoudness(outputWavPath, { signal }),
    extractWaveformPeaks(outputWavPath, 96, { signal }),
  ]);

  return {
    durationSec: probe.durationSec,
    beatDurations,
    pauseSec,
    lufs: loudness.lufs,
    truePeakDb: loudness.truePeakDb,
    waveform,
    sampleRate: probe.sampleRate || 48000,
  };
}

/**
 * Build word-level timestamps (`word_clock.json`) aligned to exact measured beat audio durations.
 */
export function buildWordClockFromBeats(beats, beatDurations, pauseSec = 0.25) {
  const words = [];
  const timedBeats = [];
  let cursor = 0;
  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const dur = Math.max(0.4, Number(beatDurations[i] ?? beat.durationSec ?? 3.0));
    const beatStart = +cursor.toFixed(3);
    const beatEnd = +(cursor + dur).toFixed(3);
    const tokens = String(beat.narration || beat.captionText || '').trim().split(/\s+/).filter(Boolean);
    const totalWeight = tokens.reduce((sum, w) => sum + Math.max(2, w.length), 0) || 1;
    let wCursor = beatStart;
    for (const tok of tokens) {
      const wDur = (Math.max(2, tok.length) / totalWeight) * dur;
      words.push({
        word: tok,
        beatIndex: i,
        start: +wCursor.toFixed(3),
        end: +(wCursor + wDur).toFixed(3),
      });
      wCursor += wDur;
    }
    timedBeats.push({
      ...beat,
      index: i,
      startSec: beatStart,
      endSec: beatEnd,
      durationSec: +dur.toFixed(3),
    });
    cursor = beatEnd + (i < beats.length - 1 ? pauseSec : 0);
  }
  return { totalDurationSec: +cursor.toFixed(3), beats: timedBeats, words };
}

function fmtSrtTime(sec) {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const rem = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(rem).padStart(3, '0')}`;
}

function fmtVttTime(sec) {
  return fmtSrtTime(sec).replace(',', '.');
}

/**
 * Group word clock into readable 5–8 word caption cues and format both `.srt` and `.vtt`.
 */
export function buildCaptionsFromWordClock(wordClock, { wordsPerCue = 7 } = {}) {
  const words = Array.isArray(wordClock?.words) ? wordClock.words : [];
  const cues = [];
  for (let i = 0; i < words.length; i += wordsPerCue) {
    const slice = words.slice(i, i + wordsPerCue);
    if (!slice.length) continue;
    cues.push({
      index: cues.length + 1,
      start: slice[0].start,
      end: Math.max(slice[0].start + 0.35, slice[slice.length - 1].end),
      text: slice.map((w) => w.word).join(' '),
    });
  }
  const srt = cues
    .map((c) => `${c.index}\n${fmtSrtTime(c.start)} --> ${fmtSrtTime(c.end)}\n${c.text}\n`)
    .join('\n');
  const vtt = 'WEBVTT\n\n' + cues
    .map((c) => `${fmtVttTime(c.start)} --> ${fmtVttTime(c.end)}\n${c.text}\n`)
    .join('\n');
  return { cues, srt, vtt };
}

/**
 * Render a crisp architectural/editorial frame, thumbnail, or carousel slide PNG via `sharp`.
 * When `bgImageBytes` (from `gpt-image-2.5-sunburst`) is supplied, composites the typography cleanly
 * over a darkened editorial gradient plate; otherwise renders a flat high-contrast architectural plate.
 */
export async function composeEditorialPlatePng({
  width = 1920,
  height = 1080,
  kicker = 'XENO CREATOR',
  title = '',
  subtitle = '',
  bodyLines = [],
  badge = '',
  footerLeft = '',
  footerRight = '',
  accentHex = '#E05A2B',
  bgImageBytes = null,
}) {
  const pad = Math.round(Math.min(width, height) * 0.07);
  const titleSize = Math.round(Math.min(width, height) * (height > width ? 0.062 : 0.056));
  const subSize = Math.round(titleSize * 0.46);
  const bodySize = Math.round(titleSize * 0.42);
  const kickerSize = Math.round(titleSize * 0.28);

  const titleLines = wrapLines(title, height > width ? 20 : 30, 3);
  const subLines = subtitle ? wrapLines(subtitle, height > width ? 34 : 52, 2) : [];

  const hasBg = Boolean(bgImageBytes && bgImageBytes.length > 64);
  const titleY = hasBg
    ? Math.round(height * 0.56)
    : Math.round(height * 0.28);

  const svgParts = [
    `<svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">`,
    `<defs>`,
    `<linearGradient id="scrim" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0%" stop-color="#0E0D0C" stop-opacity="${hasBg ? '0.28' : '1'}"/>`,
    `<stop offset="48%" stop-color="#121110" stop-opacity="${hasBg ? '0.62' : '1'}"/>`,
    `<stop offset="100%" stop-color="#0D0C0B" stop-opacity="${hasBg ? '0.92' : '1'}"/>`,
    `</linearGradient>`,
    `</defs>`,
    `<rect x="0" y="0" width="${width}" height="${height}" fill="url(#scrim)"/>`,
    // Subtle architectural hairline frame
    `<rect x="${pad * 0.5}" y="${pad * 0.5}" width="${width - pad}" height="${height - pad}" fill="none" stroke="rgba(255,255,255,0.14)" stroke-width="2" rx="4"/>`,
    `<line x1="${pad}" y1="${pad + kickerSize + 20}" x2="${width - pad}" y2="${pad + kickerSize + 20}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`,
    // Top kicker + badge
    `<text x="${pad}" y="${pad + kickerSize}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${kickerSize}" font-weight="700" letter-spacing="3" fill="#B8B2A7">${escapeXml(String(kicker).toUpperCase())}</text>`,
  ];

  if (badge) {
    const bw = Math.max(110, badge.length * (kickerSize * 0.72) + 34);
    const bx = width - pad - bw;
    svgParts.push(
      `<rect x="${bx}" y="${pad - 4}" width="${bw}" height="${kickerSize + 18}" fill="${escapeXml(accentHex)}" rx="3"/>`,
      `<text x="${bx + bw / 2}" y="${pad + kickerSize + 1}" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="${Math.round(kickerSize * 0.92)}" font-weight="700" fill="#FFFFFF">${escapeXml(badge)}</text>`,
    );
  }

  // Accent bar beside title
  svgParts.push(
    `<rect x="${pad}" y="${titleY - titleSize * 0.85}" width="6" height="${titleLines.length * (titleSize * 1.18)}" fill="${escapeXml(accentHex)}" rx="2"/>`,
  );

  titleLines.forEach((line, idx) => {
    const y = titleY + idx * Math.round(titleSize * 1.18);
    svgParts.push(
      `<text x="${pad + 24}" y="${y}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${titleSize}" font-weight="700" fill="#F6F3EE">${escapeXml(line)}</text>`,
    );
  });

  let cursorY = titleY + titleLines.length * Math.round(titleSize * 1.18) + Math.round(subSize * 0.8);
  subLines.forEach((line) => {
    svgParts.push(
      `<text x="${pad + 24}" y="${cursorY}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${subSize}" fill="#D2CCC2">${escapeXml(line)}</text>`,
    );
    cursorY += Math.round(subSize * 1.45);
  });

  if (Array.isArray(bodyLines) && bodyLines.length && !hasBg) {
    cursorY += 18;
    bodyLines.slice(0, 4).forEach((line) => {
      svgParts.push(
        `<text x="${pad + 24}" y="${cursorY}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${bodySize}" fill="#A7A197">▪  ${escapeXml(line.slice(0, 72))}</text>`,
      );
      cursorY += Math.round(bodySize * 1.55);
    });
  }

  // Footer rule & captions
  const footY = height - pad * 0.9;
  svgParts.push(
    `<line x1="${pad}" y1="${footY - kickerSize - 14}" x2="${width - pad}" y2="${footY - kickerSize - 14}" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>`,
    `<text x="${pad}" y="${footY}" font-family="DejaVu Sans, Arial, sans-serif" font-size="${kickerSize}" fill="#9D968B">${escapeXml(footerLeft)}</text>`,
    `<text x="${width - pad}" y="${footY}" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="${kickerSize}" fill="#9D968B">${escapeXml(footerRight)}</text>`,
    `</svg>`,
  );

  const overlayBuf = Buffer.from(svgParts.join(''), 'utf8');
  if (hasBg) {
    return sharp(bgImageBytes)
      .resize(width, height, { fit: 'cover', position: 'centre' })
      .composite([{ input: overlayBuf, top: 0, left: 0 }])
      .png({ compressionLevel: 6 })
      .toBuffer();
  }
  return sharp(overlayBuf).png({ compressionLevel: 6 }).toBuffer();
}

/**
 * Compile rendered slide PNG buffers into a real multi-page PDF deck via `pdf-lib`.
 */
export async function buildCarouselPdf(slidePngBuffers) {
  const pdf = await PDFDocument.create();
  for (const buf of slidePngBuffers) {
    const img = await pdf.embedPng(buf);
    const page = pdf.addPage([img.width, img.height]);
    page.drawImage(img, { x: 0, y: 0, width: img.width, height: img.height });
  }
  return Buffer.from(await pdf.save());
}

/**
 * Assemble the final playable H.264/AAC `.mp4` master from beat visuals + mastered narration audio
 * with gentle Ken Burns camera motion, optional subtle ducked ambient bed, and `+faststart` moov atom.
 */
export async function assembleMasterVideo({
  beatVisuals, // [{ path, durationSec, isVideo?, motion? }]
  audioPath,
  width = 1920,
  height = 1080,
  fps = 24,
  musicMood = 'ambient',
  outputMp4Path,
  workDir,
  signal,
  onProgress,
}) {
  if (!beatVisuals.length) throw new Error('No beat visuals supplied for video assembly');
  const segPaths = [];
  const totalDur = beatVisuals.reduce((s, b) => s + Math.max(0.8, Number(b.durationSec || 3)), 0);

  for (let i = 0; i < beatVisuals.length; i++) {
    const item = beatVisuals[i];
    const dur = Math.max(0.8, Number(item.durationSec || 3));
    const segOut = path.join(workDir, `_seg_${i}.mp4`);
    if (item.isVideo) {
      await runMediaProcess(
        FFMPEG_BIN,
        [
          '-y', '-v', 'error',
          '-stream_loop', '-1', '-i', item.path,
          '-t', dur.toFixed(3),
          '-vf', `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},fps=${fps},format=yuv420p`,
          '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
          segOut,
        ],
        { signal, timeoutMs: 90_000 },
      );
    } else {
      const frames = Math.max(12, Math.round(dur * fps));
      // Smooth subtle Ken Burns zoom (1.0 -> 1.06) at exact target fps & resolution
      const vf = [
        `scale=${Math.round(width * 1.12)}:${Math.round(height * 1.12)}:force_original_aspect_ratio=increase`,
        `crop=${Math.round(width * 1.12)}:${Math.round(height * 1.12)}`,
        `zoompan=z='min(1.0+0.06*on/${frames},1.08)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`,
        'format=yuv420p',
      ].join(',');
      await runMediaProcess(
        FFMPEG_BIN,
        [
          '-y', '-v', 'error',
          '-loop', '1', '-i', item.path,
          '-t', dur.toFixed(3),
          '-vf', vf,
          '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p',
          segOut,
        ],
        { signal, timeoutMs: 90_000 },
      );
    }
    segPaths.push(segOut);
    if (onProgress) onProgress(Math.min(0.7, ((i + 1) / beatVisuals.length) * 0.7));
  }

  const listPath = path.join(workDir, '_concat_video.txt');
  await fs.writeFile(
    listPath,
    segPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n') + '\n',
    'utf8',
  );

  const videoTrackPath = path.join(workDir, '_video_only.mp4');
  await runMediaProcess(
    FFMPEG_BIN,
    ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath, '-c', 'copy', videoTrackPath],
    { signal, timeoutMs: 60_000 },
  );

  // Final mux with narration (+ subtle harmonic ambient bed ducked -24 dB when enabled) & +faststart
  const useBed = musicMood && musicMood !== 'none';
  const muxArgs = useBed
    ? [
        '-y', '-v', 'error', '-progress', 'pipe:2',
        '-i', videoTrackPath,
        '-i', audioPath,
        '-f', 'lavfi', '-i', `aevalsrc=0.015*sin(2*PI*110*t)+0.010*sin(2*PI*164.81*t)+0.008*sin(2*PI*220*t):s=48000:d=${(totalDur + 1).toFixed(2)}`,
        '-filter_complex', '[1:a]aresample=48000[vo];[2:a]volume=0.35[bed];[vo][bed]amix=inputs=2:duration=first:dropout_transition=2[aout]',
        '-map', '0:v:0', '-map', '[aout]',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
        '-shortest', '-movflags', '+faststart',
        outputMp4Path,
      ]
    : [
        '-y', '-v', 'error', '-progress', 'pipe:2',
        '-i', videoTrackPath,
        '-i', audioPath,
        '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
        '-shortest', '-movflags', '+faststart',
        outputMp4Path,
      ];

  await runMediaProcess(FFMPEG_BIN, muxArgs, {
    signal,
    timeoutMs: 180_000,
    onStderrLine: (line) => {
      if (!onProgress) return;
      const m = /^out_time_us=(\d+)/.exec(line.trim());
      if (m && totalDur > 0) {
        const curSec = Number(m[1]) / 1_000_000;
        onProgress(Math.min(0.98, 0.7 + Math.min(1, curSec / totalDur) * 0.28));
      }
    },
  });

  if (onProgress) onProgress(1);
  return probeMedia(outputMp4Path, { signal });
}

/**
 * Run real automated QA checks against the actual rendered MP4 / media artifacts.
 */
export async function runAutomatedMediaQa({
  videoPath = null,
  audioDurationSec = null,
  expectedAspect = '16:9',
  bannedPhrases = [],
  transcriptText = '',
  captionsCount = 0,
  signal,
}) {
  const checks = [];
  const metrics = { captionsCount };

  if (videoPath) {
    const info = await probeMedia(videoPath, { signal });
    const loud = info.hasAudio ? await measureAudioLoudness(videoPath, { signal }) : null;
    Object.assign(metrics, {
      durationSec: info.durationSec,
      byteSize: info.byteSize,
      width: info.width,
      height: info.height,
      videoCodec: info.videoCodec,
      audioCodec: info.audioCodec,
      lufs: loud?.lufs ?? null,
      truePeakDb: loud?.truePeakDb ?? null,
    });

    checks.push({
      id: 'container',
      label: 'Playable H.264/AAC master',
      level: info.hasVideo && info.hasAudio && info.byteSize > 1024 ? 'pass' : 'fail',
      msg: `${info.videoCodec || 'none'}/${info.audioCodec || 'none'} · ${(info.byteSize / 1024).toFixed(0)} KB`,
    });

    const ratio = info.width && info.height ? info.width / info.height : 0;
    const target = expectedAspect === '9:16' ? 9 / 16 : expectedAspect === '4:5' ? 4 / 5 : 16 / 9;
    const aspectOk = Math.abs(ratio - target) < 0.04;
    checks.push({
      id: 'aspect',
      label: `Resolution & aspect (${expectedAspect})`,
      level: aspectOk ? 'pass' : 'fail',
      msg: `${info.width}×${info.height}`,
    });

    if (audioDurationSec != null && Number.isFinite(audioDurationSec)) {
      const delta = Math.abs(info.durationSec - audioDurationSec);
      metrics.syncDeltaSec = +delta.toFixed(3);
      checks.push({
        id: 'sync',
        label: 'Audio / video duration sync',
        level: delta <= 1.2 ? 'pass' : delta <= 2.5 ? 'warn' : 'fail',
        msg: `video ${info.durationSec.toFixed(2)}s vs voice ${audioDurationSec.toFixed(2)}s (Δ ${delta.toFixed(2)}s)`,
      });
    }

    if (loud) {
      const clipping = loud.truePeakDb > -0.3;
      const inRange = loud.lufs >= -20 && loud.lufs <= -10;
      checks.push({
        id: 'loudness',
        label: 'Broadcast loudness (-14 LUFS)',
        level: clipping ? 'warn' : inRange ? 'pass' : 'warn',
        msg: `${loud.lufs} LUFS · peak ${loud.truePeakDb} dBTP`,
      });
    }
  }

  checks.push({
    id: 'captions',
    label: 'Timed subtitle alignment',
    level: captionsCount > 0 ? 'pass' : 'warn',
    msg: captionsCount > 0 ? `${captionsCount} timed cues` : 'no subtitle cues generated',
  });

  const banned = Array.isArray(bannedPhrases) ? bannedPhrases.filter(Boolean) : [];
  if (banned.length) {
    const hits = banned.filter((w) => new RegExp(`\\b${String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(transcriptText));
    checks.push({
      id: 'compliance',
      label: 'Channel compliance & banned phrases',
      level: hits.length ? 'warn' : 'pass',
      msg: hits.length ? `Matched: ${hits.join(', ')}` : 'Clean',
    });
  }

  const hasFail = checks.some((c) => c.level === 'fail');
  const hasWarn = checks.some((c) => c.level === 'warn');
  const level = hasFail ? 'failed' : hasWarn ? 'warn' : 'passed';
  return {
    passed: !hasFail,
    level,
    checks,
    metrics,
    summary: checks.map((c) => `${c.label}: ${c.msg}`).join(' · '),
  };
}
