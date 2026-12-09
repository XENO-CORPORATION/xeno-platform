/**
 * metrics.js — RED metrics in Prometheus exposition format, with no dependency.
 *
 * WHY NO prom-client
 *   Adding a dependency means regenerating package-lock.json, and this repo is
 *   developed on Windows where npm writes @esbuild platform entries that `npm ci`
 *   on Linux rejects (documented in the workspace CLAUDE.md as a recurring CI
 *   killer). The exposition format is a few lines of text; the risk of a bad
 *   lockfile is not worth importing it.
 *
 * WHAT IS MEASURED
 *   RED, from data requestLogger already computes for every request:
 *     Rate     xeno_http_requests_total{method,route,status}
 *     Errors   the same counter, filtered on status>=500
 *     Duration xeno_http_request_duration_seconds (histogram, so p95/p99 are
 *              derivable in Prometheus rather than precomputed and unaggregatable)
 *   Plus process/runtime gauges and the leader flag, which is the one piece of
 *   state that MUST differ across replicas — if two report leader=1, background
 *   work is running twice and that is invisible everywhere else.
 *
 * 🔴 ROUTE CARDINALITY IS THE TRAP. A label per distinct URL turns /c/<uuid>
 *   into unbounded series and kills Prometheus. Paths are normalised to their
 *   route shape (ids -> :id) BEFORE they are used as a label.
 */

const counters = new Map();   // key -> { name, formattedLabels, value }
const histograms = new Map(); // key -> { name, formattedLabels, bucketLabels, counts, sum, count }
const seenRoutes = new Set();
const MAX_ROUTES = 500;
const RENDER_CACHE_MS = 2000;
let renderCache = { at: 0, text: '' };

// Seconds. Tuned for a web API: sub-100ms matters, and anything past 10s is "slow".
const BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10];

const BS = String.fromCharCode(92);  // built from a char code: a literal backslash in a heredoc gets eaten
const NL = String.fromCharCode(10);
const esc = (v) => String(v).split(BS).join(BS + BS).split('"').join(BS + '"').split(NL).join(BS + 'n');
const key = (name, labels) => `${name}|${Object.entries(labels).sort().map(([k, v]) => `${k}=${v}`).join(',')}`;
const fmtLabels = (labels) => {
  const parts = Object.entries(labels).sort().map(([k, v]) => `${k}="${esc(v)}"`);
  return parts.length ? `{${parts.join(',')}}` : '';
};

/**
 * Collapse a concrete path to its ROUTE SHAPE so label cardinality stays bounded.
 * Prefer the Express route pattern when available (req.route.path is already
 * `/c/:id`); fall back to a conservative rewrite for anything that escaped it.
 */
export function routeShape(pathname) {
  if (!pathname) return 'unknown';
  const shaped = pathname
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:uuid')
    .replace(/\/[a-z]{2,12}_[0-9a-f]{8,}/gi, '/:id')
    .replace(/\/\d+/g, '/:n')
    .replace(/\/[0-9a-f]{24,}/gi, '/:hash')
    .slice(0, 120) || '/';
  if (seenRoutes.has(shaped)) return shaped;
  if (seenRoutes.size >= MAX_ROUTES) return '/:overflow';
  seenRoutes.add(shaped);
  return shaped;
}

export function incCounter(name, labels = {}, by = 1) {
  const k = key(name, labels);
  let entry = counters.get(k);
  if (!entry) {
    entry = { name, formattedLabels: fmtLabels(labels), value: 0 };
    counters.set(k, entry);
  }
  entry.value += by;
}

export function observe(name, labels = {}, seconds = 0) {
  const k = key(name, labels);
  let h = histograms.get(k);
  if (!h) {
    h = {
      name,
      formattedLabels: fmtLabels(labels),
      bucketLabels: BUCKETS.map((b) => fmtLabels({ ...labels, le: String(b) })),
      infLabel: fmtLabels({ ...labels, le: '+Inf' }),
      counts: new Float64Array(BUCKETS.length),
      sum: 0,
      count: 0,
    };
    histograms.set(k, h);
  }
  h.count += 1;
  h.sum += seconds;
  for (let i = 0; i < BUCKETS.length; i += 1) {
    if (seconds <= BUCKETS[i]) h.counts[i] += 1;
  }
}

/** Record one finished HTTP request. Called from requestLogger. */
export function recordRequest({ method, route, statusCode, durationMs }) {
  const labels = { method: method || 'UNKNOWN', route: routeShape(route), status: String(statusCode || 0) };
  incCounter('xeno_http_requests_total', labels);
  observe('xeno_http_request_duration_seconds',
    { method: labels.method, route: labels.route }, (durationMs || 0) / 1000);
}

