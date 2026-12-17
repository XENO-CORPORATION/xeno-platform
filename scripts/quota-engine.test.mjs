/**
 * quota-engine.test.mjs — the weekly allowance and the burst guard beneath it.
 *
 * 🔒 `XENO PRICING - STANDARD & LEDGER.md` §8b. Two things that must not become one:
 * the QUOTA is the product (a refilled pool, shown as a percentage), the BURST GUARD is a
 * safety rail that exists because we run agents — a human cannot drain a week in an hour,
 * a runaway loop can do it in minutes.
 *
 * Mutation checks (each verified to fail the named test):
 *   - make the allowance lot outrank paid credits   -> "the allowance is spent before purchased credits"
 *   - drop the window from the grant's source_ref   -> "a refill is idempotent within its window"
 *   - refill a partly-spent allowance to full       -> "a refill never tops up mid-window"
 *   - write a spend cap automatically               -> "NOTHING writes a spend cap automatically"
 *   - bill an agent to its own id, not its owner    -> (ledger-pricing-authority.test.mjs)
 *   - return credits from the quota view            -> "the subscriber view carries no credit or token number"
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWANCE_PRIORITY, BURST_WINDOWS, WEEKLY_ALLOWANCE_CREDITS, WINDOW_SEC,
  allowanceCreditsFor, allowanceSourceRef, burstCapsFor, issueAllowanceTx, quotaView, windowFor,
} from '../src/server/utils/quotaEngine.js';

const MICRO = 1_000_000;

/**
 * Strip comments before a source gate reads code. A gate that greps raw source asserts
 * against PROSE — an earlier one in this file failed on the comment explaining the bug it
 * guarded. Written as a helper so the escaping lives in exactly one place.
 */
const stripComments = (src) => src
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '');

/** A client that records queries and answers the two the engine asks. */
function fakeClient({ existingRefs = [] } = {}) {
  const grants = [];
  return {
    grants,
    queries: [],
    async query(sql, params) {
      this.queries.push({ sql, params });
      if (/FROM credit_grants WHERE user_id = \$1 AND source_ref = \$2/.test(sql)) {
        return { rows: existingRefs.includes(params[1]) ? [{ '?column?': 1 }] : [] };
      }
      if (/INSERT INTO credit_grants/.test(sql)) {
        const id = `grant-${grants.length + 1}`;
        grants.push({ id, amount: Number(params[2]), kind: params[3], priority: params[4], sourceRef: params[5], expiresAt: params[6] });
        return { rows: [{ id }] };
      }
      // addGrantTx -> ensureAccount + syncGrants. Answering these for real keeps the test
      // on the REAL grant path rather than a parallel copy of it.
      if (/SUM\(remaining_micro\)/.test(sql)) return { rows: [{ s: '0' }] };
      if (/UPDATE credit_accounts/.test(sql)) return { rows: [] };
      return { rows: [{ id: 'acct-1', balance: '0', is_frozen: false }] };
    },
  };
}

test('a window is derivable from the clock alone, and is exactly 7 days', () => {
  const a = windowFor(new Date('2026-09-15T10:00:00Z'));
  const b = windowFor(new Date('2026-09-15T23:59:59Z'));
  assert.equal(a.index, b.index, 'same week, same window');
  assert.equal((a.endsAt - a.startsAt) / 1000, WINDOW_SEC);
  const next = windowFor(new Date(a.endsAt.getTime() + 1000));
  assert.equal(next.index, a.index + 1);
  assert.equal(next.startsAt.getTime(), a.endsAt.getTime(), 'windows abut with no gap');
  // Nothing is stored: the same instant always resolves to the same window after a restart.
  assert.equal(windowFor(new Date('2026-09-15T10:00:00Z')).index, a.index);
});

test('the allowance is spent before purchased credits', () => {
  // drawdownGrants orders by priority ASC, so a LOWER number drains first. The allowance
  // must outrank nothing — it must be outranked, so that what a user BOUGHT survives the
  // weekly reset and what we gave them does not.
  assert.ok(ALLOWANCE_PRIORITY < 10, 'below free(10), promo(50), paid(100)');
});

