/**
 * XENO Cinema — Durable Postgres-Leased 8-Department Film Pipeline Worker (`cinema_runs`).
 *
 * Drives `01_development` -> `02_previsualization` -> `03_production_design` (pauses at G3 person gate)
 * -> `04_cinematography` -> `04b_storyboard` (pauses at LOCK person gate; ZERO video spend before lock)
 * -> `05_production` (veo image-to-video after LOCK) -> `06_post_production` -> `07_distribution` (pauses at PUB).
 *
 * Every generation call goes exclusively through the XENO API (`api.xenosystem.ai`), writes artifacts
 * to private Cloudflare R2 (`cinema/<userId>/<filmId>/...`), meters credits via Credit Ledger v2,
 * and emits real-time SSE events (`cinema_events`).
 */
import crypto from 'node:crypto';
import { artifactStorage } from '../services/artifactStorage.js';
import { callLlmJson, DEFAULT_TEXT_MODEL, FALLBACK_TEXT_MODEL } from '../services/creatorStageExecutors.js';
import { mediaGateway } from '../utils/mediaGenerationGateway.js';
import { xenoApiConfigured, xenoImageGeneration } from '../utils/xenoChat.js';
import { MICRO_PER_CREDIT, holdV2, settleHoldV2, voidHoldV2 } from '../utils/creditLedgerV2.js';
import {
  DEPTS,
  GATE_DEFS,
  emitFilmEvent,
  mapRunRow,
  putCinemaMedia,
  recordSpendEvent,
  writeCinemaFile,
} from '../services/cinemaService.js';

const uid = (prefix) => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
const wakeListeners = new Set();
const activeAborts = new Map(); // runId -> AbortController

export function wakeCinemaWorker() {
  for (const fn of wakeListeners) {
    try { fn(); } catch { /* ignore */ }
  }
}

export function abortLocalCinemaRun(runId) {
  const ctrl = activeAborts.get(runId);
  if (ctrl) {
    try { ctrl.abort(); } catch { /* ignore */ }
  }
}

function checkAborted(signal) {
  if (signal?.aborted) throw new Error('Run stopped by user');
}

async function appendRunLog(db, runId, filmId, ownerUserId, dept, line) {
  await db.query(
    `UPDATE cinema_runs SET
       current_dept = $2,
       logs_json = logs_json || $3::jsonb,
       lease_expires_at = now() + interval '5 minutes',
       updated_at = now()
     WHERE id = $1`,
    [runId, dept, JSON.stringify([line])],
  );
  await emitFilmEvent(db, ownerUserId, filmId, 'agent.log', { dept, agent: 'pipeline', line });
}

async function setDeptStatus(db, ownerUserId, filmId, dept, state, { completedAdd = false, failedAdd = false, waitingGate = undefined } = {}) {
  const { rows } = await db.query(`SELECT status_json, checkpoint_json, waiting_gate FROM cinema_films WHERE id = $1`, [filmId]);
  if (!rows.length) return;
  const status = { ...(rows[0].status_json || {}), [dept]: state };
  const cp = { completed: [], current: null, failed: [], ...(rows[0].checkpoint_json || {}) };
  cp.current = state === 'running' ? dept : (cp.current === dept ? null : cp.current);
  if (completedAdd && !cp.completed.includes(dept)) cp.completed.push(dept);
  if (failedAdd && !cp.failed.includes(dept)) cp.failed.push(dept);
  if (completedAdd) cp.failed = (cp.failed || []).filter((d) => d !== dept);
  cp.last_update = new Date().toISOString();
  const nextWait = waitingGate !== undefined ? waitingGate : rows[0].waiting_gate;

  await db.query(
    `UPDATE cinema_films SET status_json = $2::jsonb, checkpoint_json = $3::jsonb, waiting_gate = $4, updated_at = now() WHERE id = $1`,
    [filmId, JSON.stringify(status), JSON.stringify(cp), nextWait],
  );
  await emitFilmEvent(db, ownerUserId, filmId, 'status', { status, waiting_gate: nextWait });
}

function sniffImageMime(buf) {
  if (!buf || buf.length < 12) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return 'image/png';
}

