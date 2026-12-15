#!/usr/bin/env node
// Standalone Workspace packaging CLI used by Dockerfile.frontend's workspace-builder stage so
// edits under prototypes/xeno-workspace/ rebuild in ~1s without invalidating the React/Vite cache.
import path from 'node:path';
import { buildWorkspace } from './vite-workspace.mjs';

const rootDir = path.resolve(process.argv[2] || '.');
const destDir = path.resolve(process.argv[3] || path.join(rootDir, 'dist', 'workspace'));
buildWorkspace(rootDir, destDir);