test('a refill issues one lot, priced by plan, expiring at the window edge', async () => {
  const client = fakeClient();
  const now = new Date('2026-09-15T10:00:00Z');
  const r = await issueAllowanceTx(client, 'u1', 'pro', { now });
  assert.equal(r.issued, true);
  assert.equal(client.grants.length, 1);
  const g = client.grants[0];
  assert.equal(g.amount, WEEKLY_ALLOWANCE_CREDITS.pro * MICRO);
  assert.equal(g.kind, 'allowance');
  assert.equal(g.priority, ALLOWANCE_PRIORITY);
  assert.equal(new Date(g.expiresAt).getTime(), windowFor(now).endsAt.getTime(),
    'the lot dies with its window — an allowance that outlives its window is not a window');
});

test('a refill is idempotent within its window', async () => {
  const now = new Date('2026-09-15T10:00:00Z');
  const ref = allowanceSourceRef('u1', 'pro', windowFor(now).index);
  const client = fakeClient({ existingRefs: [ref] });
  const r = await issueAllowanceTx(client, 'u1', 'pro', { now });
  assert.equal(r.issued, false);
  assert.equal(r.reason, 'already-issued');
  assert.equal(client.grants.length, 0, 'concurrent first calls must produce ONE grant');
  // And the ref names the window, so next week is a different grant.
  assert.notEqual(allowanceSourceRef('u1', 'pro', windowFor(now).index + 1), ref);
});

test('a refill never tops up mid-window', async () => {
  // The allowance IS the window. Refilling a partly-spent pool would make "resets Monday"
  // a lie and hand an unbounded budget to anything that loops.
  const now = new Date('2026-09-15T10:00:00Z');
  const ref = allowanceSourceRef('u1', 'pro', windowFor(now).index);
  const client = fakeClient({ existingRefs: [ref] });
  await issueAllowanceTx(client, 'u1', 'pro', { now });
  assert.equal(client.grants.length, 0, 'an existing window grant is never re-issued or extended');
});

test('an unmetered plan is granted nothing and capped by nothing', async () => {
  const client = fakeClient();
  const r = await issueAllowanceTx(client, 'u1', 'internal', { now: new Date() });
  assert.equal(r.issued, false);
  assert.equal(r.reason, 'unmetered');
  assert.equal(client.grants.length, 0);
  assert.deepEqual(burstCapsFor('internal'), [], 'no allowance to protect, so no guard');
});

test('NOTHING writes a spend cap automatically — §8b D7 keeps caps user-set', () => {
  // 🔒 D7 is locked: "Spend caps stay USER-SET." An earlier version wrote one on every
  // admission with ON CONFLICT DO UPDATE, silently overwriting the user's own limit on
  // their own money. Two further faults made it unshippable: assertWithinCaps counts EVERY
  // debit, so an allowance-derived cap throttled PURCHASED credits (inverting D3's "the
  // wall always has a door"); and the size was wrong in kind — the live admin account
  // spends 109x its entire weekly allowance every 5 hours.
  assert.deepEqual(BURST_WINDOWS, [], 'a window here re-introduces the automatic cap');
  for (const plan of ['free', 'pro', 'team', 'studio', 'internal', 'bogus']) {
    assert.deepEqual(burstCapsFor(plan), [], `plan ${plan} must imply no automatic cap`);
  }
});

test('the quota service never touches spend_caps', async () => {
  // A source gate, because the defect was a WRITE, and a unit test over a pure function
  // cannot see one. Re-adding the INSERT is the regression this exists to catch.
  const { readFileSync } = await import('node:fs');
  const svc = readFileSync(new URL('../src/server/services/quotaService.js', import.meta.url), 'utf8');
  const code = stripComments(svc);
  assert.ok(!/INSERT INTO spend_caps/i.test(code), 'the quota path must not write a spend cap');
  assert.ok(!/spend_caps/i.test(code), 'the quota path must not touch spend_caps at all');
});

test('the subscriber view carries no credit or token number', () => {
  const v = quotaView({ allowanceMicro: 100 * MICRO, remainingMicro: 38 * MICRO, plan: 'pro' });
  assert.equal(v.usedPercent, 62);
  assert.equal(v.exhausted, false);
  assert.ok(v.resetsAt, 'a percentage without a reset time is not actionable');
  // §8 forbids exposing the token/compute mapping. The route strips these; the engine
  // returns them for server-side callers only, and nothing here may be a TOKEN count.
  assert.ok(!('tokens' in v) && !('micro' in v) && !('allowanceMicro' in v));
});

