/**
 * Rendered regression gate for the transcript SVG animation & Blink layout-storm fix (2026-12-08).
 *
 * Proves against the real built `dist/assets/*.css` in headless Chromium/Edge:
 *   1. Settled single-step docked turns (e.g. every web search receipt) run ZERO CSS animations.
 *   2. Folded collapsed rails (`.xa-collapsed .xa-turn.xa-live:not(.xa-open) .xa-railwrap`) run
 *      ZERO duplicate hidden animations.
 *   3. Live visible transcript glyphs drop `vector-effect: non-scaling-stroke` (which forces
 *      Chromium/Blink into per-vsync full-document SVG layout + Layerize + GPU stalls) and keep
 *      `contain: strict` on `.xa-gl` and `.xa-ic`.
 *   4. Sitting idle on 5 settled search turns triggers 0 layouts; a live spinning globe stays
 *      bounded without per-frame layout thrash.
 */
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import puppeteer from 'puppeteer';

const dist = 'dist/assets';
if (!existsSync(dist)) {
  console.log('SKIP transcript-animation-perf: dist/assets is missing — run `npm run build` first');
  process.exit(0);
}
const cssFiles = readdirSync(dist)
  .filter((f) => f.endsWith('.css'))
  .sort((a, b) => (a.startsWith('main-') || a.startsWith('index-') ? -1 : b.startsWith('main-') || b.startsWith('index-') ? 1 : a.localeCompare(b)));
const css = cssFiles.map((f) => readFileSync(join(dist, f), 'utf8')).join('\n');

const GLOBE_SVG = `<svg class="xeno-element" data-glyph="globe" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25">
  <circle class="xeno-part" data-part="0" cx="12" cy="12" r="9"/>
  <path class="xeno-part" data-part="1" d="M3 12h18"/>
  <path class="xeno-part" data-part="2" d="M5.5 7h13M5.5 17h13"/>
  <path class="xeno-part" data-part="3" d="M12 3a6 9 0 0 1 0 18"/>
  <path class="xeno-part" data-part="4" d="M12 3a6 9 0 0 0 0 18"/>
  <path class="xeno-part" data-part="5" d="M12 3a6 9 0 0 1 0 18"/>
  <path class="xeno-part" data-part="6" d="M12 3a6 9 0 0 0 0 18"/>
</svg>`;

const settledTurn = (i) => `
  <div class="xa-transcript chat-turn-head xa-collapsed" id="settled-${i}">
    <div class="xa-turn xa-done">
      <div class="xa-linerow">
        <div class="xa-line xa-with-sources xa-docked xa-squared">
          <span class="xa-dot xa-gone"></span>
          <span class="xa-read xa-num">Worked for 9s</span>
          <span class="xa-vr"></span>
          <span class="xa-cur"><span class="xa-slot"><span class="xa-gl">${GLOBE_SVG}</span></span><span class="xa-tx"><span class="xa-t">Searched the web query ${i}</span></span></span>
        </div>
      </div>
      <div class="xa-railwrap"><div class="xa-rail">
        <div class="xa-row"><span class="xa-ic">${GLOBE_SVG}</span><span class="xa-verb">Searched the web</span></div>
      </div></div>
    </div>
  </div>`;

const liveTurn = `
  <div class="xa-transcript chat-turn-head xa-collapsed" id="live-collapsed">
    <div class="xa-turn xa-live">
      <div class="xa-linerow">
        <div class="xa-line">
          <span class="xa-dot"></span>
          <span class="xa-read xa-num">Working for 4s</span>
          <span class="xa-vr"></span>
          <span class="xa-cur"><span class="xa-slot"><span class="xa-gl">${GLOBE_SVG}</span></span><span class="xa-tx"><span class="xa-t">Searching the web ah, ok</span></span></span>
        </div>
      </div>
      <div class="xa-railwrap"><div class="xa-rail">
        <div class="xa-row xa-now"><span class="xa-ic">${GLOBE_SVG}</span><span class="xa-verb">Searching the web</span></div>
      </div></div>
    </div>
  </div>`;

