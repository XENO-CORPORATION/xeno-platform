/**
 * Canvas Studio Nodes & Sovereign Local Storage unit tests — fast, deterministic, zero external deps.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { cleanContent, cleanTimeline, cleanScene3d, cleanAgent, cleanStyle } from '../services/canvases.js';
import { buildMediaToolPlan, ALLOWED_MEDIA_OPERATIONS } from '../services/canvasMediaTools.js';
import { collectUpstreamContext } from '../services/canvasAgentRun.js';
import { artifactStorage, fileStorage, setArtifactStorageForTests, setFileStorageForTests } from '../services/artifactStorage.js';

const FILE_A = crypto.randomUUID();
const FILE_B = crypto.randomUUID();
const GEN_1 = crypto.randomUUID();
const GEN_2 = crypto.randomUUID();

test('artifactStorage and fileStorage honor STORAGE_BACKEND=local even when R2 env vars exist', () => {
  setArtifactStorageForTests(null);
  setFileStorageForTests(null);
  const env = {
    STORAGE_BACKEND: 'local',
    ARTIFACTS_R2_BUCKET: 'xeno-artifacts',
    R2_ACCOUNT_ID: 'acct',
    R2_ACCESS_KEY_ID: 'ak',
    R2_SECRET_ACCESS_KEY: 'sk',
    ARTIFACTS_DIR: '/tmp/xeno-test-artifacts',
  };
  assert.equal(artifactStorage(env).kind, 'fs');
  assert.equal(fileStorage(env).kind, 'fs');
  setArtifactStorageForTests(null);
  setFileStorageForTests(null);
});

test('cleanContent accepts frame, timeline, director3d, and extended media studio nodes', () => {
  const doc = cleanContent({
    nodes: [
      { id: 'fr1', type: 'frame', label: 'Scene Frame 1', ratio: '16:9', x: 0, y: 0, width: 560, height: 360 },
      {
        id: 'm1', type: 'media', x: 640, y: 0, width: 420, height: 236,
        media: {
          kind: 'video', label: 'Shot 1', prompt: '@Clip1 @Clip2 smooth transition',
          model: 'omni_11_flash', ratio: '16:9', quality: '720p', resolution: '720p',
          refMode: 'omni', duration: 12, variants: 2,
          versions: [FILE_A], cur: 0, generation: GEN_1, generationIds: [GEN_1, GEN_2],
          unknownField: 'dropped',
        },
      },
      {
        id: 'tl1', type: 'timeline', x: 0, y: 420, width: 680, height: 240,
        timeline: {
          label: 'Master Edit', fps: 30, ratio: '16:9',
          clips: [{ id: 'c1', fileId: FILE_A, name: 'Clip 1', kind: 'video', duration: 6.5, trimIn: 0.5, trimOut: 5.5, speed: 1, muted: false, volume: 1 }],
          texts: [{ id: 't1', text: 'Act I', start: 0.5, duration: 2.5, x: 50, y: 80, size: 40, color: '#ffffff' }],
          music: [{ id: 'mu1', fileId: FILE_B, name: 'Score.mp3', start: 0, duration: 6, volume: 0.65, muted: false }],
        },
      },
      {
        id: 'd3d1', type: 'director3d', x: 740, y: 420, width: 440, height: 280,
        scene3d: {
          label: '3D Previz', fps: 30, duration: 5,
          background: { mode: 'studio', color: '#141416' },
          ground: { visible: true, snap: true, opacity: 0.9, height: 0 },
          keyLight: { visible: true, intensity: 3.2, color: '#ffffff', azimuth: 28, elevation: 45 },
          cameras: [{ id: 'cam1', name: 'Main Cam', position: [0, 1.8, 5], target: [0, 1, 0], fov: 50, keyframes: [{ time: 0, position: [0, 1.8, 5], target: [0, 1, 0], fov: 50 }, { time: 5, position: [2, 2.2, 4], target: [0, 1.1, 0], fov: 40 }] }],
          characters: [{ id: 'ch1', name: 'Hero', preset: 'bunkerguard', position: [0, 0, 0], rotation: [0, 0, 0], scale: 1, pose: 'hero', color: '#4b83f2', visible: true, keyframes: [] }],
          objects: [{ id: 'ob1', name: 'Pedestal', preset: 'cylinder', position: [2, 0.5, -1], rotation: [0, 0, 0], scale: [1, 1, 1], color: '#9ca3af', visible: true }],
          lastSnapshotFileId: FILE_A,
          lastVideoFileId: FILE_B,
        },
      },
    ],
    edges: [
      { id: 'e1', fromNode: 'fr1', toNode: 'm1', toEnd: 'arrow' },
      { id: 'e2', fromNode: 'd3d1', toNode: 'm1', toEnd: 'arrow' },
      { id: 'e3', fromNode: 'm1', toNode: 'tl1', toEnd: 'arrow' },
    ],
  });

  assert.equal(doc.nodes.length, 4);
  assert.equal(doc.edges.length, 3);
  const m = doc.nodes.find((n) => n.id === 'm1').media;
  assert.equal(m.refMode, 'omni');
  assert.equal(m.duration, 12);
  assert.equal(m.variants, 2);
  assert.equal(m.generationIds.length, 2);
  assert.equal('unknownField' in m, false);

  const tl = doc.nodes.find((n) => n.id === 'tl1').timeline;
  assert.equal(tl.clips.length, 1);
  assert.equal(tl.clips[0].fileId, FILE_A.toLowerCase());
  assert.equal(tl.texts[0].text, 'Act I');
  assert.equal(tl.music[0].fileId, FILE_B.toLowerCase());

  const d3 = doc.nodes.find((n) => n.id === 'd3d1').scene3d;
  assert.equal(d3.cameras[0].keyframes.length, 2);
  assert.equal(d3.characters[0].preset, 'bunkerguard');
  assert.equal(d3.lastSnapshotFileId, FILE_A.toLowerCase());
});

test('cleanTimeline and cleanScene3d reject non-UUID file references and invalid media kinds', () => {
  assert.throws(() => cleanTimeline({ clips: [{ fileId: 'not-a-uuid' }] }), /valid file id/);
  assert.throws(() => cleanScene3d({ lastSnapshotFileId: '../etc/passwd' }), /Invalid 3D snapshot/);
  assert.throws(() => cleanContent({ nodes: [{ id: 'm1', type: 'media', x: 0, y: 0, width: 200, height: 200, media: { kind: 'executable', versions: [] } }], edges: [] }), /Invalid media item/);
});

test('cleanAgent, media.kind=audio, buildMediaToolPlan, and collectUpstreamContext work cleanly', () => {
  const doc = cleanContent({
    nodes: [
      { id: 'fr1', type: 'frame', label: 'Brief', x: 0, y: 0, width: 400, height: 300 },
      { id: 'n1', type: 'text', text: 'Hero BunkerGuard walking through rain', x: 20, y: 20, width: 300, height: 120 },
      { id: 'au1', type: 'media', x: 0, y: 340, width: 320, height: 110, media: { kind: 'audio', label: 'Score', versions: [FILE_B], cur: 0 } },
      { id: 'ag1', type: 'agent', x: 460, y: 0, width: 380, height: 260, agent: { label: 'Storyboarder', mode: 'storyboard', model: 'deepseek-v4.1-flash', prompt: 'Write 3 shots', output: '1. Wide establishing', unknownProp: true } },
    ],
    edges: [{ id: 'e1', fromNode: 'fr1', toNode: 'ag1', toEnd: 'arrow' }],
  });
  assert.equal(doc.nodes.length, 4);
  const ag = doc.nodes.find((n) => n.id === 'ag1').agent;
  assert.equal(ag.mode, 'storyboard');
  assert.equal('unknownProp' in ag, false);
  assert.equal(cleanAgent({ mode: 'invalid' }).mode, 'markdown');

  const ctx = collectUpstreamContext({ content: doc, records: {} }, 'ag1');
  assert.equal(ctx.length, 1);
  assert.match(ctx[0], /Hero BunkerGuard walking through rain/);

  assert.equal(ALLOWED_MEDIA_OPERATIONS.has('bg-remove-wand'), true);
  assert.equal(ALLOWED_MEDIA_OPERATIONS.has('vectorize-svg'), true);
  const plan = buildMediaToolPlan('image-filter', { brightness: -4, contrast: 20, sharpen: 1.4, grayscale: true, format: 'webp' }, '/tmp/in.png', '/tmp/work');
  assert.equal(plan.mime, 'image/webp');
  assert.ok(plan.args.includes('--brightness=-4'));
  assert.ok(plan.args.includes('--sharpen=1'));
  assert.ok(plan.args.includes('--grayscale'));
  assert.throws(() => buildMediaToolPlan('rm -rf /', {}, '/tmp/in.png', '/tmp/work'), /Unsupported media tool/);
});

test('cleanStyle and cleanContent preserve valid node appearance settings and strip invalid keys', () => {
  const doc = cleanContent({
    nodes: [
      {
        id: 'note1', type: 'text', text: 'Architecture note', x: 0, y: 0, width: 280, height: 160,
        color: '5',
        style: { fill: 'tinted', border: 'dashed', fontSize: 'lg', align: 'center', evil: 'drop-me' },
      },
      {
        id: 'note2', type: 'text', text: 'Default card', x: 320, y: 0, width: 280, height: 160,
        style: { fill: 'neon-slop', border: 'double', fontSize: 'huge', align: 'justify' },
      },
      {
        id: 'fr1', type: 'frame', label: 'Hero Frame', x: 0, y: 220, width: 480, height: 300,
        color: '#4a7ec2',
        style: { fill: 'card', border: 'solid' },
      },
    ],
    edges: [],
  });
  const n1 = doc.nodes.find((n) => n.id === 'note1');
  assert.equal(n1.color, '5');
  assert.deepEqual(n1.style, { fill: 'tinted', border: 'dashed', fontSize: 'lg', align: 'center' });
  const n2 = doc.nodes.find((n) => n.id === 'note2');
  assert.equal('style' in n2, false);
  const fr1 = doc.nodes.find((n) => n.id === 'fr1');
  assert.equal(fr1.color, '#4a7ec2');
  assert.deepEqual(fr1.style, { fill: 'card', border: 'solid' });
  assert.equal(cleanStyle(null), undefined);
  assert.equal(cleanStyle(['not', 'an', 'object']), undefined);
});