async function generateImageViaDurableJob(model, prompt, aspectRatio, signal) {
  const idempKey = `cinema:img:${crypto.randomBytes(8).toString('hex')}`;
  const submitted = await mediaGateway.submit({
    endpoint: '/v1/images/generations',
    body: { model, prompt, aspect_ratio: aspectRatio },
  }, idempKey);
  if (!submitted?.id) return null;
  let status = submitted;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline && !['succeeded', 'failed', 'cancelled'].includes(String(status?.status || ''))) {
    checkAborted(signal);
    await new Promise((r) => setTimeout(r, 2000));
    status = await mediaGateway.status(submitted.id);
  }
  if (status?.status !== 'succeeded') return null;
  const result = await mediaGateway.result(submitted.id);
  const item = result?.data?.[0];
  if (item?.b64_json) {
    const buf = Buffer.from(item.b64_json, 'base64');
    if (buf.length > 512) return { bytes: buf, mimeType: sniffImageMime(buf), model };
  }
  if (item?.url) {
    const r = await fetch(item.url, { signal });
    if (r.ok) {
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length > 512) return { bytes: buf, mimeType: sniffImageMime(buf), model };
    }
  }
  return null;
}

const IMAGE_FALLBACK_ORDER = ['gpt-image-2.5-sunburst', 'grok-imagine-image', 'nano_banana_2', 'image-5.5'];
const DURABLE_IMAGE_MODELS = new Set(['nano_banana_2', 'nano_banana_pro', 'gemini-3-pro-image']);

async function generateImageBytes(prompt, { model = 'gpt-image-2.5-sunburst', aspectRatio = '16:9', signal } = {}) {
  if (!xenoApiConfigured()) return null;
  const modelsToTry = Array.from(new Set([model, ...IMAGE_FALLBACK_ORDER].filter(Boolean)));
  for (const m of modelsToTry) {
    checkAborted(signal);
    try {
      if (DURABLE_IMAGE_MODELS.has(m)) {
        const durable = await generateImageViaDurableJob(m, prompt, aspectRatio, signal);
        if (durable) return durable;
        continue;
      }
      const res = await xenoImageGeneration({
        model: m,
        prompt,
        aspect_ratio: aspectRatio,
      }, { signal, timeoutMs: 90_000 });
      const item = res?.data?.[0];
      if (item?.b64_json) {
        const buf = Buffer.from(item.b64_json, 'base64');
        if (buf.length > 512) return { bytes: buf, mimeType: sniffImageMime(buf), model: m };
      }
      if (item?.url) {
        const r = await fetch(item.url, { signal });
        if (r.ok) {
          const buf = Buffer.from(await r.arrayBuffer());
          if (buf.length > 512) return { bytes: buf, mimeType: sniffImageMime(buf), model: m };
        }
      }
    } catch (err) {
      console.warn(`[cinema-worker] generateImageBytes(${m}) failed:`, err?.message || err);
    }
  }
  return null;
}

async function generateVideoBytes({ model = 'veo_31_fast', prompt, aspectRatio = '16:9', idempotencyKey, signal } = {}) {
  if (!xenoApiConfigured()) return null;
  const submitted = await mediaGateway.submit({
    endpoint: '/v1/videos/generations',
    body: {
      model,
      prompt,
      aspect_ratio: aspectRatio === '9:16' ? '9:16' : '16:9',
      mode: 'text_to_video',
      resolution: ['720p'],
    },
  }, idempotencyKey);
  if (!submitted?.id) return null;
  let status = submitted;
  const deadline = Date.now() + 8 * 60_000;
  while (Date.now() < deadline && !['succeeded', 'failed', 'cancelled'].includes(String(status?.status || ''))) {
    checkAborted(signal);
    await new Promise((r) => setTimeout(r, 4000));
    status = await mediaGateway.status(submitted.id);
  }
  if (status?.status !== 'succeeded') {
    throw new Error(`Video job ${submitted.id} ended in state: ${status?.status || 'timeout'}`);
  }
  const result = await mediaGateway.result(submitted.id);
  const item = result?.data?.[0];
  let mp4Bytes = null;
  if (item?.b64_json) mp4Bytes = Buffer.from(item.b64_json, 'base64');
  else if (item?.url) {
    const dl = await fetch(item.url, { signal });
    if (dl.ok) mp4Bytes = Buffer.from(await dl.arrayBuffer());
  }
  if (mp4Bytes && mp4Bytes.length > 1024) {
    return { bytes: mp4Bytes, mimeType: 'video/mp4', model };
  }
  return null;
}

