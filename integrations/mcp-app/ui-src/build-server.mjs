import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const outFile = path.join(root, 'dist', 'server.mjs');

fs.mkdirSync(path.dirname(outFile), { recursive: true });

await esbuild.build({
  entryPoints: [path.join(root, 'server', 'index.mjs')],
  outfile: outFile,
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: ['node20'],
  banner: {
    js: "import { createRequire as __xenoCreateRequire } from 'node:module'; const require = __xenoCreateRequire(import.meta.url);",
  },
});

console.log(`Built self-contained server bundle ${outFile} (${fs.statSync(outFile).size} bytes)`);