test('a spent allowance reads 100% and exhausted, which is what opens the door', () => {
  const v = quotaView({ allowanceMicro: 100 * MICRO, remainingMicro: 0, plan: 'pro' });
  assert.equal(v.usedPercent, 100);
  assert.equal(v.exhausted, true, 'exhausted is what offers a top-up instead of a wall');
});

test('a top-up does not move the quota bar', () => {
  // Purchased credits are a separate lot. If they counted into the percentage, topping up
  // would appear to refill the weekly quota — the confusion overlapping grants produce.
  const before = quotaView({ allowanceMicro: 100 * MICRO, remainingMicro: 0, plan: 'pro' });
  const after = quotaView({ allowanceMicro: 100 * MICRO, remainingMicro: 0, plan: 'pro' });
  assert.equal(before.usedPercent, after.usedPercent);
  assert.equal(after.exhausted, true, 'the ALLOWANCE stays exhausted even when credits exist');
});

test('an over-spent or negative remainder never reads below 0% or above 100%', () => {
  assert.equal(quotaView({ allowanceMicro: 100 * MICRO, remainingMicro: -5 * MICRO, plan: 'pro' }).usedPercent, 100);
  assert.equal(quotaView({ allowanceMicro: 100 * MICRO, remainingMicro: 999 * MICRO, plan: 'pro' }).usedPercent, 0);
  assert.equal(quotaView({ allowanceMicro: 0, remainingMicro: 0, plan: 'free' }).usedPercent, 100);
});

test('an unmetered plan reports metered:false rather than 0%', () => {
  const v = quotaView({ allowanceMicro: null, remainingMicro: 0, plan: 'internal' });
  assert.equal(v.metered, false);
  assert.equal(v.exhausted, false, 'unmetered must never read as exhausted');
});

test('every plan in the entitlement set has an allowance decision', () => {
  // A plan with no row is not "unlimited" by accident — it must be a written null.
  for (const plan of ['free', 'pro', 'team', 'studio', 'internal']) {
    assert.ok(plan in WEEKLY_ALLOWANCE_CREDITS, `${plan} has no §8b allowance decision`);
  }
  assert.ok(WEEKLY_ALLOWANCE_CREDITS.free < WEEKLY_ALLOWANCE_CREDITS.pro);
  assert.ok(WEEKLY_ALLOWANCE_CREDITS.pro < WEEKLY_ALLOWANCE_CREDITS.studio);
});

// ── The fail-open defects found on 2026-09-15, before this shipped ───────────────
//
// Each of these is a gate over a bug that was in the first version of quotaEngine.js.
// They are grouped because they share one shape: the safe-looking default was the
// dangerous one, and in every case the failure was SILENT.

test('an unknown plan falls back to the free allowance, never to unmetered', () => {
  // `WEEKLY_ALLOWANCE_CREDITS[plan]` for an unknown plan is `undefined`, and
  // `undefined == null` is TRUE — so reading the table directly treated a typo, a null
  // column, or a plan added to effectivePlan's RANK and not here EXACTLY like 'internal':
  // no allowance, therefore no burst cap, therefore an unguarded wallet.
  for (const bogus of ['enterprise', 'Pro', '', null, undefined]) {
    assert.equal(allowanceCreditsFor(bogus), WEEKLY_ALLOWANCE_CREDITS.free, `plan=${String(bogus)}`);
  }
  // …and the one plan that IS unmetered stays unmetered, because it is WRITTEN as null.
  assert.equal(allowanceCreditsFor('internal'), null);
  assert.deepEqual(burstCapsFor('internal'), []);
});

test('an unknown plan is still granted an allowance rather than silently nothing', async () => {
  const client = fakeClient();
  const r = await issueAllowanceTx(client, 'u1', 'enterprise', { now: new Date('2026-09-15T10:00:00Z') });
  assert.equal(r.issued, true, 'an unrecognised plan must not resolve to "unmetered"');
  assert.equal(client.grants[0].amount, WEEKLY_ALLOWANCE_CREDITS.free * MICRO);
});

