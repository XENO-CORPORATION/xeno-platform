/**
 * Canvases — an infinite board where tasks, notes, links and groups sit together (owner, 2026-10-15).
 * Table and reasoning: database/migrations/20261015230000-canvases.sql. Product: xeno-tasks/SPEC.md §4b.
 *
 * FORMAT: JSON Canvas 1.0 (jsoncanvas.org) — `{nodes, edges}`. Node types: text, link, group (the standard ones) and
 * `xeno-ref`, which POINTS at a record by stable id (`ref: {kind: 'task', id: 'T-12'}`) and stores only its place.
 * A ref node never stores a title or status: reading a canvas resolves every task ref live, as the reader, so a
 * task the reader may not see shows as hidden and a deleted one shows as missing — never as a stale copy.
 *
 * WHO: a project canvas follows the project (viewer reads, editor saves, admin or its creator deletes); a personal
 * canvas is its owner's. Agents act through the same rules — they are principals like people.
 *
 * WORKFORCE CARDS: `xeno-ref` also points at a project, a division, an objective or a run (an admission), each by
 * uuid. Each is resolved live through the rule its own service uses (project viewer; workspace viewer for a division
 * or objective; a run's actor, payer or a viewer of its project), so its status is the record's status now.
 * A canvas never writes those records: moving a card is layout only, every record change goes through its service.
 *
 * OPEN AS CANVAS (openAsCanvas): a project or a division laid out on a canvas, its objects placed in columns.
 * Opening it again opens the same canvas. A project's map is a project canvas; a division's is the reader's own,
 * built from the division HOME so it holds only what that reader may see. A project's map stays complete: each open by
 * an editor adds what's new in the project to its column. Nothing already placed moves, and `map_seen` remembers what
 * was offered, so a card someone took off the map stays off.
 *
 * WIRES BETWEEN TASKS: an edge between two task refs with `xeno.link` set ('blocks' | 'relates' | 'duplicates')
 * is a real task link. Saving creates it through Tasks' own addLink, so the same permission rules apply and the
 * link shows on both task pages. A plain edge is only a drawing.
 */
import crypto from 'node:crypto';
import { check } from '../utils/authzReBAC.js';
import * as tasks from './xenoTasks.js';
import { latestFor } from './storageVersions.js';
import { readable as readableDivision, mayManage } from './workforceDivisions.js';
import { resolveTenetCards } from './xenoCorpus.js';
import { peopleOn } from './projectItemPeople.js';

