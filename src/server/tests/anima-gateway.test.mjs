import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  PRIORITY_LEVELS,
  classifyPriority,
  evaluateAttentionBudget,
  compileCausalDeltaBrief,
  signCallbackToken,
  verifyCallbackToken,
  verifyTelegramWebhookSecret,
  verifySlackSignature,
  verifyDiscordEd25519Signature,
  verifyEmailInboundHmac,
  handleBidirectionalInbound,
} from '../services/animaGateway.js';

test('Phase 4 (C5): Apollo Priority Display cuts non-P0 interrupt noise by >=70% with 100% P0 cut-through & 0 repeated brief alerts', () => {
  // Exact 22-event storm matching frozen baseline C5_apolloAttention22Events:
  // 1 P0 critical outage + 15 P3 heartbeats + 4 P2 proactive notes (2 repeating the P0 topic) + 2 P1 urgent blockers
  const storm = [
    { id: 'ev-p0', priority: 0, sourceKind: 'webhook', dedupeTopic: 'prod-db-down', title: 'P0 Critical DB Outage' },
    { id: 'ev-p1-a', priority: 1, sourceKind: 'task_event', dedupeTopic: 'release-blocker-1', title: 'P1 Release Blocker' },
    { id: 'ev-p1-b', priority: 1, sourceKind: 'task_event', dedupeTopic: 'approval-deploy', title: 'P1 Deploy Approval' },
    ...Array.from({ length: 15 }, (_, i) => ({
      id: `ev-p3-${i}`,
      priority: 3,
      sourceKind: 'heartbeat',
      dedupeTopic: `hb-${i}`,
      title: `Routine Heartbeat #${i + 1}`,
    })),
    { id: 'ev-p2-dup1', priority: 2, sourceKind: 'cron', dedupeTopic: 'prod-db-down', title: 'Follow-up on prod-db-down' },
    { id: 'ev-p2-dup2', priority: 2, sourceKind: 'cron', dedupeTopic: 'release-blocker-1', title: 'Summary of release-blocker-1' },
    { id: 'ev-p2-fresh1', priority: 2, sourceKind: 'cron', dedupeTopic: 'metrics-digest', title: 'Weekly Traffic Digest' },
    { id: 'ev-p2-fresh2', priority: 2, sourceKind: 'cron', dedupeTopic: 'docs-drift', title: 'Docs Drift Check' },
  ];
  assert.equal(storm.length, 22);

  const deliveredTopics = new Set();
  const outboxRows = [];
  let nonP0Pushes = 0;
  let p0Delivered = 0;

  // Simulate storm during daytime with hourly interrupt budget = 4
  const noonUtc = new Date('2026-12-17T12:00:00Z');
  for (const ev of storm) {
    const decision = evaluateAttentionBudget({
      priority: ev.priority,
      sourceKind: ev.sourceKind,
      dedupeTopic: ev.dedupeTopic,
      interruptBudgetPerHour: 4,
      quietHours: { enabled: true, start: '22:00', end: '07:30', allowP0: true },
      deliveredLastHour: nonP0Pushes,
      deliveredTopicsWindow: deliveredTopics,
      now: noonUtc,
    });
    if (decision.action === 'deliver') {
      if (ev.priority === 0) p0Delivered += 1;
      else nonP0Pushes += 1;
      deliveredTopics.add(ev.dedupeTopic);
    }
    outboxRows.push({
      id: ev.id,
      priority: ev.priority,
      dedupe_topic: ev.dedupeTopic,
      title: ev.title,
      body: ev.title,
      state: decision.action === 'deliver' ? 'delivered' : decision.state,
    });
  }

  // Legacy baseline delivered 21 non-P0 interrupts; v4 must cut by >= 70% (<= 6 pushes)
  const legacyNonP0 = 21;
  const reductionPct = ((legacyNonP0 - nonP0Pushes) / legacyNonP0) * 100;
  assert.equal(p0Delivered, 1, '100% of P0 critical events must cut through');
  assert.ok(reductionPct >= 70, `Expected >=70% non-P0 interrupt cut, got ${reductionPct.toFixed(1)}% (${nonP0Pushes}/${legacyNonP0})`);

  // Quiet hours test: at 23:30 UTC, P0 still cuts through, P1 is shed to brief!
  const nightUtc = new Date('2026-12-17T23:30:00Z');
  const nightP0 = evaluateAttentionBudget({
    priority: 0,
    quietHours: { enabled: true, start: '22:00', end: '07:30', allowP0: true },
    now: nightUtc,
  });
  const nightP1 = evaluateAttentionBudget({
    priority: 1,
    quietHours: { enabled: true, start: '22:00', end: '07:30', allowP0: true },
    now: nightUtc,
  });
  assert.equal(nightP0.action, 'deliver');
  assert.equal(nightP1.action, 'shed_to_brief');

  // Causal Delta Morning Brief MUST NOT repeat any already-delivered P0/P1 topic!
  const brief = compileCausalDeltaBrief([
    ...outboxRows,
    // Even if a shed row shares the P0 topic, brief excludes it!
    { id: 'late-dup', priority: 3, dedupe_topic: 'prod-db-down', title: 'Stale prod-db-down echo', body: '', state: 'shed_to_brief' },
  ]);
  const repeatedP0orP1 = brief.items.filter((it) => it.topic === 'prod-db-down' || it.topic === 'release-blocker-1');
  assert.equal(repeatedP0orP1.length, 0, 'Causal Delta Brief must repeat ZERO already-alerted P0/P1 topics');
  assert.ok(brief.excludedDuplicateCount >= 1);
});