const wrap = (body) => `<!doctype html><html class="dark"><head><meta charset="utf-8"><style>${css}</style></head><body style="margin:0"><div class="chat-themed chat-theme-dark" style="width:760px;padding:16px">${body}</div></body></html>`;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? '\u2714' : '\u2718'} ${name}${detail && !ok ? ` — ${detail}` : ''}`);
};

const edgePath = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const tmpProfile = mkdtempSync(join(tmpdir(), 'xeno-transcript-anim-'));
const settledFile = join(tmpProfile, 'settled.html');
const liveFile = join(tmpProfile, 'live.html');
writeFileSync(settledFile, wrap(Array.from({ length: 5 }, (_, i) => settledTurn(i)).join('')));
writeFileSync(liveFile, wrap(liveTurn));

const browser = await puppeteer.launch({
  executablePath: existsSync(edgePath) ? edgePath : undefined,
  headless: true,
  userDataDir: tmpProfile,
  args: ['--no-sandbox', '--disable-gpu-sandbox'],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  // 1. Settled 5-turn search chat: 0 running animations, 0 layouts over 1.5s
  const pSettled = await browser.newPage();
  const cdpS = await pSettled.createCDPSession();
  await cdpS.send('Performance.enable');
  await pSettled.goto(pathToFileURL(settledFile).href, { waitUntil: 'load' });
  await sleep(700); // past entrance rise animations
  const mS0 = Object.fromEntries((await cdpS.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  await sleep(1500);
  const mS1 = Object.fromEntries((await cdpS.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const settledAnims = await pSettled.evaluate(() =>
    document.getAnimations().filter((a) => a.playState === 'running').map((a) => a.animationName),
  );
  check('settled docked search turns run ZERO CSS animations', settledAnims.length === 0, `running=${JSON.stringify(settledAnims)}`);
  check('5 settled search turns trigger ZERO layouts while idle (1.5s)', mS1.LayoutCount - mS0.LayoutCount === 0, `layouts=${mS1.LayoutCount - mS0.LayoutCount}`);
  await pSettled.close();

  // 2. Live collapsed search turn: 0 hidden-rail animations, vector-effect:none, contain:strict, low layout rate
  const pLive = await browser.newPage();
  const cdpL = await pLive.createCDPSession();
  await cdpL.send('Performance.enable');
  await pLive.goto(pathToFileURL(liveFile).href, { waitUntil: 'load' });
  await sleep(700);
  const liveInspect = await pLive.evaluate(() => {
    const rail = document.querySelector('#live-collapsed .xa-railwrap');
    const gl = document.querySelector('#live-collapsed .xa-cur .xa-gl');
    const ic = document.querySelector('#live-collapsed .xa-row .xa-ic');
    const meridian = document.querySelector('#live-collapsed .xa-cur .xa-gl .xeno-part[data-part="3"]');
    const running = document.getAnimations().filter((a) => a.playState === 'running');
    const railRunning = running.filter((a) => a.effect?.target && rail.contains(a.effect.target)).map((a) => a.animationName);
    const visibleGlobeRunning = running.filter((a) => a.effect?.target && gl.contains(a.effect.target)).map((a) => a.animationName);
    return {
      railRunning,
      visibleGlobeRunning,
      vectorEffect: getComputedStyle(meridian).vectorEffect,
      glContain: getComputedStyle(gl).contain,
      icContain: getComputedStyle(ic).contain,
    };
  });
  const mL0 = Object.fromEntries((await cdpL.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  await sleep(1500);
  const mL1 = Object.fromEntries((await cdpL.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
  const liveLayouts = mL1.LayoutCount - mL0.LayoutCount;
  const liveMainMs = (mL1.TaskDuration - mL0.TaskDuration) * 1000;

  check('folded collapsed rail runs ZERO duplicate hidden animations', liveInspect.railRunning.length === 0, `railRunning=${JSON.stringify(liveInspect.railRunning)}`);
  check('visible live search globe still animates its 4 meridians', liveInspect.visibleGlobeRunning.length === 4, `visibleGlobeRunning=${JSON.stringify(liveInspect.visibleGlobeRunning)}`);
  check('live transcript globe drops vector-effect:non-scaling-stroke', liveInspect.vectorEffect === 'none', `vectorEffect=${liveInspect.vectorEffect}`);
  const isStrictContain = (v) => v === 'strict' || (v.includes('layout') && v.includes('paint'));
  check('fixed-size glyph slots carry strict CSS containment', isStrictContain(liveInspect.glContain) && isStrictContain(liveInspect.icContain), `gl=${liveInspect.glContain} ic=${liveInspect.icContain}`);
  check('live spinning globe stays below 25 layouts and 100ms main-thread in 1.5s', liveLayouts < 25 && liveMainMs < 100, `layouts=${liveLayouts} mainMs=${liveMainMs.toFixed(1)}`);
  await pLive.close();
} finally {
  await browser.close();
  try { rmSync(tmpProfile, { recursive: true, force: true }); } catch {}
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} gates passed`);
process.exitCode = failed.length ? 1 : 0;
