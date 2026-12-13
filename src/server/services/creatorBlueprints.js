/**
 * XENO Creator — Server-side Format Blueprints, platform surface definitions,
 * credit estimation, cadence slot calculation, and fail-closed preflight rules.
 *
 * Mirrors xeno-creator/src/creator/model/blueprints.ts so the backend enforces
 * every product invariant authoritatively (never trusting browser state).
 * Zero tenant-specific or private channel data lives here.
 */

export const SURF = {
  yt: { name: 'YouTube', net: 'youtube', kind: 'video', aspect: ['16:9'], maxSec: 43200, title: 100, cap: 5000, tags: 15, label: 'Altered or synthetic content', kids: true },
  yts: { name: 'YouTube Shorts', net: 'youtube', kind: 'video', aspect: ['9:16'], maxSec: 180, title: 100, cap: 5000, tags: 15, label: 'Altered or synthetic content', kids: true },
  tt: { name: 'TikTok', net: 'tiktok', kind: 'video', aspect: ['9:16'], maxSec: 600, title: 0, cap: 4000, tags: 30, label: 'AI-generated content', kids: false },
  ttp: { name: 'TikTok Photo', net: 'tiktok', kind: 'carousel', aspect: ['9:16', '4:5'], slides: 35, title: 90, cap: 4000, tags: 30, label: 'AI-generated content', kids: false },
  igr: { name: 'Instagram Reels', net: 'instagram', kind: 'video', aspect: ['9:16'], maxSec: 180, title: 0, cap: 2200, tags: 30, label: 'AI info', kids: false },
  igc: { name: 'Instagram Carousel', net: 'instagram', kind: 'carousel', aspect: ['4:5', '1:1'], slides: 20, title: 0, cap: 2200, tags: 30, label: 'AI info', kids: false },
  fbr: { name: 'Facebook Reels', net: 'facebook', kind: 'video', aspect: ['9:16'], maxSec: 90, title: 0, cap: 2200, tags: 30, label: 'AI info', kids: false },
  x: { name: 'X', net: 'x', kind: 'post', aspect: ['16:9', '1:1', '9:16'], maxSec: 140, title: 0, cap: 280, tags: 5, label: null, kids: false },
  th: { name: 'Threads', net: 'threads', kind: 'post', aspect: ['1:1', '4:5', '9:16'], maxSec: 300, title: 0, cap: 500, tags: 1, label: 'AI info', kids: false },
  li: { name: 'LinkedIn', net: 'linkedin', kind: 'video', aspect: ['16:9', '1:1', '9:16'], maxSec: 600, title: 0, cap: 3000, tags: 10, label: null, kids: false },
  pin: { name: 'Pinterest', net: 'pinterest', kind: 'pin', aspect: ['2:3', '9:16'], maxSec: 300, title: 100, cap: 500, tags: 20, label: 'AI modified', kids: false },
};

export const NETS = {
  youtube: { name: 'YouTube', short: 'YT', surfaces: ['yt', 'yts'], postPlatform: 'youtube' },
  tiktok: { name: 'TikTok', short: 'TT', surfaces: ['tt', 'ttp'], postPlatform: 'tiktok' },
  instagram: { name: 'Instagram', short: 'IG', surfaces: ['igr', 'igc'], postPlatform: 'instagram' },
  facebook: { name: 'Facebook', short: 'FB', surfaces: ['fbr'], postPlatform: 'facebook' },
  x: { name: 'X', short: 'X', surfaces: ['x'], postPlatform: 'x' },
  threads: { name: 'Threads', short: 'TH', surfaces: ['th'], postPlatform: 'threads' },
  linkedin: { name: 'LinkedIn', short: 'IN', surfaces: ['li'], postPlatform: 'linkedin' },
  pinterest: { name: 'Pinterest', short: 'PI', surfaces: ['pin'], postPlatform: 'pinterest' },
};

export const ROUTES = {
  direct: { name: 'Direct API' },
  'xeno-post': { name: 'XENO Post' },
};

export const HEALTH = {
  ok: ['connected'],
  expiring: ['token expiring'],
  broken: ['disconnected'],
  missing: ['not connected'],
  pending: ['checking…'],
};