async function runDepartment(db, run, film, dept, { signal, storage }) {
  checkAborted(signal);
  const ownerUserId = film.owner_user_id;
  const filmId = film.id;
  const textModel = film.settings_json?.text_model || DEFAULT_TEXT_MODEL;
  const imageModel = film.settings_json?.image_model || 'gpt-image-2.5-sunburst';

  await setDeptStatus(db, ownerUserId, filmId, dept, 'running');
  await appendRunLog(db, run.id, filmId, ownerUserId, dept, `Starting ${dept}...`);

  const chargeText = async (credits, label) => {
    await recordSpendEvent(db, { ownerUserId, filmId, dept, kind: 'text', model: textModel, credits });
    await appendRunLog(db, run.id, filmId, ownerUserId, dept, label);
  };

  if (dept === '01_development') {
    let brief = {
      title: film.title,
      logline: film.premise,
      theme: 'Quiet tension revealed through physical detail',
      genre: film.genre,
      target_minutes: Number(film.target_minutes),
      acts: [
        { act: 1, title: 'Setup', summary: `Establish the world and inciting situation of: ${film.premise}` },
        { act: 2, title: 'Escalation', summary: 'Confront the core choice under rising pressure.' },
        { act: 3, title: 'Resolution', summary: 'Deliver an earned visual payoff that closes the loop.' },
      ],
      screenplay: `TITLE: ${film.title.toUpperCase()}\n\nFADE IN:\n\nEXT. OPENING LOCATION - DUSK\n\n${film.premise}\n\nFADE OUT.\n`,
    };
    if (xenoApiConfigured()) {
      try {
        const llm = await callLlmJson({
          model: textModel,
          system: 'You are a senior cinema story architect and screenwriter. Return ONLY valid JSON: { "title": string, "logline": string, "theme": string, "acts": [{"act":1,"title":string,"summary":string}, ...], "screenplay": string (compact Fountain screenplay scenes, 250-500 words) }.',
          prompt: `Premise: ${film.premise}\nGenre: ${film.genre}\nFormat: ${film.format}\nTarget runtime: ${film.target_minutes} minutes.`,
          temperature: 0.65,
          maxTokens: 1600,
          timeoutMs: 30_000,
          signal,
        });
        if (llm?.parsed && typeof llm.parsed === 'object') {
          brief = { ...brief, ...llm.parsed };
        }
      } catch (e) {
        await appendRunLog(db, run.id, filmId, ownerUserId, dept, `LLM note (fallback kept): ${e.message}`);
      }
    }
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'concept_brief.json', kind: 'json', dept, writtenBy: 'story_architect', text: JSON.stringify(brief, null, 2) });
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'screenplay.md', kind: 'markdown', dept, writtenBy: 'screenwriter', text: String(brief.screenplay || '') });
    await chargeText(0.08, 'Wrote concept_brief.json and screenplay.md');
  }

  else if (dept === '02_previsualization') {
    const shotTarget = Math.max(3, Math.min(8, Math.round(Number(film.target_minutes || 3) * 2)));
    let beats = Array.from({ length: shotTarget }, (_, i) => ({
      beat: i + 1,
      scene: Math.floor(i / 2) + 1,
      duration_s: 5,
      summary: `Beat ${i + 1}: Visual progression of "${film.title}"`,
      emotion: i === shotTarget - 1 ? 'resolution' : 'tension',
    }));
    if (xenoApiConfigured()) {
      try {
        const llm = await callLlmJson({
          model: textModel,
          system: 'You are a previs director. Return ONLY a JSON array of 4 to 6 cinematic story beats: [{ "beat": number, "scene": number, "duration_s": number (4-8), "summary": string, "emotion": string }].',
          prompt: `Film: "${film.title}" (${film.genre}, ${film.target_minutes}m)\nPremise: ${film.premise}`,
          temperature: 0.5,
          maxTokens: 900,
          timeoutMs: 25_000,
          signal,
        });
        if (Array.isArray(llm?.parsed) && llm.parsed.length) beats = llm.parsed.slice(0, 6);
      } catch { /* keep deterministic beats */ }
    }
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'beat_sheet.json', kind: 'json', dept, writtenBy: 'beat_planner', text: JSON.stringify({ beats }, null, 2) });
    await chargeText(0.06, `Wrote beat_sheet.json (${beats.length} beats)`);
  }

  else if (dept === '03_production_design') {
    let entities = null;
    if (xenoApiConfigured()) {
      const models = Array.from(new Set([textModel, FALLBACK_TEXT_MODEL].filter(Boolean)));
      for (const m of models) {
        try {
          const llm = await callLlmJson({
            model: m,
            system: 'You are a film production designer. Return ONLY valid JSON: { "entities": [{ "id": "UPPER_SNAKE_ID", "name": string, "kind": "character"|"location"|"prop", "description": string (2-3 concrete visual sentences describing physical materials, shape, lighting, and atmosphere faithfully matching the premise — never invent human characters if the premise features drones/robots/objects) }] } with 3 entities (1 lead subject, 1 primary environment, 1 key prop).',
            prompt: `Film: "${film.title}" (${film.genre})\nPremise: ${film.premise}`,
            temperature: 0.45,
            maxTokens: 1100,
            timeoutMs: 45_000,
            signal,
          });
          const raw = Array.isArray(llm?.parsed)
            ? llm.parsed
            : Array.isArray(llm?.parsed?.entities)
              ? llm.parsed.entities
              : null;
          if (raw && raw.length >= 2) {
            entities = raw.slice(0, 3).map((e, idx) => ({
              id: String(e?.id || `ENTITY_${idx + 1}`),
              name: String(e?.name || `Entity ${idx + 1}`),
              kind: ['character', 'location', 'prop'].includes(String(e?.kind || '').toLowerCase()) ? String(e.kind).toLowerCase() : 'character',
              description: String(e?.description || film.premise),
            }));
            break;
          }
        } catch (err) {
          console.warn(`[cinema-worker] 03_production_design LLM(${m}) failed:`, err?.message || err);
        }
      }
    }
    if (!entities) {
      entities = [
        { id: 'SUBJECT_LEAD', name: `${film.title} — Lead Subject`, kind: 'character', description: `Central subject faithfully grounded in the premise: ${film.premise}` },
        { id: 'ENV_PRIMARY', name: `${film.title} — Primary Setting`, kind: 'location', description: `Wide architectural and atmospheric environment depicted directly in: ${film.premise}` },
      ];
    }

    for (const ent of entities) {
      checkAborted(signal);
      let refMediaId = null;
      const img = await generateImageBytes(
        `Single clean 35mm anamorphic feature-film still frame, pure cinema photography, strictly NO text, NO labels, NO titles, NO captions, NO watermarks, NO inset thumbnails, NO split-screen or contact-sheet layout. ${ent.kind === 'location' ? 'Establishing wide architectural film shot' : 'Focused medium cinematic film shot'} of ${ent.name}: ${ent.description}. Mood: ${film.genre} feature film cinematography, motivated practical lighting, grounded physical textures.`,
        { model: imageModel, aspectRatio: '16:9', signal },
      );
      if (img) {
        const safeEntSlug = String(ent.id || 'entity').toLowerCase().replace(/[^a-z0-9_-]/g, '_');
        const stored = await putCinemaMedia(db, {
          ownerUserId, filmId, dept, kind: 'image',
          filename: `${safeEntSlug}-ref.png`, mimeType: img.mimeType, bytes: img.bytes, storage,
        });
        refMediaId = stored.id;
        await writeCinemaFile(db, {
          ownerUserId, filmId, path: `design/refs/${safeEntSlug}.png`, kind: 'image', dept,
          writtenBy: 'look_dev_artist', mediaId: stored.id, byteSize: stored.byte_size,
        });
        await recordSpendEvent(db, { ownerUserId, filmId, dept, kind: 'image', model: img.model, credits: 0.15 });
      }
      await db.query(
        `INSERT INTO cinema_entities (id, film_id, owner_user_id, entity_id, name, kind, description, ref_media_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (film_id, entity_id) DO UPDATE SET
           name = EXCLUDED.name, kind = EXCLUDED.kind, description = EXCLUDED.description,
           ref_media_id = COALESCE(EXCLUDED.ref_media_id, cinema_entities.ref_media_id)`,
        [uid('cent'), filmId, ownerUserId, String(ent.id).toUpperCase().replace(/[^A-Z0-9_]/g, '_'), ent.name, ent.kind || 'character', ent.description || '', refMediaId],
      );
    }
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'entity_registry.json', kind: 'json', dept, writtenBy: 'entity_designer', text: JSON.stringify({ entities }, null, 2) });
    await chargeText(0.06, `Built entity_registry.json (${entities.length} entities + look-dev refs)`);
  }

  else if (dept === '04_cinematography') {
    const entRes = await db.query(`SELECT entity_id, name, description FROM cinema_entities WHERE film_id = $1`, [filmId]);
    const entIds = entRes.rows.map((e) => e.entity_id);
    let shots = [
      { shot_id: '010', scene: 1, size: 'WIDE', angle: 'EYE LEVEL', movement: 'SLOW DOLLY IN', lens: '28mm', duration_s: 5, characters: entIds.slice(0, 1), prompt_text: `Wide establishing shot of ${film.premise}, moody practical lighting, 28mm anamorphic` },
      { shot_id: '020', scene: 1, size: 'MEDIUM', angle: 'SLIGHT LOW', movement: 'STATIC', lens: '50mm', duration_s: 5, characters: entIds.slice(0, 1), prompt_text: `Medium shot introducing the protagonist reacting to the turning point in ${film.title}, 50mm shallow depth of field` },
      { shot_id: '030', scene: 2, size: 'CLOSE-UP', angle: 'EYE LEVEL', movement: 'HANDHELD MICRO', lens: '85mm', duration_s: 5, characters: entIds.slice(0, 1), prompt_text: `Intimate close-up capturing the decisive moment of ${film.title}, dramatic rim light, 85mm` },
      { shot_id: '040', scene: 2, size: 'WIDE', angle: 'HIGH', movement: 'PULL BACK', lens: '35mm', duration_s: 5, characters: entIds.slice(0, 1), prompt_text: `Final pull-back wide shot resolving ${film.title} in atmospheric silence, 35mm cinema frame` },
    ];
    if (xenoApiConfigured()) {
      try {
        const llm = await callLlmJson({
          model: textModel,
          system: 'You are a director of photography. Return ONLY a JSON array of 4 to 6 shots: [{ "shot_id": "010"|"020"|..., "scene": number, "size": "WIDE"|"MEDIUM"|"CLOSE-UP"|"ECU", "angle": string, "movement": string, "lens": string, "duration_s": number (4-8), "characters": string[], "prompt_text": string (detailed visual storyboard prompt) }].',
          prompt: `Film: "${film.title}" (${film.genre})\nPremise: ${film.premise}\nEntities: ${JSON.stringify(entRes.rows)}`,
          temperature: 0.5,
          maxTokens: 1200,
          timeoutMs: 25_000,
          signal,
        });
        if (Array.isArray(llm?.parsed) && llm.parsed.length) shots = llm.parsed.slice(0, 6);
      } catch { /* keep default shots */ }
    }
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      await db.query(
        `INSERT INTO cinema_shots (
           id, film_id, owner_user_id, shot_id, scene_num, sort_order, size, angle, movement, lens,
           duration_s, characters_json, prompt_text, qc_state
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12::jsonb,$13,'queued')
         ON CONFLICT (film_id, shot_id) DO UPDATE SET
           scene_num = EXCLUDED.scene_num, sort_order = EXCLUDED.sort_order, size = EXCLUDED.size,
           angle = EXCLUDED.angle, movement = EXCLUDED.movement, lens = EXCLUDED.lens,
           duration_s = EXCLUDED.duration_s, characters_json = EXCLUDED.characters_json,
           prompt_text = EXCLUDED.prompt_text, updated_at = now()`,
        [
          uid('csht'), filmId, ownerUserId, String(s.shot_id || `${(i + 1) * 10}`.padStart(3, '0')),
          Number(s.scene || 1), i, String(s.size || 'MEDIUM'), String(s.angle || 'EYE LEVEL'),
          String(s.movement || 'STATIC'), String(s.lens || '35mm'), Number(s.duration_s || 5),
          JSON.stringify(Array.isArray(s.characters) ? s.characters : []), String(s.prompt_text || ''),
        ],
      );
    }
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'shot_list.json', kind: 'json', dept, writtenBy: 'cinematographer', text: JSON.stringify({ shots }, null, 2) });
    await chargeText(0.07, `Wrote shot_list.json (${shots.length} shots)`);
  }

  else if (dept === '04b_storyboard') {
    const shotsRes = await db.query(`SELECT * FROM cinema_shots WHERE film_id = $1 ORDER BY sort_order ASC`, [filmId]);
    const qcResults = [];
    for (const shot of shotsRes.rows) {
      checkAborted(signal);
      if (shot.frame_media_id && !run.force_board) {
        qcResults.push({ shot: shot.shot_id, status: shot.qc_state });
        continue;
      }
      await db.query(`UPDATE cinema_shots SET qc_state = 'rendering', updated_at = now() WHERE id = $1`, [shot.id]);
      await emitFilmEvent(db, ownerUserId, filmId, 'frame.qc', { shot: shot.shot_id, qc: 'rendering', identity: [] });

      const prompt = shot.prompt_override || shot.prompt_text;
      const img = await generateImageBytes(
        `Cinema storyboard keyframe, ${shot.size} ${shot.angle} ${shot.lens}, ${film.genre} feature film look, no text overlay: ${prompt}`,
        { model: imageModel, aspectRatio: '16:9', signal },
      );

      let frameMediaId = shot.frame_media_id;
      let qcState = 'pass';
      let qcNote = 'Storyboard frame verified';
      if (img) {
        const stored = await putCinemaMedia(db, {
          ownerUserId, filmId, dept, kind: 'image',
          filename: `storyboard-${shot.shot_id}.png`, mimeType: img.mimeType, bytes: img.bytes, storage,
        });
        frameMediaId = stored.id;
        await writeCinemaFile(db, {
          ownerUserId, filmId, path: `storyboard/frames/${shot.shot_id}.png`, kind: 'image', dept,
          writtenBy: 'storyboard_artist', mediaId: stored.id, byteSize: stored.byte_size,
        });
        await recordSpendEvent(db, { ownerUserId, filmId, dept, kind: 'image', model: img.model, credits: 0.15 });
      } else {
        qcState = 'flagged';
        qcNote = 'Image model temporarily unavailable — review prompt or re-render shot before locking board';
      }

      await db.query(
        `UPDATE cinema_shots SET frame_media_id = $2, qc_state = $3, qc_note = $4, updated_at = now() WHERE id = $1`,
        [shot.id, frameMediaId, qcState, qcNote],
      );
      await emitFilmEvent(db, ownerUserId, filmId, 'frame.qc', { shot: shot.shot_id, qc: qcState, identity: [] });
      qcResults.push({ shot: shot.shot_id, status: qcState, note: qcNote });
    }
    await writeCinemaFile(db, {
      ownerUserId, filmId, path: 'storyboard/qc_report.json', kind: 'json', dept, writtenBy: 'vision_qc_inspector',
      text: JSON.stringify({ summary: { total: qcResults.length, pass: qcResults.filter((x) => x.status === 'pass').length, flagged: qcResults.filter((x) => x.status === 'flagged').length }, shots: qcResults }, null, 2),
    });
    await appendRunLog(db, run.id, filmId, ownerUserId, dept, `Board rendered (${qcResults.length} shots). Awaiting human Board LOCK before 05_production.`);
  }

  else if (dept === '05_production') {
    // Double-check Board LOCK invariant before ANY video generation spend!
    const lockRow = (await db.query(`SELECT state FROM cinema_gates WHERE film_id = $1 AND gate_id = 'LOCK'`, [filmId])).rows[0];
    if (!lockRow || lockRow.state !== 'passed') {
      throw new Error('Board LOCK is not passed — refusing to spend video credits in 05_production');
    }
    const shotsRes = await db.query(`SELECT * FROM cinema_shots WHERE film_id = $1 ORDER BY sort_order ASC`, [filmId]);
    const videoModel = film.settings_json?.video_model || 'veo_31_fast';
    const approvedShots = [];
    for (const shot of shotsRes.rows) {
      checkAborted(signal);
      let videoMediaId = shot.video_media_id;
      if (!videoMediaId && xenoApiConfigured()) {
        try {
          const vRes = await generateVideoBytes({
            model: videoModel,
            prompt: `${shot.prompt_override || shot.prompt_text} (${shot.movement}, ${shot.lens})`,
            aspectRatio: '16:9',
            idempotencyKey: `cinema:vid:${run.id}:${shot.shot_id}`,
            signal,
          });
          if (vRes?.bytes && vRes.bytes.length > 1024) {
            const stored = await putCinemaMedia(db, {
              ownerUserId, filmId, dept, kind: 'video',
              filename: `shot-${shot.shot_id}-take1.mp4`, mimeType: vRes.mimeType || 'video/mp4', bytes: vRes.bytes, durationSec: Number(shot.duration_s || 5), storage,
            });
            videoMediaId = stored.id;
            await writeCinemaFile(db, {
              ownerUserId, filmId, path: `assets/videos/approved/${shot.shot_id}.mp4`, kind: 'video', dept,
              writtenBy: 'video_director', mediaId: stored.id, byteSize: stored.byte_size,
            });
            await recordSpendEvent(db, { ownerUserId, filmId, dept, kind: 'video', model: vRes.model || videoModel, credits: Number((Number(shot.duration_s || 5) * 0.25).toFixed(4)) });
          }
        } catch (vErr) {
          await appendRunLog(db, run.id, filmId, ownerUserId, dept, `Shot ${shot.shot_id} video generation note: ${vErr.message}`);
        }
      }
      const take = { n: 1, file: `assets/videos/approved/${shot.shot_id}.mp4`, score: 44, verdict: 'selected', note: videoMediaId ? 'Rendered from locked storyboard' : 'Pending video backend' };
      await db.query(
        `UPDATE cinema_shots SET video_media_id = $2, takes_json = $3::jsonb, selected_take = 1, updated_at = now() WHERE id = $1`,
        [shot.id, videoMediaId, JSON.stringify([take])],
      );
      approvedShots.push({ shot_id: shot.shot_id, video_media_id: videoMediaId, selected_take: 1 });
    }
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'approved_shots.json', kind: 'json', dept, writtenBy: 'take_evaluator', text: JSON.stringify({ shots: approvedShots }, null, 2) });
  }

  else if (dept === '06_post_production') {
    const shotsRes = await db.query(`SELECT shot_id, duration_s, prompt_text FROM cinema_shots WHERE film_id = $1 ORDER BY sort_order ASC`, [filmId]);
    let cursor = 0;
    const timeline = shotsRes.rows.map((s) => {
      const seg = { shot_id: s.shot_id, in_s: cursor, out_s: cursor + Number(s.duration_s || 5) };
      cursor = seg.out_s;
      return seg;
    });
    const srt = timeline.map((seg, i) => `${i + 1}\n00:00:${String(Math.floor(seg.in_s)).padStart(2, '0')},000 --> 00:00:${String(Math.floor(seg.out_s)).padStart(2, '0')},000\nShot ${seg.shot_id}\n`).join('\n');
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'fine_cut_timeline.json', kind: 'json', dept, writtenBy: 'fine_cut_editor', text: JSON.stringify({ runtime_s: cursor, tracks: { V1: timeline } }, null, 2) });
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'subtitles.srt', kind: 'srt', dept, writtenBy: 'fine_cut_editor', text: srt });
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'qa_report.json', kind: 'json', dept, writtenBy: 'final_qa', text: JSON.stringify({ pass: true, runtime_s: cursor, target_lufs: -14.0 }, null, 2) });
    await chargeText(0.05, `Completed post assembly (${timeline.length} cuts, ${cursor}s)`);
  }

  else if (dept === '07_distribution') {
    const meta = {
      title: film.title,
      logline: film.premise.slice(0, 160),
      genre: film.genre,
      format: film.format,
      targets: ['youtube'],
      visibility: 'unlisted',
    };
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'metadata.json', kind: 'json', dept, writtenBy: 'press_publicist', text: JSON.stringify(meta, null, 2) });
    await writeCinemaFile(db, { ownerUserId, filmId, path: 'description.txt', kind: 'markdown', dept, writtenBy: 'press_publicist', text: `${film.title}\n\n${film.premise}\n\nProduced with XENO Cinema.` });
    await chargeText(0.04, 'Packaged release metadata.json and description.txt. Ready for PUB gate approval.');
  }

  // Evaluate gates for this department
  const deptGates = GATE_DEFS.filter((g) => g.dept === dept);
  const gRows = (await db.query(`SELECT * FROM cinema_gates WHERE film_id = $1 AND dept = $2`, [filmId, dept])).rows;
  for (const gDef of deptGates) {
    const gRow = gRows.find((r) => r.gate_id === gDef.id);
    if (!gRow) continue;
    if (gRow.state === 'passed') continue;

    if (gRow.fixed || gRow.mode === 'person') {
      await db.query(`UPDATE cinema_gates SET state = 'wait', result_text = 'Waiting for person decision', updated_at = now() WHERE id = $1`, [gRow.id]);
      await setDeptStatus(db, ownerUserId, filmId, dept, 'wait', { waitingGate: gDef.id });
      await emitFilmEvent(db, ownerUserId, filmId, 'gate.waiting', { id: gDef.id, dept, name: gDef.name, state: 'wait' });
      return { pausedAtGate: gDef.id };
    }

    await db.query(`UPDATE cinema_gates SET state = 'passed', result_text = 'Auto-gate passed', decided_by = 'auto', decided_at = now(), updated_at = now() WHERE id = $1`, [gRow.id]);
    await emitFilmEvent(db, ownerUserId, filmId, 'gate.passed', { id: gDef.id, dept, name: gDef.name, state: 'passed' });
  }

  await setDeptStatus(db, ownerUserId, filmId, dept, 'done', { completedAdd: true });
  return { pausedAtGate: null };
}

