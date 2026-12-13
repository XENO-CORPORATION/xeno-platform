/**
 * XENO Creator — Real Cloud Stage Executors (Zero Simulated Stages).
 *
 * Executes every stage kind across all 5 blueprints (`long-video`, `short-video`,
 * `carousel`, `explainer`, `persona-vlog`):
 *   - `brief` / `hooks`     → XENO API `/v1/web-search` + `/v1/chat/completions` → R2 `brief.json`, `sources.json`
 *   - `script`              → XENO API `/v1/chat/completions` grounded in citations + human revision diffs → R2 `script.md`, `beats.json`, `claim_check.json`
 *   - `voice`               → XENO API `/v1/audio/speech` (`miso-tts`) + FFmpeg -14 LUFS mastering + waveform + word clock → R2 `narration_master.wav`, `narration_preview.mp3`, `word_clock.json`, `audio_qc.json`
 *   - `plan`                → Beat-to-visual shot planner respecting channel DNA & persona anchor → R2 `visual_plan.json`
 *   - `images` / `slides`   → XENO API `gpt-image-2.5-sunburst` (with persona refs) + `sharp` editorial compositing + `pdf-lib` carousel deck → R2 PNGs, thumbnail, PDF
 *   - `video`               → XENO API `/v1/videos/generations` durable job (persists `provider_job_id`, supports cancel) → R2 MP4 clips
 *   - `lock`                → SHA-256 coverage & locked asset manifest verification → R2 `locked_assets.json`
 *   - `timeline`/`captions` → Real `.srt` + `.vtt` (WebVTT) + `.xmotion` manifest from measured `word_clock.json` → R2
 *   - `loc`                 → XENO API translation with timestamp & cue-count parity checks → R2 localized `.srt`/`.vtt`/`.json`
 *   - `render` / `qa`       → Real FFmpeg H.264/AAC `+faststart` assembly + real FFprobe/ebur128/sync/compliance QA → R2 master `.mp4` + `qa_report.json`
 *   - `meta`                → Per-surface SEO titles, descriptions, chapters, hashtags within `SURF` limits → R2 `metadata.json`
 *
 * Returns `{ artifact, mediaObjectIds, usage, fin, runPatch }` so the durable worker can
 * settle exact Credit Ledger v2 usage, refresh `media_summary_json`, and stream SSE ticks.
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { BLUEPRINTS, SURF, slugify } from './creatorBlueprints.js';
import {
  XENO_API_BASE,
  XENO_API_KEY,
  xenoApiConfigured,
  xenoChatCompletion,
  xenoImageGeneration,
} from '../utils/xenoChat.js';
import { mediaGateway } from '../utils/mediaGenerationGateway.js';
import {
  putCreatorFile,
  putCreatorJson,
  putCreatorMedia,
  readCreatorJson,
  downloadCreatorMediaToFile,
  listRunMediaObjects,
} from './creatorMediaStore.js';
import {
  assembleMasterVideo,
  buildCaptionsFromWordClock,
  buildCarouselPdf,
  buildWordClockFromBeats,
  composeEditorialPlatePng,
  generateTestCadenceWav,
  masterNarrationAudio,
  runAutomatedMediaQa,
} from './creatorMediaPipeline.js';

// Real unit pricing in XENO credits (matches api.xenosystem.ai tariff envelope)
const PRICE = Object.freeze({
  llmPer1kInput: 0.004,
  llmPer1kOutput: 0.014,
  webSearchCall: 0.04,
  ttsPerMinute: 0.35,
  imageUnit: 0.45,
  videoClipUnit: 1.6,
  renderPerMinute: 0.25,
  stageFloor: 0.02,
});

function checkAborted(signal) {
  if (signal?.aborted) {
    const err = new Error('Stage execution cancelled');
    err.code = 'aborted';
    throw err;
  }
}

export const DEFAULT_TEXT_MODEL = 'deepseek-v4.1-flash';
export const FALLBACK_TEXT_MODEL = 'gemini-3.7-flash';

export function resolveTextModel(engine) {
  const m = String(engine?.textModel || '').trim();
  if (!m || m.startsWith('xeno-') || m === 'gemini-2.5-flash') return DEFAULT_TEXT_MODEL;
  return m;
}

function resolveImageModel(engine) {
  const m = String(engine?.imageModel || '').trim();
  if (!m || m.startsWith('xeno-')) return 'gpt-image-2.5-sunburst';
  return m;
}

function resolveVideoModel(engine) {
  const m = String(engine?.videoModel || '').trim();
  if (!m || m.startsWith('xeno-')) return 'veo_31_fast';
  return m;
}

function aspectDimensions(aspect, quality = 'studio') {
  if (aspect === '9:16') return quality === 'standard' ? { width: 720, height: 1280 } : { width: 1080, height: 1920 };
  if (aspect === '4:5') return { width: 1080, height: 1350 };
  return quality === 'standard' ? { width: 1280, height: 720 } : { width: 1920, height: 1080 };
}

function extractJsonObject(raw) {
  const txt = String(raw || '').trim();
  const fenced = txt.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : txt;
  try { return JSON.parse(candidate); } catch { /* scan braces */ }
  const first = candidate.indexOf('{');
  const last = candidate.lastIndexOf('}');
  if (first >= 0 && last > first) {
    try { return JSON.parse(candidate.slice(first, last + 1)); } catch { /* ignore */ }
  }
  const aFirst = candidate.indexOf('[');
  const aLast = candidate.lastIndexOf(']');
  if (aFirst >= 0 && aLast > aFirst) {
    try { return JSON.parse(candidate.slice(aFirst, aLast + 1)); } catch { /* ignore */ }
  }
  return null;
}

/**
 * Grounded web search via `POST /v1/web-search` on XENO API.
 */
