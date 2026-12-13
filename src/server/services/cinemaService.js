/**
 * XENO Cinema — Multi-tenant Cloud Control Plane (`cinema.xenosystem.ai`, `/api/cinema/*`).
 *
 * Implements the `xeno-cinema/docs/design/API.md` contract over multi-tenant Postgres + private R2:
 *   - 8 departments: 01_development -> 07_distribution + 04b_storyboard
 *   - 9 gates: G1..PUB where G3 (Look dev), LOCK (Board lock), PUB (Publish) are FIXED person-only gates
 *   - Strict person-only enforcement via `actor.kind === 'human'` (agent tokens get 403 `gate_person_only`)
 *   - Zero video spend before Board LOCK (`05_production` refuses 423 `gate_waiting` unless LOCK passed)
 *   - Budget cap enforcement on LOCK (`402 over_budget`)
 *   - Live SSE stream with `Last-Event-ID` replay + immutable audit log per film
 */
import crypto from 'node:crypto';
import { artifactStorage } from './artifactStorage.js';
import { safeFilename } from './creatorMediaStore.js';
import { getBalanceV2, MICRO_PER_CREDIT } from '../utils/creditLedgerV2.js';
import { abortLocalCinemaRun, wakeCinemaWorker } from '../workers/cinemaPipelineWorker.js';

export const DEPTS = [
  '01_development',
  '02_previsualization',
  '03_production_design',
  '04_cinematography',
  '04b_storyboard',
  '05_production',
  '06_post_production',
  '07_distribution',
];

export const DEPT_META = {
  '01_development': { short: '01', label: 'Development', agents: ['story_architect', 'screenwriter', 'script_doctor'] },
  '02_previsualization': { short: '02', label: 'Previs', agents: ['beat_planner', 'pacing_analyst'] },
  '03_production_design': { short: '03', label: 'Design', agents: ['entity_designer', 'look_dev_artist'] },
  '04_cinematography': { short: '04', label: 'Camera', agents: ['cinematographer', 'continuity_planner'] },
  '04b_storyboard': { short: '04b', label: 'Board', agents: ['storyboard_artist', 'vision_qc_inspector'] },
  '05_production': { short: '05', label: 'Production', agents: ['video_director', 'take_evaluator'] },
  '06_post_production': { short: '06', label: 'Post', agents: ['fine_cut_editor', 'sound_mixer', 'colorist', 'final_qa'] },
  '07_distribution': { short: '07', label: 'Release', agents: ['press_publicist', 'release_packager'] },
};

export const GATE_DEFS = [
  { id: 'G1', dept: '01_development', name: 'Script', fixed: false },
  { id: 'G2', dept: '02_previsualization', name: 'Animatic', fixed: false },
  { id: 'G3', dept: '03_production_design', name: 'Look dev', fixed: true },
  { id: 'G4', dept: '04_cinematography', name: 'Shot plan', fixed: false },
  { id: 'LOCK', dept: '04b_storyboard', name: 'Board lock', fixed: true },
  { id: 'G5', dept: '05_production', name: 'Dailies', fixed: false },
  { id: 'G6', dept: '06_post_production', name: 'Picture lock', fixed: false },
  { id: 'G7', dept: '06_post_production', name: 'Final QA', fixed: false },
  { id: 'PUB', dept: '07_distribution', name: 'Publish', fixed: true },
];

export const GATE_BY_ID = Object.fromEntries(GATE_DEFS.map((g) => [g.id, g]));

export class CinemaError extends Error {
  constructor(code, message, statusCode = 400, extra = {}) {
    super(message);
    this.code = code;
    this.statusCode = statusCode;
    this.extra = extra;
  }
}

const uid = (prefix) => `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
const filmEventSubscribers = new Map(); // filmId -> Set<(ev) => void>

export function subscribeFilmEvents(filmId, listener) {
  let set = filmEventSubscribers.get(filmId);
  if (!set) {
    set = new Set();
    filmEventSubscribers.set(filmId, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) filmEventSubscribers.delete(filmId);
  };
}

export async function emitFilmEvent(db, ownerUserId, filmId, type, data = {}) {
  const { rows } = await db.query(
    `INSERT INTO cinema_events (film_id, owner_user_id, type, data_json)
     VALUES ($1,$2,$3,$4::jsonb)
     RETURNING id, type, data_json, created_at`,
    [filmId, ownerUserId, type, JSON.stringify(data || {})],
  );
  const ev = {
    id: Number(rows[0].id),
    type: rows[0].type,
    at: new Date(rows[0].created_at).toISOString(),
    data: rows[0].data_json || {},
  };
  const subs = filmEventSubscribers.get(filmId);
  if (subs) {
    for (const fn of subs) {
      try { fn(ev); } catch { /* ignore */ }
    }
  }
  return ev;
}

export async function replayFilmEvents(db, ownerUserId, filmId, afterId) {
  const { rows } = await db.query(
    `SELECT id, type, data_json, created_at FROM cinema_events
      WHERE film_id = $1 AND owner_user_id = $2 AND id > $3
      ORDER BY id ASC LIMIT 200`,
    [filmId, ownerUserId, Math.max(0, Number(afterId) || 0)],
  );
  return rows.map((r) => ({
    id: Number(r.id),
    type: r.type,
    at: new Date(r.created_at).toISOString(),
    data: r.data_json || {},
  }));
}

export async function recordCinemaAudit(db, ownerUserId, filmId, actorLabel, action, target, note = '', flagged = false) {
  await db.query(
    `INSERT INTO cinema_audit_log (film_id, owner_user_id, actor, action, target, note, flagged)
     VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [filmId, ownerUserId, actorLabel, action, target, String(note || ''), Boolean(flagged)],
  );
}