export const APPS = {
  motion: { name: 'XENO Motion', ext: '.xmotion' },
  pixel: { name: 'XENO Pixel', ext: '.xpixel' },
  canvas: { name: 'XENO Canvas', ext: '.xcanvas' },
  sound: { name: 'XENO Sound', ext: '.xsound' },
  docs: { name: 'XENO Docs', ext: '.xdoc' },
  sheets: { name: 'XENO Sheets', ext: '.xsheet' },
};

export const QUALITY_MULTIPLIER = {
  standard: 1,
  studio: 1.4,
  cinema: 2.1,
};

const st = (code, name, kind, summary, steps, computeTarget, creditsEst, artifacts) => ({
  code, name, kind, summary, steps, computeTarget, creditsEst, artifacts,
});

export const BLUEPRINTS = {
  'long-video': {
    id: 'long-video',
    name: 'Long-Form Video',
    shortName: 'Long 16:9',
    aspect: '16:9',
    defaultMinutes: 12,
    minMinutes: 5,
    maxMinutes: 30,
    surfaces: ['yt', 'li'],
    synthetic: true,
    supportsOpening: true,
    supportsSkipVideo: true,
    requiresPersona: false,
    stages: [
      st('01', 'Research & brief', 'brief', 'Deep topic research, thesis, contrarian angle, citations, and title candidates.', ['Scan niche sources & citations', 'Draft thesis & contrarian hook', 'Generate 6 title candidates', 'Write brief.json'], 'XENO Inference', 1.2, ['brief.json', 'sources.json', 'title_candidates.json']),
      st('02', 'Script & beats', 'script', 'Full chaptered narration script with visual direction tags, pacing targets, and claim grounding.', ['Structure chapters & retention beats', 'Write narration & visual directions', 'Verify claims against sources'], 'XENO Inference', 1.8, ['script.md', 'beats.json', 'claim_check.json']),
      st('03', 'Voice & word clock', 'voice', 'Studio narration synthesis with word-level alignment timestamps.', ['Synthesize narration chunks', 'Align word timestamps', 'Master to -14 LUFS'], 'XENO Voice', 2.4, ['narration_master.wav', 'word_clock.json', 'audio_qc.json']),
      st('04', 'Visual plan', 'plan', 'Beat-by-beat visual routing across stills, data diagrams, motion graphics, and video shots.', ['Analyze visual density per beat', 'Route stills / motion / video lanes', 'Score continuity & prompt safety'], 'XENO Inference', 0.9, ['visual_plan.json', 'routing_report.json']),
      st('05', 'Visuals & motion', 'images', 'Generates keyframes, thumbnails, animated HTML/canvas explainers, and optional AI video shots.', ['Generate keyframes & thumbnail', 'Render deterministic motion diagrams', 'Generate video clips (optional)'], 'XENO Compute', 4.5, ['frames/', 'motion_clips/', 'thumbnail_variants/']),
      st('06', 'Asset lock', 'lock', 'Inspect every beat asset, swap fallbacks, lock approved frames, and freeze the media manifest.', ['Verify beat coverage', 'Approve fallbacks & lock manifest', 'Write locked_assets.json'], 'XENO Storage', 0.2, ['locked_assets.json']),
      st('07', 'Timeline & captions', 'timeline', 'Frame-accurate assembly, burned/SRT captions from the word clock, music ducking, and SFX cues.', ['Build V1/CAP/VO/MUS timeline', 'Generate & lint timed captions', 'Mix music bed & cue zones'], 'XENO Compute', 0.8, ['timeline.xmotion', 'captions_en.srt', 'mix_plan.json']),
      st('08', 'Localization', 'loc', 'Translates captions, titles, and descriptions per target language with glossary and timestamp parity checks.', ['Translate captions & apply glossary', 'Verify timestamp parity', 'Package localized metadata'], 'XENO Inference', 1.1, ['localized/']),
      st('09', 'Render & QA', 'render', 'GPU/cloud render of final 16:9 master plus automated visual, audio, caption, and thumbnail readability QA.', ['Render 1440p H.264/AAC master', 'Run video, loudness & caption QC', 'Check 120 px thumbnail readability'], 'XENO Compute', 2.0, ['master_16x9.mp4', 'qa_report.json']),
      st('10', 'Packaging & publish', 'publish', 'Locks titles, descriptions, chapters, tags, and runs platform preflight before human publish approval.', ['Lock metadata & chapters', 'Run platform preflight checks', 'Await human publish approval'], 'XENO Publish', 0.1, ['metadata.json', 'publish_receipt.json']),
    ],
    defaultGates: ['01', '02', '06', '10'],
    publishStageCode: '10',
    optionalVideoCode: '05',
  },
  'short-video': {
    id: 'short-video',
    name: 'Short-Form Video',
    shortName: 'Short 9:16',
    aspect: '9:16',
    defaultMinutes: 1.5,
    minMinutes: 0.5,
    maxMinutes: 3,
    surfaces: ['yts', 'tt', 'igr', 'x'],
    synthetic: true,
    supportsOpening: false,
    supportsSkipVideo: true,
    requiresPersona: false,
    stages: [
      st('01', 'Hook & brief', 'brief', 'High-retention opening hook, core twist, and loop ending matched to your channel style.', ['Select hook pattern', 'Draft brief & loop payoff', 'Write brief.json'], 'XENO Inference', 0.4, ['brief.json']),
      st('02', 'Script', 'script', 'Tight 150–240 word script with 1.8 s average visual beat pacing.', ['Write timed vertical script', 'Check word budget & loop line'], 'XENO Inference', 0.5, ['script.md']),
      st('03', 'Voice', 'voice', 'Energetic narration and word-level timing for kinetic captions.', ['Synthesize voice', 'Align word timestamps'], 'XENO Voice', 0.6, ['narration.wav', 'word_clock.json']),
      st('04', 'Visuals & motion', 'images', 'Vertical 9:16 keyframes, motion callouts, and optional image-to-video beats.', ['Generate 9:16 keyframes', 'Render kinetic motion overlays'], 'XENO Compute', 1.6, ['frames/', 'motion/']),
      st('05', 'Timeline & captions', 'captions', 'Vertical assembly, centered burned captions, and beat-synced music.', ['Assemble 9:16 timeline', 'Style burned captions & mix'], 'XENO Compute', 0.5, ['timeline.xmotion', 'captions.ass']),
      st('06', 'Render & QA', 'qa', '1080×1920 render with safe-zone overlay check and pacing QC.', ['Render 1080×1920 MP4', 'Check safe zones & loudness'], 'XENO Compute', 0.8, ['short_9x16.mp4', 'qa_report.json']),
      st('07', 'Metadata', 'meta', 'Per-surface hooks, captions, hashtags, and AI disclosure flags.', ['Generate per-platform copy', 'Validate tag & character limits'], 'XENO Inference', 0.2, ['metadata.json']),
      st('08', 'Publish', 'publish', 'Platform preflight and human-approved scheduling across Shorts, TikTok, and Reels.', ['Run preflight checks', 'Await human publish approval'], 'XENO Publish', 0.1, ['publish_receipt.json']),
    ],
    defaultGates: ['01', '06', '08'],
    publishStageCode: '08',
    optionalVideoCode: '04',
  },
  carousel: {
    id: 'carousel',
    name: 'Editorial Carousel',
    shortName: 'Carousel 4:5',
    aspect: '4:5',
    defaultMinutes: 0,
    minMinutes: 0,
    maxMinutes: 0,
    slides: 7,
    surfaces: ['igc', 'ttp', 'li'],
    synthetic: true,
    supportsOpening: false,
    supportsSkipVideo: false,
    requiresPersona: false,
    stages: [
      st('01', 'Hook selection', 'hooks', 'Generates and ranks thumb-stopping cover hooks against your channel hook bank.', ['Pull top channel hooks', 'Generate 6 cover candidates'], 'XENO Inference', 0.2, ['hooks.json']),
      st('02', 'Slide outline', 'script', '7-slide narrative arc: Hook → Tension → 3 Core Points → Proof → CTA.', ['Draft slide-by-slide copy', 'Check reading density'], 'XENO Inference', 0.3, ['outline.json']),
      st('03', 'Art direction', 'images', 'Consistent 4:5 background and visual plates matching your brand palette.', ['Generate 4:5 visual plates', 'Validate brand palette match'], 'XENO Compute', 0.9, ['plates/']),
      st('04', 'Compose slides', 'slides', 'Typesets all 7 slides with consistent typography, safe margins, and slide numbering.', ['Compose 7 slides at 1080×1350', 'Verify legibility'], 'XENO Compute', 0.3, ['slides_4x5/']),
      st('05', 'Caption & compliance', 'meta', 'Caption copy, CTA keyword, hashtag budget, and disclosure checks.', ['Draft caption & CTA', 'Check banned phrases & tags'], 'XENO Inference', 0.1, ['caption.json']),
      st('06', 'Publish', 'publish', 'Visual slide review, preflight checks, and human publish approval.', ['Run preflight checks', 'Await human publish approval'], 'XENO Publish', 0.1, ['publish_receipt.json']),
    ],
    defaultGates: ['05', '06'],
    publishStageCode: '06',
    optionalVideoCode: null,
  },
  explainer: {
    id: 'explainer',
    name: 'Explainer / Tutorial',
    shortName: 'Explainer 16:9',
    aspect: '16:9',
    defaultMinutes: 8,
    minMinutes: 4,
    maxMinutes: 25,
    surfaces: ['yt', 'li'],
    synthetic: false,
    supportsOpening: true,
    supportsSkipVideo: false,
    requiresPersona: false,
    stages: [
      st('01', 'Topic & outline', 'brief', 'Search-intent framing, prerequisite map, and chapter outline.', ['Analyze search intent', 'Build chapter outline'], 'XENO Inference', 0.6, ['outline.json']),
      st('02', 'Script & chapters', 'script', 'Step-by-step instructional narration with callout cues and chapter markers.', ['Draft instructional script', 'Verify technical accuracy'], 'XENO Inference', 1.1, ['script.md']),
      st('03', 'Voice', 'voice', 'Clear instructional narration with chapter timing boundaries.', ['Synthesize per-chapter audio', 'Align chapter timestamps'], 'XENO Voice', 1.5, ['audio/', 'chapters.json']),
      st('04', 'Slides & diagrams', 'images', 'Crisp 1920×1080 architectural diagrams, comparison tables, and keyframe slides.', ['Render diagrams & slides', 'Generate thumbnail'], 'XENO Compute', 1.4, ['slides/', 'thumbnail.png']),
      st('05', 'Assembly & captions', 'timeline', 'Combines slides, transitions, captions, and subtle audio bed.', ['Build 16:9 timeline', 'Generate SRT captions'], 'XENO Compute', 0.6, ['timeline.xmotion', 'captions.srt']),
      st('06', 'Render & QA', 'render', 'Final 1080p/1440p render with chapter-timestamp and audio loudness verification.', ['Render final MP4', 'Validate chapters & loudness'], 'XENO Compute', 1.2, ['tutorial_16x9.mp4', 'qa_report.json']),
      st('07', 'Publish', 'publish', 'SEO title, chaptered description, tags, preflight, and human publish approval.', ['Lock SEO metadata', 'Await human publish approval'], 'XENO Publish', 0.1, ['metadata.json']),
    ],
    defaultGates: ['01', '02', '07'],
    publishStageCode: '07',
    optionalVideoCode: null,
  },
  'persona-vlog': {
    id: 'persona-vlog',
    name: 'Persona Vlog',
    shortName: 'Persona 9:16',
    aspect: '9:16',
    defaultMinutes: 1.25,
    minMinutes: 0.5,
    maxMinutes: 2.5,
    surfaces: ['yts', 'igr', 'tt'],
    synthetic: true,
    supportsOpening: false,
    supportsSkipVideo: false,
    requiresPersona: true,
    stages: [
      st('01', 'Angle & brief', 'brief', 'First-person story premise aligned to your persona bio, niche, and series.', ['Check persona memory & series', 'Draft vlog premise'], 'XENO Inference', 0.4, ['brief.json']),
      st('02', 'First-person script', 'script', 'Spoken monologue tuned to the persona cadence, tone, and signoff.', ['Draft spoken script', 'Check persona voice rules'], 'XENO Inference', 0.5, ['script.md']),
      st('03', 'Persona voice', 'voice', 'Locked character voice track with breath and pacing alignment.', ['Synthesize persona voice', 'Align phonemes'], 'XENO Voice', 0.7, ['voice.wav']),
      st('04', 'Identity scenes', 'images', 'Generates scene plates locked to the persona 15-slot reference sheet and face anchor.', ['Load 15-ref face anchor', 'Generate locked scene shots'], 'XENO Compute', 1.8, ['scenes/']),
      st('05', 'Video & lip-sync', 'video', 'Animates talking-head shots with lip-sync and natural camera motion.', ['Generate talking-head clips', 'Run lip-sync pass'], 'XENO Compute', 2.4, ['clips/']),
      st('06', 'Assemble & QA', 'qa', 'Edits shots, burns captions, and checks face consistency across cuts.', ['Assemble vertical cut', 'Run identity & audio QA'], 'XENO Compute', 0.6, ['vlog_9x16.mp4', 'qa_report.json']),
      st('07', 'Publish', 'publish', 'AI disclosure check, platform preflight, and human publish approval.', ['Run preflight checks', 'Await human publish approval'], 'XENO Publish', 0.1, ['publish_receipt.json']),
    ],
    defaultGates: ['02', '07'],
    publishStageCode: '07',
    optionalVideoCode: null,
  },
};