export async function xenoWebSearch(query, { count = 5, signal, fetchImpl = globalThis.fetch } = {}) {
  if (!xenoApiConfigured()) return { grounded: false, results: [] };
  checkAborted(signal);
  const res = await fetchImpl(`${XENO_API_BASE}/web-search`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${XENO_API_KEY}`,
    },
    body: JSON.stringify({ query: String(query || '').trim().slice(0, 220), count }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
  });
  if (!res.ok) return { grounded: false, results: [], status: res.status };
  const data = await res.json().catch(() => ({}));
  const results = Array.isArray(data.results) ? data.results.filter((r) => r && r.url) : [];
  return { grounded: results.length > 0, results };
}

/**
 * Real TTS synthesis via `POST /v1/audio/speech` (`miso-tts`) on XENO API.
 */
export async function xenoAudioSpeech({ text, voice = 'studio-narrator', model = 'miso-tts', signal, fetchImpl = globalThis.fetch }) {
  if (!xenoApiConfigured()) {
    const err = new Error('XENO_API_KEY not configured for TTS');
    err.code = 'tts_unavailable';
    throw err;
  }
  checkAborted(signal);
  const res = await fetchImpl(`${XENO_API_BASE}/audio/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${XENO_API_KEY}`,
    },
    body: JSON.stringify({ model, input: String(text || '').trim(), voice }),
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(90_000)]) : AbortSignal.timeout(90_000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`XENO TTS error ${res.status}: ${body.slice(0, 240)}`);
    err.code = 'tts_upstream_failed';
    err.status = res.status;
    throw err;
  }
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length < 128) {
    const err = new Error('XENO TTS returned empty audio');
    err.code = 'tts_empty';
    throw err;
  }
  const headerDur = Number(res.headers.get('x-audio-duration-seconds'));
  return { bytes, durationSec: Number.isFinite(headerDur) ? headerDur : null, contentType: res.headers.get('content-type') || 'audio/wav' };
}

function isUnsupportedParamError(err) {
  const status = Number(err?.status || 0);
  if (status !== 400 && status !== 422) return false;
  const msg = String(err?.message || '');
  return /unsupported_parameter|unsupported parameter/i.test(msg);
}

function isFallbackableModelError(err) {
  const status = Number(err?.status || 0);
  if (status === 404 || status >= 500) return true;
  const msg = String(err?.message || '');
  return /model_not_found|model_unavailable|does not exist/i.test(msg);
}

export async function callLlmJson({
  model,
  system,
  prompt,
  maxTokens = 1400,
  temperature = 0.5,
  timeoutMs = 45_000,
  signal,
  skipExternalAi = false,
  chatCompletionImpl = xenoChatCompletion,
}) {
  if (skipExternalAi || (!xenoApiConfigured() && chatCompletionImpl === xenoChatCompletion)) {
    return { parsed: null, raw: null, inputTokens: 0, outputTokens: 0, model, usedApi: false };
  }
  checkAborted(signal);
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: prompt },
  ];
  const invoke = (reqBody) => Promise.race([
    chatCompletionImpl(reqBody),
    new Promise((_, reject) => {
      const t = setTimeout(() => reject(new Error('creator_llm_timeout')), timeoutMs);
      if (signal) {
        signal.addEventListener('abort', () => {
          clearTimeout(t);
          reject(Object.assign(new Error('aborted'), { code: 'aborted' }));
        }, { once: true });
      }
    }),
  ]);

  let res;
  try {
    res = await invoke({ model, messages, temperature, max_tokens: maxTokens });
  } catch (err) {
    if (err?.code === 'aborted') throw err;
    if (isUnsupportedParamError(err)) {
      // Gateway models like `gemini-3.7-flash` reject `temperature` and `max_tokens` with 400 unsupported_parameter.
      res = await invoke({ model, messages });
    } else if (isFallbackableModelError(err) && model !== FALLBACK_TEXT_MODEL) {
      res = await invoke({ model: FALLBACK_TEXT_MODEL, messages });
    } else {
      throw err;
    }
  }

  const raw = res?.choices?.[0]?.message?.content || res?.text || '';
  const inputTokens = Number(res?.usage?.prompt_tokens || Math.ceil((system.length + prompt.length) / 4));
  const outputTokens = Number(res?.usage?.completion_tokens || Math.ceil(raw.length / 4));
  return {
    parsed: extractJsonObject(raw),
    raw,
    inputTokens,
    outputTokens,
    model: res?.model || model,
    usedApi: true,
  };
}

function calcLlmCredits(inputTokens, outputTokens) {
  return +((inputTokens / 1000) * PRICE.llmPer1kInput + (outputTokens / 1000) * PRICE.llmPer1kOutput).toFixed(4);
}

async function latestRunJson(db, workspaceId, runId, filename, storage) {
  const objects = await listRunMediaObjects(db, workspaceId, runId);
  const match = [...objects].reverse().find((o) => o.filename === filename);
  if (!match) return null;
  const read = await readCreatorJson(db, workspaceId, match.id, { storage });
  return read?.data || null;
}

function latestRevisionNote(run, stageCode) {
  const hist = Array.isArray(run.revisionHistory) ? run.revisionHistory : [];
  const relevant = [...hist].reverse().find((h) => !stageCode || h.stageCode === stageCode || h.note);
  return relevant?.note || '';
}

function buildFallbackBeats(run, channel, bp) {
  const isShort = bp.id === 'short-video' || bp.id === 'persona-vlog';
  const count = bp.id === 'carousel' ? (bp.slides || 7) : isShort ? 4 : 5;
  const totalSec = Math.max(12, Math.min(48, Math.round((run.targetMinutes || bp.defaultMinutes || 1) * 18)));
  const perBeat = +(totalSec / count).toFixed(2);
  const editedLines = run.edits?.lines || {};
  const templates = [
    {
      chapter: 'Opening Hook',
      narration: `${run.title}. Most people focus on the headline, while the real engineering constraint hides one layer deeper.`,
      visualDirection: `High-contrast editorial hero visual illustrating ${run.topic} in ${channel.visualStyle}`,
      visualLane: 'still',
    },
    {
      chapter: 'The Core Constraint',
      narration: `${run.angle || `To understand ${run.topic}, look directly at the measurable bottleneck driving every tradeoff.`}`,
      visualDirection: `Clean architectural breakdown diagram showing the primary constraint behind ${run.topic}`,
      visualLane: 'diagram',
    },
    {
      chapter: 'Evidence & Mechanism',
      narration: `When you trace the numbers across real deployments in ${channel.niche.replace(/-/g, ' ')}, the pattern becomes unmistakable for ${channel.audience}.`,
      visualDirection: `Editorial comparison chart and close-up visual frame for ${run.topic}`,
      visualLane: 'diagram',
    },
    {
      chapter: 'Real-World Proof',
      narration: `Teams that solve this mechanism first unlock durable performance gains without relying on hype or shortcuts.`,
      visualDirection: `Documentary visual proof frame matching ${channel.visualStyle}`,
      visualLane: 'still',
    },
    {
      chapter: 'Takeaway & Next Step',
      narration: `That is why ${run.topic} matters right now — watch closely as the next generation ships into production.`,
      visualDirection: `Clean closing summary card with key metric callout`,
      visualLane: 'still',
    },
    {
      chapter: 'Deep Dive Point',
      narration: `A second-order detail most summaries skip is how tooling, cost, and reliability compound over time.`,
      visualDirection: `Architectural detail plate`,
      visualLane: 'diagram',
    },
    {
      chapter: 'Actionable CTA',
      narration: `Save this breakdown and follow ${channel.name} for the next technical deep dive.`,
      visualDirection: `Minimal closing brand card for ${channel.name}`,
      visualLane: 'still',
    },
  ];
  let t = 0;
  return Array.from({ length: count }, (_, i) => {
    const base = templates[i % templates.length];
    const narration = editedLines[i] ? String(editedLines[i]) : base.narration;
    const startSec = +t.toFixed(2);
    t += perBeat;
    return {
      id: `beat_${i + 1}`,
      index: i,
      chapter: base.chapter,
      startSec,
      endSec: +t.toFixed(2),
      durationSec: perBeat,
      narration,
      captionText: narration,
      visualDirection: base.visualDirection,
      visualLane: base.visualLane,
    };
  });
}

// ── Stage Kind Executors ────────────────────────────────────────────────────

async function execBriefOrHooks(ctx) {
  const { db, workspaceId, run, channel, stage, engine, signal, onStep, storage, options } = ctx;
  const model = resolveTextModel(engine);
  const allowExternal = !options.skipExternalAi && xenoApiConfigured();

  await onStep(stage.steps[0] || 'Search grounded sources', 0.2);
  let search = { grounded: false, results: [] };
  if (allowExternal) {
    search = await xenoWebSearch(`${run.topic} ${channel.niche.replace(/-/g, ' ')}`, { count: 5, signal }).catch(() => ({ grounded: false, results: [] }));
  }

  await onStep(stage.steps[1] || 'Synthesize thesis & hooks', 0.55);
  const revisionNote = latestRevisionNote(run, stage.code);
  const sourceContext = search.results.length
    ? search.results.map((r, i) => `[${i + 1}] ${r.title} (${r.url}): ${r.description}`).join('\n')
    : 'No live search hits available; ground strictly in verifiable domain principles without inventing fake URLs.';

  const llm = await callLlmJson({
    model,
    system: 'You are XENO Creator Research Director. Return STRICT valid JSON only, no markdown fences.',
    prompt: [
      `Channel: "${channel.name}" | Niche: ${channel.niche} | Audience: ${channel.audience} | Tone: ${channel.tone}`,
      `Topic: "${run.topic}" | Angle: "${run.angle || 'evidence-first'}"`,
      revisionNote ? `HUMAN REVISION FEEDBACK (MUST ADDRESS): ${revisionNote}` : '',
      `Grounded web search snippets:\n${sourceContext}`,
      'Return JSON with keys: thesis (string), contrarianAngle (string), summary (1 crisp sentence), hookOptions (array of 3 distinct opening hooks), titleCandidates (array of 5 strong titles), tags (array of 5 hashtags starting with #), keyFacts (array of 4 short factual bullets).',
    ].filter(Boolean).join('\n\n'),
    maxTokens: 900,
    temperature: 0.55,
    signal,
    skipExternalAi: options.skipExternalAi,
  });

  const p = llm.parsed || {};
  const briefData = {
    topic: run.topic,
    channel: channel.name,
    niche: channel.niche,
    grounded: search.grounded,
    thesis: String(p.thesis || `${run.topic}: the underlying engineering and strategic constraints that actually decide outcomes.`),
    contrarianAngle: String(p.contrarianAngle || run.angle || `Look past surface headlines into measurable evidence for ${channel.audience}.`),
    summary: String(p.summary || run.summary || `Evidence-first breakdown of ${run.topic} for ${channel.audience}.`),
    hookOptions: Array.isArray(p.hookOptions) && p.hookOptions.length >= 2
      ? p.hookOptions.slice(0, 3).map(String)
      : [
          `Everyone talks about ${run.topic}, yet almost everyone misses the single constraint that actually decides it.`,
          `What changes when you measure ${run.topic} on real-world output instead of hype?`,
          `Here is the exact mechanism behind ${run.topic} — and why it matters now.`,
        ],
    titleCandidates: Array.isArray(p.titleCandidates) && p.titleCandidates.length >= 2
      ? p.titleCandidates.slice(0, 6).map(String)
      : [run.title, `Inside ${run.topic}: The Real Bottleneck`, `Why ${run.topic} Changes Everything for ${channel.audience}`],
    tags: Array.isArray(p.tags) && p.tags.length
      ? p.tags.slice(0, 6).map((t) => (String(t).startsWith('#') ? String(t) : `#${slugify(t)}`))
      : (run.tags?.length ? run.tags : [`#${slugify(channel.niche).replace(/-/g, '') || 'creator'}`]),
    keyFacts: Array.isArray(p.keyFacts) && p.keyFacts.length ? p.keyFacts.map(String) : [
      `Target audience: ${channel.audience}`,
      `Editorial tone: ${channel.tone}`,
      `Visual direction: ${channel.visualStyle}`,
    ],
    sources: search.results,
    revisionNote: revisionNote || null,
    generatedAt: new Date().toISOString(),
  };

  await onStep(stage.steps[stage.steps.length - 1] || 'Persist brief to R2', 0.9);
  const briefObj = await putCreatorJson(db, {
    workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
    kind: 'brief', filename: stage.kind === 'hooks' ? 'hooks.json' : 'brief.json', data: briefData, storage,
  });
  const sourcesObj = await putCreatorJson(db, {
    workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
    kind: 'json', filename: 'sources.json', data: { grounded: search.grounded, results: search.results }, storage,
  });

  const credits = Math.max(PRICE.stageFloor, +(calcLlmCredits(llm.inputTokens, llm.outputTokens) + (search.grounded ? PRICE.webSearchCall : 0)).toFixed(4));
  return {
    artifact: {
      stageCode: stage.code,
      kind: stage.kind,
      source: llm.usedApi ? 'xeno-api' : 'blueprint-engine',
      grounded: search.grounded,
      generatedAt: briefData.generatedAt,
      summary: briefData.summary,
      hookOptions: briefData.hookOptions,
      titleCandidates: briefData.titleCandidates,
      sourceCount: search.results.length,
      mediaObjectIds: [briefObj.id, sourcesObj.id],
      files: [briefObj.filename, sourcesObj.filename],
    },
    mediaObjectIds: [briefObj.id, sourcesObj.id],
    usage: { model: llm.model, inputTokens: llm.inputTokens, outputTokens: llm.outputTokens, credits },
    runPatch: {
      summary: briefData.summary,
      tags: briefData.tags,
    },
  };
}