export function buildCinemaStorageKey({ userId, filmId, dept = '00', mediaId, filename }) {
  const u = String(userId || '').replace(/[^A-Za-z0-9_-]/g, '');
  const f = String(filmId || '').replace(/[^A-Za-z0-9_-]/g, '');
  const d = String(dept || '00').replace(/[^A-Za-z0-9_-]/g, '') || '00';
  const id = String(mediaId || uid('cnm')).replace(/[^A-Za-z0-9_-]/g, '');
  const fn = safeFilename(filename, 'asset.bin');
  return `cinema/${u}/${f}/${d}/${id}-${fn}`;
}

export async function putCinemaMedia(db, {
  ownerUserId,
  filmId,
  dept = '00',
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
  const id = uid('cnm');
  const safeName = safeFilename(filename, 'asset.bin');
  const storageKey = buildCinemaStorageKey({ userId: ownerUserId, filmId, dept, mediaId: id, filename: safeName });
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  await storage.put(storageKey, buf, mimeType);
  const { rows } = await db.query(
    `INSERT INTO cinema_media_objects (
       id, film_id, owner_user_id, dept, kind, filename, mime_type,
       storage_key, byte_size, sha256, duration_sec, width, height, meta_json
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::jsonb)
     RETURNING *`,
    [
      id, filmId, ownerUserId, dept, kind, safeName, mimeType,
      storageKey, buf.length, sha256, durationSec, width, height, JSON.stringify(meta || {}),
    ],
  );
  return rows[0];
}

export async function writeCinemaFile(db, { ownerUserId, filmId, path: filePath, kind = 'json', dept, writtenBy = 'pipeline', text = null, mediaId = null, byteSize = null }) {
  const size = byteSize != null ? Number(byteSize) : (text ? Buffer.byteLength(text, 'utf8') : 0);
  const id = uid('cnf');
  const { rows } = await db.query(
    `INSERT INTO cinema_files (id, film_id, owner_user_id, path, kind, dept, written_by, media_id, inline_text, byte_size, updated_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,now())
     ON CONFLICT (film_id, path) DO UPDATE SET
       kind = EXCLUDED.kind, dept = EXCLUDED.dept, written_by = EXCLUDED.written_by,
       media_id = COALESCE(EXCLUDED.media_id, cinema_files.media_id),
       inline_text = COALESCE(EXCLUDED.inline_text, cinema_files.inline_text),
       byte_size = EXCLUDED.byte_size, updated_at = now()
     RETURNING *`,
    [id, filmId, ownerUserId, filePath, kind, dept, writtenBy, mediaId, text, size],
  );
  await emitFilmEvent(db, ownerUserId, filmId, 'file.written', { path: filePath, dept, kind, size });
  return rows[0];
}

export async function recordSpendEvent(db, { ownerUserId, filmId, dept, kind, model, credits, durationS = null, tokens = null }) {
  const c = Number(credits || 0);
  await db.query(
    `INSERT INTO cinema_spend_events (film_id, owner_user_id, dept, kind, model, credits, duration_s, tokens)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [filmId, ownerUserId, dept, kind, model, c, durationS, tokens],
  );
  const spend = await computeSpendSummary(db, ownerUserId, filmId);
  await emitFilmEvent(db, ownerUserId, filmId, 'spend.updated', { ...spend, delta: c });
  return spend;
}

export async function computeSpendSummary(db, ownerUserId, filmId) {
  const [filmRes, evRes] = await Promise.all([
    db.query(`SELECT budget_cap_credits FROM cinema_films WHERE id = $1 AND owner_user_id = $2`, [filmId, ownerUserId]),
    db.query(`SELECT dept, kind, credits FROM cinema_spend_events WHERE film_id = $1 AND owner_user_id = $2`, [filmId, ownerUserId]),
  ]);
  const cap = Number(filmRes.rows[0]?.budget_cap_credits ?? 50);
  let total = 0;
  const byDept = {};
  const byKind = {};
  for (const r of evRes.rows) {
    const c = Number(r.credits || 0);
    total += c;
    byDept[r.dept] = Number(((byDept[r.dept] || 0) + c).toFixed(4));
    byKind[r.kind] = Number(((byKind[r.kind] || 0) + c).toFixed(4));
  }
  return {
    total_credits: Number(total.toFixed(4)),
    cap_credits: cap,
    by_dept: byDept,
    by_kind: byKind,
    calls: evRes.rows.length,
  };
}

function defaultStatusMap() {
  return Object.fromEntries(DEPTS.map((d) => [d, 'queued']));
}

function slugify(input) {
  const base = String(input || 'untitled-film').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  return base || 'untitled-film';
}

export function mediaUrlForCinema(filmId, mediaId, download = false) {
  return `/api/cinema/films/${encodeURIComponent(filmId)}/media/${encodeURIComponent(mediaId)}${download ? '?download=1' : ''}`;
}

export function mapGateRow(r) {
  return {
    id: r.gate_id,
    dept: r.dept,
    name: r.name,
    mode: r.mode,
    fixed: Boolean(r.fixed),
    state: r.state,
    result: r.result_text || undefined,
    score: r.score != null ? Number(r.score) : undefined,
    checks: Array.isArray(r.checks_json) ? r.checks_json : [],
    decided_by: r.decided_by || undefined,
    decided_at: r.decided_at ? new Date(r.decided_at).toISOString() : undefined,
    note: r.note || undefined,
    route_to: r.route_to || undefined,
  };
}

export function mapRunRow(r) {
  return {
    id: r.id,
    film: r.film_id,
    cli: r.cli_preview,
    mode: r.mode,
    dept: r.target_dept || undefined,
    current_dept: r.current_dept || undefined,
    force: Boolean(r.force_board),
    state: r.state,
    logs: Array.isArray(r.logs_json) ? r.logs_json : [],
    error: r.error || undefined,
    started_at: r.started_at ? new Date(r.started_at).toISOString() : new Date(r.created_at).toISOString(),
    ended_at: r.ended_at ? new Date(r.ended_at).toISOString() : undefined,
  };
}

export function mapShotRow(r) {
  return {
    id: r.shot_id,
    rowId: r.id,
    scene: Number(r.scene_num || 1),
    size: r.size,
    angle: r.angle,
    movement: r.movement,
    lens: r.lens,
    duration_s: Number(r.duration_s || 5),
    trim_frames: Number(r.trim_frames || 0),
    characters_in_frame: Array.isArray(r.characters_json) ? r.characters_json : [],
    prompt_text: r.prompt_text || '',
    prompt_override: r.prompt_override || undefined,
    frame: r.frame_media_id ? mediaUrlForCinema(r.film_id, r.frame_media_id) : null,
    video: r.video_media_id ? mediaUrlForCinema(r.film_id, r.video_media_id) : null,
    qc: r.qc_state || 'queued',
    qc_note: r.qc_note || undefined,
    identity: Array.isArray(r.identity_json) ? r.identity_json : [],
    takes: Array.isArray(r.takes_json) ? r.takes_json : [],
    selected_take: r.selected_take ?? undefined,
    continuity: r.continuity_json || {},
  };
}

export function mapEntityRow(r) {
  return {
    id: r.entity_id,
    name: r.name,
    kind: r.kind,
    description: r.description || '',
    ref_image: r.ref_media_id ? mediaUrlForCinema(r.film_id, r.ref_media_id) : null,
    variants: Array.isArray(r.variants_json) ? r.variants_json : [],
  };
}

async function getOwnedFilm(db, actor, filmId) {
  const { rows } = await db.query(
    `SELECT * FROM cinema_films WHERE id = $1 AND owner_user_id = $2`,
    [filmId, actor.id],
  );
  if (!rows.length) throw new CinemaError('not_found', 'No such film in your workspace', 404);
  return rows[0];
}

export async function listFilms(db, actor) {
  const { rows } = await db.query(
    `SELECT * FROM cinema_films WHERE owner_user_id = $1 ORDER BY updated_at DESC LIMIT 50`,
    [actor.id],
  );
  const out = [];
  for (const f of rows) {
    const spend = await computeSpendSummary(db, actor.id, f.id);
    out.push({
      id: f.id,
      slug: f.slug,
      title: f.title,
      premise: f.premise,
      genre: f.genre,
      format: f.format,
      target: `${Number(f.target_minutes)}m ${f.format}`,
      target_minutes: Number(f.target_minutes),
      started_at: new Date(f.created_at).toISOString(),
      updated_at: new Date(f.updated_at).toISOString(),
      checkpoint: f.checkpoint_json || { completed: [], current: null, failed: [], last_update: null },
      status: { ...defaultStatusMap(), ...(f.status_json || {}) },
      waiting_gate: f.waiting_gate || null,
      spend,
    });
  }

  let creditBalance = null;
  try {
    const bal = await getBalanceV2(db, actor.id);
    if (bal && bal.availableMicro != null) {
      creditBalance = Number((Number(bal.availableMicro) / Number(MICRO_PER_CREDIT)).toFixed(2));
    }
  } catch { /* balance optional */ }

  return { films: out, creditBalance };
}

export async function createFilm(db, actor, body = {}) {
  const premise = String(body.premise || '').trim();
  if (!premise || premise.length < 4) {
    throw new CinemaError('premise_required', 'Enter a premise for the film.', 400);
  }
  const genre = String(body.genre || 'drama').trim().slice(0, 40) || 'drama';
  const format = ['scene', 'short', 'feature', 'episode'].includes(body.format) ? body.format : 'short';
  const targetMinutes = Math.max(0.5, Math.min(180, Number(body.target_minutes || 3)));
  const budgetCap = Math.max(1, Math.min(10000, Number(body.budget_cap_credits ?? body.budget_cap_usd ?? 50)));
  const gateDefaults = body.gate_defaults === 'all_person' ? 'all_person' : 'recommended';
  const title = String(body.title || premise.split(/[.!?\n]/)[0]).trim().slice(0, 80) || 'Untitled Film';
  const slug = `${slugify(body.id || title)}-${crypto.randomBytes(3).toString('hex')}`;
  const filmId = uid('film');

  const initialStatus = defaultStatusMap();
  const defaultSettings = {
    budget_cap_credits: budgetCap,
    stop_over_cap: true,
    board_mode: 'standard',
    image_mode: 'standard',
    subtitle_mode: 'soft',
    text_model: 'deepseek-v4.1-flash',
    image_model: 'gpt-image-2.5-sunburst',
    video_model: 'veo_31_fast',
  };

  await db.query(
    `INSERT INTO cinema_films (
       id, owner_user_id, slug, title, premise, genre, format, target_minutes,
       budget_cap_credits, gate_defaults, status_json, checkpoint_json, settings_json
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13::jsonb)`,
    [
      filmId, actor.id, slug, title, premise.slice(0, 2000), genre, format, targetMinutes,
      budgetCap, gateDefaults, JSON.stringify(initialStatus),
      JSON.stringify({ completed: [], current: null, failed: [], last_update: new Date().toISOString() }),
      JSON.stringify(defaultSettings),
    ],
  );

  for (const g of GATE_DEFS) {
    const mode = g.fixed || gateDefaults === 'all_person' ? 'person' : 'auto';
    await db.query(
      `INSERT INTO cinema_gates (id, film_id, owner_user_id, gate_id, dept, name, mode, fixed, state)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'queued')`,
      [uid('cgt'), filmId, actor.id, g.id, g.dept, g.name, mode, g.fixed],
    );
  }

  await writeCinemaFile(db, {
    ownerUserId: actor.id,
    filmId,
    path: 'premise.json',
    kind: 'json',
    dept: '01_development',
    writtenBy: actor.username || 'owner',
    text: JSON.stringify({ title, premise, genre, format, target_minutes: targetMinutes, budget_cap_credits: budgetCap }, null, 2),
  });

  await recordCinemaAudit(db, actor.id, filmId, actor.username || actor.display_name || 'owner', 'film.created', filmId, title);

  if (body.autoStart !== false) {
    await startRun(db, actor, filmId, { mode: 'resume' }).catch(() => {});
  }

  return getFilmDetail(db, actor, filmId);
}

export async function getFilmDetail(db, actor, filmId) {
  const f = await getOwnedFilm(db, actor, filmId);
  const [gatesRes, runsRes, entRes, shotsRes, filesRes, commentsRes, auditRes, spend] = await Promise.all([
    db.query(`SELECT * FROM cinema_gates WHERE film_id = $1 AND owner_user_id = $2`, [filmId, actor.id]),
    db.query(`SELECT * FROM cinema_runs WHERE film_id = $1 AND owner_user_id = $2 ORDER BY created_at DESC LIMIT 20`, [filmId, actor.id]),
    db.query(`SELECT * FROM cinema_entities WHERE film_id = $1 AND owner_user_id = $2 ORDER BY created_at ASC`, [filmId, actor.id]),
    db.query(`SELECT * FROM cinema_shots WHERE film_id = $1 AND owner_user_id = $2 ORDER BY sort_order ASC`, [filmId, actor.id]),
    db.query(`SELECT id, path, kind, dept, written_by, media_id, byte_size, updated_at FROM cinema_files WHERE film_id = $1 AND owner_user_id = $2 ORDER BY dept ASC, path ASC`, [filmId, actor.id]),
    db.query(`SELECT * FROM cinema_comments WHERE film_id = $1 AND owner_user_id = $2 ORDER BY created_at ASC`, [filmId, actor.id]),
    db.query(`SELECT * FROM cinema_audit_log WHERE film_id = $1 AND owner_user_id = $2 ORDER BY id DESC LIMIT 50`, [filmId, actor.id]),
    computeSpendSummary(db, actor.id, filmId),
  ]);

  const gateOrder = new Map(GATE_DEFS.map((g, i) => [g.id, i]));
  const gates = gatesRes.rows.map(mapGateRow).sort((a, b) => (gateOrder.get(a.id) ?? 99) - (gateOrder.get(b.id) ?? 99));
  const runs = runsRes.rows.map(mapRunRow);
  const activeRun = runs.find((r) => r.state === 'queued' || r.state === 'running') || null;
  const status = { ...defaultStatusMap(), ...(f.status_json || {}) };
  const shots = shotsRes.rows.map(mapShotRow);
  const videoEstimateCredits = Number((shots.reduce((acc, s) => acc + Number(s.duration_s || 5), 0) * 0.25).toFixed(2));

  return {
    id: f.id,
    slug: f.slug,
    title: f.title,
    premise: f.premise,
    genre: f.genre,
    format: f.format,
    target: `${Number(f.target_minutes)}m ${f.format}`,
    target_minutes: Number(f.target_minutes),
    started_at: new Date(f.created_at).toISOString(),
    updated_at: new Date(f.updated_at).toISOString(),
    checkpoint: f.checkpoint_json || { completed: [], current: null, failed: [], last_update: null },
    status,
    waiting_gate: f.waiting_gate || null,
    settings: f.settings_json || {},
    spend: { ...spend, veo_estimate_credits: videoEstimateCredits },
    gates,
    run: activeRun,
    runs,
    entities: entRes.rows.map(mapEntityRow),
    shots,
    files: filesRes.rows.map((fl) => ({
      id: fl.id,
      path: fl.path,
      kind: fl.kind,
      dept: fl.dept,
      written_by: fl.written_by,
      size: Number(fl.byte_size || 0),
      url: fl.media_id
        ? mediaUrlForCinema(filmId, fl.media_id)
        : `/api/cinema/films/${encodeURIComponent(filmId)}/files/${encodeURIComponent(fl.id)}/raw`,
      updated_at: new Date(fl.updated_at).toISOString(),
    })),
    comments: commentsRes.rows.map((c) => ({
      id: c.id,
      target: c.target,
      author: c.author,
      text: c.text,
      created_at: new Date(c.created_at).toISOString(),
    })),
    audit: auditRes.rows.map((a) => ({
      id: Number(a.id),
      at: new Date(a.created_at).toISOString(),
      actor: a.actor,
      action: a.action,
      target: a.target,
      note: a.note,
      flagged: Boolean(a.flagged),
    })),
    agents: Object.fromEntries(DEPTS.map((d) => [d, DEPT_META[d].agents])),
  };
}

export async function deleteFilm(db, actor, filmId) {
  const { rowCount } = await db.query(`DELETE FROM cinema_films WHERE id = $1 AND owner_user_id = $2`, [filmId, actor.id]);
  if (!rowCount) throw new CinemaError('not_found', 'No such film', 404);
  return { deleted: true, id: filmId };
}

export async function updateFilmSettings(db, actor, filmId, patch = {}) {
  const f = await getOwnedFilm(db, actor, filmId);
  const nextSettings = { ...(f.settings_json || {}), ...(patch || {}) };
  const nextCap = patch.budget_cap_credits != null && Number.isFinite(Number(patch.budget_cap_credits))
    ? Math.max(1, Number(patch.budget_cap_credits))
    : Number(f.budget_cap_credits);
  nextSettings.budget_cap_credits = nextCap;

  await db.query(
    `UPDATE cinema_films SET settings_json = $3::jsonb, budget_cap_credits = $4, updated_at = now()
     WHERE id = $1 AND owner_user_id = $2`,
    [filmId, actor.id, JSON.stringify(nextSettings), nextCap],
  );
  await recordCinemaAudit(db, actor.id, filmId, actor.username || 'owner', 'settings.updated', 'settings', `cap=${nextCap}`);
  return { settings: nextSettings };
}

export async function startRun(db, actor, filmId, body = {}) {
  const f = await getOwnedFilm(db, actor, filmId);
  const activeRes = await db.query(
    `SELECT id FROM cinema_runs WHERE film_id = $1 AND owner_user_id = $2 AND state IN ('queued', 'running') LIMIT 1`,
    [filmId, actor.id],
  );
  if (activeRes.rows.length) {
    throw new CinemaError('run_active', 'A run is already active for this film.', 409);
  }

  const mode = ['resume', 'only', 'start_from'].includes(body.mode) ? body.mode : 'resume';
  const targetDept = body.dept && DEPTS.includes(body.dept) ? body.dept : null;
  const forceBoard = Boolean(body.force || body.force_board);

  if ((mode === 'only' || mode === 'start_from') && !targetDept) {
    throw new CinemaError('bad_request', `mode=${mode} requires a valid dept`, 400);
  }

  // Enforce waiting person gate (423 gate_waiting)
  if (f.waiting_gate && !forceBoard) {
    const gateDef = GATE_BY_ID[f.waiting_gate];
    const targetIdx = targetDept ? DEPTS.indexOf(targetDept) : 99;
    const waitIdx = gateDef ? DEPTS.indexOf(gateDef.dept) : 0;
    if (mode === 'resume' || targetIdx > waitIdx) {
      throw new CinemaError('gate_waiting', `Gate ${f.waiting_gate} (${gateDef?.name || f.waiting_gate}) is waiting for a person decision.`, 423, { gate: f.waiting_gate });
    }
  }

  // Enforce upstream department completion for `only` / `start_from` (412 upstream_incomplete)
  const completed = Array.isArray(f.checkpoint_json?.completed) ? f.checkpoint_json.completed : [];
  if (targetDept) {
    const idx = DEPTS.indexOf(targetDept);
    const missing = DEPTS.slice(0, idx).filter((d) => !completed.includes(d));
    if (missing.length) {
      throw new CinemaError('upstream_incomplete', `Upstream departments not completed yet: ${missing.join(', ')}`, 412, { missing });
    }
    // Hard law: never start 05_production unless LOCK is passed
    if (idx >= DEPTS.indexOf('05_production')) {
      const lockRow = (await db.query(`SELECT state FROM cinema_gates WHERE film_id = $1 AND gate_id = 'LOCK'`, [filmId])).rows[0];
      if (!lockRow || lockRow.state !== 'passed') {
        throw new CinemaError('gate_waiting', 'LOCK (Board lock) must be passed by a person before 05_production can spend video credits.', 423, { gate: 'LOCK' });
      }
    }
  }

  const cliPreview = `run_studio.py --output films/${f.slug} ${mode === 'resume' ? '--resume' : mode === 'only' ? `--only ${targetDept}` : `--start-from ${targetDept}`}${forceBoard ? ' --force-board' : ''}`;
  const runId = uid('crun');
  const { rows } = await db.query(
    `INSERT INTO cinema_runs (
       id, film_id, owner_user_id, mode, target_dept, force_board, state, cli_preview, logs_json
     ) VALUES ($1,$2,$3,$4,$5,$6,'queued',$7,$8::jsonb)
     RETURNING *`,
    [runId, filmId, actor.id, mode, targetDept, forceBoard, cliPreview, JSON.stringify([`Queued: ${cliPreview}`])],
  );

  await recordCinemaAudit(db, actor.id, filmId, actor.username || 'owner', 'run.start', runId, cliPreview);
  const mapped = mapRunRow(rows[0]);
  await emitFilmEvent(db, actor.id, filmId, 'run.started', mapped);
  wakeCinemaWorker();
  return mapped;
}

export async function stopRun(db, actor, filmId, runId) {
  await getOwnedFilm(db, actor, filmId);
  const { rows } = await db.query(
    `UPDATE cinema_runs SET state = 'stopped', ended_at = now(), updated_at = now(),
       logs_json = logs_json || '["Stopped by user"]'::jsonb
     WHERE id = $1 AND film_id = $2 AND owner_user_id = $3 AND state IN ('queued', 'running')
     RETURNING *`,
    [runId, filmId, actor.id],
  );
  if (!rows.length) throw new CinemaError('not_found', 'No active run with that id', 404);
  abortLocalCinemaRun(runId);
  await recordCinemaAudit(db, actor.id, filmId, actor.username || 'owner', 'run.stop', runId);
  const mapped = mapRunRow(rows[0]);
  await emitFilmEvent(db, actor.id, filmId, 'run.ended', mapped);
  return mapped;
}

export async function decideGate(db, actor, filmId, gateId, body = {}) {
  const f = await getOwnedFilm(db, actor, filmId);
  const gateDef = GATE_BY_ID[gateId];
  if (!gateDef) throw new CinemaError('not_found', `Unknown gate ${gateId}`, 404);

  const gRes = await db.query(
    `SELECT * FROM cinema_gates WHERE film_id = $1 AND owner_user_id = $2 AND gate_id = $3`,
    [filmId, actor.id, gateId],
  );
  if (!gRes.rows.length) throw new CinemaError('not_found', 'Gate record missing', 404);
  const gate = gRes.rows[0];

  // HARD INVARIANT: Person gates (G3, LOCK, PUB, or any gate set to mode='person') can ONLY be decided by a human!
  if (gate.fixed || gate.mode === 'person') {
    if (actor.kind !== 'human') {
      throw new CinemaError('gate_person_only', `${gateId} (${gate.name}) must be passed by a person, never an agent token.`, 403, { gate: gateId });
    }
  }

  const decision = String(body.decision || '').trim();
  if (!['pass', 'override', 'send_back'].includes(decision)) {
    throw new CinemaError('bad_decision', 'decision must be pass, override, or send_back', 400);
  }
  const note = String(body.note || '').trim().slice(0, 600);
  const actorName = actor.display_name || actor.username || 'owner';

  if (decision === 'pass' || decision === 'override') {
    // Budget cap enforcement on LOCK (402 over_budget)
    if (gateId === 'LOCK' && f.settings_json?.stop_over_cap !== false) {
      const spend = await computeSpendSummary(db, actor.id, filmId);
      const shotsRes = await db.query(`SELECT duration_s FROM cinema_shots WHERE film_id = $1`, [filmId]);
      const veoEst = shotsRes.rows.reduce((acc, s) => acc + Number(s.duration_s || 5) * 0.25, 0);
      if (spend.total_credits + veoEst > Number(f.budget_cap_credits || 50)) {
        throw new CinemaError(
          'over_budget',
          `LOCK refused: current spend (${spend.total_credits.toFixed(2)}) + estimated video production (${veoEst.toFixed(2)}) exceeds budget cap (${Number(f.budget_cap_credits).toFixed(2)} credits). Raise budget cap in Settings to proceed.`,
          402,
          { spend: spend.total_credits, estimate: Number(veoEst.toFixed(2)), cap: Number(f.budget_cap_credits) },
        );
      }
    }

    const { rows: updatedGate } = await db.query(
      `UPDATE cinema_gates SET
         state = 'passed', decided_by = $4, decided_at = now(), note = $5,
         result_text = $6, updated_at = now()
       WHERE film_id = $1 AND owner_user_id = $2 AND gate_id = $3
       RETURNING *`,
      [filmId, actor.id, gateId, actorName, note, decision === 'override' ? 'Overridden by person' : 'Approved by person'],
    );

    // Update film status & clear waiting_gate
    const nextStatus = { ...defaultStatusMap(), ...(f.status_json || {}), [gate.dept]: 'done' };
    const cp = { ...(f.checkpoint_json || { completed: [], current: null, failed: [] }) };
    if (!cp.completed.includes(gate.dept)) cp.completed.push(gate.dept);
    cp.last_update = new Date().toISOString();

    await db.query(
      `UPDATE cinema_films SET
         status_json = $3::jsonb, checkpoint_json = $4::jsonb,
         waiting_gate = CASE WHEN waiting_gate = $5 THEN NULL ELSE waiting_gate END,
         updated_at = now()
       WHERE id = $1 AND owner_user_id = $2`,
      [filmId, actor.id, JSON.stringify(nextStatus), JSON.stringify(cp), gateId],
    );

    if (gateId === 'G3') {
      await writeCinemaFile(db, {
        ownerUserId: actor.id, filmId, path: 'look_dev_approved.json', kind: 'json', dept: '03_production_design',
        writtenBy: actorName, text: JSON.stringify({ approved: true, approved_by: actorName, approved_at: new Date().toISOString(), note }, null, 2),
      });
    } else if (gateId === 'LOCK') {
      await writeCinemaFile(db, {
        ownerUserId: actor.id, filmId, path: 'board_lock.json', kind: 'json', dept: '04b_storyboard',
        writtenBy: actorName, text: JSON.stringify({ locked: true, decision, approved_by: actorName, approved_at: new Date().toISOString(), note }, null, 2),
      });
    } else if (gateId === 'PUB') {
      await writeCinemaFile(db, {
        ownerUserId: actor.id, filmId, path: 'publish_record.json', kind: 'json', dept: '07_distribution',
        writtenBy: actorName, text: JSON.stringify({ published: true, approved_by: actorName, approved_at: new Date().toISOString(), note }, null, 2),
      });
    }

    await recordCinemaAudit(db, actor.id, filmId, actorName, `gate.${decision}`, gateId, note, decision === 'override');
    const mappedGate = mapGateRow(updatedGate[0]);
    await emitFilmEvent(db, actor.id, filmId, 'gate.passed', mappedGate);

    // Automatically continue pipeline after G3 or LOCK unless explicitly disabled
    if (body.autoContinue !== false && gateId !== 'PUB') {
      await startRun(db, actor, filmId, { mode: 'resume' }).catch(() => {});
    }
    return mappedGate;
  }

  // send_back: re-queue the routed department (or gate's own department)
  const routeDept = body.route_to && DEPTS.includes(body.route_to) ? body.route_to : gate.dept;
  const { rows: sbGate } = await db.query(
    `UPDATE cinema_gates SET
       state = 'failed', decided_by = $4, decided_at = now(), note = $5, route_to = $6,
       result_text = 'Sent back for revision', updated_at = now()
     WHERE film_id = $1 AND owner_user_id = $2 AND gate_id = $3
     RETURNING *`,
    [filmId, actor.id, gateId, actorName, note, routeDept],
  );
  const cp = { ...(f.checkpoint_json || { completed: [], current: null, failed: [] }) };
  const routeIdx = DEPTS.indexOf(routeDept);
  cp.completed = (cp.completed || []).filter((d) => DEPTS.indexOf(d) < routeIdx);
  const nextStatus = { ...defaultStatusMap(), ...(f.status_json || {}) };
  for (let i = routeIdx; i < DEPTS.length; i++) nextStatus[DEPTS[i]] = 'queued';
  await db.query(
    `UPDATE cinema_films SET status_json = $3::jsonb, checkpoint_json = $4::jsonb, waiting_gate = NULL, updated_at = now()
     WHERE id = $1 AND owner_user_id = $2`,
    [filmId, actor.id, JSON.stringify(nextStatus), JSON.stringify(cp)],
  );
  await recordCinemaAudit(db, actor.id, filmId, actorName, 'gate.send_back', gateId, `route_to=${routeDept}: ${note}`, true);
  const mappedGate = mapGateRow(sbGate[0]);
  await emitFilmEvent(db, actor.id, filmId, 'gate.failed', mappedGate);
  return mappedGate;
}

export async function updateGatePolicy(db, actor, filmId, gateId, mode) {
  await getOwnedFilm(db, actor, filmId);
  const gateDef = GATE_BY_ID[gateId];
  if (!gateDef) throw new CinemaError('not_found', `Unknown gate ${gateId}`, 404);
  if (gateDef.fixed) {
    throw new CinemaError('gate_fixed', `${gateId} (${gateDef.name}) is a fixed person gate and cannot be switched to auto.`, 403);
  }
  if (mode !== 'auto' && mode !== 'person') {
    throw new CinemaError('bad_request', 'mode must be auto or person', 400);
  }
  const { rows } = await db.query(
    `UPDATE cinema_gates SET mode = $4, updated_at = now()
     WHERE film_id = $1 AND owner_user_id = $2 AND gate_id = $3
     RETURNING *`,
    [filmId, actor.id, gateId, mode],
  );
  return mapGateRow(rows[0]);
}

export async function updateShot(db, actor, filmId, shotId, patch = {}) {
  await getOwnedFilm(db, actor, filmId);
  const { rows } = await db.query(
    `SELECT * FROM cinema_shots WHERE film_id = $1 AND owner_user_id = $2 AND shot_id = $3`,
    [filmId, actor.id, shotId],
  );
  if (!rows.length) throw new CinemaError('not_found', `Shot ${shotId} not found`, 404);
  const cur = rows[0];
  const promptOverride = patch.prompt_text !== undefined ? String(patch.prompt_text).slice(0, 1200) : cur.prompt_override;
  const trimFrames = patch.trim_frames !== undefined && Number.isFinite(Number(patch.trim_frames)) ? Math.round(Number(patch.trim_frames)) : cur.trim_frames;
  const selectedTake = patch.take !== undefined && Number.isFinite(Number(patch.take)) ? Math.round(Number(patch.take)) : cur.selected_take;

  const { rows: upd } = await db.query(
    `UPDATE cinema_shots SET prompt_override = $4, trim_frames = $5, selected_take = $6, updated_at = now()
     WHERE film_id = $1 AND owner_user_id = $2 AND shot_id = $3
     RETURNING *`,
    [filmId, actor.id, shotId, promptOverride, trimFrames, selectedTake],
  );
  return mapShotRow(upd[0]);
}

export async function approveShot(db, actor, filmId, shotId) {
  await getOwnedFilm(db, actor, filmId);
  const { rows } = await db.query(
    `UPDATE cinema_shots SET qc_state = 'approved', qc_note = 'Approved by person', updated_at = now()
     WHERE film_id = $1 AND owner_user_id = $2 AND shot_id = $3
     RETURNING *`,
    [filmId, actor.id, shotId],
  );
  if (!rows.length) throw new CinemaError('not_found', `Shot ${shotId} not found`, 404);
  await recordCinemaAudit(db, actor.id, filmId, actor.username || 'owner', 'shot.approve', shotId);
  const mapped = mapShotRow(rows[0]);
  await emitFilmEvent(db, actor.id, filmId, 'frame.qc', { shot: shotId, qc: 'approved', identity: mapped.identity });
  return mapped;
}

export async function addComment(db, actor, filmId, body = {}) {
  await getOwnedFilm(db, actor, filmId);
  const text = String(body.text || '').trim().slice(0, 1000);
  if (!text) throw new CinemaError('bad_request', 'Comment text is required', 400);
  const target = String(body.target || 'film').slice(0, 64);
  const author = actor.display_name || actor.username || 'owner';
  const id = uid('cmt');
  const { rows } = await db.query(
    `INSERT INTO cinema_comments (id, film_id, owner_user_id, target, author, text)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [id, filmId, actor.id, target, author, text],
  );
  const mapped = { id: rows[0].id, target: rows[0].target, author: rows[0].author, text: rows[0].text, created_at: new Date(rows[0].created_at).toISOString() };
  await emitFilmEvent(db, actor.id, filmId, 'comment.created', mapped);
  return mapped;
}

export async function getCinemaMediaRow(db, actor, filmId, mediaId) {
  const { rows } = await db.query(
    `SELECT * FROM cinema_media_objects WHERE id = $1 AND film_id = $2 AND owner_user_id = $3`,
    [mediaId, filmId, actor.id],
  );
  if (!rows.length) throw new CinemaError('not_found', 'Media artifact not found', 404);
  return rows[0];
}

export async function getCinemaFileRow(db, actor, filmId, fileId) {
  const { rows } = await db.query(
    `SELECT * FROM cinema_files WHERE id = $1 AND film_id = $2 AND owner_user_id = $3`,
    [fileId, filmId, actor.id],
  );
  if (!rows.length) throw new CinemaError('not_found', 'File not found', 404);
  return rows[0];
}
