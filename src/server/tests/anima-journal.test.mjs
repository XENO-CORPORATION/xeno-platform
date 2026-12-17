import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  TAINT_LEVELS,
  computeOperationId,
  appendSessionEvent,
  getSessionEvents,
  replayWakeState,
  claimIdempotentOperation,
} from '../services/animaJournal.js';

const ANIMA_ID = '22222222-2222-4222-8222-222222222222';
const OWNER_ID = '11111111-1111-4111-8111-111111111111';
const WAKE_ID = '33333333-3333-4333-8333-333333333333';

function createJournalMockDb() {
  const events = [];
  const outbox = [];
  return {
    events,
    outbox,
    async query(sql, params = []) {
      const s = sql.replace(/\s+/g, ' ').trim();
      if (s.startsWith('SELECT * FROM anima_session_events WHERE anima_id = $1 AND operation_id = $2')) {
        const hit = events.find((e) => e.anima_id === params[0] && e.operation_id === params[1]);
        return { rows: hit ? [hit] : [] };
      }
      if (s.startsWith('INSERT INTO anima_session_events')) {
        const dupSeq = events.find((e) => e.wake_id === params[2] && e.seq === params[3]);
        if (dupSeq) return { rows: [] };
        const row = {
          id: crypto.randomUUID(),
          anima_id: params[0],
          workstream_id: params[1],
          wake_id: params[2],
          seq: params[3],
          event_type: params[4],
          taint_level: params[5],
          operation_id: params[6],
          payload_json: JSON.parse(params[7]),
          tokens_in: params[8],
          tokens_out: params[9],
          credits_delta: params[10],
          created_at: new Date().toISOString(),
        };
        events.push(row);
        return { rows: [row] };
      }
      if (s.startsWith('SELECT * FROM anima_session_events WHERE wake_id = $1 AND seq = $2')) {
        const hit = events.find((e) => e.wake_id === params[0] && e.seq === params[1]);
        return { rows: hit ? [hit] : [] };
      }
      if (s.startsWith('SELECT * FROM anima_session_events WHERE wake_id = $1 ORDER BY seq ASC')) {
        return { rows: events.filter((e) => e.wake_id === params[0]).sort((a, b) => a.seq - b.seq) };
      }
      if (s.startsWith('SELECT * FROM anima_session_events WHERE')) {
        let filtered = events.filter((e) => e.anima_id === params[0]);
        if (s.includes('seq >')) {
          const afterSeq = params.find((p, idx) => idx > 0 && typeof p === 'number' && idx < params.length - 1);
          if (afterSeq) filtered = filtered.filter((e) => e.seq > afterSeq);
        }
        return { rows: filtered.sort((a, b) => a.seq - b.seq) };
      }
      if (s.startsWith('INSERT INTO anima_outbox_operations')) {
        const dup = outbox.find((o) => o.anima_id === params[0] && o.operation_id === params[4]);
        if (dup) return { rows: [] };
        const row = {
          id: crypto.randomUUID(),
          anima_id: params[0],
          owner_user_id: params[1],
          workstream_id: params[2],
          wake_id: params[3],
          operation_id: params[4],
          priority: params[5],
          dedupe_topic: params[6],
          channel_id: params[7],
          title: params[8],
          body: params[9],
          action_cards_json: JSON.parse(params[10]),
          state: params[11],
          attempts: 0,
          created_at: new Date().toISOString(),
        };
        outbox.push(row);
        return { rows: [row] };
      }
      if (s.startsWith('SELECT * FROM anima_outbox_operations WHERE anima_id = $1 AND operation_id = $2')) {
        const hit = outbox.find((o) => o.anima_id === params[0] && o.operation_id === params[1]);
        return { rows: hit ? [hit] : [] };
      }
      return { rows: [] };
    },
  };
}

test('computeOperationId is deterministic and unique across steps/args', () => {
  const a = computeOperationId(WAKE_ID, 2, 'tool_call', { name: 'mail_send', to: 'a@b.com' });
  const b = computeOperationId(WAKE_ID, 2, 'tool_call', { name: 'mail_send', to: 'a@b.com' });
  const c = computeOperationId(WAKE_ID, 3, 'tool_call', { name: 'mail_send', to: 'a@b.com' });
  assert.equal(a, b);
  assert.notEqual(a, c);
});