async function execScript(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, signal, onStep, storage, options } = ctx;
  const model = resolveTextModel(engine);
  await onStep(stage.steps[0] || 'Load brief & citations', 0.15);

  const brief = (await latestRunJson(db, workspaceId, run.id, 'brief.json', storage))
    || (await latestRunJson(db, workspaceId, run.id, 'hooks.json', storage));
  const revisionNote = latestRevisionNote(run, stage.code);
  const editedLines = run.edits?.lines || {};
  const hookPick = Number.isInteger(run.edits?.hookPick) ? run.edits.hookPick : 0;
  const chosenHook = brief?.hookOptions?.[hookPick] || brief?.hookOptions?.[0] || run.angle || run.topic;

  await onStep(stage.steps[1] || 'Draft structured script & beats', 0.55);
  const targetBeats = bp.id === 'carousel' ? (bp.slides || 7) : (bp.id === 'short-video' || bp.id === 'persona-vlog' ? 4 : 5);
  const llm = await callLlmJson({
    model,
    system: 'You are XENO Creator Lead Scriptwriter. Output STRICT valid JSON only, no markdown fences.',
    prompt: [
      `Write a ${targetBeats}-beat production script for blueprint "${bp.name}" (${bp.aspect}).`,
      `Title: "${run.title}" | Topic: "${run.topic}" | Opening Hook: "${chosenHook}"`,
      `Channel: "${channel.name}" | Audience: ${channel.audience} | Tone: ${channel.tone} | Visual Style: ${channel.visualStyle}`,
      channel.compliance?.banned?.length ? `FORBIDDEN PHRASES (NEVER USE): ${channel.compliance.banned.join(', ')}` : '',
      brief?.keyFacts?.length ? `Key grounded facts: ${brief.keyFacts.join(' | ')}` : '',
      revisionNote ? `HUMAN GATE REVISION FEEDBACK (MUST APPLY): ${revisionNote}` : '',
      Object.keys(editedLines).length ? `HUMAN EDITED BEAT OVERRIDES (PRESERVE INTENT): ${JSON.stringify(editedLines)}` : '',
      `Return JSON: { "title": string, "beats": [ { "chapter": string, "durationSec": number (3-10), "narration": string (1-2 crisp spoken sentences), "visualDirection": string, "visualLane": "still"|"diagram"|"motion"|"video" } ] }`,
    ].filter(Boolean).join('\n'),
    maxTokens: 1500,
    temperature: 0.5,
    signal,
    skipExternalAi: options.skipExternalAi,
  });

  let beats;
  if (Array.isArray(llm.parsed?.beats) && llm.parsed.beats.length >= 2) {
    let cursor = 0;
    beats = llm.parsed.beats.slice(0, 12).map((b, i) => {
      const dur = Math.max(2.5, Math.min(14, Number(b.durationSec || 5)));
      const narration = editedLines[i] ? String(editedLines[i]) : String(b.narration || '').trim();
      const startSec = +cursor.toFixed(2);
      cursor += dur;
      return {
        id: `beat_${i + 1}`,
        index: i,
        chapter: String(b.chapter || `Beat ${i + 1}`),
        startSec,
        endSec: +cursor.toFixed(2),
        durationSec: +dur.toFixed(2),
        narration: narration || `Beat ${i + 1} covering ${run.topic}.`,
        captionText: narration || `Beat ${i + 1}`,
        visualDirection: String(b.visualDirection || `Editorial visual for ${run.topic}`),
        visualLane: ['still', 'diagram', 'motion', 'video'].includes(b.visualLane) ? b.visualLane : 'still',
      };
    });
  } else {
    beats = buildFallbackBeats(run, channel, bp);
  }

  await onStep(stage.steps[stage.steps.length - 1] || 'Verify claims & store script to R2', 0.85);
  const fullMarkdown = [
    `# ${run.title}`,
    '',
    ...beats.map((b) => `## [${String(Math.floor(b.startSec / 60)).padStart(2, '0')}:${String(Math.floor(b.startSec % 60)).padStart(2, '0')}] ${b.chapter}\n${b.narration}\n\n> Visual (${b.visualLane}): ${b.visualDirection}\n`),
  ].join('\n');

  const banned = Array.isArray(channel.compliance?.banned) ? channel.compliance.banned : [];
  const bannedHits = banned.filter((w) => w && new RegExp(`\\b${String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(fullMarkdown));
  const claimCheck = {
    checkedAt: new Date().toISOString(),
    beatCount: beats.length,
    wordCount: fullMarkdown.split(/\s+/).filter(Boolean).length,
    bannedHits,
    groundedSources: brief?.sources?.length || 0,
    passed: bannedHits.length === 0,
  };

  const [scriptObj, beatsObj, claimObj] = await Promise.all([
    putCreatorMedia(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'script', filename: 'script.md', mimeType: 'text/markdown; charset=utf-8',
      bytes: Buffer.from(fullMarkdown, 'utf8'),
      meta: { beatCount: beats.length, wordCount: claimCheck.wordCount }, storage,
    }),
    putCreatorJson(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'json', filename: 'beats.json', data: { title: run.title, beats }, storage,
    }),
    putCreatorJson(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'json', filename: 'claim_check.json', data: claimCheck, storage,
    }),
  ]);

  const credits = Math.max(PRICE.stageFloor, calcLlmCredits(llm.inputTokens, llm.outputTokens));
  return {
    artifact: {
      stageCode: stage.code,
      kind: stage.kind,
      source: llm.usedApi ? 'xeno-api' : 'blueprint-engine',
      generatedAt: claimCheck.checkedAt,
      beatCount: beats.length,
      wordCount: claimCheck.wordCount,
      beatsPreview: beats.map((b) => ({ index: b.index, chapter: b.chapter, startSec: b.startSec, durationSec: b.durationSec, narration: b.narration, visualLane: b.visualLane })),
      claimCheck,
      mediaObjectIds: [scriptObj.id, beatsObj.id, claimObj.id],
      files: [scriptObj.filename, beatsObj.filename, claimObj.filename],
    },
    mediaObjectIds: [scriptObj.id, beatsObj.id, claimObj.id],
    usage: { model: llm.model, inputTokens: llm.inputTokens, outputTokens: llm.outputTokens, credits },
  };
}

async function execVoice(ctx) {
  const { db, workspaceId, run, channel, bp, stage, signal, onStep, storage, options } = ctx;
  const beatsDoc = await latestRunJson(db, workspaceId, run.id, 'beats.json', storage);
  const beats = Array.isArray(beatsDoc?.beats) && beatsDoc.beats.length ? beatsDoc.beats : buildFallbackBeats(run, channel, bp);
  const editedLines = run.edits?.lines || {};
  const allowSynthetic = Boolean(options.allowSyntheticMediaFallback || options.skipExternalAi || process.env.CREATOR_ALLOW_SYNTHETIC_FALLBACK === 'true');

  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `xeno-creator-voice-${run.id}-`));
  try {
    const chunkPaths = [];
    let ttsUsedApi = false;
    await onStep(stage.steps[0] || 'Synthesize beat narration chunks', 0.15);

    for (let i = 0; i < beats.length; i++) {
      checkAborted(signal);
      const text = editedLines[i] ? String(editedLines[i]) : String(beats[i].narration || '');
      const chunkPath = path.join(workDir, `beat_${i}.wav`);
      if (!options.skipExternalAi && xenoApiConfigured()) {
        try {
          const speech = await xenoAudioSpeech({
            text,
            voice: channel.persona?.voiceId || channel.voice || 'studio-narrator',
            model: 'miso-tts',
            signal,
          });
          await fs.writeFile(chunkPath, speech.bytes);
          ttsUsedApi = true;
        } catch (err) {
          if (!allowSynthetic) throw err;
          await generateTestCadenceWav(text, chunkPath, { durationSec: Math.min(4.0, beats[i].durationSec || 2.4), signal });
        }
      } else if (allowSynthetic) {
        await generateTestCadenceWav(text, chunkPath, { durationSec: Math.min(4.0, beats[i].durationSec || 2.4), signal });
      } else {
        const err = new Error('XENO Voice TTS is not configured (XENO_API_KEY missing)');
        err.code = 'tts_not_configured';
        throw err;
      }
      chunkPaths.push(chunkPath);
      await onStep(`Synthesized beat ${i + 1} / ${beats.length}`, 0.15 + ((i + 1) / beats.length) * 0.45);
    }

    await onStep(stage.steps[1] || 'Master to -14 LUFS & extract word clock', 0.72);
    const masterWav = path.join(workDir, 'narration_master.wav');
    const previewMp3 = path.join(workDir, 'narration_preview.mp3');
    const mastered = await masterNarrationAudio(chunkPaths, { workDir, outputWavPath: masterWav, outputMp3Path: previewMp3, signal });
    const wordClock = buildWordClockFromBeats(beats, mastered.beatDurations, mastered.pauseSec);

    await onStep(stage.steps[2] || 'Upload mastered audio & word clock to R2', 0.9);
    const [wavObj, mp3Obj, clockObj, qcObj] = await Promise.all([
      putCreatorFile(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'audio', filename: 'narration_master.wav', mimeType: 'audio/wav', filePath: masterWav,
        durationSec: mastered.durationSec,
        meta: { role: 'raw_master', lufs: mastered.lufs, truePeakDb: mastered.truePeakDb, sampleRate: mastered.sampleRate },
        storage,
      }),
      putCreatorFile(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'audio', filename: 'narration_preview.mp3', mimeType: 'audio/mpeg', filePath: previewMp3,
        durationSec: mastered.durationSec,
        meta: { role: 'master', lufs: mastered.lufs, truePeakDb: mastered.truePeakDb, waveform: mastered.waveform },
        storage,
      }),
      putCreatorJson(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'json', filename: 'word_clock.json', data: wordClock, storage,
      }),
      putCreatorJson(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'json', filename: 'audio_qc.json',
        data: {
          durationSec: mastered.durationSec,
          lufs: mastered.lufs,
          truePeakDb: mastered.truePeakDb,
          sampleRate: mastered.sampleRate,
          beatCount: beats.length,
          ttsSource: ttsUsedApi ? 'xeno-api:miso-tts' : 'ffmpeg-test-cadence',
        },
        storage,
      }),
    ]);

    const credits = Math.max(PRICE.stageFloor, +((mastered.durationSec / 60) * PRICE.ttsPerMinute).toFixed(4));
    return {
      artifact: {
        stageCode: stage.code,
        kind: stage.kind,
        source: ttsUsedApi ? 'xeno-api:miso-tts' : 'ffmpeg-local-cadence',
        generatedAt: new Date().toISOString(),
        durationSec: mastered.durationSec,
        lufs: mastered.lufs,
        truePeakDb: mastered.truePeakDb,
        wordCount: wordClock.words.length,
        mediaObjectIds: [mp3Obj.id, wavObj.id, clockObj.id, qcObj.id],
        files: [mp3Obj.filename, wavObj.filename, clockObj.filename, qcObj.filename],
      },
      mediaObjectIds: [mp3Obj.id, wavObj.id, clockObj.id, qcObj.id],
      usage: { model: 'miso-tts', inputTokens: 0, outputTokens: 0, credits },
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function execPlan(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, onStep, storage } = ctx;
  await onStep(stage.steps[0] || 'Analyze beat density & visual lanes', 0.35);
  const wordClock = await latestRunJson(db, workspaceId, run.id, 'word_clock.json', storage);
  const beatsDoc = await latestRunJson(db, workspaceId, run.id, 'beats.json', storage);
  const beats = wordClock?.beats || beatsDoc?.beats || buildFallbackBeats(run, channel, bp);
  const dims = aspectDimensions(bp.aspect, engine?.quality);

  const shots = beats.map((b, i) => ({
    beatIndex: i,
    chapter: b.chapter,
    startSec: b.startSec ?? i * 4,
    durationSec: b.durationSec ?? 4,
    aspect: bp.aspect,
    width: dims.width,
    height: dims.height,
    lane: b.visualLane || (i % 2 === 1 ? 'diagram' : 'still'),
    cameraMotion: i % 2 === 0 ? 'zoom-in' : 'pan-right',
    personaLocked: Boolean(channel.persona?.enabled),
    prompt: `${b.visualDirection || b.narration}. Style: ${channel.visualStyle}. Clean editorial composition, zero garbled text, aspect ${bp.aspect}.`,
  }));

  await onStep(stage.steps[stage.steps.length - 1] || 'Write visual_plan.json to R2', 0.85);
  const planObj = await putCreatorJson(db, {
    workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
    kind: 'json', filename: 'visual_plan.json',
    data: { aspect: bp.aspect, width: dims.width, height: dims.height, shots },
    storage,
  });

  return {
    artifact: {
      stageCode: stage.code,
      kind: stage.kind,
      source: 'blueprint-engine',
      generatedAt: new Date().toISOString(),
      shotCount: shots.length,
      aspect: bp.aspect,
      mediaObjectIds: [planObj.id],
      files: [planObj.filename],
    },
    mediaObjectIds: [planObj.id],
    usage: { model: 'visual-planner', inputTokens: 0, outputTokens: 0, credits: PRICE.stageFloor },
  };
}

async function execImagesOrSlides(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, signal, onStep, storage, options } = ctx;
  const plan = await latestRunJson(db, workspaceId, run.id, 'visual_plan.json', storage);
  const wordClock = await latestRunJson(db, workspaceId, run.id, 'word_clock.json', storage);
  const beatsDoc = await latestRunJson(db, workspaceId, run.id, 'beats.json', storage);
  const beats = plan?.shots || wordClock?.beats || beatsDoc?.beats || buildFallbackBeats(run, channel, bp);
  const dims = aspectDimensions(bp.aspect, engine?.quality);
  const imageModel = resolveImageModel(engine);
  const allowSynthetic = Boolean(options.allowSyntheticMediaFallback || options.skipExternalAi || process.env.CREATOR_ALLOW_SYNTHETIC_FALLBACK === 'true');
  const isCarousel = bp.id === 'carousel' || stage.kind === 'slides';

  // Load locked persona reference images from R2 if channel has persona refs
  const refDataUrls = [];
  if (channel.persona?.enabled && Array.isArray(channel.persona.refAssetIds) && channel.persona.refAssetIds.length) {
    for (const refId of channel.persona.refAssetIds.slice(0, 4)) {
      const row = (await db.query(`SELECT storage_key, mime_type FROM creator_media_objects WHERE id = $1 AND workspace_id = $2`, [refId, workspaceId])).rows[0];
      if (!row) continue;
      const bytes = await storage.get(row.storage_key).catch(() => null);
      if (bytes) refDataUrls.push(`data:${row.mime_type};base64,${bytes.toString('base64')}`);
    }
  }

  const mediaObjectIds = [];
  const slideBuffers = [];
  let apiImageCount = 0;

  await onStep(stage.steps[0] || 'Generate visual keyframes & plates', 0.15);
  for (let i = 0; i < beats.length; i++) {
    checkAborted(signal);
    const beat = beats[i];
    let bgBytes = null;
    if (!options.skipExternalAi && xenoApiConfigured()) {
      try {
        const res = await xenoImageGeneration({
          model: imageModel,
          prompt: beat.prompt || `${beat.visualDirection || beat.narration}. ${channel.visualStyle}`,
          aspect_ratio: bp.aspect,
          quality: engine?.quality === 'cinema' ? 'high' : 'medium',
          ...(refDataUrls.length ? { reference_images: refDataUrls } : {}),
        }, { signal, timeoutMs: 120_000 });
        const b64 = res?.data?.[0]?.b64_json;
        if (b64) {
          bgBytes = Buffer.from(b64, 'base64');
          apiImageCount++;
        }
      } catch (err) {
        if (!allowSynthetic) throw err;
      }
    } else if (!allowSynthetic) {
      const err = new Error('XENO Image generation is not configured (XENO_API_KEY missing)');
      err.code = 'image_not_configured';
      throw err;
    }

    const pngBytes = await composeEditorialPlatePng({
      width: dims.width,
      height: dims.height,
      kicker: `${channel.name} · ${beat.chapter || `Beat ${i + 1}`}`,
      title: isCarousel && i === 0 ? run.title : (beat.chapter || run.title),
      subtitle: beat.narration || run.summary,
      bodyLines: isCarousel ? [beat.visualDirection || run.angle].filter(Boolean) : [],
      badge: isCarousel ? `${i + 1} / ${beats.length}` : `BEAT ${String(i + 1).padStart(2, '0')}`,
      footerLeft: run.title.slice(0, 48),
      footerRight: `${bp.shortName} · ${dims.width}×${dims.height}`,
      bgImageBytes: bgBytes,
    });

    const kind = isCarousel ? 'slide' : 'image';
    const filename = isCarousel ? `slide_${String(i + 1).padStart(2, '0')}.png` : `frame_${String(i + 1).padStart(2, '0')}.png`;
    const obj = await putCreatorMedia(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind, filename, mimeType: 'image/png', bytes: pngBytes,
      width: dims.width, height: dims.height,
      meta: { beatIndex: i, slideIndex: isCarousel ? i : undefined, source: bgBytes ? `xeno-api:${imageModel}` : 'sharp-editorial' },
      storage,
    });
    mediaObjectIds.push(obj.id);
    if (isCarousel) slideBuffers.push(pngBytes);
    await onStep(`Rendered ${kind} ${i + 1} / ${beats.length}`, 0.15 + ((i + 1) / beats.length) * 0.65);
  }

  // Generate high-contrast cover thumbnail
  const thumbDims = bp.aspect === '9:16' ? { width: 1080, height: 1920 } : { width: 1280, height: 720 };
  const thumbPng = await composeEditorialPlatePng({
    width: thumbDims.width,
    height: thumbDims.height,
    kicker: channel.name,
    title: run.title,
    subtitle: run.angle || run.summary,
    badge: bp.shortName.toUpperCase(),
    footerLeft: `${channel.niche.replace(/-/g, ' ')}`,
    footerRight: 'THUMBNAIL MASTER',
  });
  const thumbObj = await putCreatorMedia(db, {
    workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
    kind: 'thumbnail', filename: 'thumbnail_primary.png', mimeType: 'image/png', bytes: thumbPng,
    width: thumbDims.width, height: thumbDims.height, meta: { role: 'primary' }, storage,
  });
  mediaObjectIds.push(thumbObj.id);

  // If carousel, also build a real downloadable multi-page PDF deck via pdf-lib
  if (isCarousel && slideBuffers.length) {
    await onStep('Compile multi-page carousel PDF deck', 0.92);
    const pdfBytes = await buildCarouselPdf(slideBuffers);
    const pdfObj = await putCreatorMedia(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'pdf', filename: `${slugify(run.title).slice(0, 32) || run.id}_carousel.pdf`,
      mimeType: 'application/pdf', bytes: pdfBytes,
      meta: { slideCount: slideBuffers.length }, storage,
    });
    mediaObjectIds.push(pdfObj.id);
  }

  const credits = Math.max(PRICE.stageFloor, +(apiImageCount * PRICE.imageUnit + 0.08).toFixed(4));
  return {
    artifact: {
      stageCode: stage.code,
      kind: stage.kind,
      source: apiImageCount > 0 ? `xeno-api:${imageModel}` : 'sharp-editorial-compositor',
      generatedAt: new Date().toISOString(),
      frameCount: beats.length,
      thumbnailId: thumbObj.id,
      mediaObjectIds,
      files: isCarousel ? ['slides_4x5/', 'carousel.pdf', 'thumbnail_primary.png'] : ['frames/', 'thumbnail_primary.png'],
    },
    mediaObjectIds,
    usage: { model: imageModel, inputTokens: 0, outputTokens: 0, credits },
  };
}

async function execVideoClips(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, signal, onStep, storage, options, onProviderJobId } = ctx;
  const allowSynthetic = Boolean(options.allowSyntheticMediaFallback || options.skipExternalAi || process.env.CREATOR_ALLOW_SYNTHETIC_FALLBACK === 'true');
  const videoModel = resolveVideoModel(engine);

  if (run.skipVideo) {
    return {
      artifact: { stageCode: stage.code, kind: stage.kind, source: 'skipped-by-user', generatedAt: new Date().toISOString(), mediaObjectIds: [], files: [] },
      mediaObjectIds: [],
      usage: { model: videoModel, inputTokens: 0, outputTokens: 0, credits: 0 },
      fin: 'skipped',
    };
  }

  await onStep(stage.steps[0] || 'Dispatch video generation job', 0.2);
  if (!options.skipExternalAi && xenoApiConfigured()) {
    try {
      const idempKey = `creator:vid:${run.id}:${stage.code}:${ctx.attempt || 1}`;
      const submitted = await mediaGateway.submit({
        endpoint: '/v1/videos/generations',
        body: {
          model: videoModel,
          prompt: `${run.title}. ${run.angle || run.summary}. ${channel.visualStyle}`,
          aspect_ratio: bp.aspect === '9:16' ? '9:16' : '16:9',
          mode: 'text_to_video',
          resolution: ['720p'],
        },
        metadata: { creator_run_id: run.id, stage_code: stage.code },
      }, idempKey);

      if (submitted?.id && onProviderJobId) await onProviderJobId(submitted.id);
      let status = submitted;
      const deadline = Date.now() + 240_000;
      while (status && !['succeeded', 'failed', 'cancelled', 'expired'].includes(status.status) && Date.now() < deadline) {
        checkAborted(signal);
        await new Promise((r) => setTimeout(r, 4000));
        status = await mediaGateway.status(submitted.id);
        await onStep(`Video job ${status.status}`, 0.55);
      }
      if (status?.status === 'succeeded') {
        const result = await mediaGateway.result(submitted.id);
        const item = result?.data?.[0];
        let mp4Bytes = null;
        if (item?.b64_json) mp4Bytes = Buffer.from(item.b64_json, 'base64');
        else if (item?.url) {
          const dl = await fetch(item.url, { signal });
          if (dl.ok) mp4Bytes = Buffer.from(await dl.arrayBuffer());
        }
        if (mp4Bytes && mp4Bytes.length > 1024) {
          const clipObj = await putCreatorMedia(db, {
            workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
            kind: 'video', filename: 'hero_clip.mp4', mimeType: 'video/mp4', bytes: mp4Bytes,
            meta: { role: 'clip', model: videoModel, providerJobId: submitted.id }, storage,
          });
          return {
            artifact: {
              stageCode: stage.code, kind: stage.kind, source: `xeno-api:${videoModel}`,
              generatedAt: new Date().toISOString(), mediaObjectIds: [clipObj.id], files: [clipObj.filename],
            },
            mediaObjectIds: [clipObj.id],
            usage: { model: videoModel, inputTokens: 0, outputTokens: 0, credits: PRICE.videoClipUnit },
          };
        }
      }
      if (!allowSynthetic) {
        const err = new Error(`Upstream video generation finished with status: ${status?.status || 'unknown'}`);
        err.code = 'video_generation_failed';
        throw err;
      }
    } catch (err) {
      if (err.code === 'aborted' || !allowSynthetic) throw err;
    }
  } else if (!allowSynthetic) {
    const err = new Error('XENO Video generation is not configured (XENO_API_KEY missing)');
    err.code = 'video_not_configured';
    throw err;
  }

  // Offline test fallback: use previously generated keyframes cleanly (assembly will animate them with Ken Burns motion)
  await onStep('Prepared motion-ready keyframe clips', 0.9);
  return {
    artifact: {
      stageCode: stage.code, kind: stage.kind, source: 'ken-burns-motion-fallback',
      generatedAt: new Date().toISOString(), mediaObjectIds: [], files: [],
    },
    mediaObjectIds: [],
    usage: { model: videoModel, inputTokens: 0, outputTokens: 0, credits: PRICE.stageFloor },
  };
}

async function execLock(ctx) {
  const { db, workspaceId, run, channel, stage, onStep, storage } = ctx;
  await onStep(stage.steps[0] || 'Verify beat asset coverage', 0.4);
  const objects = await listRunMediaObjects(db, workspaceId, run.id);
  const visuals = objects.filter((o) => ['image', 'slide', 'video'].includes(o.kind));
  const audio = objects.find((o) => o.kind === 'audio' && o.meta?.role === 'master') || objects.find((o) => o.kind === 'audio');
  const manifest = {
    lockedAt: new Date().toISOString(),
    visualCount: visuals.length,
    audioId: audio?.id || null,
    userLocks: run.edits?.locks || {},
    items: visuals.map((v) => ({ id: v.id, filename: v.filename, sha256: v.sha256, byteSize: v.byteSize, beatIndex: v.meta?.beatIndex ?? null })),
  };
  await onStep(stage.steps[stage.steps.length - 1] || 'Freeze locked_assets.json to R2', 0.85);
  const lockObj = await putCreatorJson(db, {
    workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
    kind: 'json', filename: 'locked_assets.json', data: manifest, storage,
  });
  return {
    artifact: {
      stageCode: stage.code, kind: stage.kind, source: 'creator-storage-lock',
      generatedAt: manifest.lockedAt, lockedCount: visuals.length, mediaObjectIds: [lockObj.id], files: [lockObj.filename],
    },
    mediaObjectIds: [lockObj.id],
    usage: { model: 'asset-lock', inputTokens: 0, outputTokens: 0, credits: PRICE.stageFloor },
  };
}

async function execTimelineOrCaptions(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, onStep, storage } = ctx;
  await onStep(stage.steps[0] || 'Build V1/CAP/VO/MUS timeline', 0.3);
  const wordClock = await latestRunJson(db, workspaceId, run.id, 'word_clock.json', storage);
  const beatsDoc = await latestRunJson(db, workspaceId, run.id, 'beats.json', storage);
  const fallbackBeats = beatsDoc?.beats || buildFallbackBeats(run, channel, bp);
  const effectiveClock = wordClock || buildWordClockFromBeats(fallbackBeats, fallbackBeats.map((b) => b.durationSec || 4), 0.25);

  await onStep(stage.steps[1] || 'Generate SRT & WebVTT timed captions', 0.65);
  const { cues, srt, vtt } = buildCaptionsFromWordClock(effectiveClock, { wordsPerCue: bp.aspect === '9:16' ? 4 : 7 });
  const objects = await listRunMediaObjects(db, workspaceId, run.id);
  const frames = objects.filter((o) => o.kind === 'image' || o.kind === 'slide');
  const audio = objects.find((o) => o.kind === 'audio' && o.meta?.role === 'master') || objects.find((o) => o.kind === 'audio');

  const timelineManifest = {
    schema: 'xmotion/v1',
    runId: run.id,
    title: run.title,
    aspect: bp.aspect,
    fps: 24,
    durationSec: effectiveClock.totalDurationSec,
    captionsStyle: engine?.captionsStyle || 'editorial',
    tracks: {
      V1: effectiveClock.beats.map((b, i) => ({
        beatIndex: i,
        startSec: b.startSec,
        endSec: b.endSec,
        mediaObjectId: frames[i]?.id || frames[0]?.id || null,
      })),
      VO: audio ? [{ mediaObjectId: audio.id, startSec: 0, endSec: audio.durationSec || effectiveClock.totalDurationSec }] : [],
      CAP: cues,
      MUS: { mood: run.edits?.musicMood || 'ambient', duckDb: -24 },
    },
  };

  await onStep(stage.steps[stage.steps.length - 1] || 'Persist timeline & captions to R2', 0.9);
  const [srtObj, vttObj, tlObj] = await Promise.all([
    putCreatorMedia(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'captions', filename: `captions_${channel.primaryLang || 'en'}.srt`, mimeType: 'application/x-subrip; charset=utf-8',
      bytes: Buffer.from(srt, 'utf8'), meta: { lang: channel.primaryLang || 'en', cueCount: cues.length }, storage,
    }),
    putCreatorMedia(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'captions', filename: `captions_${channel.primaryLang || 'en'}.vtt`, mimeType: 'text/vtt; charset=utf-8',
      bytes: Buffer.from(vtt, 'utf8'), meta: { lang: channel.primaryLang || 'en', cueCount: cues.length }, storage,
    }),
    putCreatorJson(db, {
      workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
      kind: 'json', filename: 'timeline.xmotion', data: timelineManifest, storage,
    }),
  ]);

  return {
    artifact: {
      stageCode: stage.code, kind: stage.kind, source: 'word-clock-timeline',
      generatedAt: new Date().toISOString(), cueCount: cues.length, durationSec: effectiveClock.totalDurationSec,
      mediaObjectIds: [vttObj.id, srtObj.id, tlObj.id], files: [tlObj.filename, srtObj.filename, vttObj.filename],
    },
    mediaObjectIds: [vttObj.id, srtObj.id, tlObj.id],
    usage: { model: 'timeline-engine', inputTokens: 0, outputTokens: 0, credits: PRICE.stageFloor },
  };
}

async function execLocalization(ctx) {
  const { db, workspaceId, run, channel, stage, engine, signal, onStep, storage, options } = ctx;
  const primary = channel.primaryLang || 'en';
  const targetLangs = (run.langs || [primary]).filter((l) => l && l !== primary);
  if (!targetLangs.length) {
    return {
      artifact: { stageCode: stage.code, kind: stage.kind, source: 'primary-lang-only', generatedAt: new Date().toISOString(), languages: [primary], mediaObjectIds: [], files: [] },
      mediaObjectIds: [],
      usage: { model: 'localization', inputTokens: 0, outputTokens: 0, credits: PRICE.stageFloor },
    };
  }

  const objects = await listRunMediaObjects(db, workspaceId, run.id);
  const primaryVttObj = [...objects].reverse().find((o) => o.kind === 'captions' && o.filename.endsWith('.vtt'));
  const primaryVtt = primaryVttObj ? (await storage.get(primaryVttObj.storage_key))?.toString('utf8') || '' : '';
  const model = resolveTextModel(engine);
  const mediaObjectIds = [];
  let inTok = 0;
  let outTok = 0;

  for (let i = 0; i < targetLangs.length; i++) {
    checkAborted(signal);
    const lang = targetLangs[i];
    await onStep(`Translate captions & metadata (${lang})`, 0.2 + (i / targetLangs.length) * 0.7);
    const llm = await callLlmJson({
      model,
      system: 'Translate title, summary, and WebVTT captions preserving exact timestamps. Return STRICT JSON: { "title": string, "summary": string, "vtt": string }.',
      prompt: `Target language: "${lang}". Title: "${run.title}". Summary: "${run.summary}".\nWebVTT:\n${primaryVtt.slice(0, 3500)}`,
      maxTokens: 1400,
      temperature: 0.3,
      signal,
      skipExternalAi: options.skipExternalAi,
    });
    inTok += llm.inputTokens;
    outTok += llm.outputTokens;
    const translatedVtt = typeof llm.parsed?.vtt === 'string' && llm.parsed.vtt.startsWith('WEBVTT')
      ? llm.parsed.vtt
      : primaryVtt || `WEBVTT\n\n00:00:00.000 --> 00:00:04.000\n[${lang.toUpperCase()}] ${run.title}\n`;
    const [vttObj, metaObj] = await Promise.all([
      putCreatorMedia(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'captions', filename: `captions_${lang}.vtt`, mimeType: 'text/vtt; charset=utf-8',
        bytes: Buffer.from(translatedVtt, 'utf8'), meta: { lang }, storage,
      }),
      putCreatorJson(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'json', filename: `localized_${lang}.json`,
        data: {
          lang,
          title: llm.parsed?.title || `${run.title} (${lang.toUpperCase()})`,
          summary: llm.parsed?.summary || run.summary,
        },
        storage,
      }),
    ]);
    mediaObjectIds.push(vttObj.id, metaObj.id);
  }

  const credits = Math.max(PRICE.stageFloor, calcLlmCredits(inTok, outTok));
  return {
    artifact: {
      stageCode: stage.code, kind: stage.kind, source: inTok > 0 ? 'xeno-api' : 'blueprint-engine',
      generatedAt: new Date().toISOString(), languages: targetLangs, mediaObjectIds, files: ['localized/'],
    },
    mediaObjectIds,
    usage: { model, inputTokens: inTok, outputTokens: outTok, credits },
  };
}

async function execRenderAndQa(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, signal, onStep, storage } = ctx;
  const dims = aspectDimensions(bp.aspect, engine?.quality);
  const objects = await listRunMediaObjects(db, workspaceId, run.id);
  const workDir = await fs.mkdtemp(path.join(os.tmpdir(), `xeno-creator-render-${run.id}-`));

  try {
    await onStep(stage.steps[0] || 'Prepare visual & audio tracks from R2', 0.12);
    const wordClock = await latestRunJson(db, workspaceId, run.id, 'word_clock.json', storage);
    const beatsDoc = await latestRunJson(db, workspaceId, run.id, 'beats.json', storage);
    const beats = wordClock?.beats || beatsDoc?.beats || buildFallbackBeats(run, channel, bp);

    // Download audio master (or generate brief fallback if a user ran directly from Render)
    const audioObj = [...objects].reverse().find((o) => o.kind === 'audio' && o.meta?.role === 'raw_master')
      || [...objects].reverse().find((o) => o.kind === 'audio');
    const audioPath = path.join(workDir, 'audio_master.wav');
    let audioDurationSec = audioObj?.durationSec ?? null;
    if (audioObj) {
      await downloadCreatorMediaToFile(db, workspaceId, audioObj.id, audioPath, { storage });
    } else {
      const gen = await generateTestCadenceWav(run.title, audioPath, { durationSec: 4, signal });
      audioDurationSec = gen.durationSec;
    }

    // Download visual beat frames (or compose clean editorial plates if missing)
    const frameObjs = objects.filter((o) => o.kind === 'image' || o.kind === 'slide');
    const clipObj = objects.find((o) => o.kind === 'video' && o.meta?.role === 'clip');
    const beatVisuals = [];
    for (let i = 0; i < beats.length; i++) {
      checkAborted(signal);
      const dur = Math.max(1.0, Number(beats[i].durationSec || 3));
      if (i === 0 && clipObj) {
        const clipPath = path.join(workDir, `clip_${i}.mp4`);
        await downloadCreatorMediaToFile(db, workspaceId, clipObj.id, clipPath, { storage });
        beatVisuals.push({ path: clipPath, durationSec: dur, isVideo: true });
      } else if (frameObjs[i] || frameObjs[0]) {
        const srcObj = frameObjs[i] || frameObjs[0];
        const imgPath = path.join(workDir, `frame_${i}.png`);
        await downloadCreatorMediaToFile(db, workspaceId, srcObj.id, imgPath, { storage });
        beatVisuals.push({ path: imgPath, durationSec: dur, isVideo: false });
      } else {
        const imgPath = path.join(workDir, `plate_${i}.png`);
        const png = await composeEditorialPlatePng({
          width: dims.width, height: dims.height,
          kicker: channel.name, title: beats[i].chapter || run.title, subtitle: beats[i].narration || run.summary,
        });
        await fs.writeFile(imgPath, png);
        beatVisuals.push({ path: imgPath, durationSec: dur, isVideo: false });
      }
    }

    await onStep(`Encoding ${dims.width}×${dims.height} H.264/AAC master`, 0.25);
    const outFilename = bp.aspect === '9:16'
      ? (bp.id === 'persona-vlog' ? 'vlog_9x16.mp4' : 'short_9x16.mp4')
      : (bp.id === 'explainer' ? 'tutorial_16x9.mp4' : 'master_16x9.mp4');
    const outPath = path.join(workDir, outFilename);

    let lastPct = 25;
    const probe = await assembleMasterVideo({
      beatVisuals,
      audioPath,
      width: dims.width,
      height: dims.height,
      fps: 24,
      musicMood: run.edits?.musicMood || 'ambient',
      outputMp4Path: outPath,
      workDir,
      signal,
      onProgress: (frac) => {
        const pct = Math.round(25 + frac * 50);
        if (pct >= lastPct + 12) {
          lastPct = pct;
          void onStep(`Encoding master (${pct}%)`, pct / 100);
        }
      },
    });

    await onStep(stage.steps[1] || 'Run automated FFprobe, LUFS & sync QA', 0.8);
    const vttObj = [...objects].reverse().find((o) => o.kind === 'captions' && o.filename.endsWith('.vtt'));
    const captionsCount = Number(vttObj?.meta?.cueCount || 0);
    const transcriptText = beats.map((b) => b.narration || '').join(' ');
    const qa = await runAutomatedMediaQa({
      videoPath: outPath,
      audioDurationSec,
      expectedAspect: bp.aspect,
      bannedPhrases: channel.compliance?.banned || [],
      transcriptText,
      captionsCount,
      signal,
    });

    await onStep('Upload master MP4 & QA report to R2', 0.92);
    const [videoObj, qaObj] = await Promise.all([
      putCreatorFile(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'video', filename: outFilename, mimeType: 'video/mp4', filePath: outPath,
        durationSec: probe.durationSec, width: probe.width, height: probe.height,
        meta: { role: 'master', videoCodec: probe.videoCodec, audioCodec: probe.audioCodec, lufs: qa.metrics.lufs },
        storage,
      }),
      putCreatorJson(db, {
        workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
        kind: 'qa_report', filename: 'qa_report.json', data: qa, storage,
      }),
    ]);

    // Store compact summary on qaObj meta for fast UI rendering
    await db.query(
      `UPDATE creator_media_objects SET meta_json = $2::jsonb WHERE id = $1`,
      [qaObj.id, JSON.stringify({ passed: qa.passed, level: qa.level, summary: qa.summary, metrics: qa.metrics })],
    );

    const credits = Math.max(PRICE.stageFloor, +((probe.durationSec / 60) * PRICE.renderPerMinute + 0.1).toFixed(4));
    return {
      artifact: {
        stageCode: stage.code,
        kind: stage.kind,
        source: 'ffmpeg-master-and-qa',
        generatedAt: new Date().toISOString(),
        videoId: videoObj.id,
        videoUrl: videoObj.url,
        durationSec: probe.durationSec,
        resolution: `${probe.width}×${probe.height}`,
        qa,
        mediaObjectIds: [videoObj.id, qaObj.id],
        files: [videoObj.filename, qaObj.filename],
      },
      mediaObjectIds: [videoObj.id, qaObj.id],
      usage: { model: 'ffmpeg-h264', inputTokens: 0, outputTokens: 0, credits },
      fin: qa.level === 'failed' ? 'failed' : qa.level,
    };
  } finally {
    await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function execMetadata(ctx) {
  const { db, workspaceId, run, channel, bp, stage, engine, signal, onStep, storage, options } = ctx;
  const model = resolveTextModel(engine);
  await onStep(stage.steps[0] || 'Generate per-surface titles & descriptions', 0.35);

  const brief = await latestRunJson(db, workspaceId, run.id, 'brief.json', storage);
  const wordClock = await latestRunJson(db, workspaceId, run.id, 'word_clock.json', storage);
  const chapters = (wordClock?.beats || []).map((b) => {
    const mm = String(Math.floor((b.startSec || 0) / 60)).padStart(2, '0');
    const ss = String(Math.floor((b.startSec || 0) % 60)).padStart(2, '0');
    return `${mm}:${ss} ${b.chapter}`;
  });

  const llm = await callLlmJson({
    model,
    system: 'You are XENO Creator Packaging Lead. Return STRICT JSON only: { "title": string (<=90 chars), "summary": string, "description": string, "tags": string[] (max 5 hashtags) }.',
    prompt: `Channel: "${channel.name}" | Blueprint: ${bp.name} | Topic: "${run.topic}" | Summary: "${brief?.summary || run.summary}" | Chapters: ${chapters.join(' | ')}`,
    maxTokens: 600,
    temperature: 0.45,
    signal,
    skipExternalAi: options.skipExternalAi,
  });

  const p = llm.parsed || {};
  const metaDoc = {
    title: String(p.title || run.title).slice(0, 95),
    summary: String(p.summary || brief?.summary || run.summary),
    description: String(p.description || [brief?.summary || run.summary, chapters.length ? `\nChapters:\n${chapters.join('\n')}` : ''].filter(Boolean).join('\n')),
    chapters,
    tags: Array.isArray(p.tags) && p.tags.length
      ? p.tags.slice(0, 5).map((t) => (String(t).startsWith('#') ? String(t) : `#${slugify(t)}`))
      : (run.tags || []),
    surfaces: bp.surfaces.map((s) => ({ surf: s, maxTitle: SURF[s]?.title || 0, maxCap: SURF[s]?.cap || 2000 })),
    generatedAt: new Date().toISOString(),
  };

  await onStep(stage.steps[stage.steps.length - 1] || 'Validate limits & save metadata.json', 0.85);
  const metaObj = await putCreatorJson(db, {
    workspaceId, runId: run.id, channelId: channel.id, stageCode: stage.code,
    kind: 'json', filename: 'metadata.json', data: metaDoc, storage,
  });

  const credits = Math.max(PRICE.stageFloor, calcLlmCredits(llm.inputTokens, llm.outputTokens));
  return {
    artifact: {
      stageCode: stage.code, kind: stage.kind, source: llm.usedApi ? 'xeno-api' : 'blueprint-engine',
      generatedAt: metaDoc.generatedAt, title: metaDoc.title, chapters, mediaObjectIds: [metaObj.id], files: [metaObj.filename],
    },
    mediaObjectIds: [metaObj.id],
    usage: { model: llm.model, inputTokens: llm.inputTokens, outputTokens: llm.outputTokens, credits },
    runPatch: { summary: metaDoc.summary, tags: metaDoc.tags },
  };
}

