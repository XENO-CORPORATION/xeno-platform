import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Settings Buy credits routes to /overview/billing (never /pricing)', () => {
  const acct = read('prototypes/xeno-workspace/platform-account.js');
  assert.match(acct, /data-acct="billing"><span>Buy credits<\/span>/, 'Buy credits must dispatch billing action');
  assert.match(acct, /if \(act === 'billing'\) return window\.open\('\/overview\/billing'/, 'billing action must open /overview/billing');
  assert.match(acct, /When to move to XENO Cloud & Compute/, 'Free Plan & billing must show utility graduation card');
});

test('Anima Mind Overview exposes 24/7 Cloud Anima graduation cue with direct Cloud VM switch and Plan link', () => {
  const anima = read('prototypes/xeno-workspace/platform-anima.js');
  assert.match(anima, /data-an-grad-cue/, 'missing Anima 24/7 Cloud graduation cue');
  assert.match(anima, /data-xan="setEngine" data-id="\$\{esc\(m\.id\)\}" data-arg="cloud_agent"/, 'missing 1-click Switch to Cloud VM action');
  assert.match(anima, /openPlan\(\) \{ X\(\)\.go\('global', \{ global: 'settings', item: 'Plan & billing' \}\); \}/, 'missing openPlan navigation');
});

test('Teams page exposes unlimited-agent and 1:1 Personal ACP graduation cue', () => {
  const teams = read('prototypes/xeno-workspace/platform-teams.js');
  assert.match(teams, /data-xteam-grad-cue/, 'missing Teams graduation cue');
  assert.match(teams, /Agents are unlimited on every plan/, 'missing unlimited-agents statement on Teams');
  assert.match(teams, /if \(kind === 'openPlan'\)/, 'missing openPlan handler in Teams');
});

test('Compute header exposes direct 1-click Billing & credits action', () => {
  const compute = read('prototypes/xeno-workspace/platform-compute.js');
  assert.match(compute, /data-cm-billing><span>Billing &amp; credits<\/span>/, 'missing Billing & credits button in Compute header');
  assert.match(compute, /if \('cmBilling' in d\) return window\.open\('\/overview\/billing'/, 'missing cmBilling click handler');
});