test('Phase 4: Fail-closed cryptographic verification on Telegram, Slack, Discord (Ed25519), Email + 1-tap Approval callback', async () => {
  // 1. Telegram secret token
  assert.equal(verifyTelegramWebhookSecret('tg-sec-123', 'tg-sec-123'), true);
  assert.equal(verifyTelegramWebhookSecret('wrong', 'tg-sec-123'), false);

  // 2. Slack v0 HMAC signature + replay guard
  const nowMs = Date.now();
  const ts = String(Math.floor(nowMs / 1000));
  const slackSecret = 'slack-signing-secret-xyz';
  const slackBody = JSON.stringify({ event: { text: 'status?' } });
  const slackSig = `v0=${crypto.createHmac('sha256', slackSecret).update(`v0:${ts}:${slackBody}`).digest('hex')}`;
  assert.equal(verifySlackSignature(slackBody, ts, slackSig, slackSecret, { nowMs }), true);
  assert.equal(verifySlackSignature(slackBody, ts, 'v0=deadbeef', slackSecret, { nowMs }), false);
  assert.equal(verifySlackSignature(slackBody, String(Number(ts) - 600), slackSig, slackSecret, { nowMs }), false);

  // 3. Discord Ed25519 signature
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const spkiDer = publicKey.export({ format: 'der', type: 'spki' });
  const rawPubHex = spkiDer.subarray(spkiDer.length - 32).toString('hex');
  const discordBody = JSON.stringify({ type: 1 });
  const discordSig = crypto.sign(null, Buffer.from(ts + discordBody), privateKey).toString('hex');
  assert.equal(verifyDiscordEd25519Signature(discordBody, ts, discordSig, rawPubHex), true);
  assert.equal(verifyDiscordEd25519Signature('{"tampered":true}', ts, discordSig, rawPubHex), false);

  // 4. Email HMAC signature
  const emailSecret = 'mail-hmac-secret';
  const emailSig = crypto.createHmac('sha256', emailSecret).update('hello').digest('hex');
  assert.equal(verifyEmailInboundHmac('hello', `sha256=${emailSig}`, emailSecret), true);
  assert.equal(verifyEmailInboundHmac('hello', 'sha256=bad', emailSecret), false);

  // 5. Signed 1-tap approval callback end-to-end through handleBidirectionalInbound
  const ownerId = crypto.randomUUID();
  const animaId = crypto.randomUUID();
  const channelId = crypto.randomUUID();
  const approvalId = crypto.randomUUID();

  const token = signCallbackToken({ approvalId, decision: 'approved', ownerUserId: ownerId });
  assert.equal(verifyCallbackToken(token).ok, true);
  assert.equal(verifyCallbackToken(`${token}tamper`).ok, false);

  const fakeDb = {
    async query() {
      return {
        rows: [{
          id: channelId,
          anima_id: animaId,
          owner_user_id: ownerId,
          kind: 'telegram',
          enabled: true,
          anima_state: 'asleep',
          config_json: { webhookSecret: 'tg-secret-999' },
        }],
      };
    },
  };

  // Tampered webhook secret -> 401 fail-closed!
  await assert.rejects(
    () => handleBidirectionalInbound(fakeDb, {
      channelKind: 'telegram',
      channelId,
      parsedBody: { callback_query: { data: token } },
      headers: { 'x-telegram-bot-api-secret-token': 'wrong-secret' },
      decideApprovalFn: async () => ({}),
      enqueueWakeFn: async () => ({}),
    }),
    (err) => err.status === 401,
  );

  // Valid webhook secret + valid 1-tap callback token -> executes decideApprovalFn!
  let decidedArgs = null;
  const okRes = await handleBidirectionalInbound(fakeDb, {
    channelKind: 'telegram',
    channelId,
    parsedBody: { callback_query: { data: token } },
    headers: { 'x-telegram-bot-api-secret-token': 'tg-secret-999' },
    decideApprovalFn: async (_db, uid, aid, opts) => {
      decidedArgs = { uid, aid, opts };
      return { approval: { id: aid, state: opts.decision } };
    },
    enqueueWakeFn: async () => ({}),
  });
  assert.equal(okRes.mode, 'approval_decided');
  assert.equal(decidedArgs.aid, approvalId);
  assert.equal(decidedArgs.opts.decision, 'approved');
});

test('Phase 4: classifyPriority distinguishes P0, P1, P2, P3, P4 deterministically', () => {
  assert.equal(classifyPriority({ eventKind: 'circuit_opened' }), PRIORITY_LEVELS.P0_CRITICAL);
  assert.equal(classifyPriority({ eventKind: 'approval_needed' }), PRIORITY_LEVELS.P1_HIGH);
  assert.equal(classifyPriority({ sourceKind: 'manual', title: 'Deploy report' }), PRIORITY_LEVELS.P2_ACTIONABLE);
  assert.equal(classifyPriority({ sourceKind: 'heartbeat', summary: 'All healthy' }), PRIORITY_LEVELS.P3_DIGEST);
  assert.equal(classifyPriority({ isNoOp: true }), PRIORITY_LEVELS.P4_SILENT);
});