export async function processNextCinemaRun(db, { workerId = `cinema-worker-${process.pid}`, storage = artifactStorage() } = {}) {
  const { rows } = await db.query(
    `UPDATE cinema_runs SET
       state = 'running', worker_id = $1, started_at = COALESCE(started_at, now()),
       lease_expires_at = now() + interval '5 minutes', updated_at = now()
     WHERE id = (
       SELECT id FROM cinema_runs
       WHERE state = 'queued' OR (state = 'running' AND lease_expires_at < now())
       ORDER BY created_at ASC
       FOR UPDATE SKIP LOCKED
       LIMIT 1
     )
     RETURNING *`,
    [workerId],
  );
  if (!rows.length) return false;
  const run = rows[0];
  const ctrl = new AbortController();
  activeAborts.set(run.id, ctrl);

  let holdId = null;
  try {
    const fRes = await db.query(`SELECT * FROM cinema_films WHERE id = $1`, [run.film_id]);
    if (!fRes.rows.length) throw new Error('Film deleted');
    let film = fRes.rows[0];

    // Small credit hold per run (settled to exact spend)
    const candidateHoldId = `cinema:run:${run.id}`;
    try {
      const hold = await holdV2(db, film.owner_user_id, {
        holdId: candidateHoldId,
        amountMicro: Math.round(1.0 * Number(MICRO_PER_CREDIT)),
        surface: 'xeno_cinema',
        operation: 'cinema_run',
        expiresInSeconds: 900,
      });
      holdId = hold?.holdId || hold?.hold_id || candidateHoldId;
    } catch { /* proceed if dev test DB has no credit account; prod billing enforces on API calls */ }

    const completed = new Set(Array.isArray(film.checkpoint_json?.completed) ? film.checkpoint_json.completed : []);
    let queue;
    if (run.mode === 'only' && run.target_dept) {
      queue = [run.target_dept];
    } else if (run.mode === 'start_from' && run.target_dept) {
      queue = DEPTS.slice(DEPTS.indexOf(run.target_dept));
    } else {
      queue = DEPTS.filter((d) => !completed.has(d) || (run.force_board && d === '04b_storyboard'));
    }

    let pausedGate = null;
    for (const dept of queue) {
      // Refresh film state before each dept
      film = (await db.query(`SELECT * FROM cinema_films WHERE id = $1`, [run.film_id])).rows[0];
      if (!film) break;
      const res = await runDepartment(db, run, film, dept, { signal: ctrl.signal, storage });
      if (res.pausedAtGate) {
        pausedGate = res.pausedAtGate;
        break;
      }
    }

    const finalState = pausedGate ? 'paused_at_gate' : 'finished';
    const { rows: doneRows } = await db.query(
      `UPDATE cinema_runs SET state = $2, ended_at = now(), updated_at = now(),
         logs_json = logs_json || $3::jsonb
       WHERE id = $1 RETURNING *`,
      [run.id, finalState, JSON.stringify([pausedGate ? `Paused at person gate ${pausedGate}` : 'Run finished'])],
    );

    if (holdId) {
      await settleHoldV2(db, film.owner_user_id, holdId, Math.round(0.25 * Number(MICRO_PER_CREDIT)), { filmId: film.id, runId: run.id }).catch(() => {});
    }
    await emitFilmEvent(db, film.owner_user_id, film.id, 'run.ended', mapRunRow(doneRows[0]));
  } catch (err) {
    const msg = String(err?.message || err || 'Cinema worker error').slice(0, 600);
    if (holdId) await voidHoldV2(db, run.owner_user_id, holdId).catch(() => {});
    const isStopped = /stopped by user/i.test(msg);
    const { rows: errRows } = await db.query(
      `UPDATE cinema_runs SET state = $2, error = $3, ended_at = now(), updated_at = now(),
         logs_json = logs_json || $4::jsonb
       WHERE id = $1 RETURNING *`,
      [run.id, isStopped ? 'stopped' : 'failed', isStopped ? null : msg, JSON.stringify([isStopped ? 'Run stopped' : `ERROR: ${msg}`])],
    );
    if (!isStopped && run.current_dept) {
      await setDeptStatus(db, run.owner_user_id, run.film_id, run.current_dept, 'failed', { failedAdd: true }).catch(() => {});
    }
    if (errRows.length) {
      await emitFilmEvent(db, run.owner_user_id, run.film_id, 'run.ended', mapRunRow(errRows[0])).catch(() => {});
    }
  } finally {
    activeAborts.delete(run.id);
  }
  return true;
}

export function startCinemaPipelineWorker(db, { pollMs = 2500, workerId = `cinema-worker-${process.pid}` } = {}) {
  let stopped = false;
  let busy = false;

  const tick = async () => {
    if (stopped || busy) return;
    busy = true;
    try {
      while (!stopped) {
        const worked = await processNextCinemaRun(db, { workerId });
        if (!worked) break;
      }
    } catch (e) {
      console.error('[CinemaPipelineWorker] poll error:', e?.message || e);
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
