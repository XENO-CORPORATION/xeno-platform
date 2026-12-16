/**
 * XENO Creator pipelines: the rules, with no database and no clock of their own.
 *
 * A run is a list of stages that move forward in order. Two modes (owner, 2026-12-16: "full autonomous mode and stage
 * by stage run mode"):
 *   auto  after a stage passes, the next one starts by itself;
 *   step  after a stage passes, the run pauses until a person presses continue.
 * In BOTH modes the run stops at a stage that needs approval, at a stage only a person does, and at a failure. A failed
 * stage is never retried by itself: stages can cost money.
 */

export const MODES = ['auto', 'step'];
export const DONE = new Set(['passed', 'warn', 'skipped']);
const STAGE_STATUS = new Set(['queued', 'running', 'passed', 'warn', 'waiting', 'failed', 'skipped']);

const ID = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const KEY = /^[a-z0-9][a-z0-9_-]{2,79}$/i;

export class PipelineRuleError extends Error {
  constructor(code, message, statusCode = 400) {
    super(message);
    this.name = 'PipelineRuleError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

const bad = (message) => { throw new PipelineRuleError('invalid_definition', message); };
const text = (v, max, what, { required = false } = {}) => {
  const s = v == null ? '' : String(v).trim();
  if (required && !s) bad(`${what} is required`);
  if (s.length > max) bad(`${what} is longer than ${max} characters`);
  return s;
};
const list = (v, max, what) => {
  if (v == null) return [];
  if (!Array.isArray(v)) bad(`${what} must be a list`);
  if (v.length > max) bad(`${what} has more than ${max} entries`);
  return v;
};

export function isExternalKey(key) {
  return KEY.test(String(key || ''));
}

/** Validate a pipeline sent by a runner and keep only the known fields. */
export function normalizeDefinition(input) {
  if (!input || typeof input !== 'object') bad('A pipeline definition is required');
  const slug = text(input.slug, 40, 'slug', { required: true });
  if (!ID.test(slug)) bad('slug may hold only a-z, 0-9, _ . and -');
  const seen = new Set();
  const stages = list(input.stages, 40, 'stages').map((s) => {
    const id = text(s?.id, 40, 'stage id', { required: true });
    if (!ID.test(id)) bad(`stage id ${id} is not valid`);
    if (seen.has(id)) bad(`stage ${id} is listed twice`);
    seen.add(id);
    const runs = s.runs === 'person' ? 'person' : 'runner';
    const typical = Number(s.typicalMinutes);
    return {
      id,
      name: text(s.name, 80, `name of stage ${id}`, { required: true }),
      summary: text(s.summary, 300, `summary of stage ${id}`),
      phase: text(s.phase, 40, `phase of stage ${id}`),
      runs,
      approval: runs === 'runner' && Boolean(s.approval),
      approvalAsk: text(s.approvalAsk, 200, `approval text of stage ${id}`),
      steps: list(s.steps, 24, `steps of stage ${id}`).map((x) => text(x, 120, 'step')),
      uses: list(s.uses, 8, `uses of stage ${id}`).map((x) => text(x, 24, 'use')),
      paid: Boolean(s.paid),
      typicalMinutes: Number.isFinite(typical) && typical > 0 ? Math.round(typical * 10) / 10 : null,
    };
  });
  if (!stages.length) bad('A pipeline needs at least one stage');
  const engines = list(input.engines, 40, 'engines').map((e) => ({
    id: text(e?.id, 40, 'engine id', { required: true }),
    name: text(e.name, 120, 'engine name', { required: true }),
    status: text(e.status, 20, 'engine status'),
    cost: text(e.cost, 20, 'engine cost'),
    goodFor: list(e.goodFor, 16, 'goodFor').map((x) => text(x, 40, 'goodFor')),
    notes: text(e.notes, 300, 'engine notes'),
  }));
  const options = list(input.options, 24, 'options').map((o) => ({
    id: text(o?.id, 40, 'option id', { required: true }),
    label: text(o.label, 80, 'option label', { required: true }),
    type: ['text', 'number', 'choice', 'flag'].includes(o.type) ? o.type : bad(`option ${o?.id} has an unknown type`),
    choices: list(o.choices, 24, 'choices').map((x) => text(x, 60, 'choice')),
    default: o.default ?? null,
    min: Number.isFinite(Number(o.min)) && o.min != null ? Number(o.min) : null,
    max: Number.isFinite(Number(o.max)) && o.max != null ? Number(o.max) : null,
  }));
  return { slug, name: text(input.name, 80, 'name', { required: true }), version: text(input.version, 40, 'version', { required: true }), stages, engines, options };
}

/** Options chosen for a run, checked against what the pipeline offers. Unknown ones are refused, not dropped. */
export function normalizeOptions(definition, input = {}) {
  const out = {};
  const known = new Map(definition.options.map((o) => [o.id, o]));
  for (const k of Object.keys(input || {})) {
    if (!known.has(k)) throw new PipelineRuleError('option', `This pipeline has no option "${k}"`);
  }
  for (const o of definition.options) {
    const v = input?.[o.id] ?? o.default;
    if (v == null || v === '') continue;
    if (o.type === 'number') {
      const n = Number(v);
      if (!Number.isFinite(n) || (o.min != null && n < o.min) || (o.max != null && n > o.max)) {
        throw new PipelineRuleError('option', `${o.label} must be a number${o.min != null ? ` from ${o.min}` : ''}${o.max != null ? ` to ${o.max}` : ''}`);
      }
      out[o.id] = n;
    } else if (o.type === 'choice') {
      if (!o.choices.includes(String(v))) throw new PipelineRuleError('option', `${o.label}: pick one of ${o.choices.join(', ')}`);
      out[o.id] = String(v);
    } else if (o.type === 'flag') {
      out[o.id] = Boolean(v);
    } else {
      out[o.id] = String(v).slice(0, 500);
    }
  }
  return out;
}

export function freshStages(definition) {
  return definition.stages.map((s) => ({ id: s.id, status: 'queued', attempt: 0, note: null, startedAt: null, endedAt: null, approvedAt: null }));
}

export function stageIndex(definition, stageId) {
  const i = definition.stages.findIndex((s) => s.id === String(stageId));
  if (i < 0) throw new PipelineRuleError('stage', `This pipeline has no stage "${stageId}"`, 404);
  return i;
}

export function nextOpenStage(stages) {
  return stages.findIndex((s) => !DONE.has(s.status));
}

/** The run's own status, from its stages and whether a job is active. */
export function statusFor(stages, job) {
  if (job?.state === 'queued') return 'queued';
  if (job?.state === 'running') return job.cancelRequested ? 'stopping' : 'running';
  if (stages.some((s) => s.status === 'failed')) return 'failed';
  if (stages.some((s) => s.status === 'waiting')) return 'waiting';
  if (stages.every((s) => DONE.has(s.status))) return 'done';
  return stages.some((s) => DONE.has(s.status)) ? 'paused' : 'ready';
}

/**
 * What happens at stage `i`: start it on the runner, or wait for the person who does it.
 * Returns { stages, start } where start is the stage index to queue, or null.
 */
function enter(definition, stages, i) {
  if (i < 0 || i >= stages.length) return { stages, start: null };
  if (definition.stages[i].runs === 'person') {
    stages[i] = { ...stages[i], status: 'waiting', note: null };
    return { stages, start: null };
  }
  stages[i] = { ...stages[i], status: 'queued', attempt: stages[i].attempt + 1, note: null, startedAt: null, endedAt: null, approvedAt: null };
  return { stages, start: i };
}

/** Start (or restart) from a stage: it and everything after it is open again. */
export function startFrom(definition, current, stageId = null) {
  const stages = current.map((s) => ({ ...s }));
  const i = stageId == null ? nextOpenStage(stages) : stageIndex(definition, stageId);
  if (i < 0) throw new PipelineRuleError('finished', 'Every stage of this run is finished');
  if (stageId != null) {
    const gap = stages.findIndex((s, k) => k < i && !DONE.has(s.status));
    if (gap >= 0) throw new PipelineRuleError('order', `${definition.stages[gap].name} has to finish first`);
    for (let k = i; k < stages.length; k++) stages[k] = { ...stages[k], status: 'queued', note: null, startedAt: null, endedAt: null, approvedAt: null };
  } else if (stages[i].status === 'waiting') {
    throw new PipelineRuleError('waiting', `${definition.stages[i].name} is waiting for you`);
  }
  return enter(definition, stages, i);
}

/** A runner finished a stage. outcome: passed | warn | failed | cancelled */
export function finishStage(definition, mode, current, stageId, outcome, { note = null, at } = {}) {
  const stages = current.map((s) => ({ ...s }));
  const i = stageIndex(definition, stageId);
  stages[i] = { ...stages[i], endedAt: at, note: note || null };
  if (outcome === 'cancelled') {
    stages[i].status = 'queued';
    return { stages, start: null };
  }
  if (outcome === 'failed') {
    stages[i].status = 'failed';
    return { stages, start: null };
  }
  if (definition.stages[i].approval) {
    stages[i].status = 'waiting';
    stages[i].warned = outcome === 'warn';
    return { stages, start: null };
  }
  stages[i].status = outcome === 'warn' ? 'warn' : 'passed';
  const next = nextOpenStage(stages);
  // A stage only a person does is announced in both modes: there is nothing to start by itself.
  if (next >= 0 && (mode === 'auto' || definition.stages[next].runs === 'person')) return enter(definition, stages, next);
  return { stages, start: null };
}

/** The person approves a waiting stage (or marks their own stage done). Pressing approve is also the "continue". */
export function approveStage(definition, current, stageId, { at } = {}) {
  const stages = current.map((s) => ({ ...s }));
  const i = stageIndex(definition, stageId);
  if (stages[i].status !== 'waiting') throw new PipelineRuleError('not_waiting', `${definition.stages[i].name} is not waiting for you`, 409);
  stages[i] = { ...stages[i], status: stages[i].warned ? 'warn' : 'passed', approvedAt: at, endedAt: stages[i].endedAt || at };
  const next = nextOpenStage(stages);
  return next >= 0 ? enter(definition, stages, next) : { stages, start: null };
}

/** The person sends the work back to an earlier stage (or the same one). */
export function sendBack(definition, current, stageId, toStageId) {
  const i = stageIndex(definition, stageId);
  const to = stageIndex(definition, toStageId);
  if (current[i].status !== 'waiting') throw new PipelineRuleError('not_waiting', `${definition.stages[i].name} is not waiting for you`, 409);
  if (to > i) throw new PipelineRuleError('order', 'Work can only be sent back to this stage or an earlier one');
  if (definition.stages[to].runs === 'person') throw new PipelineRuleError('order', 'Pick a stage the pipeline runs');
  return startFrom(definition, current.map((s, k) => (k === i ? { ...s, status: 'queued' } : s)), toStageId);
}

/**
 * Stage states reported from the machine (an episode made or continued outside Creator). An approval that is open here
 * stays open: the machine cannot approve its own work.
 */
export function mergeReported(definition, current, reported) {
  const byId = new Map(list(reported, 60, 'stages').map((s) => [String(s?.id), s]));
  return current.map((s, i) => {
    const r = byId.get(definition.stages[i].id);
    if (!r || !STAGE_STATUS.has(r.status)) return s;
    if (s.status === 'waiting' && DONE.has(r.status)) return s;
    if (r.status === 'running' || r.status === 'waiting') return s;
    return { ...s, status: r.status, note: r.note ? String(r.note).slice(0, 500) : null, startedAt: r.startedAt || s.startedAt, endedAt: r.endedAt || s.endedAt };
  });
}
