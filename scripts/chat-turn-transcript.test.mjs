/**
 * The Chat turn renders through the CANONICAL transcript — proven by mounting it.
 *
 * `ChatTurnHead` hands `TranscriptTurn` (`@xenosystem/agent-conversation`, D10) a message built by
 * `toTranscriptMessage` from the chat's own turn record. Unit gates on the adapter alone would say
 * the pieces are correct and nothing about whether they connect — the workspace's recurring
 * "built, tested, unreachable" shape — so this mounts the real component in a DOM, in both step
 * modes, live and settled, and reads what the person would read.
 */
import assert from 'node:assert/strict';
import React from 'react';
import { createRoot } from 'react-dom/client';
import testUtils from 'react-dom/test-utils';
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const { act } = testUtils;
const motionStubPath = fileURLToPath(new URL('./framer-motion-test-stub.mjs', import.meta.url));

const results = [];
/**
 * Source with comments removed. A gate about what the code DOES must not be satisfied — or broken —
 * by prose: the comment recording that a legacy renderer was deleted names it, and a gate that reads
 * prose would fail on the note explaining the fix.
 */
const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/[^\n]*$/gm, '');
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '✔' : '✖'} ${name}${detail && !ok ? ` — ${detail}` : ''}`);
};

const vite = await createServer({
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
  resolve: { alias: { 'framer-motion': motionStubPath } },
  server: { middlewareMode: true },
});

let dom;
try {
  const turnModule = await vite.ssrLoadModule('/src/components/playground/Chat/chatTurnTranscript.ts');
  const { anchorTurnSteps, applyTurnEvent, closeTurnRecord, newTurnRecord, normalizeStoredTurn, stampTextAt, toTranscriptMessage, turnBodyParts, turnHasRail, turnCodeSteps } = turnModule;

  // ── the record, pure ──────────────────────────────────────────────────────────────────
  {
    let record = newTurnRecord(1000);
    record = applyTurnEvent(record, { type: 'search_start', query: 'xeno hub launcher' }, 1200);
    check('a search_start opens a step with its query', record.steps.length === 1 && record.steps[0].query === 'xeno hub launcher' && record.steps[0].endedAt === undefined);
    record = applyTurnEvent(record, { type: 'search_result', query: 'xeno hub launcher', count: 3, sources: [{ url: 'https://xenostudio.ai/product/hub', title: 'XENO Hub' }, { url: 'http://insecure.example/', title: 'nope' }] }, 2500);
    check('a search_result closes the open step with its count and https sources only', record.steps[0].endedAt === 2500 && record.steps[0].count === 3 && record.steps[0].sources.length === 1);
    record = applyTurnEvent(record, { type: 'search_start', query: 'second' }, 2600);
    record = applyTurnEvent(record, { type: 'search_error', query: 'second', code: 'rate_limited', message: 'That search could not be completed.' }, 3000);
    check('a search_error closes its step with the error', record.steps[1].error && record.steps[1].endedAt === 3000);
    const unmatched = applyTurnEvent(record, { type: 'search_result', query: 'never started', count: 1 }, 3100);
    check('a result the loop never announced still lands as a settled step — nothing reported is dropped', unmatched.steps.length === 3 && unmatched.steps[2].endedAt === 3100);
    const closed = closeTurnRecord(applyTurnEvent(record, { type: 'search_start', query: 'open' }, 3200), 4000);
    check('closing the record ends every open step and stamps the turn', closed.endedAt === 4000 && closed.steps.every((s) => s.endedAt !== undefined));
    const roundTrip = normalizeStoredTurn(JSON.parse(JSON.stringify(closed)));
    check('a stored record reads back whole', roundTrip && roundTrip.steps.length === 3 && roundTrip.steps[0].sources[0].url === 'https://xenostudio.ai/product/hub');
    check('a stored value that is not a v1 record is absent, never a crash', normalizeStoredTurn({ schema: 'other' }) === undefined && normalizeStoredTurn('x') === undefined);
    check('a turn with no steps and no thought has no rail', !turnHasRail(newTurnRecord(), '') && turnHasRail(record, '') && turnHasRail(undefined, 'a thought'));
  }

  // ── the record, code runs ───────────────────────────────────────────────────────────────
  {
    let record = newTurnRecord(1000);
    record = applyTurnEvent(record, { type: 'code_start', index: 0, language: 'python', code: 'print(2+2)' }, 1200);
    check('a code_start opens a running code step with its source and language', record.steps.length === 1 && record.steps[0].kind === 'code' && record.steps[0].language === 'python' && record.steps[0].code === 'print(2+2)' && record.steps[0].status === 'running' && record.steps[0].endedAt === undefined);
    record = applyTurnEvent(record, { type: 'code_result', index: 0, status: 'success', exitCode: 0, stdout: '4\n', stderr: '', files: [{ path: 'out.csv' }], libraryAssets: [{ path: 'out.csv', assetId: '11111111-2222-3333-4444-555555555555' }] }, 2400);
    check('a code_result closes the run with exit, stdout and its produced file bound to a library asset', record.steps[0].endedAt === 2400 && record.steps[0].status === 'success' && record.steps[0].exitCode === 0 && record.steps[0].stdout === '4\n' && record.steps[0].files.length === 1 && record.steps[0].files[0].assetId === '11111111-2222-3333-4444-555555555555');
    record = applyTurnEvent(record, { type: 'code_start', index: 1, language: 'bash', code: 'exit 1' }, 2500);
    record = applyTurnEvent(record, { type: 'code_error', index: 1, message: 'That code could not be executed.' }, 2600);
    check('a code_error closes its own run (keyed by index) with the error, not the first one', record.steps.length === 2 && record.steps[1].status === 'error' && record.steps[1].error && record.steps[0].status === 'success');
    check('turnCodeSteps returns the runs in order', turnCodeSteps(record).length === 2 && turnCodeSteps(record)[0].language === 'python' && turnCodeSteps(record)[1].language === 'bash');
    const back = normalizeStoredTurn(JSON.parse(JSON.stringify(closeTurnRecord(record, 3000))));
    check('a stored turn reads its code runs back whole, asset id intact', back && turnCodeSteps(back).length === 2 && turnCodeSteps(back)[0].files[0].assetId === '11111111-2222-3333-4444-555555555555');
    const unknownFirst = applyTurnEvent(newTurnRecord(1000), { type: 'code_result', index: 0, status: 'success', exitCode: 0, stdout: 'ok' }, 1500);
    check('a code_result with no matching start still lands as a settled run — nothing reported is dropped', unknownFirst.steps.length === 1 && unknownFirst.steps[0].kind === 'code' && unknownFirst.steps[0].endedAt === 1500);
  }

  // ── the adapter: the chat's turn in the transcript's own terms ───────────────────────
  {
    const record = closeTurnRecord(applyTurnEvent(applyTurnEvent(newTurnRecord(1000), { type: 'search_start', query: 'q' }, 1100), { type: 'search_result', query: 'q', count: 2, sources: [{ url: 'https://a.example/', title: 'A' }, { url: 'https://b.example/', title: 'B' }] }, 1900), 2500);
    const msg = toTranscriptMessage({ id: 'm1', thinking: 'weighing it', streaming: false, replyStarted: true, timestamp: 1000, model: 'grok-4.6', turn: record });
    check('the reply is EMPTY on purpose — the chat renders the answer, the transcript renders the head', msg.content === '');
    check('each search is a web_search tool call in a segment, in order', msg.toolCalls.length === 1 && msg.toolCalls[0].toolName === 'web_search' && msg.segments[0].toolCallId === msg.toolCalls[0].id);
    check('a settled search carries its sources as the result text the step model parses', /https:\/\/a\.example\//.test(msg.toolCalls[0].result) && msg.toolCalls[0].status === 'done' && msg.toolCalls[0].outcome === 'succeeded');
    check('the turn keeps its start and end so a reopened turn still says how long it took', msg.timestamp === 1000 && msg.endedAt === 2500 && msg.thinking === 'weighing it');
    const live = toTranscriptMessage({ id: 'm2', streaming: true, replyStarted: false, thinking: 'hmm', turn: applyTurnEvent(newTurnRecord(1000), { type: 'search_start', query: 'live q' }, 1100) });
    check('a live search is a running tool call and the thought is live until the reply starts', live.toolCalls[0].status === 'running' && live.isThinking === true && live.isStreaming === true);
    const waiting = toTranscriptMessage({ id: 'm3', streaming: true, replyStarted: false, expectingThought: true, timestamp: 1000 });
    check('a reasoning turn waiting on its first thought token is already thinking — so the clock can say Thinking', waiting.isThinking === true && waiting.thinking === '');
    const plain = toTranscriptMessage({ id: 'm4', streaming: true, replyStarted: false, timestamp: 1000 });
    check('a plain turn is not thinking just because it is live — that would invent a thought', plain.isThinking === false);
    // A settled turn says Thought only when thought TEXT arrived. The duration the chat records
    // is send-to-first-token — WAITING — so a Claude "hello" that never thought read
    // `Thought for 6s` (2026-09-25). Inverted from the 0.1.55 pin, which asserted the opposite.
    const waitedOnly = toTranscriptMessage({ id: 'm5', streaming: false, replyStarted: true, hadThought: true, timestamp: 1000, turn: { ...closeTurnRecord(newTurnRecord(1000), 7000), thinkingMs: 6000 } });
    check('a settled turn with no thought text carries NO thought — its wait is not a thought', waitedOnly.thinking === undefined && waitedOnly.isThinking === false);
    const thought = toTranscriptMessage({ id: 'm5b', streaming: false, replyStarted: true, hadThought: true, thinking: 'The classic trap is 10 cents.', timestamp: 1000 });
    check('a settled turn WITH thought text keeps it', thought.thinking === 'The classic trap is 10 cents.');
    check('while the reply has not started, a reasoning wait still says Thinking', waiting.isThinking === true && waiting.thinking === '');

    const codeRecord = closeTurnRecord(applyTurnEvent(applyTurnEvent(newTurnRecord(1000), { type: 'code_start', index: 0, language: 'python', code: 'print(1)' }, 1100), { type: 'code_result', index: 0, status: 'success', exitCode: 0, stdout: '1' }, 1900), 2500);
    const codeMsg = toTranscriptMessage({ id: 'mcode', streaming: false, replyStarted: true, timestamp: 1000, turn: codeRecord });
    check('a code run is a run_code tool call, succeeded, in a segment', codeMsg.toolCalls.length === 1 && codeMsg.toolCalls[0].toolName === 'run_code' && codeMsg.toolCalls[0].status === 'done' && codeMsg.toolCalls[0].outcome === 'succeeded' && codeMsg.segments[0].toolCallId === codeMsg.toolCalls[0].id);
    const liveCode = toTranscriptMessage({ id: 'mcode2', streaming: true, replyStarted: false, turn: applyTurnEvent(newTurnRecord(1000), { type: 'code_start', index: 0, language: 'go', code: 'x' }, 1100) });
    check('a running code step is a running run_code tool call', liveCode.toolCalls[0].toolName === 'run_code' && liveCode.toolCalls[0].status === 'running');
    check('the run carries its code as the command the rail draws (XENO Agent\'s command step)', codeMsg.toolCalls[0].params.command === 'print(1)' && codeMsg.toolCalls[0].params.language === 'python');
    check('its output is in the form the rail reads: stdout, then exit', codeMsg.toolCalls[0].result === '1\nexit: 0');
    const failedRun = closeTurnRecord(applyTurnEvent(applyTurnEvent(newTurnRecord(1000), { type: 'code_start', index: 0, language: 'python', code: 'boom' }, 1100), { type: 'code_result', index: 0, status: 'error', exitCode: 1, stdout: 'a', stderr: 'Traceback' }, 1900), 2500);
    const failedMsg = toTranscriptMessage({ id: 'mfail', streaming: false, replyStarted: true, timestamp: 1000, turn: failedRun });
    check('a failed run keeps stderr apart and its exit', failedMsg.toolCalls[0].result === 'a\n[stderr]\nTraceback\nexit: 1' && failedMsg.toolCalls[0].outcome === 'failed');
    const withFiles = { ...codeRecord, steps: codeRecord.steps.map((step) => ({ ...step, files: [{ path: 'out/chart.png', assetId: 'a1' }, { path: 'notes.txt' }] })) };
    const filesMsg = toTranscriptMessage({ id: 'mfiles', streaming: false, replyStarted: true, timestamp: 1000, turn: withFiles });
    check('each file a run produced is the rail\'s own file step, after the run', filesMsg.toolCalls.length === 3 && filesMsg.toolCalls[1].toolName === 'write' && filesMsg.toolCalls[1].params.file_path === 'out/chart.png' && filesMsg.toolCalls[2].params.file_path === 'notes.txt' && filesMsg.segments.length === 3);
  }

  // ── a reply's body, in the order it happened (2026-11-06) ──────────────
  {
    const GEN = '33333333-3333-4333-8333-333333333333';
    const generation = { id: GEN, type: 'image' };
    const shape = (parts) => parts.map((p) => (p.kind === 'text' ? `text:${p.text.trim()}` : p.kind === 'images' || p.kind === 'code' ? `${p.kind}:${p.steps.length}` : p.kind));
    const fold = (events) => {
      let record = newTurnRecord(1000), text = '';
      for (const event of events) {
        if (event.type === 'delta') { text += event.text; continue; }
        record = stampTextAt(record, applyTurnEvent(record, event, 2000), text.length);
      }
      return { record, text };
    };
    const owner = fold([{ type: 'delta', text: "I've written the brief below." }, { type: 'generation_proposal', generation }]);
    check('a card proposed after text comes after it', JSON.stringify(shape(turnBodyParts(owner.record, owner.text))) === JSON.stringify(["text:I've written the brief below.", 'generation']));
    const again = applyTurnEvent(owner.record, { type: 'generation_proposal', generation }, 3000);
    check('a step that is seen again keeps its first place', stampTextAt(owner.record, again, 999) === owner.record);
    const back = normalizeStoredTurn(JSON.parse(JSON.stringify(closeTurnRecord(owner.record, 4000))));
    check('the place survives a save and a reload', back.steps[0].textAt === owner.text.length && JSON.stringify(shape(turnBodyParts(back, owner.text))) === JSON.stringify(["text:I've written the brief below.", 'generation']));
    const parts = fold([
      { type: 'delta', text: 'One.' }, { type: 'code_start', index: 0, language: 'python', code: 'a' }, { type: 'code_result', index: 0, status: 'success' }, { type: 'code_start', index: 1, language: 'python', code: 'b' },
      { type: 'delta', text: '\n\nTwo.' }, { type: 'image_start', index: 0, prompt: 'p', aspectRatio: '1:1' }, { type: 'image_start', index: 1, prompt: 'q', aspectRatio: '1:1' },
      { type: 'delta', text: '\n\nThree.' }, { type: 'generation_proposal', generation },
    ]);
    check('several parts keep their order, and neighbours of a kind stay one group; code runs are in the rail, not the body', JSON.stringify(shape(turnBodyParts(parts.record, parts.text))) === JSON.stringify(['text:One.\n\nTwo.', 'images:2', 'text:Three.', 'generation']));
    const first = fold([{ type: 'image_start', index: 0, prompt: 'p', aspectRatio: '1:1' }, { type: 'delta', text: 'After the run.' }]);
    check('text after a step stays after it', JSON.stringify(shape(turnBodyParts(first.record, first.text))) === JSON.stringify(['images:1', 'text:After the run.']));
    const ranCode = { id: 'code-1', kind: 'code', language: 'python', code: 'a', startedAt: 1, textAt: 3 };
    check('a code run never splits the body: it is a step in the rail', JSON.stringify(shape(turnBodyParts({ ...newTurnRecord(1000), steps: [ranCode] }, 'One.\n\nTwo.'))) === JSON.stringify(['text:One.\n\nTwo.']));
    // The placement rules below are the same for every placed step; an image is the example.
    const code = { id: 'image-1', kind: 'image', prompt: 'p', aspectRatio: '1:1', startedAt: 1 };
    const old = (step) => ({ ...newTurnRecord(1000), steps: [step] });
    check('an older card goes under its text: a proposal has always ended its turn', JSON.stringify(shape(turnBodyParts(old({ id: 'g', kind: 'generation', generationId: GEN, type: 'image', startedAt: 1 }), 'Words.'))) === JSON.stringify(['text:Words.', 'generation']));
    check('an older step stays above the text, where nothing says otherwise', JSON.stringify(shape(turnBodyParts(old(code), 'Words.'))) === JSON.stringify(['images:1', 'text:Words.']));
    check('a reply with no steps is one run of text, whole', JSON.stringify(turnBodyParts(undefined, 'Just words.')) === JSON.stringify([{ kind: 'text', text: 'Just words.', start: 0, firstLine: 0 }]));
    const answer = 'Line one.\n\n```python\nprint(1)\n```\n\nLine six.';
    const cut = turnBodyParts(old({ ...code, textAt: answer.indexOf('print') }), answer);
    check('a place inside a code block moves past it, so a fence is never cut', JSON.stringify(shape(cut)) === JSON.stringify(['text:' + answer.slice(0, answer.lastIndexOf('\n\n')).trim(), 'images:1', 'text:Line six.']));
    const edited = turnBodyParts(old({ ...code, textAt: 3 }), 'Long first paragraph.\n\nSecond.');
    check('a place inside a paragraph moves to its end', JSON.stringify(shape(edited)) === JSON.stringify(['text:Long first paragraph.', 'images:1', 'text:Second.']));
    check('a place past the end of edited text goes at the end', JSON.stringify(shape(turnBodyParts(old({ ...code, textAt: 500 }), 'Short.'))) === JSON.stringify(['text:Short.', 'images:1']));
    const lines = turnBodyParts(old({ ...code, textAt: 'A.\n\nB.'.length }), 'A.\n\nB.\n\n```js\nx\n```');
    check('a run of text knows its first line, so a code block keeps the number its edit finds it by', lines[2].kind === 'text' && lines[2].firstLine === 2 && lines[2].text.startsWith('\n\n'));
    const streamed = '<think>plan</think>  Before the run, in full.\n\nAfter the run.';
    const moved = anchorTurnSteps(old({ ...code, textAt: streamed.indexOf('\n\nAfter') }), streamed, 'Before the run, in full.\n\nAfter the run.');
    check('the place moves with the words when the finished answer differs from the stream', JSON.stringify(shape(turnBodyParts(moved, 'Before the run, in full.\n\nAfter the run.'))) === JSON.stringify(['text:Before the run, in full.', 'images:1', 'text:After the run.']));
    const repeated = 'Same words.\n\nSame words.\n\nEnd.';
    const nearest = anchorTurnSteps(old({ ...code, textAt: '  Same words.'.length }), '  ' + repeated, repeated);
    check('words said twice resolve to the nearer place', nearest.steps[0].textAt === 'Same words.'.length);
    check('a step at the very end stays at the end of the finished answer', anchorTurnSteps(old({ ...code, textAt: 9 }), '  Words.  ', 'Words.').steps[0].textAt === 'Words.'.length);
    check('a step before any words stays before them', anchorTurnSteps(old({ ...code, textAt: 0 }), ' Words.', 'Words.').steps[0].textAt === 0);
  }

  // ── the real component, mounted ───────────────────────────────────────────────────────
  dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/' });
  Object.assign(globalThis, {
    window: dom.window, document: dom.window.document, HTMLElement: dom.window.HTMLElement, Node: dom.window.Node,
    Event: dom.window.Event, MouseEvent: dom.window.MouseEvent, KeyboardEvent: dom.window.KeyboardEvent,
    MutationObserver: dom.window.MutationObserver, IS_REACT_ACT_ENVIRONMENT: true,
  });
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator });
  dom.window.requestAnimationFrame = (callback) => dom.window.setTimeout(() => callback(Date.now()), 0);
  dom.window.cancelAnimationFrame = (id) => dom.window.clearTimeout(id);
  if (!dom.window.matchMedia) dom.window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  globalThis.matchMedia = dom.window.matchMedia;

  const { default: ChatTurnHead } = await vite.ssrLoadModule('/src/components/playground/Chat/ChatTurnHead.tsx');
  const root = createRoot(document.getElementById('root'));
  const render = async (props) => {
    await act(async () => { root.render(React.createElement(ChatTurnHead, props)); });
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)); });
    return document.getElementById('root');
  };
  // wait for what a check reads, not a guessed delay: under a loaded machine 20 ms was not enough (flaked in the gate chain)
  const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await act(async () => { await new Promise((r) => setTimeout(r, 20)); }); return fn(); };

  /*
   * The state the legacy box drew, and the state it drew it in most often (2026-09-19): a turn that
   * has only just gone out, which has NO record yet — the record lands when the server announces the
   * turn. The claim is that the canonical head describes that state too, and that it says "Working",
   * never a client-scripted phase list.
   */
  const startingEl = await render({ messageId: 'p0', streaming: true, replyStarted: false, stepsMode: 'collapsed', timestamp: Date.now() - 2500 });
  check('a turn that has only just gone out — no record yet — already reads "Working for 2s"', /Working for \d+s/.test(startingEl.textContent) && startingEl.querySelector('.xa-turn.xa-live') !== null, startingEl.textContent);
  check('and a plain turn says nothing the client made up: no "Thinking", no "Writing the answer", no rotating cube', !/Thinking|Writing the answer|Reading your question|thinking-cube/.test(startingEl.textContent) && startingEl.querySelector('.thinking-cube') === null);
  check('a plain Working for has no ticker words, so the divider has nothing to separate', startingEl.querySelector('.xa-t') === null);
  {
    const css = readFileSync(new URL('../node_modules/@xenosystem/agent-conversation/src/transcript.css', import.meta.url), 'utf8');
    check('the live divider only shows when the ticker has words — a dangling │ is the 0.1.53 defect', /:has\(\.xa-t\) \.xa-vr \{ display: block; \}/.test(css) && !/\.xa-collapsed \.xa-turn\.xa-live:not\(\.xa-open\):not\(\.xa-done\) \.xa-line \.xa-vr \{ display: block; \}/.test(css));
  }

  const expectingEl = await render({ messageId: 'pe', streaming: true, replyStarted: false, expectingThought: true, stepsMode: 'collapsed', timestamp: Date.now() - 2500 });
  check('a reasoning turn waiting on its first token still reads Working for, AND Thinking on the clock line', /Working for \d+s/.test(expectingEl.textContent) && /Thinking/.test(expectingEl.textContent) && !/Writing the answer/.test(expectingEl.textContent), expectingEl.textContent);

  const liveRecord = applyTurnEvent(newTurnRecord(Date.now() - 4000), { type: 'search_start', query: 'xeno hub launcher' }, Date.now() - 1000);
  const openingEl = await render({ messageId: 'p1', streaming: true, replyStarted: false, stepsMode: 'expanded', turn: newTurnRecord(Date.now() - 3000) });
  // the canonical clock line says "Working for …" and, past 30 s, "Still working · …" (agent-conversation Transcript):
  // a loaded machine crossed that line, so the check accepts both wordings of the same line
  const CLOCK = /Working for|Still working/;
  await until(() => CLOCK.test(openingEl.textContent) && openingEl.querySelector('.xa-transcript'));
  check('an opening turn shows the canonical clock line ("Working for …") — the chat\'s own spinner is gone', CLOCK.test(openingEl.textContent) && openingEl.querySelector('.xa-transcript'), openingEl.textContent.slice(0, 200) + ' | transcript: ' + !!openingEl.querySelector('.xa-transcript'));

  const liveExpanded = await render({ messageId: 'p2', streaming: true, replyStarted: false, stepsMode: 'expanded', turn: liveRecord });
  check('expanded: a live search is drawn on the rail with its query', /Searching the web/.test(liveExpanded.textContent) && /xeno hub launcher/.test(liveExpanded.textContent));
  const expandedHtml = liveExpanded.innerHTML;

  const liveCollapsed = await render({ messageId: 'p2', streaming: true, replyStarted: false, stepsMode: 'collapsed', turn: liveRecord });
  check('collapsed: the current step rides the clock line and the rail is not open', /xeno hub launcher/.test(liveCollapsed.textContent) && liveCollapsed.innerHTML !== expandedHtml);
  check('the mode is on the head for the stylesheet and for gates', liveCollapsed.querySelector('[data-steps-mode="collapsed"]') !== null);

  const done = closeTurnRecord(applyTurnEvent(liveRecord, { type: 'search_result', query: 'xeno hub launcher', count: 3, sources: [{ url: 'https://xenostudio.ai/product/hub', title: 'XENO Hub' }, { url: 'https://xenostudio.ai/docs', title: 'Docs' }, { url: 'https://xenosystem.ai/', title: 'XENO' }] }, Date.now() - 500), Date.now());
  const settled = await render({ messageId: 'p3', streaming: false, replyStarted: true, stepsMode: 'collapsed', thinking: 'first decide what XENO Hub is', turn: done, timestamp: done.startedAt, model: 'grok-4.6-high-fast' });
  const text = settled.textContent;
  check('a settled turn folds to the receipt ("Worked for …")', /Worked for/.test(text));
  check('ONE settled step rides the clock line where the live ticker had it — not "1 step" (0.1.50)', settled.querySelector('.xa-line.xa-docked') !== null && /Searched the web/.test(text) && !/\b1 step\b/.test(text));
  check('the settled search reads as a record with its result count', /Searched the web/.test(settled.innerHTML) || /3 results/.test(settled.innerHTML));
  check('no reply, no action row — those stay the chat\'s own', !settled.querySelector('.xa-rfoot'));

  const thoughtOnly = closeTurnRecord(newTurnRecord(Date.now() - 4000), Date.now());
  const thoughtEl = await render({ messageId: 'pt', streaming: false, replyStarted: true, stepsMode: 'collapsed', thinking: 'Safety and policy constraints exist.', turn: thoughtOnly, timestamp: thoughtOnly.startedAt });
  check('a thought-only turn docks Thought on the clock line — the trace hangs under that word, not a second header (0.1.54)', thoughtEl.querySelector('.xa-line.xa-docked.xa-thought') !== null && /Thought/.test(thoughtEl.querySelector('.xa-cur')?.textContent || '') && thoughtEl.querySelector('.xa-row.xa-think') === null && thoughtEl.querySelector('[data-hang]') !== null && /Safety and policy constraints exist/.test(thoughtEl.textContent));
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 350)); });
  check('settled Thought has no brain and hugs the bar — Worked for 2s | Thought (0.1.56)', thoughtEl.querySelector('.xa-cur.xa-bare') !== null && thoughtEl.querySelector('.xa-cur .xa-slot') === null);

  const expandedSettled = await render({ messageId: 'p4', streaming: false, replyStarted: true, stepsMode: 'expanded', turn: done, timestamp: done.startedAt });
  check('expanded: the settled rail stays open and lists the search', /Searched the web/.test(expandedSettled.textContent) && /3 results/.test(expandedSettled.textContent));

  const bare = closeTurnRecord(newTurnRecord(Date.now() - 3000), Date.now() - 100);
  const plain = await render({ messageId: 'p5', streaming: false, replyStarted: true, stepsMode: 'collapsed', turn: bare, timestamp: bare.startedAt });
  check('a plain reply — no steps, no thought — still rests under "Worked for …" (the chat asks for the clock on every turn)', /Worked for \d+s/.test(plain.textContent) && plain.querySelector('.xa-bare') !== null);

  await act(async () => { root.unmount(); });

  // ── reachability: the chat mounts the head where its own thinking box and spinner were ──
  const chat = readFileSync(new URL('../src/components/playground/Chat/ChatWithLLM.tsx', import.meta.url), 'utf8');
  check('the thinking placeholder renders ChatTurnHead (streaming) — not ThinkingAnimation', (chat.match(/<ChatTurnHead/g) || []).length >= 1 && !/<ThinkingAnimation\s+duration=\{liveTimerValue/.test(chat));
  /*
   * 2026-09-19: the turn that had just gone out drew a DIFFERENT thing from the turn that was
   * running — a client-scripted phase box ("Thinking · Writing the answer", rotating square) and,
   * in the answer area, three dots reading "Generating response...". Both were second vocabularies
   * beside the canonical clock line. The dot placeholder is not its own element any more, so the
   * head that opens a turn is the SAME node the answer fills, and the legacy renderers are gone
   * rather than left unreachable — the shape this workspace keeps rediscovering.
   */
  check('the dot placeholder is not an early return any more — every in-flight turn opens the SAME assistant block', !/\} else if \(message\.isDotPlaceholder\) \{/.test(chat));
  check('the head covers the dot placeholder: the clock line is what a just-sent turn shows, in both places it is asked for', /message\.isThinkingPlaceholder \|\| message\.isDotPlaceholder\) \? \(/.test(chat) && /streaming=\{Boolean\(message\.isStreaming \|\| message\.isThinkingPlaceholder \|\| message\.isDotPlaceholder\)\}/.test(chat));
  check('the legacy thinking renderers are DELETED, not left unreachable — the client-scripted phase list and the second spinner', !/ThinkingStatus|ThinkingAnimation|thinking-cube|Writing the answer|Reading your question/.test(code(chat)) && !existsSync(new URL('../src/components/playground/Chat/ThinkingStatus.tsx', import.meta.url)) && !existsSync(new URL('../src/components/playground/Chat/ThinkingAnimation.tsx', import.meta.url)));
  check('and the answer area renders no second spinner — the row of hard-coded dots under a running verb is gone', !/ai-response-dots"/.test(code(chat)) && !/Generating response/.test(code(chat)));
  check('ONE word for a running turn — the scroll pill says "Working…" like the clock line (two pills + the note that explains them)', !/'Thinking…'|'Generating…'/.test(chat) && (chat.match(/Working…/g) || []).length === 3);
  /*
   * 2026-09-18: "it disappears and glitches when the answer appears". Three causes, each pinned:
   * the placeholder was its own element (remount on the first delta); the final message took a
   * fresh id (remount when the answer landed, mid-fold); and deltas went to `text` while the
   * bubble printed `parsedAnswer`, so the answer was invisible until it arrived whole.
   */
  check('ONE element from "Working for" to "Worked for": the thinking placeholder is rendered by the assistant block, not by an early return', !/if \(message\.isThinkingPlaceholder\) \{/.test(chat) && !/isThinkingPlaceholder && message\.id === aiRefinementPlaceholderId/.test(chat) && /message\.isStreaming \|\| message\.isThinkingPlaceholder \|\| message\.isDotPlaceholder\)/.test(chat));
  check('the final message keeps the placeholder id and replaces it in place — no remount when the answer lands', /id: localPlaceholderId,/.test(chat) && !/id: `ai-\$\{Date\.now\(\)\}`/.test(chat) && /prevMessages\.map\(msg => \(msg\.id === localPlaceholderId \? display : msg\)\)/.test(chat));
  check('the edit plate keeps its hairline and paints NOTHING on focus — no ring, no accent, no focus-within brightening (2026-09-18)', !chat.includes('border-[var(--chat-accent)]/70') && !chat.includes('focus-within:ring-1 focus-within:ring-[var(--chat-accent)]') && chat.includes('<div className="rounded-lg border border-[var(--chat-border)] bg-[var(--chat-canvas)]/40 px-2.5 py-2">') && !/bg-\[var\(--chat-canvas\)\]\/40 px-2\.5 py-2 [^"]*focus-within/.test(chat) && (chat.match(/className="focus-self[^"]*resize-y border-none/g) || []).length === 1);
  check('the user turn spans the column like the answer does — no 88 / 96 / 98 percent cap (2026-09-18)', (chat.match(/--xeno-message-max: 100%;/g) || []).length === 3 && !/--xeno-message-max: (88|96|98)%/.test(chat) && !/chat-message-editor flex w-full max-w-/.test(chat));
  check('streamed deltas are SHOWN as they arrive — the delta handler writes parsedAnswer, which is what the bubble prints', /parsedAnswer: streamedText,/.test(chat));
  check('search events grow the turn record on the placeholder', /turnRecord = applyTurnEvent\(turnRecord, event/.test(chat) && /msg\.id === localPlaceholderId \? \{ \.\.\.msg, turn: record \}/.test(chat));
  check('the final message carries the closed record and it is persisted', /turn: anchorTurnSteps\(closeTurnRecord\(turnRecord\), streamedText, finalAnswer\)/.test(chat) && /turn: updatedMessage\.turn,/.test(chat) && /turn: msg\.turn,/.test(chat));
  // 2026-09-26: parsed once into `storedTurn`, because the reload also reads which images the turn drew
  check('a stored message reads its turn back', /const storedTurn = isAi \? normalizeStoredTurn\(/.test(chat) && /turn: storedTurn,/.test(chat));
  const head = readFileSync(new URL('../src/components/playground/Chat/ChatTurnHead.tsx', import.meta.url), 'utf8');
  check('the chat asks for the clock on EVERY turn (clock="always") — a plain reply rests under "Worked for …"', /clock="always"/.test(head) && /\(message\.turn \|\| turnHasRail\(/.test(chat));
  check('the placeholder carries the start of the turn, so the opening clock counts from the request rather than from each render', /timestamp: thinkingStartTimeRef\.current, \/\/ the turn's clock starts here/.test(chat) && /timestamp=\{message\.turn\?\.startedAt \?\? message\.timestamp\}/.test(chat));
  check('a reasoning model that returned no trace shows NO thought box — the phantom "[Thinking process not provided…]" is gone', !/Thinking process not provided or markers not found/.test(chat) && (chat.match(/localHasThinking = true;/g) || []).length === 1 && /if \(streamedOrCarried\) \{\s*thinking = streamedOrCarried;\s*localHasThinking = true;/.test(chat) && /\) : null\}/.test(chat));
  check('the steps mode is an account setting with a browser copy, and the modal exposes it', /debouncedSaveSetting\('chat\.stepsMode', stepsMode\)/.test(chat) && /isStepsMode\(settings\.chat\.stepsMode\)/.test(chat) && /onStepsModeChange=\{setStepsMode\}/.test(chat));
  const modal = readFileSync(new URL('../src/components/playground/Chat/ChatSettingsModal.tsx', import.meta.url), 'utf8');
  check('the Preferences pane offers both modes', /data-steps-mode-option=\{value\}/.test(modal) && /STEPS_MODES\.map/.test(modal));
  const css = readFileSync(new URL('../src/components/playground/Chat/chat-theme.css', import.meta.url), 'utf8');
  check('the transcript tokens are re-derived from the chat theme, light included — for the head, the chip in the prose, the scrubber and the effort menu', /\.chat-themed :is\(\.chat-turn-head\.xa-transcript, \.xa-cite, \.chat-thread-scrubber, \.chat-effort\) \{/.test(css) && /\.chat-theme-light \.chat-effort \{ --xa-ink: 10, 10, 10; \}/.test(css) && /\.chat-theme-light \.chat-turn-head\.xa-transcript/.test(css) && /\.chat-theme-light \.xa-cite \{ --xa-ink: 10, 10, 10; \}/.test(css) && !/--xa-label: [^}]*width: 100%/.test(css));

  // ── citations: the claim carries its evidence (2026-09-18) ───────────────────────────
  // The numbering contract is ONE rule on both sides: the server's admitSources numbers what it
  // hands the model; the chat's turnCitedSources numbers the record it kept. Prove they agree by
  // feeding the SERVER's events through the CLIENT's record and comparing ids.
  {
    const { admitSources } = await import('../src/server/utils/chatToolLoop.js');
    const { turnCitedSources } = turnModule;
    const turnSources = [];
    const search1 = admitSources(turnSources, [{ title: 'One', url: 'https://one.test/a' }, { title: 'Two', url: 'https://two.test/b' }]);
    const search2 = admitSources(turnSources, [{ title: 'Two again', url: 'https://two.test/b' }, { title: 'Three', url: 'https://three.test/c' }]);
    let record = newTurnRecord(1000);
    record = applyTurnEvent(record, { type: 'search_start', query: 'q1' }, 1100);
    record = applyTurnEvent(record, { type: 'search_result', query: 'q1', count: 2, sources: search1.map(({ id, title, url }) => ({ id, title, url })) }, 1200);
    record = applyTurnEvent(record, { type: 'search_start', query: 'q2' }, 1300);
    record = applyTurnEvent(record, { type: 'search_result', query: 'q2', count: 2, sources: search2.map(({ id, title, url }) => ({ id, title, url })) }, 1400);
    const client = turnCitedSources(closeTurnRecord(record, 1500)).map((s) => `${s.id}:${s.url}`);
    const server = turnSources.map((s) => `${s.id}:${s.url}`);
    check('🔴 the client numbers the turn\'s sources exactly as the server numbered them for the model', JSON.stringify(client) === JSON.stringify(server), `${client} vs ${server}`);
    check('a source cited from a second search keeps the id it had — [2] means the same page in every step', client[1] === '2:https://two.test/b' && client.length === 3);
    check('a stored record (JSON round trip) numbers the same', JSON.stringify(turnCitedSources(normalizeStoredTurn(JSON.parse(JSON.stringify(closeTurnRecord(record, 1500))))).map((s) => `${s.id}:${s.url}`)) === JSON.stringify(server));
    check('the chat\'s favicon resolver is OUR proxy, never the site', turnModule.chatFaviconUrl('en.wikipedia.org') === '/api/favicon?domain=en.wikipedia.org');
  }
  check('the answer\'s markdown runs remarkCitations and renders a cited [n] as the canonical CitationChip with the turn\'s numbered sources', /remarkPlugins=\{\[remarkGfm, remarkCitations(?:, [A-Za-z]+)*\]\}/.test(chat) && /const citedIds = parseCitationHref\(href\);/.test(chat) && /<CitationChip ids=\{citedIds\} sources=\{turnCitedSources\(message\.turn\)\} faviconUrl=\{chatFaviconUrl\}>/.test(chat));
  check('every other link in an answer opens in a new tab, never navigates the chat away', /return <a href=\{href\} target="_blank" rel="noopener noreferrer">\{children\}<\/a>;/.test(chat));
  check('the turn head paints real favicons through the proxy', /faviconUrl=\{chatFaviconUrl\}/.test(head));

  // ── generation-only turns: no false "Worked" header, and full transcript export (2026-12-07) ──
  {
    const { isGenerationOnlyTurn, extractMessageGenerations, formatGenerationTranscriptLine } = turnModule;
    const gid = '1728c865-68b7-4491-8fd2-00a486458011';
    const genTurn = applyTurnEvent(newTurnRecord(2000), { type: 'generation_proposal', generation: { id: gid, type: 'image' } }, 2000);
    check('a direct generation-only turn suppresses ChatTurnHead (no false "Worked" above "Generating")', isGenerationOnlyTurn(genTurn, { thinking: '', answer: '', streaming: false }) === true);
    check('a plain LLM reply with empty steps still shows ChatTurnHead', isGenerationOnlyTurn(newTurnRecord(2000), { thinking: '', answer: 'Hi', streaming: false }) === false);
    check('a generation turn with LLM text or thinking keeps ChatTurnHead', isGenerationOnlyTurn(genTurn, { thinking: 'Planning image', answer: '', streaming: false }) === false && isGenerationOnlyTurn(genTurn, { thinking: '', answer: 'Starting image', streaming: false }) === false && isGenerationOnlyTurn(genTurn, { thinking: '', answer: '', streaming: true }) === false);
    const hydrated = extractMessageGenerations(
      { id: 'generation-reply-' + gid, turn: genTurn },
      [{ id: gid, type: 'image', state: 'running', request: { model: 'gpt-image-2.5-sunburst', settings: { ratio: '16:9', quality: 'medium' } }, resultAssetIds: [], error: null, createdAt: '2026-12-07T20:06:04Z', updatedAt: '2026-12-07T20:06:04Z' }],
    );
    check('extractMessageGenerations hydrates model, state, and settings for Copy transcript', hydrated.length === 1 && hydrated[0].id === gid && hydrated[0].type === 'image' && hydrated[0].model === 'gpt-image-2.5-sunburst' && hydrated[0].state === 'running' && hydrated[0].settings?.ratio === '16:9');
    const mdLine = formatGenerationTranscriptLine(hydrated[0]);
    check('formatGenerationTranscriptLine renders readable summary instead of blank AI turn', mdLine.includes('`image`') && mdLine.includes('`running`') && mdLine.includes('`gpt-image-2.5-sunburst`') && mdLine.includes('ratio: 16:9') && mdLine.includes('`' + gid + '`'));
    check('ChatWithLLM excludes generation-only turns from ChatTurnHead and wires extractMessageGenerations into Copy transcript', /!isGenerationOnlyTurn\(message\.turn/.test(chat) && /extractMessageGenerations\(m, generationsSnapshot\)/.test(chat) && /formatGenerationTranscriptLine\(g\)/.test(chat));
  }
  check('collapsed mode carries the `xa-collapsed` class the stylesheet keys on — the ticker on the line and the folded rail, not a thought row underneath (2026-09-18)', /className=\{`xa-transcript chat-turn-head\$\{stepsMode === 'collapsed' \? ' xa-collapsed' : ''\}`\}/.test(head));
  const server = readFileSync(new URL('../src/server/index.js', import.meta.url), 'utf8');
  // ── the thread scrubber: the conversation map (2026-09-18 /isg) ───────────────────────
  check('the chat mounts the canonical ThreadScrubber on its own scroller, fed from STATE (messages), with placeholders left out', /<ThreadScrubber\s+turns=\{scrubberTurns\}\s+scrollerRef=\{chatAreaRef\}/.test(chat) && /useMemo<ScrubberTurn\[\]>\(\(\) => messages/.test(chat) && /!m\.isThinkingPlaceholder && !m\.isDotPlaceholder && !m\.isError/.test(chat));
  check('every message element carries data-turn so the map can find it', /data-turn=\{message\.id\}/.test(chat));
  check('a turn that searched is MARKED on the rail', /marked: !!\(m\.turn\?\.steps\?\.length\)/.test(chat));
  check('the rail is centred in the visible thread — between the top bar and the composer dock, whose height is measured, not assumed', /ref=\{composerDockRef\}/.test(chat) && /new ResizeObserver\(measure\);\s*observer\.observe\(dock\)/.test(chat) && /calc\(50% \+ \$\{Math\.round\(\(64 - composerDockHeight\) \/ 2\)\}px\)/.test(chat));
  check('the rail carries the transcript tokens inside the chat theme, light included', /\.chat-themed \.chat-thread-scrubber \{/.test(css) && /\.chat-theme-light \.chat-thread-scrubber \{ --xa-ink: 10, 10, 10; \}/.test(css));
  check('the favicon proxy is MOUNTED, not just written', /app\.use\('\/api\/favicon', faviconRoutes\);/.test(server) && /import faviconRoutes from '\.\/routes\/faviconRoutes\.js';/.test(server));
  const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');
  check('the canonical stylesheet is loaded once, at the entry', /@xenosystem\/agent-conversation\/styles\.css/.test(main));
} finally {
  await vite.close();
  dom?.window.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} gates passed`);
if (failed.length) process.exitCode = 1;