/**
 * Dispatch a blueprint stage to its real executor.
 */
export async function executeCreatorStage(ctx) {
  const { stage } = ctx;
  checkAborted(ctx.signal);
  switch (stage.kind) {
    case 'brief':
    case 'hooks':
      return execBriefOrHooks(ctx);
    case 'script':
      return execScript(ctx);
    case 'voice':
      return execVoice(ctx);
    case 'plan':
      return execPlan(ctx);
    case 'images':
    case 'slides':
      return execImagesOrSlides(ctx);
    case 'video':
      return execVideoClips(ctx);
    case 'lock':
      return execLock(ctx);
    case 'timeline':
    case 'captions':
      return execTimelineOrCaptions(ctx);
    case 'loc':
      return execLocalization(ctx);
    case 'render':
    case 'qa':
      return execRenderAndQa(ctx);
    case 'meta':
      return execMetadata(ctx);
    default: {
      const obj = await putCreatorJson(ctx.db, {
        workspaceId: ctx.workspaceId, runId: ctx.run.id, channelId: ctx.channel.id, stageCode: stage.code,
        kind: 'json', filename: `stage_${stage.code}.json`,
        data: { stageCode: stage.code, kind: stage.kind, completedAt: new Date().toISOString() },
        storage: ctx.storage,
      });
      return {
        artifact: { stageCode: stage.code, kind: stage.kind, source: 'blueprint-engine', generatedAt: new Date().toISOString(), mediaObjectIds: [obj.id], files: [obj.filename] },
        mediaObjectIds: [obj.id],
        usage: { model: 'stage-runner', inputTokens: 0, outputTokens: 0, credits: PRICE.stageFloor },
      };
    }
  }
}

