import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  xpNeededForLevel,
  totalXpForLevel,
  computeLevelFromXp,
  renderTemplate,
  evaluateModeration,
  verifyDiscordSignature,
  verifyTelegramSecret,
  verifySlackSignature,
} from '../services/communityBots.js';

test('MEE6 quadratic XP curve computes level thresholds and progress accurately', () => {
  assert.equal(xpNeededForLevel(0), 100);
  assert.equal(xpNeededForLevel(1), 155);
  assert.equal(xpNeededForLevel(2), 220);
  assert.equal(totalXpForLevel(2), 255);

  const l0 = computeLevelFromXp(50);
  assert.equal(l0.level, 0);
  assert.equal(l0.levelXp, 50);
  assert.equal(l0.nextLevelXp, 100);
  assert.equal(l0.progressPct, 50);

  const l2 = computeLevelFromXp(255);
  assert.equal(l2.level, 2);
  assert.equal(l2.levelXp, 0);
  assert.equal(l2.nextLevelXp, 220);
});

test('renderTemplate interpolates known variables and leaves unknown placeholders untouched', () => {
  const out = renderTemplate('Welcome {user} to {server}! Level {level} ({xp} XP) {unknown}', {
    user: '@emilian',
    server: 'XENO Builders',
    level: 4,
    xp: 890,
  });
  assert.equal(out, 'Welcome @emilian to XENO Builders! Level 4 (890 XP) {unknown}');
});

test('evaluateModeration checks rules in priority order and escalates after warnThreshold', () => {
  const rules = [
    { id: 'r2', name: 'Caps flood', rule_type: 'caps_flood', priority: 20, action: 'warn', warn_threshold: 3, escalate_action: 'mute', config: { minLength: 10, thresholdPct: 75 } },
    { id: 'r1', name: 'No invites', rule_type: 'invite_filter', priority: 10, action: 'delete', warn_threshold: 3, escalate_action: 'mute', config: { allowCodes: ['officialxeno'] } },
    { id: 'r3', name: 'Bad words', rule_type: 'bad_words', priority: 30, action: 'warn', warn_threshold: 2, escalate_action: 'kick', config: { words: ['scamcoin', 'free nitro'] } },
    { id: 'r4', name: 'Mention spam', rule_type: 'mention_spam', priority: 40, action: 'mute', warn_threshold: 3, escalate_action: 'ban', config: { maxMentions: 3 } },
    { id: 'r5', name: 'Anti spam', rule_type: 'anti_spam', priority: 50, action: 'warn', warn_threshold: 3, escalate_action: 'mute', config: { maxMessages: 3, windowSec: 10 } },
    { id: 'r6', name: 'Link filter', rule_type: 'link_filter', priority: 60, action: 'delete', warn_threshold: 3, escalate_action: 'mute', config: { allowDomains: ['xenosystem.ai', 'discord.gg'] } },
  ];

  // Clean message passes
  assert.equal(evaluateModeration(rules, 'Hey everyone, check https://xenosystem.ai/docs').matched, false);

  // Allowed invite passes
  assert.equal(evaluateModeration(rules, 'Join https://discord.gg/officialxeno').matched, false);

  // Unapproved invite hits priority 10 even if message is all caps
  const inv = evaluateModeration(rules, 'JOIN NOW HTTPS://DISCORD.GG/SPAMSERVER123');
  assert.equal(inv.matched, true);
  assert.equal(inv.rule.id, 'r1');
  assert.equal(inv.action, 'delete');

  // Bad word escalates from warn -> kick when existingWarnings + 1 >= warn_threshold (2)
  const esc = evaluateModeration(rules, 'Buy scamcoin right now', { existingWarnings: 1 });
  assert.equal(esc.matched, true);
  assert.equal(esc.action, 'kick');
  assert.equal(esc.escalated, true);
  assert.equal(esc.nextWarnings, 2);

  // Mention spam
  const ment = evaluateModeration(rules, '@alice @bob @charlie @dave hello');
  assert.equal(ment.matched, true);
  assert.equal(ment.rule.id, 'r4');
  assert.equal(ment.action, 'mute');

  // Anti-spam sliding window
  const now = 1_700_000_000_000;
  const spam = evaluateModeration(rules, 'hi', { recentTimestamps: [now - 1000, now - 2000, now - 3000], nowMs: now });
  assert.equal(spam.matched, true);
  assert.equal(spam.rule.id, 'r5');

  // Link filter blocks non-allowlisted domain
  const link = evaluateModeration(rules, 'Check https://phishing.example.net/login');
  assert.equal(link.matched, true);
  assert.equal(link.rule.id, 'r6');
});

test('Discord Ed25519 signature verifier accepts valid signatures and rejects tampering', () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const spkiDer = publicKey.export({ format: 'der', type: 'spki' });
  const rawPubHex = spkiDer.subarray(spkiDer.length - 32).toString('hex');
  const timestamp = '1798788000';
  const rawBody = Buffer.from(JSON.stringify({ type: 1 }), 'utf8');
  const sigHex = crypto.sign(null, Buffer.concat([Buffer.from(timestamp, 'utf8'), rawBody]), privateKey).toString('hex');

  assert.equal(verifyDiscordSignature({ publicKeyHex: rawPubHex, signatureHex: sigHex, timestamp, rawBody }), true);
  assert.equal(verifyDiscordSignature({ publicKeyHex: rawPubHex, signatureHex: sigHex, timestamp, rawBody: Buffer.from('{"type":2}') }), false);
  assert.equal(verifyDiscordSignature({ publicKeyHex: '00'.repeat(32), signatureHex: sigHex, timestamp, rawBody }), false);
});

test('Telegram secret token verifier uses constant-time comparison and rejects mismatches', () => {
  assert.equal(verifyTelegramSecret({ expectedSecret: 'xeno_tg_secret_123', providedSecret: 'xeno_tg_secret_123' }), true);
  assert.equal(verifyTelegramSecret({ expectedSecret: 'xeno_tg_secret_123', providedSecret: 'xeno_tg_secret_124' }), false);
  assert.equal(verifyTelegramSecret({ expectedSecret: '', providedSecret: '' }), false);
});

test('Slack HMAC-SHA256 v0 verifier enforces signature and 5-minute replay window', () => {
  const secret = 'slack_signing_secret_test_value';
  const nowSec = 1798788000;
  const rawBody = Buffer.from('{"type":"url_verification","challenge":"abc123"}', 'utf8');
  const sig = 'v0=' + crypto.createHmac('sha256', secret).update(`v0:${nowSec}:${rawBody.toString('utf8')}`).digest('hex');

  assert.equal(verifySlackSignature({ signingSecret: secret, timestamp: String(nowSec), signature: sig, rawBody, nowSec }), true);
  assert.equal(verifySlackSignature({ signingSecret: secret, timestamp: String(nowSec - 400), signature: sig, rawBody, nowSec }), false);
  assert.equal(verifySlackSignature({ signingSecret: secret, timestamp: String(nowSec), signature: 'v0=bad', rawBody, nowSec }), false);
});