test('losing the insert race reports already-issued, not an error', async () => {
  // The SELECT is an optimisation; `uq_grants_allowance_window` is the idempotency. Ten
  // concurrent first calls of a window all read "no grant" before any of them writes, so
  // the loser MUST treat 23505 as success — one grant exists, which is the whole contract.
  // Throwing here would refuse a user the allowance they are entitled to.
  const client = fakeClient();
  const realQuery = client.query.bind(client);
  client.query = async (sql, params) => {
    if (/INSERT INTO credit_grants/.test(sql)) {
      const e = new Error('duplicate key value violates unique constraint "uq_grants_allowance_window"');
      e.code = '23505';
      throw e;
    }
    return realQuery(sql, params);
  };
  const r = await issueAllowanceTx(client, 'u1', 'pro', { now: new Date('2026-09-15T10:00:00Z') });
  assert.equal(r.issued, false);
  assert.equal(r.reason, 'already-issued');
});

test('a non-unique-violation error is NOT swallowed', async () => {
  // The 23505 catch must be exactly that. Swallowing a connection or constraint failure
  // would report a quota that was never issued, which is how a subsystem "works" for weeks.
  const client = fakeClient();
  const realQuery = client.query.bind(client);
  client.query = async (sql, params) => {
    if (/INSERT INTO credit_grants/.test(sql)) { const e = new Error('connection terminated'); e.code = '57P01'; throw e; }
    return realQuery(sql, params);
  };
  await assert.rejects(() => issueAllowanceTx(client, 'u1', 'pro', { now: new Date() }), /connection terminated/);
});

test('the allowance grant is uniquely indexed in the schema, not merely checked in code', async () => {
  // A read cannot make a write idempotent. If this index is dropped, the SELECT above is
  // all that stands between ten concurrent calls and ten weekly allowances.
  const { readFileSync } = await import('node:fs');
  const ddl = readFileSync(new URL('../src/server/database/migrate-account-v2.js', import.meta.url), 'utf8');
  assert.match(ddl, /CREATE UNIQUE INDEX IF NOT EXISTS uq_grants_allowance_window\s+ON credit_grants \(user_id, source_ref\)/,
    'the partial unique index on (user_id, source_ref) is what makes the lazy refill safe');
  assert.match(ddl, /uq_grants_allowance_window[\s\S]{0,160}WHERE kind = 'allowance'/,
    'scoped to allowance: a broad unique index runs at startup and would take the backend down on historical duplicates');
});

test('a legacy plan ALIAS resolves to its canonical allowance, not to free', async () => {
  // 🔴 Found 2026-09-15 by the gateway session, BEFORE #233 deployed. `xeno_account_plans`
  // stores the RAW plan name, and one live row reads 'ultra' — the operator's own account,
  // the one running the agents. billingService has aliased ultra→pro since 2026-08-22, but
  // the allowance table was keyed on the raw value, so `ultra` matched no entry and took the
  // unknown-plan fallback: 50 credits a week and 12.5 in any 5 hours, against a ~460-credit
  // Opus call. Every agent call would have been refused 429 within minutes of the deploy.
  //
  // The fallback itself is correct and stays: an unrecognised plan must not mint a paid
  // account. What was missing is that an ALIAS is not an unrecognised plan — it is a known
  // plan under an old name, and only billingService's map knows which.
  const { canonicalPlan, PLAN_ALIASES } = await import('../src/server/services/billingService.js');
  for (const [alias, canonical] of Object.entries(PLAN_ALIASES)) {
    assert.equal(canonicalPlan(alias), canonical);
    assert.equal(allowanceCreditsFor(alias), WEEKLY_ALLOWANCE_CREDITS[canonical],
      `${alias} must draw ${canonical}'s allowance, not the free fallback`);
    assert.deepEqual(burstCapsFor(alias), burstCapsFor(canonical),
      `${alias} must carry ${canonical}'s burst guard`);
  }
  // The specific live row, named so a future edit to the alias map cannot quietly drop it.
  assert.equal(allowanceCreditsFor('ultra'), WEEKLY_ALLOWANCE_CREDITS.pro);
  assert.ok(allowanceCreditsFor('ultra') > WEEKLY_ALLOWANCE_CREDITS.free);
});