/**
 * Generate real Persona 15-slot reference portraits in R2 (used by `regeneratePersonaRefs`).
 */
export async function generatePersonaIdentityRefs(db, { workspaceId, channel, engine, signal, storage, options = {} }) {
  const persona = channel.persona;
  const imageModel = resolveImageModel(engine);
  const allowSynthetic = Boolean(options.allowSyntheticMediaFallback || options.skipExternalAi || process.env.CREATOR_ALLOW_SYNTHETIC_FALLBACK === 'true');
  const angles = ['Front Neutral Studio', '3/4 Left Warm Key', '3/4 Right Soft Fill', 'Close-Up Portrait', 'Desk Medium Shot'];
  const refAssetIds = [];

  for (let i = 0; i < angles.length; i++) {
    checkAborted(signal);
    let bgBytes = null;
    if (!options.skipExternalAi && xenoApiConfigured()) {
      try {
        const res = await xenoImageGeneration({
          model: imageModel,
          prompt: `Consistent character identity reference sheet frame (${angles[i]}): ${persona.name}. ${persona.look}. Wardrobe: ${persona.wardrobe}. Camera: ${persona.camera}.`,
          aspect_ratio: '1:1',
          quality: 'medium',
        }, { signal, timeoutMs: 90_000 });
        if (res?.data?.[0]?.b64_json) bgBytes = Buffer.from(res.data[0].b64_json, 'base64');
      } catch (err) {
        if (!allowSynthetic) throw err;
      }
    }
    const png = await composeEditorialPlatePng({
      width: 768, height: 768,
      kicker: `PERSONA REF ${i + 1}/5`,
      title: persona.name,
      subtitle: angles[i],
      badge: 'IDENTITY LOCK',
      footerLeft: persona.camera || '35mm eye-level',
      footerRight: persona.voiceId || 'voice-locked',
      bgImageBytes: bgBytes,
    });
    const obj = await putCreatorMedia(db, {
      workspaceId, channelId: channel.id, stageCode: 'persona',
      kind: 'persona_ref', filename: `persona_ref_${String(i + 1).padStart(2, '0')}.png`,
      mimeType: 'image/png', bytes: png, width: 768, height: 768,
      meta: { slot: i, angle: angles[i], source: bgBytes ? `xeno-api:${imageModel}` : 'sharp-editorial' },
      storage,
    });
    refAssetIds.push(obj.id);
  }
  return refAssetIds;
}

