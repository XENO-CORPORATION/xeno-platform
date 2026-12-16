#!/usr/bin/env node
/**
 * Build the self-contained Three.js bundle for XENO Canvas's 3D Director Console.
 * Uses the already-declared `three` package from package.json (MIT) so zero external CDNs
 * and zero extra runtime dependencies are introduced. Lazy-loaded on demand when a user
 * opens a 3D Director Console node.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'prototypes', 'xeno-workspace', 'vendor');
fs.mkdirSync(outDir, { recursive: true });

const entrySource = `
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
window.XENO_THREE = { THREE, OrbitControls, TransformControls, GLTFLoader };
`;

const outFile = path.join(outDir, 'three-director.js');
buildSync({
  stdin: { contents: entrySource, resolveDir: root, loader: 'js' },
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2022'],
  outfile: outFile,
  legalComments: 'none',
});

const licenseSrc = path.join(root, 'node_modules', 'three', 'LICENSE');
if (fs.existsSync(licenseSrc)) {
  fs.copyFileSync(licenseSrc, path.join(outDir, 'three-director.LICENSE.txt'));
}

const sizeKb = (fs.statSync(outFile).size / 1024).toFixed(1);
console.log(`Built ${path.relative(root, outFile)} (${sizeKb} KB)`);