/** @param {{isLeader?: () => boolean, breakers?: () => any[], configMissing?: () => string[], cacheMs?: number}} [opts] */
export function render(opts = {}) {
  const now = Date.now();
  const cacheMs = Number(opts.cacheMs) || 0;
  if (cacheMs > 0 && renderCache.text && (now - renderCache.at) < cacheMs) {
    return renderCache.text;
  }

  const out = [];

  const byName = new Map();
  for (const entry of counters.values()) {
    let list = byName.get(entry.name);
    if (!list) { list = []; byName.set(entry.name, list); }
    list.push(entry);
  }
  for (const [name, entries] of byName) {
    out.push(`# TYPE ${name} counter`);
    for (const e of entries) out.push(`${name}${e.formattedLabels} ${e.value}`);
  }

  const hByName = new Map();
  for (const h of histograms.values()) {
    let list = hByName.get(h.name);
    if (!list) { list = []; hByName.set(h.name, list); }
    list.push(h);
  }
  for (const [name, entries] of hByName) {
    out.push(`# TYPE ${name} histogram`);
    for (const h of entries) {
      for (let i = 0; i < BUCKETS.length; i += 1) {
        out.push(`${name}_bucket${h.bucketLabels[i]} ${h.counts[i]}`);
      }
      out.push(`${name}_bucket${h.infLabel} ${h.count}`);
      out.push(`${name}_sum${h.formattedLabels} ${h.sum}`);
      out.push(`${name}_count${h.formattedLabels} ${h.count}`);
    }
  }

  // 🔴 The one metric that MUST differ between replicas. Two replicas reporting
  // 1 means the background work is running twice, which no request metric shows.
  if (typeof opts.isLeader === 'function') {
    out.push('# TYPE xeno_background_leader gauge');
    out.push(`xeno_background_leader ${opts.isLeader() ? 1 : 0}`);
  }

  // Circuit-breaker state per upstream. 0=closed 1=half-open 2=open. A breaker
  // that opened and nobody noticed is the same as no breaker: the calls fail
  // fast, the symptom disappears from latency, and the cause is invisible.
  if (typeof opts.breakers === 'function') {
    const snap = opts.breakers() || [];
    if (snap.length) {
      out.push('# TYPE xeno_upstream_breaker_state gauge');
      out.push('# TYPE xeno_upstream_inflight gauge');
      const code = { closed: 0, 'half-open': 1, open: 2 };
      for (const b of snap) {
        out.push(`xeno_upstream_breaker_state${fmtLabels({ target: b.target })} ${code[b.state] ?? 0}`);
        out.push(`xeno_upstream_inflight${fmtLabels({ target: b.target })} ${b.inFlight}`);
      }
    }
  }

  // 🔴 Keys whose absence degrades a feature into a state that looks deliberate
  // ("registration is closed", "email is disabled"). The count is ALWAYS emitted,
  // including 0, so the alert rule has a series to evaluate rather than silence.
  if (typeof opts.configMissing === 'function') {
    const missing = opts.configMissing() || [];
    out.push('# TYPE xeno_config_expected_missing_count gauge');
    out.push(`xeno_config_expected_missing_count ${missing.length}`);
    if (missing.length) {
      out.push('# TYPE xeno_config_expected_missing gauge');
      for (const key of missing) out.push(`xeno_config_expected_missing${fmtLabels({ key })} 1`);
    }
  }

  const mem = process.memoryUsage();
  out.push('# TYPE xeno_process_resident_memory_bytes gauge');
  out.push(`xeno_process_resident_memory_bytes ${mem.rss}`);
  out.push('# TYPE xeno_process_heap_used_bytes gauge');
  out.push(`xeno_process_heap_used_bytes ${mem.heapUsed}`);
  out.push('# TYPE xeno_process_uptime_seconds gauge');
  out.push(`xeno_process_uptime_seconds ${Math.round(process.uptime())}`);
  out.push('# TYPE xeno_build_info gauge');
  out.push(`xeno_build_info${fmtLabels({ sha: process.env.XENO_BUILD_SHA || 'unknown', node: process.version })} 1`);

  const text = `${out.join('\n')}\n`;
  renderCache = { at: now, text };
  return text;
}

export function _resetForTests() { counters.clear(); histograms.clear(); seenRoutes.clear(); renderCache = { at: 0, text: '' }; }