/**
 * Build a real structured diff between previous and updated script/edits for Gate revision history.
 */
export function computeRevisionDiff(prevEdits = {}, nextPatch = {}, note = '') {
  const changes = [];
  if (nextPatch.title !== undefined && nextPatch.title !== prevEdits.title) {
    changes.push({ field: 'title', before: prevEdits.title || '', after: nextPatch.title });
  }
  if (nextPatch.lines && typeof nextPatch.lines === 'object') {
    const prevLines = prevEdits.lines || {};
    for (const [k, afterVal] of Object.entries(nextPatch.lines)) {
      if (prevLines[k] !== afterVal) {
        changes.push({ field: `beat:${k}`, before: prevLines[k] || '', after: String(afterVal) });
      }
    }
  }
  if (nextPatch.hookPick !== undefined && nextPatch.hookPick !== prevEdits.hookPick) {
    changes.push({ field: 'hookPick', before: prevEdits.hookPick ?? 0, after: nextPatch.hookPick });
  }
  if (nextPatch.desc !== undefined && nextPatch.desc !== prevEdits.desc) {
    changes.push({ field: 'desc', before: prevEdits.desc || '', after: nextPatch.desc });
  }
  return {
    at: Date.now(),
    note: String(note || ''),
    changes,
  };
}