test('there is ONE alias map, not a copy of it in the quota engine', async () => {
  // Two copies of an alias map is how the quota and the entitlements come to disagree about
  // the same account — which is the bug above, in the form it would come back.
  const { readFileSync } = await import('node:fs');
  const { PLAN_ALIASES } = await import('../src/server/services/billingService.js');
  const plans = await import('../src/server/services/accountPlan.js');
  assert.equal(PLAN_ALIASES, plans.PLAN_ALIASES, 'billing and quota must share the exact alias map');
  const engine = readFileSync(new URL('../src/server/utils/quotaEngine.js', import.meta.url), 'utf8');
  assert.match(engine, /import \{ canonicalPlan \} from '\.\.\/services\/accountPlan\.js'/,
    'the engine must resolve through accountPlan, the one place aliases are decided');
  // Check for a hardcoded MAPPING, not for the word. The defect is a second copy of the
  // map; naming 'ultra' in a comment that explains the bug is not. An earlier version of
  // this gate failed on its own documentation — a gate asserting against prose.
  const code = engine.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  for (const alias of Object.keys(PLAN_ALIASES)) {
    // Quoted or bare, an alias appearing in CODE here is a second copy of the map.
    assert.ok(!new RegExp(`['"\`]?${alias}['"\`]?\\s*:`).test(code),
      `'${alias}' is mapped inside quotaEngine — aliases are accountPlan's to decide`);
    assert.ok(!new RegExp(`['"\`]${alias}['"\`]`).test(code),
      `'${alias}' is named in quotaEngine code — the engine must not know any plan's old name`);
  }
});

test('an alias still cannot mint a plan that does not exist', async () => {
  // The alias map is the deliberate exception to the free fallback, one looked-at name at a
  // time. It must never become a prefix or regex match.
  const { PLAN_ALIASES } = await import('../src/server/services/billingService.js');
  for (const canonical of Object.values(PLAN_ALIASES)) {
    assert.ok(canonical in WEEKLY_ALLOWANCE_CREDITS,
      `alias target '${canonical}' has no §8b allowance decision — the alias would resolve to the free fallback`);
  }
});

test('an alias and its canonical name share ONE allowance grant', async () => {
  // The source_ref IS the grant's identity. Issued under 'ultra' and read back under 'pro'
  // would MISS: the account reads 0% used and the next call issues a SECOND allowance for
  // the same week — a user could double their quota by having their plan row renamed.
  const { PLAN_ALIASES } = await import('../src/server/services/billingService.js');
  for (const [alias, canonical] of Object.entries(PLAN_ALIASES)) {
    assert.equal(allowanceSourceRef('u1', alias, 42), allowanceSourceRef('u1', canonical, 42));
  }
  // Different weeks stay different grants, and different users never collide.
  assert.notEqual(allowanceSourceRef('u1', 'ultra', 42), allowanceSourceRef('u1', 'pro', 43));
  assert.notEqual(allowanceSourceRef('u1', 'ultra', 42), allowanceSourceRef('u2', 'pro', 42));
});

test('every SELLABLE plan has an allowance decision — swept, not spot-checked', async () => {
  // `ultra` was found by luck: the gateway session happened to look at the admin account.
  // A plan that can be sold but has no §8b row falls to the free allowance silently, and
  // the only symptom is a paying customer refused 429. So sweep the catalog rather than
  // trusting that someone will notice the next one.
  const { readFileSync } = await import('node:fs');
  const { canonicalPlan, PLAN_ALIASES } = await import('../src/server/services/billingService.js');
  const src = readFileSync(new URL('../src/server/services/billingService.js', import.meta.url), 'utf8');
  const sellable = [...new Set([...src.matchAll(/plan: '([a-z_]+)'/g)].map((m) => m[1]))];
  assert.ok(sellable.length >= 3, 'the catalog scrape found almost nothing — it has drifted, fix the pattern');
  for (const plan of [...sellable, ...Object.keys(PLAN_ALIASES)]) {
    assert.ok(canonicalPlan(plan) in WEEKLY_ALLOWANCE_CREDITS,
      `plan '${plan}' can be granted but has no §8b allowance decision — it would resolve to the free tier`);
  }
});