export function slugify(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function hashtags(text) {
  return (String(text || '').match(/#[\p{L}\p{N}_]+/gu) || []);
}

export function fmtDur(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return m ? `${m}m${r ? ' ' + r + 's' : ''}` : `${r}s`;
}

export function bpStageIndex(blueprintId, code) {
  const bp = BLUEPRINTS[blueprintId];
  if (!bp || !code) return -1;
  return bp.stages.findIndex((s) => s.code === code);
}

export function bpPubIndex(blueprintId) {
  const bp = BLUEPRINTS[blueprintId];
  if (!bp) return -1;
  return bpStageIndex(blueprintId, bp.publishStageCode);
}

export function gateSetFor(blueprintId, mode) {
  const pub = bpPubIndex(blueprintId);
  if (mode === 'publish') return new Set(pub >= 0 ? [pub] : []);
  const bp = BLUEPRINTS[blueprintId];
  const set = new Set((bp?.defaultGates || []).map((c) => bpStageIndex(blueprintId, c)).filter((i) => i >= 0));
  if (pub >= 0) set.add(pub);
  return set;
}

export function estimateRunCredits(blueprintId, targetMinutes, langsCount, quality = 'studio', skipVideo = false) {
  const bp = BLUEPRINTS[blueprintId];
  if (!bp) return 0;
  const durRatio = bp.defaultMinutes > 0 ? Math.max(0.4, Number(targetMinutes || bp.defaultMinutes) / bp.defaultMinutes) : 1;
  const base = bp.stages.reduce((sum, s) => {
    if (skipVideo && s.code === bp.optionalVideoCode) return sum + s.creditsEst * 0.45;
    if (s.kind === 'loc') return sum + s.creditsEst * Math.max(0.5, (langsCount || 1) - 1);
    return sum + s.creditsEst;
  }, 0);
  const mult = QUALITY_MULTIPLIER[quality] || QUALITY_MULTIPLIER.studio;
  return +(base * durRatio * mult).toFixed(2);
}

export function destsForChannel(ch, blueprintId) {
  const bp = BLUEPRINTS[blueprintId];
  if (!bp) return [];
  const out = [];
  for (const a of (ch.accounts || [])) {
    const net = NETS[a.net];
    if (!net) continue;
    for (const s of net.surfaces) {
      if (bp.surfaces.includes(s)) out.push({ acctId: a.id, surf: s });
    }
  }
  return out;
}

export function defaultDestsForChannel(ch, blueprintId, langs) {
  return destsForChannel(ch, blueprintId).filter((d) => {
    const a = (ch.accounts || []).find((x) => x.id === d.acctId);
    return !!a && langs.includes(a.lang);
  });
}

export function nextSlotForChannel(ch, blueprintId, takenMs = []) {
  const cad = (ch.cadence || []).find((x) => x.blueprintId === blueprintId) || { days: [1, 3, 5], time: '18:00' };
  const [hh, mm] = String(cad.time || '18:00').split(':').map(Number);
  const now = new Date();
  for (let k = 0; k < 60; k++) {
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, hh || 18, mm || 0);
    if (t <= now) continue;
    if (!cad.days.includes(t.getDay())) continue;
    if (takenMs.some((x) => Math.abs(x - +t) < 3600e3)) continue;
    return t.toISOString();
  }
  return new Date(Date.now() + 864e5).toISOString();
}

/**
 * Authoritative server-side preflight checks for a publication variant.
 * Fail-closed: any `'block'` check prevents scheduling or publishing.
 */
export function preflightVariant(v, { run, channel, pubs }) {
  const S = SURF[v.surf];
  if (!S) return [{ id: 'surf', label: 'Surface', level: 'block', msg: 'Unknown surface: ' + String(v.surf || '') }];
  const bp = BLUEPRINTS[run.blueprintId];
  const a = (channel.accounts || []).find((x) => x.id === v.acctId);
  const h = a ? a.health : 'missing';
  const out = [];
  const P = (id, label, level, msg) => { out.push({ id, label, level, msg }); };

  P(
    'cred',
    'Account connected',
    h === 'ok' ? 'pass' : h === 'expiring' ? 'warn' : 'block',
    h === 'ok' && a ? `${a.handle || NETS[a.net]?.name || a.net} · ${ROUTES[a.route]?.name || a.route}` : `${(HEALTH[h] || ['not connected'])[0]} · connect in Channels`,
  );
  if (S.title) {
    const n = String(v.title || '').length;
    P('title', 'Title length', n === 0 || n > S.title ? 'block' : 'pass', `${n} / ${S.title}`);
  }
  const cl = String(v.caption || '').length;
  P('caption', 'Caption length', cl > S.cap ? 'block' : cl === 0 && !S.title ? 'warn' : 'pass', `${cl} / ${S.cap}`);

  const ht = hashtags(v.caption).length + (Array.isArray(v.tags) ? v.tags.length : 0);
  P('tags', 'Hashtags', ht > S.tags ? 'block' : 'pass', `${ht} / ${S.tags}`);

  if (bp?.synthetic && S.label) {
    P('ai', 'AI disclosure', v.aiLabel ? 'pass' : 'block', v.aiLabel ? `${S.label} on` : `${S.label} required for synthetic media`);
  }
  if (S.kids && channel.compliance?.madeForKids) {
    P('kids', 'Made for kids', v.madeForKids === channel.compliance.madeForKids ? 'pass' : 'block', v.madeForKids ? 'matches channel setting' : 'must be enabled for this channel');
  }
  if (run.sponsor) {
    P('ad', 'Paid promotion disclosure', v.paid || /#ad\b/i.test(String(v.caption || '')) ? 'pass' : 'block', v.paid ? 'paid partnership on' : 'add #ad or enable paid partnership');
  }
  const asp = bp?.aspect || '16:9';
  P(
    'aspect',
    `Aspect ${asp}`,
    S.aspect.includes(asp) ? 'pass' : asp === '16:9' && S.aspect.includes('9:16') ? 'block' : 'warn',
    S.aspect.includes(asp) ? `matches ${S.name}` : `needs ${S.aspect.join(' / ')} render`,
  );
  if (S.maxSec && Number(run.targetMinutes) > 0) {
    const sec = Math.round(Number(run.targetMinutes) * 60);
    P('dur', 'Duration', sec > S.maxSec ? 'block' : 'pass', `${fmtDur(sec)} / ${fmtDur(S.maxSec)}`);
  }
  if (S.slides && bp?.slides) {
    P('slides', 'Slides', bp.slides > S.slides ? 'block' : 'pass', `${bp.slides} / ${S.slides}`);
  }
  const dup = (pubs || []).find((p) => p.runId === run.id && p.acctId === v.acctId && p.surf === v.surf && p.id !== v.id && ['published', 'scheduled', 'publishing'].includes(p.state));
  P('dup', 'Duplicate guard', dup && !v.republish ? 'block' : 'pass', dup ? `already ${dup.state} here${v.republish ? ' · republish on' : ''}` : 'first post here');

  const banned = Array.isArray(channel.compliance?.banned) ? channel.compliance.banned : [];
  if (banned.length) {
    const combined = `${v.title || ''} ${v.caption || ''}`;
    const hits = banned.filter((w) => w && new RegExp(`\\b${String(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(combined));
    P('banned', 'Banned phrases', hits.length ? 'block' : 'pass', hits.length ? hits.join(', ') : 'none found');
  }
  if (v.when) {
    const t = +new Date(v.when);
    if (!Number.isFinite(t)) {
      P('past', 'Publish time', 'block', 'invalid publish timestamp');
    } else {
      const near = (pubs || []).find((p) => p.acctId === v.acctId && p.id !== v.id && p.state === 'scheduled' && Math.abs(+new Date(p.when) - t) < 2 * 3600e3);
      P('slot', 'Slot spacing', near ? 'warn' : 'pass', near ? 'another post on this account within 2 h' : 'clear');
      if (t < Date.now() - 60e3) {
        P('past', 'Publish time', v.now ? 'pass' : 'block', v.now ? 'publish immediately' : 'time is in the past');
      }
    }
  }
  return out;
}

export function countBlockers(checks) {
  return checks.filter((c) => c.level === 'block').length;
}