test('appendSessionEvent & replayWakeState reconstruct cached LLM responses, monotonic taint, and approval resume without duplicating steps', async () => {
  const db = createJournalMockDb();
  const op1 = computeOperationId(WAKE_ID, 2, 'llm_response', 'round:0');
  const opTool = computeOperationId(WAKE_ID, 3, 'tool_result', 'tc_1');
  const opMut = computeOperationId(WAKE_ID, 4, 'approval', 'mail_send_message');

  await appendSessionEvent(db, { animaId: ANIMA_ID, wakeId: WAKE_ID, seq: 1, eventType: 'wake_started', taintLevel: TAINT_LEVELS.OWNER_TRUSTED, payload: { prompt: 'Check inbox' } });
  const r2 = await appendSessionEvent(db, { animaId: ANIMA_ID, wakeId: WAKE_ID, seq: 2, eventType: 'llm_response', operationId: op1, payload: { round: 0, message: { content: 'Inspecting email', tool_calls: [{ id: 'tc_1', function: { name: 'web_fetch' } }] } }, tokensIn: 120, tokensOut: 40, creditsDelta: 0.02 });
  assert.equal(r2.duplicate, false);

  // Simulate crash retry attempting to re-append same operationId
  const r2Dup = await appendSessionEvent(db, { animaId: ANIMA_ID, wakeId: WAKE_ID, seq: 2, eventType: 'llm_response', operationId: op1, payload: { round: 0 } });
  assert.equal(r2Dup.duplicate, true);

  await appendSessionEvent(db, { animaId: ANIMA_ID, wakeId: WAKE_ID, seq: 3, eventType: 'tool_result', operationId: opTool, taintLevel: TAINT_LEVELS.EXTERNAL_UNTRUSTED, payload: { toolCallId: 'tc_1', output: 'External web content' } });
  await appendSessionEvent(db, { animaId: ANIMA_ID, wakeId: WAKE_ID, seq: 4, eventType: 'approval_paused', operationId: opMut, taintLevel: TAINT_LEVELS.EXTERNAL_UNTRUSTED, payload: { approvalId: 'apr-1', toolName: 'mail_send_message', operationId: opMut } });

  // Replay while paused
  const pausedState = await replayWakeState(db, WAKE_ID);
  assert.equal(pausedState.lastSeq, 4);
  assert.equal(pausedState.taintLevel, TAINT_LEVELS.EXTERNAL_UNTRUSTED);
  assert.equal(pausedState.llmByRound.has(0), true);
  assert.equal(pausedState.toolResultsByCallId.has('tc_1'), true);
  assert.equal(pausedState.pausedApproval?.approvalId, 'apr-1');

  // Human approves 3 days later -> replay recovers approvedTools & clears pause without losing round 0 cache
  await appendSessionEvent(db, { animaId: ANIMA_ID, wakeId: WAKE_ID, seq: 5, eventType: 'approval_resolved', payload: { approvalId: 'apr-1', toolName: 'mail_send_message', operationId: opMut, decision: 'approved' } });
  const resumedState = await replayWakeState(db, WAKE_ID);
  assert.equal(resumedState.pausedApproval, null);
  assert.equal(resumedState.approvedTools.has('mail_send_message'), true);
  assert.equal(resumedState.approvedOpIds.has(opMut), true);
  assert.equal(resumedState.llmByRound.get(0).message.content, 'Inspecting email');

  // Positional slice getSessionEvents(afterSeq: 2)
  const slice = await getSessionEvents(db, ANIMA_ID, { afterSeq: 2 });
  assert.equal(slice.length, 3);
  assert.equal(slice[0].seq, 3);
});

test('claimIdempotentOperation guarantees exact-once outbox claim across replays', async () => {
  const db = createJournalMockDb();
  const opId = computeOperationId(WAKE_ID, 6, 'outbox', 'telegram:123');
  const first = await claimIdempotentOperation(db, { animaId: ANIMA_ID, ownerUserId: OWNER_ID, wakeId: WAKE_ID, operationId: opId, priority: 1, title: 'Alert', body: 'Build failed' });
  const second = await claimIdempotentOperation(db, { animaId: ANIMA_ID, ownerUserId: OWNER_ID, wakeId: WAKE_ID, operationId: opId, priority: 1, title: 'Alert', body: 'Build failed' });
  assert.equal(first.inserted, true);
  assert.equal(second.inserted, false);
  assert.equal(db.outbox.length, 1);
});