export class CanvasError extends Error {
  constructor(message, code, status = 400) { super(message); this.code = code; this.status = status; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AREA = /^[a-z][a-z0-9_-]{0,39}$/;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const TASK_KEY = /^T-\d{1,15}$/;
const NODE_TYPES = new Set(['text', 'link', 'group', 'xeno-ref', 'media', 'frame', 'timeline', 'director3d', 'agent']);   // media: picture/video/audio; frame: composable group; timeline: inline NLE; director3d: 3D Director Console; agent: live AI/ACP execution card
const REF_KINDS = new Set(['task', 'file', 'chat', 'project', 'division', 'objective', 'run', 'tenet', 'generation']);   // tenet: a XENO Corpus verdict card (services/xenoCorpus.js)
const UUID_KINDS = new Set(['file', 'chat', 'project', 'division', 'objective', 'run', 'tenet', 'generation']);
const COLORS = /^([1-6]|#[0-9a-fA-F]{6})$/;
const SIDES = new Set(['top', 'right', 'bottom', 'left']);
const ENDS = new Set(['none', 'arrow']);
const LINK_KINDS = new Set(['blocks', 'relates', 'duplicates']);
export const MAX_NODES = 2000, MAX_EDGES = 4000;
const notFound = () => new CanvasError('Canvas not found', 'canvas_not_found', 404);

const num = (v, field) => { const n = Number(v); if (!Number.isFinite(n) || Math.abs(n) > 1e7) throw new CanvasError(`Invalid ${field}`, 'invalid_content'); return Math.round(n * 100) / 100; };
const clamp = (v, min, max, fallback) => { const n = Number(v); return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback; };
const vec3 = (v, fb = [0, 0, 0]) => (Array.isArray(v) && v.length === 3 ? v.map((x, i) => Math.round(clamp(x, -10000, 10000, fb[i]) * 1000) / 1000) : [...fb]);
const hexColor = (v, fb = '#3b82f6') => (/^#[0-9a-fA-F]{6}$/.test(String(v || '')) ? String(v) : fb);
const str = (v, max) => (v == null ? undefined : String(v).slice(0, max));

export function cleanTimeline(raw) {
  const t = raw && typeof raw === 'object' ? raw : {};
  const clips = Array.isArray(t.clips) ? t.clips.slice(0, 100).map((c) => {
    if (!c || typeof c !== 'object') throw new CanvasError('Invalid timeline clip', 'invalid_content');
    const fid = String(c.fileId || '').toLowerCase();
    if (!UUID.test(fid)) throw new CanvasError('Timeline clip needs a valid file id', 'invalid_content');
    const kind = ['video', 'image', 'audio'].includes(c.kind) ? c.kind : 'video';
    const dur = Math.round(clamp(c.duration, 0.2, 3600, 5) * 100) / 100;
    const trimIn = Math.round(clamp(c.trimIn, 0, Math.max(0, dur - 0.1), 0) * 100) / 100;
    const trimOut = Math.round(clamp(c.trimOut ?? dur, trimIn + 0.1, dur, dur) * 100) / 100;
    return {
      id: ID.test(String(c.id || '')) ? String(c.id) : crypto.randomBytes(4).toString('hex'),
      fileId: fid,
      ...(c.nodeId && ID.test(String(c.nodeId)) ? { nodeId: String(c.nodeId) } : {}),
      name: str(c.name, 120) || 'Clip',
      kind,
      duration: dur,
      trimIn,
      trimOut,
      speed: Math.round(clamp(c.speed, 0.25, 4, 1) * 100) / 100,
      muted: !!c.muted,
      volume: Math.round(clamp(c.volume, 0, 2, 1) * 100) / 100,
    };
  }) : [];
  const texts = Array.isArray(t.texts) ? t.texts.slice(0, 100).map((x) => {
    if (!x || typeof x !== 'object') throw new CanvasError('Invalid timeline text', 'invalid_content');
    return {
      id: ID.test(String(x.id || '')) ? String(x.id) : crypto.randomBytes(4).toString('hex'),
      text: str(x.text, 400) || 'Title',
      start: Math.round(clamp(x.start, 0, 3600, 0) * 100) / 100,
      duration: Math.round(clamp(x.duration, 0.2, 600, 3) * 100) / 100,
      x: Math.round(clamp(x.x, 0, 100, 50) * 10) / 10,
      y: Math.round(clamp(x.y, 0, 100, 82) * 10) / 10,
      size: Math.round(clamp(x.size, 12, 140, 36)),
      color: hexColor(x.color, '#ffffff'),
    };
  }) : [];
  const music = Array.isArray(t.music) ? t.music.slice(0, 20).map((m) => {
    if (!m || typeof m !== 'object') throw new CanvasError('Invalid timeline music', 'invalid_content');
    const fid = String(m.fileId || '').toLowerCase();
    if (!UUID.test(fid)) throw new CanvasError('Timeline music needs a valid file id', 'invalid_content');
    return {
      id: ID.test(String(m.id || '')) ? String(m.id) : crypto.randomBytes(4).toString('hex'),
      fileId: fid,
      name: str(m.name, 120) || 'Music',
      start: Math.round(clamp(m.start, 0, 3600, 0) * 100) / 100,
      duration: Math.round(clamp(m.duration, 0.2, 3600, 10) * 100) / 100,
      volume: Math.round(clamp(m.volume, 0, 2, 0.8) * 100) / 100,
      muted: !!m.muted,
    };
  }) : [];
  const renderAssetId = t.renderAssetId ? String(t.renderAssetId).toLowerCase() : null;
  if (renderAssetId && !UUID.test(renderAssetId)) throw new CanvasError('Invalid timeline render asset id', 'invalid_content');
  return {
    label: str(t.label, 120) || 'Timeline',
    fps: [24, 25, 30, 60].includes(Number(t.fps)) ? Number(t.fps) : 30,
    ratio: ['16:9', '9:16', '1:1', '4:3', '3:4'].includes(String(t.ratio)) ? String(t.ratio) : '16:9',
    clips,
    texts,
    music,
    renderAssetId,
  };
}

function cleanKeyframes(raw, withTarget = false) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 60).map((k) => {
    if (!k || typeof k !== 'object') return null;
    return {
      time: Math.round(clamp(k.time, 0, 60, 0) * 1000) / 1000,
      position: vec3(k.position, [0, 0, 0]),
      ...(withTarget ? { target: vec3(k.target, [0, 1, 0]), fov: Math.round(clamp(k.fov, 15, 110, 45)) } : { rotation: vec3(k.rotation, [0, 0, 0]) }),
    };
  }).filter(Boolean).sort((a, b) => a.time - b.time);
}

export function cleanScene3d(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const bg = s.background && typeof s.background === 'object' ? s.background : {};
  const gr = s.ground && typeof s.ground === 'object' ? s.ground : {};
  const kl = s.keyLight && typeof s.keyLight === 'object' ? s.keyLight : {};
  const cameras = Array.isArray(s.cameras) ? s.cameras.slice(0, 10).map((c, idx) => ({
    id: ID.test(String(c?.id || '')) ? String(c.id) : `cam-${idx + 1}`,
    name: str(c?.name, 80) || `Camera ${idx + 1}`,
    position: vec3(c?.position, [0, 1.8, 5.2]),
    target: vec3(c?.target, [0, 1.05, 0]),
    fov: Math.round(clamp(c?.fov, 15, 110, 45)),
    visible: c?.visible !== false,
    keyframes: cleanKeyframes(c?.keyframes, true),
  })) : [];
  const characters = Array.isArray(s.characters) ? s.characters.slice(0, 40).map((c, idx) => {
    const fid = c?.fileId ? String(c.fileId).toLowerCase() : null;
    if (fid && !UUID.test(fid)) throw new CanvasError('Invalid 3D character file id', 'invalid_content');
    const pose = ['idle', 'walk', 'run', 'punch', 'hero', 'crouch', 'point'].includes(String(c?.pose)) ? String(c.pose) : 'idle';
    const preset = ['adult_woman', 'adult_man', 'girl', 'boy', 'bunkerguard', 'crowd', 'custom'].includes(String(c?.preset)) ? String(c.preset) : 'adult_woman';
    return {
      id: ID.test(String(c?.id || '')) ? String(c.id) : `char-${idx + 1}`,
      name: str(c?.name, 80) || `Character ${idx + 1}`,
      preset,
      ...(fid ? { fileId: fid } : {}),
      position: vec3(c?.position, [0, 0, 0]),
      rotation: vec3(c?.rotation, [0, 0, 0]),
      scale: Math.round(clamp(c?.scale, 0.1, 10, 1) * 100) / 100,
      pose,
      color: hexColor(c?.color, '#4b83f2'),
      visible: c?.visible !== false,
      keyframes: cleanKeyframes(c?.keyframes, false),
    };
  }) : [];
  const objects = Array.isArray(s.objects) ? s.objects.slice(0, 120).map((o, idx) => {
    const fid = o?.fileId ? String(o.fileId).toLowerCase() : null;
    if (fid && !UUID.test(fid)) throw new CanvasError('Invalid 3D object file id', 'invalid_content');
    const preset = ['cube', 'cone', 'cylinder', 'capsule', 'sphere', 'wall', 'pillar', 'crate', 'table', 'pedestal', 'guitar', 'keyboard', 'custom'].includes(String(o?.preset)) ? String(o.preset) : 'cube';
    return {
      id: ID.test(String(o?.id || '')) ? String(o.id) : `obj-${idx + 1}`,
      name: str(o?.name, 80) || `Object ${idx + 1}`,
      preset,
      ...(fid ? { fileId: fid } : {}),
      position: vec3(o?.position, [0, 0.5, 0]),
      rotation: vec3(o?.rotation, [0, 0, 0]),
      scale: vec3(Array.isArray(o?.scale) ? o.scale : [clamp(o?.scale, 0.1, 20, 1), clamp(o?.scale, 0.1, 20, 1), clamp(o?.scale, 0.1, 20, 1)], [1, 1, 1]),
      color: hexColor(o?.color, '#9ca3af'),
      visible: o?.visible !== false,
      keyframes: cleanKeyframes(o?.keyframes, false),
    };
  }) : [];
  const lastSnapshotFileId = s.lastSnapshotFileId ? String(s.lastSnapshotFileId).toLowerCase() : null;
  const lastVideoFileId = s.lastVideoFileId ? String(s.lastVideoFileId).toLowerCase() : null;
  if (lastSnapshotFileId && !UUID.test(lastSnapshotFileId)) throw new CanvasError('Invalid 3D snapshot file id', 'invalid_content');
  if (lastVideoFileId && !UUID.test(lastVideoFileId)) throw new CanvasError('Invalid 3D video file id', 'invalid_content');
  return {
    label: str(s.label, 120) || '3D Director Console',
    fps: [24, 25, 30, 60].includes(Number(s.fps)) ? Number(s.fps) : 30,
    duration: Math.round(clamp(s.duration, 1, 60, 5) * 10) / 10,
    background: { mode: bg.mode === 'color' ? 'color' : 'studio', color: hexColor(bg.color, '#18181b') },
    ground: { visible: gr.visible !== false, snap: !!gr.snap, opacity: Math.round(clamp(gr.opacity, 0, 1, 0.85) * 100) / 100, height: Math.round(clamp(gr.height, -20, 20, 0) * 100) / 100 },
    keyLight: { visible: kl.visible !== false, intensity: Math.round(clamp(kl.intensity, 0, 10, 2.8) * 10) / 10, color: hexColor(kl.color, '#ffffff'), azimuth: Math.round(clamp(kl.azimuth, -180, 180, 32)), elevation: Math.round(clamp(kl.elevation, 5, 89, 48)) },
    cameras: cameras.length ? cameras : [{ id: 'cam-1', name: 'Camera', position: [0, 1.75, 5.2], target: [0, 1.05, 0], fov: 45, visible: true, keyframes: [] }],
    characters,
    objects,
    lastSnapshotFileId,
    lastVideoFileId,
  };
}

export function cleanAgent(raw) {
  const a = raw && typeof raw === 'object' ? raw : {};
  const mode = ['markdown', 'prompt', 'storyboard', 'task'].includes(String(a.mode)) ? String(a.mode) : 'markdown';
  const runs = Array.isArray(a.runs) ? a.runs.slice(-10).map((r) => ({
    id: ID.test(String(r?.id || '')) ? String(r.id) : crypto.randomBytes(4).toString('hex'),
    prompt: str(r?.prompt, 4000) ?? '',
    output: str(r?.output, 24000) ?? '',
    model: str(r?.model, 160) ?? '',
    at: str(r?.at, 40) ?? '',
  })) : [];
  return {
    label: str(a.label, 120) || 'AI Agent',
    model: str(a.model, 180) ?? '',
    mode,
    prompt: str(a.prompt, 16000) ?? '',
    output: str(a.output, 32000) ?? '',
    lastModel: str(a.lastModel, 180) ?? '',
    ranAt: a.ranAt ? str(a.ranAt, 40) : null,
    runs,
  };
}

const NODE_STYLE_FILLS = new Set(['card', 'tinted', 'outline', 'plain']);
const NODE_STYLE_BORDERS = new Set(['solid', 'dashed', 'none']);
const NODE_STYLE_SIZES = new Set(['sm', 'md', 'lg', 'xl']);
const NODE_STYLE_ALIGNS = new Set(['left', 'center']);

export function cleanStyle(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out = {};
  if (NODE_STYLE_FILLS.has(raw.fill)) out.fill = raw.fill;
  if (NODE_STYLE_BORDERS.has(raw.border)) out.border = raw.border;
  if (NODE_STYLE_SIZES.has(raw.fontSize)) out.fontSize = raw.fontSize;
  if (NODE_STYLE_ALIGNS.has(raw.align)) out.align = raw.align;
  return Object.keys(out).length ? out : undefined;
}

/** Validate and normalise JSON Canvas content. Unknown top-level node fields are dropped; this is a data contract. */
export function cleanContent(content) {
  if (!content || typeof content !== 'object' || !Array.isArray(content.nodes) || !Array.isArray(content.edges)) throw new CanvasError('A canvas is {nodes: [], edges: []}', 'invalid_content');
  if (content.nodes.length > MAX_NODES) throw new CanvasError(`A canvas holds at most ${MAX_NODES} items`, 'too_many_nodes', 413);
  if (content.edges.length > MAX_EDGES) throw new CanvasError(`A canvas holds at most ${MAX_EDGES} connections`, 'too_many_edges', 413);
  const ids = new Set(), refs = new Set();
  const nodes = content.nodes.map((n) => {
    if (!n || typeof n !== 'object' || !ID.test(String(n.id)) || ids.has(String(n.id))) throw new CanvasError('Every item needs a unique id', 'invalid_content');
    if (!NODE_TYPES.has(n.type)) throw new CanvasError(`Unknown item type: ${String(n.type).slice(0, 20)}`, 'invalid_content');
    ids.add(String(n.id));
    const out = { id: String(n.id), type: n.type, x: num(n.x, 'x'), y: num(n.y, 'y'), width: Math.max(40, num(n.width, 'width')), height: Math.max(30, num(n.height, 'height')) };
    if (n.color != null) { if (!COLORS.test(String(n.color))) throw new CanvasError('Invalid colour', 'invalid_content'); out.color = String(n.color); }
    const style = cleanStyle(n.style);
    if (style) out.style = style;
    if (n.type === 'text') out.text = str(n.text, 20000) ?? '';
    if (n.type === 'link') { const u = String(n.url || ''); if (!/^https?:\/\//i.test(u) || u.length > 2000) throw new CanvasError('A link must be an http(s) address', 'invalid_content'); out.url = u; }
    if (n.type === 'group') out.label = str(n.label, 200) ?? '';
    if (n.type === 'frame') {
      out.label = str(n.label, 200) ?? 'Frame';
      if (n.ratio != null) out.ratio = str(n.ratio, 16);
    }
    if (n.type === 'timeline') out.timeline = cleanTimeline(n.timeline);
    if (n.type === 'director3d') out.scene3d = cleanScene3d(n.scene3d);
    if (n.type === 'agent') out.agent = cleanAgent(n.agent);
    if (n.who != null) { if (!ID.test(String(n.who))) throw new CanvasError('Invalid assignee', 'invalid_content'); out.who = String(n.who); }
    if (n.type === 'media') {
      const m = n.media || {}, versions = Array.isArray(m.versions) ? m.versions.slice(-50).map((v) => String(v).toLowerCase()) : [];
      const genIds = Array.isArray(m.generationIds) ? m.generationIds.slice(0, 8).map((v) => String(v).toLowerCase()) : [];
      if (!['image', 'video', 'audio'].includes(m.kind) || !versions.every((v) => UUID.test(v)) || (m.generation != null && !UUID.test(String(m.generation))) || !genIds.every((v) => UUID.test(v))) throw new CanvasError('Invalid media item', 'invalid_content');
      out.media = {
        kind: m.kind,
        prompt: str(m.prompt, 16000) ?? '',
        model: str(m.model, 120) ?? '',
        ratio: str(m.ratio, 8) ?? '1:1',
        quality: str(m.quality, 16) ?? '',
        versions,
        cur: Math.max(0, Math.min(versions.length - 1, Number(m.cur) || 0)),
        generation: m.generation ? String(m.generation).toLowerCase() : null,
        ...(m.label != null ? { label: str(m.label, 120) } : {}),
        ...(m.refMode != null && ['omni', 'start_end', 'start_image', 'text'].includes(m.refMode) ? { refMode: m.refMode } : {}),
        ...(m.duration != null && Number.isFinite(Number(m.duration)) ? { duration: Math.max(1, Math.min(60, Math.round(Number(m.duration)))) } : {}),
        ...(m.variants != null && [1, 2, 4].includes(Number(m.variants)) ? { variants: Number(m.variants) } : {}),
        ...(m.resolution != null ? { resolution: str(m.resolution, 16) } : {}),
        ...(genIds.length ? { generationIds: genIds } : {}),
      };
    }
    if (n.type === 'xeno-ref') {
      const r = n.ref || {};
      if (!REF_KINDS.has(r.kind)) throw new CanvasError('Unknown reference kind', 'invalid_content');
      if (r.kind === 'task' && !TASK_KEY.test(String(r.id || '').toUpperCase())) throw new CanvasError('A task reference names a task key (T-12)', 'invalid_content');
      if (UUID_KINDS.has(r.kind) && !UUID.test(String(r.id || ''))) throw new CanvasError(`A ${r.kind} reference names its id`, 'invalid_content');
      const key = r.kind === 'task' ? String(r.id).toUpperCase() : String(r.id).toLowerCase();
      if (refs.has(r.kind + ':' + key)) throw new CanvasError(`${r.kind === 'task' ? key : 'That ' + r.kind} is already on this canvas`, 'duplicate_ref', 409);
      refs.add(r.kind + ':' + key); out.ref = { kind: r.kind, id: key };
    }
    return out;
  });
  const eids = new Set();
  const edges = content.edges.map((e) => {
    if (!e || !ID.test(String(e.id)) || eids.has(String(e.id))) throw new CanvasError('Every connection needs a unique id', 'invalid_content');
    if (!ids.has(String(e.fromNode)) || !ids.has(String(e.toNode)) || e.fromNode === e.toNode) throw new CanvasError('A connection joins two different items on the canvas', 'invalid_content');
    eids.add(String(e.id));
    const out = { id: String(e.id), fromNode: String(e.fromNode), toNode: String(e.toNode) };
    for (const k of ['fromSide', 'toSide']) if (e[k] != null) { if (!SIDES.has(e[k])) throw new CanvasError('Invalid side', 'invalid_content'); out[k] = e[k]; }
    for (const k of ['fromEnd', 'toEnd']) if (e[k] != null) { if (!ENDS.has(e[k])) throw new CanvasError('Invalid end', 'invalid_content'); out[k] = e[k]; }
    if (e.label != null) out.label = str(e.label, 200);
    if (e.color != null) { if (!COLORS.test(String(e.color))) throw new CanvasError('Invalid colour', 'invalid_content'); out.color = String(e.color); }
    if (e.xeno && e.xeno.link != null) { if (!LINK_KINDS.has(e.xeno.link)) throw new CanvasError('Unknown link type', 'invalid_link'); out.xeno = { link: e.xeno.link }; }
    return out;
  });
  return { nodes, edges };
}

async function rel(db, userId, projectId, relation) {
  return (await check(db, { object: `project:${projectId}`, relation, subject: `user:${userId}` })).allowed;
}
async function standing(db, me, c) {
  if (!c.project_id) { const own = String(c.owner_user_id) === String(me.id); return { view: own, edit: own, del: own }; }
  const view = await rel(db, me.id, c.project_id, 'viewer'); if (!view) return { view: false };
  const edit = await rel(db, me.id, c.project_id, 'editor');
  const admin = edit && await rel(db, me.id, c.project_id, 'admin');
  return { view, edit, del: admin || String(c.owner_user_id) === String(me.id) };
}
async function load(db, me, id, need = 'view') {
  if (!UUID.test(String(id))) throw notFound();
  const c = (await db.query('SELECT c.*, p.name AS project_name FROM canvases c LEFT JOIN chat_projects p ON p.id = c.project_id WHERE c.id = $1 AND c.deleted_at IS NULL', [id])).rows[0];
  const s = c ? await standing(db, me, c) : null;
  if (!s || !s.view) throw notFound();
  if (need === 'edit' && !s.edit) throw new CanvasError('You can view this canvas but not change it', 'not_allowed', 403);
  if (need === 'del' && !s.del) throw new CanvasError('Only whoever made this canvas, or a project admin, can delete it', 'not_allowed', 403);
  return { c, s };
}
const summary = (c, s) => ({
  id: c.id, name: c.name, area: c.area || null, project: c.project_id ? { id: c.project_id, name: c.project_name || 'Project' } : null,
  revision: String(c.revision), items: Array.isArray(c.content?.nodes) ? c.content.nodes.length : 0,
  createdAt: c.created_at, updatedAt: c.updated_at, ...(s ? { can: { edit: !!s.edit, delete: !!s.del } } : {}),
});

/** A library file or a chat, read LIVE as this reader through the same relation check every screen uses. What the
 *  reader may not see, or what is gone, is `missing` — never its name. */
async function resolveFiles(db, me, ids) {
  const out = {};
  for (const id of ids) {
    // a card names the FILE: it shows the newest version, whichever of the file's ids the card was made with
    const rev = await latestFor(db, id);
    const can = (await check(db, { object: `library_asset:${rev}`, relation: 'viewer', subject: `user:${me.id}` })).allowed;
    const f = can ? (await db.query('SELECT id, file_id, original_name, mime_type, file_size, metadata FROM user_files WHERE id = $1 AND deleted_at IS NULL', [rev])).rows[0] : null;
    out[id] = f ? { id: String(f.file_id), version: String(f.id), name: f.original_name, type: f.mime_type, bytes: Number(f.file_size), doc: !!f.metadata?.xeno_doc, url: f.metadata?.xeno_doc ? `/workspace/office/spaces/${f.metadata.xeno_doc.kind === 'note' ? 'notes' : 'write'}/${f.file_id}` : `/workspace/library?sel=${f.id}` } : { id, missing: true };
  }
  return out;
}
/** An image being made on the canvas. When it's done, `files` names what it made and the card becomes that file. */
async function resolveGenerations(db, me, ids) {
  const out = {};
  if (!ids.length) return out;
  const { getGeneration } = await import('./mediaGenerations.js');
  for (const id of ids) {
    try {
      const g = await getGeneration(db, me.id, id);
      const files = g.resultAssetIds?.length ? (await db.query('SELECT COALESCE(file_id, id) AS id FROM user_files WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL', [g.resultAssetIds])).rows.map((r) => String(r.id)) : [];
      out[id] = { id, state: g.state, prompt: g.request?.prompt || '', files, error: g.error?.code || null };
    } catch { out[id] = { id, missing: true }; }
  }
  return out;
}

async function resolveChats(db, me, ids) {
  const out = {};
  for (const id of ids) {
    const c = (await db.query('SELECT id, user_id, project_id, title, last_message_at, updated_at FROM chat_conversations WHERE id = $1 AND deleted_at IS NULL', [id])).rows[0];
    const can = c && (String(c.user_id) === String(me.id) || (await check(db, { object: `conversation:${id}`, relation: 'viewer', subject: `user:${me.id}` })).allowed);
    const n = can ? (await db.query('SELECT count(*)::int AS n FROM chat_messages WHERE conversation_id = $1', [id])).rows[0].n : 0;
    out[id] = can ? { id: String(c.id), title: c.title, at: c.last_message_at || c.updated_at, messages: n, status: c.last_message_at && Date.now() - new Date(c.last_message_at).getTime() < 15 * 60e3 ? 'active' : 'quiet', url: c.project_id ? `/workspace/apps/chat/projects/${c.project_id}/c/${c.id}` : `/workspace/apps/chat/${c.id}` } : { id, missing: true };
  }
  return out;
}
// ── workforce cards, each read live through its own service's rule; unseen or gone is `missing`, never its name
const canSee = async (db, me, object, relation = 'viewer') => (await check(db, { object, relation, subject: `user:${me.id}` })).allowed;
async function resolveProjects(db, me, ids) {
  const out = {};
  for (const id of ids) {
    const p = (await canSee(db, me, `project:${id}`)) ? (await db.query(`SELECT p.id, p.name, p.is_archived,
        (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status NOT IN ('done','wont_do')) AS open_tasks,
        (SELECT count(*)::int FROM tasks t WHERE t.project_id = p.id AND t.deleted_at IS NULL AND t.status = 'done') AS done_tasks
      FROM chat_projects p WHERE p.id = $1`, [id])).rows[0] : null;
    out[id] = p ? { id: String(p.id), name: p.name, status: p.is_archived ? 'archived' : 'active', openTasks: p.open_tasks, doneTasks: p.done_tasks, url: `/workspace/projects/${p.id}` } : { id, missing: true };
  }
  return out;
}
async function resolveDivisions(db, me, ids) {
  const out = {};
  for (const id of ids) {
    let d = null;
    try { d = await readableDivision(db, me, id); } catch (e) { if (e.status !== 404) throw e; }
    if (!d) { out[id] = { id, missing: true }; continue; }
    const n = (await db.query(`SELECT (SELECT count(*)::int FROM workforce_division_ownership WHERE division_id = $1 AND resource_kind = 'agent') AS agents,
      (SELECT count(*)::int FROM workforce_project_divisions pd JOIN chat_projects p ON p.id = pd.project_id WHERE pd.division_id = $1 AND NOT p.is_archived) AS projects`, [id])).rows[0];
    out[id] = { id: String(d.id), name: d.name, status: d.lifecycle, head: d.head_principal_id ? (d.head_name || 'Someone') : null, agents: n.agents, projects: n.projects, url: `/workspace/divisions/${d.id}` };
  }
  return out;
}
async function resolveObjectives(db, me, ids) {
  const out = {};
  for (const id of ids) {
    const o = (await db.query(`SELECT o.id, o.workspace_id, o.division_id, o.title, o.status, o.window_end,
        (SELECT count(*)::int FROM project_goals g WHERE g.objective_id = o.id) AS goals,
        (SELECT count(*)::int FROM project_goals g WHERE g.objective_id = o.id AND g.status = 'completed') AS done
      FROM project_objectives o WHERE o.id = $1`, [id])).rows[0];
    out[id] = o && (await canSee(db, me, `workspace:${o.workspace_id}`)) ? { id: String(o.id), title: o.title, status: o.status, goals: o.goals, goalsDone: o.done, windowEnd: o.window_end,
      url: o.division_id ? `/workspace/divisions/${o.division_id}` : null } : { id, missing: true };
  }
  return out;
}
async function resolveRuns(db, me, ids) {
  const out = {};
  for (const id of ids) {
    const a = (await db.query(`SELECT a.id, a.actor_user_id, a.payer_user_id, a.project_id, a.admitted_at, r.name AS agent, r.owner_workspace_id,
        (SELECT v.reason FROM workforce_run_revocations v WHERE v.admission_id = a.id) AS revoked,
        (SELECT max(l.expires_at) FROM workforce_run_leases l WHERE l.admission_id = a.id) AS lease_until
      FROM workforce_run_admissions a JOIN workforce_resources r ON r.id = a.agent_resource_id WHERE a.id = $1`, [id])).rows[0];
    const ok = a && (String(a.actor_user_id) === String(me.id) || String(a.payer_user_id) === String(me.id)
      || (a.project_id && await canSee(db, me, `project:${a.project_id}`)) || (a.owner_workspace_id && await mayManage(db, me, a.owner_workspace_id)));
    out[id] = ok ? { id: String(a.id), agent: a.agent, status: a.revoked ? 'stopped' : a.lease_until && new Date(a.lease_until).getTime() > Date.now() ? 'live' : 'admitted',
      admittedAt: a.admitted_at, url: a.project_id ? `/workspace/projects/${a.project_id}/runs/${a.id}` : null } : { id, missing: true };
  }
  return out;
}

/** Resolve every task ref LIVE, as this reader. Unseen and deleted tasks are told apart from visible ones. */
async function resolveRefs(db, me, nodes) {
  const keys = nodes.filter((n) => n.type === 'xeno-ref' && n.ref.kind === 'task').map((n) => n.ref.id);
  const out = {};
  for (const key of keys) {
    try {
      const t = await tasks.getTask(db, me, key);
      out[key] = { key: t.key, title: t.title, status: t.status, kind: t.kind, priority: t.priority, assignee: t.assignee, delegate: t.delegate, project: t.project, links: t.links || [] };
    } catch (e) { if (e instanceof tasks.TaskError && e.status === 404) out[key] = { key, missing: true }; else throw e; }
  }
  return out;
}

export async function listCanvases(db, me, { projectId, area } = {}) {
  const params = [me.id], where = ['c.deleted_at IS NULL'];
  if (projectId) { if (!UUID.test(String(projectId))) throw new CanvasError('Project not found', 'project_not_found', 404); params.push(projectId); where.push(`c.project_id = $${params.length}`); }
  if (area) { if (!AREA.test(String(area))) throw new CanvasError('Unknown area', 'invalid_area'); params.push(area); where.push(`COALESCE(c.area, p.area) = $${params.length}`); }
  where.push(`((c.project_id IS NULL AND c.owner_user_id = $1) OR (c.project_id IS NOT NULL AND c.project_id::text IN
    (SELECT object_id FROM relationship_tuples WHERE object_type = 'project' AND subject_type = 'user' AND subject_id = $1::text)))`);
  const rows = (await db.query(`SELECT c.*, p.name AS project_name FROM canvases c LEFT JOIN chat_projects p ON p.id = c.project_id WHERE ${where.join(' AND ')} ORDER BY c.updated_at DESC LIMIT 200`, params)).rows;
  const out = [];
  for (const c of rows) { const s = await standing(db, me, c); if (s.view) out.push(summary(c, s)); }
  return out;
}

export async function createCanvas(db, me, { name, projectId, area, content } = {}) {
  const nm = String(name ?? '').trim(); if (!nm) throw new CanvasError('A canvas needs a name', 'name_required'); if (nm.length > 120) throw new CanvasError('Name is longer than 120 characters', 'name_too_long');
  let pid = null, a = area ? String(area) : null;
  if (a && !AREA.test(a)) throw new CanvasError('Unknown area', 'invalid_area');
  if (projectId) {
    if (!UUID.test(String(projectId)) || !(await rel(db, me.id, projectId, 'viewer'))) throw new CanvasError('Project not found', 'project_not_found', 404);
    if (!(await rel(db, me.id, projectId, 'editor'))) throw new CanvasError('Only a project editor can add a canvas to it', 'not_allowed', 403);
    pid = projectId; a = null; // a project canvas takes the project's area
  }
  const body = cleanContent(content || { nodes: [], edges: [] });
  const c = (await db.query('INSERT INTO canvases (owner_user_id, project_id, area, name, content) VALUES ($1,$2,$3,$4,$5) RETURNING id', [me.id, pid, a, nm, body])).rows[0];
  return getCanvas(db, me, c.id);
}

export async function getCanvas(db, me, id) {
  const { c, s } = await load(db, me, id);
  const content = cleanContent(c.content);
  const media = content.nodes.filter((n) => n.type === 'media').map((n) => n.media);
  const timelines = content.nodes.filter((n) => n.type === 'timeline').map((n) => n.timeline);
  const scenes3d = content.nodes.filter((n) => n.type === 'director3d').map((n) => n.scene3d);
  const extraFiles = [
    ...media.flatMap((m) => m.versions),
    ...timelines.flatMap((t) => [...t.clips.map((x) => x.fileId), ...t.music.map((x) => x.fileId), ...(t.renderAssetId ? [t.renderAssetId] : [])]),
    ...scenes3d.flatMap((s) => [...s.characters.map((x) => x.fileId), ...s.objects.map((x) => x.fileId), s.lastSnapshotFileId, s.lastVideoFileId].filter(Boolean)),
  ];
  const extraGens = media.flatMap((m) => [m.generation, ...(m.generationIds || [])]).filter(Boolean);
  const of = (kind) => [...new Set([...content.nodes.filter((n) => n.type === 'xeno-ref' && n.ref.kind === kind).map((n) => n.ref.id),
    ...(kind === 'file' ? extraFiles : kind === 'generation' ? extraGens : [])])];
  // who is on each document, chat and picture, read live from the project (services/projectItemPeople.js), as tasks are
  const people = c.project_id ? await peopleOn(db, me, c.project_id, content.nodes.map(itemOf).filter(Boolean)) : { enabled: false, people: {} };
  return { ...summary(c, s), content, peopleLive: people.enabled && !!c.project_id, records: { people: people.people, tasks: await resolveRefs(db, me, content.nodes), files: await resolveFiles(db, me, of('file')), chats: await resolveChats(db, me, of('chat')),
    projects: await resolveProjects(db, me, of('project')), divisions: await resolveDivisions(db, me, of('division')), objectives: await resolveObjectives(db, me, of('objective')), runs: await resolveRuns(db, me, of('run')), tenets: await resolveTenetCards(db, me, of('tenet')), generations: await resolveGenerations(db, me, of('generation')) } };
}

/** The project item a node stands for, as projectItemPeople names it: a file or chat card, or a picture by its first version (or, while it is
 *  still being made, its generation). Notes, links, groups and workforce cards are not items people are put on. */
export function itemOf(n) {
  if (n.type === 'xeno-ref' && (n.ref.kind === 'file' || n.ref.kind === 'chat' || n.ref.kind === 'generation')) return { kind: n.ref.kind, id: n.ref.id };
  if (n.type === 'media') return n.media.versions.length ? { kind: 'file', id: n.media.versions[0] } : n.media.generation ? { kind: 'generation', id: n.media.generation } : null;
  return null;
}

/**
 * Save the whole canvas. `revision` must be the one the screen loaded: a save over someone else's change is
 * refused with 409 rather than silently overwriting it. Edges marked as task links become real task links.
 */
export async function saveCanvas(db, me, id, { content, revision, name } = {}) {
  const { c } = await load(db, me, id, 'edit');
  if (revision == null || String(revision) !== String(c.revision)) throw new CanvasError('Someone changed this canvas since you opened it', 'canvas_changed', 409);
  const body = cleanContent(content);
  const nm = name == null ? c.name : String(name).trim();
  if (!nm || nm.length > 120) throw new CanvasError('A canvas needs a name of at most 120 characters', 'invalid_name');
  // a wire marked as a task link is a real link: create the ones that are new, through Tasks' own rules
  const byId = new Map(body.nodes.map((n) => [n.id, n]));
  const before = new Set(cleanContent(c.content).edges.filter((e) => e.xeno?.link).map((e) => `${e.fromNode}>${e.toNode}>${e.xeno.link}`));
  for (const e of body.edges) {
    if (!e.xeno?.link || before.has(`${e.fromNode}>${e.toNode}>${e.xeno.link}`)) continue;
    const a = byId.get(e.fromNode), b = byId.get(e.toNode);
    if (a?.type !== 'xeno-ref' || b?.type !== 'xeno-ref' || a.ref.kind !== 'task' || b.ref.kind !== 'task') throw new CanvasError('Only a connection between two tasks can be a task link', 'invalid_link');
    try { await tasks.addLink(db, me, a.ref.id, { kind: e.xeno.link, to: b.ref.id }); }
    catch (err) { if (err instanceof tasks.TaskError) throw new CanvasError(`${a.ref.id} → ${b.ref.id}: ${err.message}`, err.code, err.status); throw err; }
  }
  const r = await db.query('UPDATE canvases SET content = $3, name = $4, revision = revision + 1, updated_at = now() WHERE id = $1 AND revision = $2 RETURNING id', [c.id, c.revision, body, nm]);
  if (!r.rowCount) throw new CanvasError('Someone changed this canvas since you opened it', 'canvas_changed', 409);
  return getCanvas(db, me, c.id);
}

/** Who a person is on a canvas in XENO Multiplayer (services/liveTickets.js): the same standing every read and save uses. */
export async function canvasLiveRole(db, me, id) {
  const { c, s } = await load(db, me, id);
  return s.del && String(c.owner_user_id) === String(me.id) ? 'owner' : s.edit ? 'editor' : 'viewer';
}

/**
 * Access was taken away (a relationship tuple was deleted or changed: the `project_access_changed` NOTIFY,
 * migrations/20261123090000). Which live canvas seats must end? Each person concerned is re-checked on each canvas of
 * the project with the same standing every read uses; whoever may no longer edit it is listed, so XENO Multiplayer can
 * close their connection (4403). A demoted editor reopens as a viewer; someone with no access left gets "not shared".
 * The service closes by `sub`, which for an agent is its person (xeno-multiplayer SPEC §6): an agent that lost access
 * ends its person's seat too, who simply reopens. Returns [{ canvas, sub }].
 */
export async function liveSeatsToEnd(db, change) {
  const { o, oi, r, s, si } = change || {};
  let canvases = [], people = [];
  const inProject = async (pids) => (pids.length ? (await db.query('SELECT id FROM canvases WHERE project_id = ANY($1::uuid[]) AND deleted_at IS NULL', [pids])).rows.map((x) => String(x.id)) : []);
  const uuids = (xs) => xs.filter((x) => UUID.test(String(x)));
  if (o === 'project' && r === 'parent' && s === 'workspace') {
    // the project left its workspace: everyone who reached it through the workspace is re-checked
    canvases = await inProject(uuids([oi]));
    people = (await db.query(`SELECT DISTINCT subject_id FROM relationship_tuples WHERE object_type = 'workspace' AND object_id = $1 AND subject_type = 'user'`, [String(si)])).rows.map((x) => String(x.subject_id));
  } else if (o === 'project' && s === 'user') {
    canvases = await inProject(uuids([oi])); people = [String(si)];
  } else if (o === 'workspace' && s === 'user') {
    const pids = (await db.query(`SELECT object_id FROM relationship_tuples WHERE object_type = 'project' AND relation = 'parent' AND subject_type = 'workspace' AND subject_id = $1`, [String(oi)])).rows.map((x) => String(x.object_id));
    canvases = await inProject(uuids(pids)); people = [String(si)];
  } else return [];
  const out = [], seen = new Set();
  for (const person of uuids(people)) {
    const agent = (await db.query('SELECT owner_user_id FROM agent_identities WHERE user_id = $1', [person])).rows[0];
    for (const canvas of canvases) {
      let role = null;
      try { role = await canvasLiveRole(db, { id: person, kind: agent ? 'agent' : 'human' }, canvas); } catch (e) { if (!(e instanceof CanvasError)) throw e; }
      if (role === 'editor' || role === 'owner') continue;   // still edits it: nothing to end
      const sub = agent ? String(agent.owner_user_id) : person, k = `${canvas}:${sub}`;
      if (!seen.has(k)) { seen.add(k); out.push({ canvas, sub }); }
    }
  }
  return out;
}

export async function deleteCanvas(db, me, id) {
  const { c } = await load(db, me, id, 'del');
  await db.query('UPDATE canvases SET deleted_at = now() WHERE id = $1', [c.id]);
  return { deleted: c.id };
}

// ───────────── open a project or a division as a canvas
const CARD = { project: [300, 120], division: [300, 120], objective: [280, 120], run: [260, 100], task: [260, 120], chat: [260, 100], file: [260, 100] };
/** Columns of cards, one per kind, left to right, the root above them all. Layout only: positions, never records. */
export function layoutMap(root, columns) {
  const nodes = [], edges = [];
  const rootNode = { id: `root-${root.kind}`, type: 'xeno-ref', ref: { kind: root.kind, id: root.id }, x: 0, y: 0, width: CARD[root.kind][0], height: CARD[root.kind][1] };
  nodes.push(rootNode);
  let x = 0;
  for (const col of columns) {
    if (!col.items.length) continue;
    const [w, h] = CARD[col.kind];
    const gid = `group-${col.kind}`;
    const items = col.items.slice(0, 60);
    nodes.push({ id: gid, type: 'group', label: col.label, x: x - 20, y: 180, width: w + 40, height: items.length * (h + 20) + 60 });
    items.forEach((id, i) => {
      const n = { id: `${col.kind}-${i + 1}`, type: 'xeno-ref', ref: { kind: col.kind, id }, x, y: 220 + i * (h + 20), width: w, height: h };
      nodes.push(n);
      if (i === 0) edges.push({ id: `e-${col.kind}`, fromNode: rootNode.id, toNode: gid, toEnd: 'arrow' });
    });
    x += w + 80;
  }
  return { nodes, edges };
}

/** What's new goes under its column, or a new column to the right. Pure: returns the content, and what it added. */
export function growMap(content, columns, seen) {
  const nodes = [...content.nodes], on = new Set([...nodes.filter((n) => n.type === 'xeno-ref').map((n) => `${n.ref.kind}:${n.ref.id}`), ...nodes.filter((n) => n.type === 'media').flatMap((n) => n.media.versions.map((v) => `file:${v}`))]);
  let added = 0;
  for (const col of columns) {
    const fresh = col.items.filter((id) => !seen.has(`${col.kind}:${id}`) && !on.has(`${col.kind}:${id}`));
    if (!fresh.length) continue;
    const [w, h] = CARD[col.kind], gid = `group-${col.kind}`;
    let at = nodes.findIndex((n) => n.id === gid);
    if (at < 0) {
      const x = nodes.reduce((m, n) => Math.max(m, n.x + n.width), 0) + 60;
      nodes.push({ id: gid, type: 'group', label: col.label, x, y: 180, width: w + 40, height: 60 });
      at = nodes.length - 1;
    }
    for (const id of fresh) {
      if (nodes.length >= MAX_NODES) return { content: { ...content, nodes }, added };
      const g = nodes[at];
      nodes.push({ id: `${col.kind}-${crypto.randomUUID().slice(0, 12)}`, type: 'xeno-ref', ref: { kind: col.kind, id }, x: g.x + 20, y: g.y + g.height - 20, width: w, height: h });
      nodes[at] = { ...g, height: g.height + h + 20 };
      added += 1;
    }
  }
  return { content: { ...content, nodes }, added };
}

/** Everything in a project that has a card, one column per kind. */
async function projectColumns(db, key) {
  const tasks = (await db.query(`SELECT 'T-' || number AS k FROM tasks WHERE project_id = $1 AND deleted_at IS NULL ORDER BY (status IN ('done','wont_do')), created_at LIMIT 60`, [key])).rows.map((r) => r.k);
  const chats = (await db.query('SELECT id FROM chat_conversations WHERE project_id = $1 AND deleted_at IS NULL ORDER BY COALESCE(last_message_at, updated_at) DESC LIMIT 30', [key])).rows.map((r) => String(r.id));
  const objectives = (await db.query('SELECT DISTINCT objective_id AS id FROM project_goals WHERE project_id = $1 AND objective_id IS NOT NULL', [key])).rows.map((r) => String(r.id));
  const runs = (await db.query(`SELECT a.id FROM workforce_run_admissions a WHERE a.project_id = $1
    AND NOT EXISTS (SELECT 1 FROM workforce_run_revocations v WHERE v.admission_id = a.id) ORDER BY a.admitted_at DESC LIMIT 30`, [key])).rows.map((r) => String(r.id));
  const files = (await db.query(`WITH RECURSIVE tree AS (SELECT folder_id AS id, 0 AS depth FROM project_folders WHERE app = 'projects' AND project_id = $1
      UNION ALL SELECT c.id, t.depth + 1 FROM storage_folders c JOIN tree t ON c.parent_id = t.id WHERE t.depth < 64)
    SELECT COALESCE(f.file_id, f.id) AS id FROM tree JOIN storage_item_folders i ON i.folder_id = tree.id AND i.source = 'file'
      JOIN user_files f ON f.id = i.source_id AND f.deleted_at IS NULL
    UNION SELECT COALESCE(f.file_id, f.id) FROM chat_project_assets a JOIN user_files f ON f.id = a.asset_id AND f.deleted_at IS NULL WHERE a.project_id = $1 LIMIT 60`, [key])).rows.map((r) => String(r.id));
  return [{ kind: 'objective', label: 'Objectives', items: objectives }, { kind: 'task', label: 'Tasks', items: tasks }, { kind: 'file', label: 'Files', items: files },
    { kind: 'chat', label: 'Conversations', items: chats }, { kind: 'run', label: 'Active runs', items: runs }];
}
const refsIn = (columns) => columns.flatMap((c) => c.items.map((id) => `${c.kind}:${id}`));

/** An editor's open keeps the map complete. If someone saved in between, this waits for the next open. */
async function completeMap(db, id, key) {
  const c = (await db.query('SELECT content, revision, map_seen FROM canvases WHERE id = $1', [id])).rows[0];
  const columns = await projectColumns(db, key), now = refsIn(columns);
  const seen = new Set(c.map_seen || []), { content, added } = growMap(c.content, columns, seen);
  if (!added && c.map_seen && now.every((r) => seen.has(r))) return;
  await db.query('UPDATE canvases SET content = $3, map_seen = $4, revision = revision + 1, updated_at = now() WHERE id = $1 AND revision = $2',
    [id, c.revision, JSON.stringify(cleanContent(content)), [...new Set([...seen, ...now])]]);
}

async function existingMap(db, where, params) {
  return (await db.query(`SELECT id FROM canvases WHERE deleted_at IS NULL AND ${where} ORDER BY created_at LIMIT 1`, params)).rows[0] || null;
}

/** "Open as canvas": the same canvas each time; made on first open. */
export async function openAsCanvas(db, me, { kind, id } = {}) {
  if (!['project', 'division'].includes(kind)) throw new CanvasError('Open a project or a division as a canvas', 'invalid_kind');
  if (!UUID.test(String(id))) throw new CanvasError(`${kind === 'project' ? 'Project' : 'Division'} not found`, `${kind}_not_found`, 404);
  const key = String(id).toLowerCase();
  // a map is known by its ROOT card (layoutMap names it root-<kind>), so a canvas that merely shows the record is not its map
  const marker = JSON.stringify([{ id: `root-${kind}`, type: 'xeno-ref', ref: { kind, id: key } }]);
  if (kind === 'project') {
    if (!(await rel(db, me.id, key, 'viewer'))) throw new CanvasError('Project not found', 'project_not_found', 404);
    const found = await existingMap(db, `project_id = $1 AND content->'nodes' @> $2::jsonb`, [key, marker]);
    const editor = await rel(db, me.id, key, 'editor');
    if (found) { if (editor) await completeMap(db, found.id, key); return { canvas: await getCanvas(db, me, found.id), created: false }; }
    if (!editor) throw new CanvasError('Only a project editor can lay it out on a canvas', 'not_allowed', 403);
    const p = (await db.query('SELECT name FROM chat_projects WHERE id = $1', [key])).rows[0];
    const columns = await projectColumns(db, key);
    const made = await createCanvas(db, me, { name: `${String(p.name).slice(0, 100)} — map`, projectId: key, content: layoutMap({ kind: 'project', id: key }, columns) });
    await db.query('UPDATE canvases SET map_seen = $2 WHERE id = $1', [made.id, refsIn(columns)]);
    return { canvas: made, created: true };
  }
  // a division: the reader's own canvas, built from what the HOME lets this reader see
  let d;
  try { d = await readableDivision(db, me, key); } catch (e) { if (e.status === 404) throw new CanvasError('Division not found', 'division_not_found', 404); throw e; }
  const found = await existingMap(db, `project_id IS NULL AND owner_user_id = $1 AND content->'nodes' @> $2::jsonb`, [me.id, marker]);
  if (found) return { canvas: await getCanvas(db, me, found.id), created: false };
  const { readDivisionHome } = await import('./divisionHome.js');
  const home = await readDivisionHome(db, me, key);
  const content = layoutMap({ kind: 'division', id: key }, [{ kind: 'division', label: 'Inside it', items: home.children.map((c) => c.id) },
    { kind: 'objective', label: 'Objectives', items: home.objectives.map((o) => o.id) }, { kind: 'project', label: 'Projects', items: home.projects.rows.map((p) => p.id) },
    { kind: 'run', label: 'Active runs', items: home.runs.rows.map((r) => r.id) }]);
  return { canvas: await createCanvas(db, me, { name: `${String(d.name).slice(0, 100)} — map`, content }), created: true };
}
