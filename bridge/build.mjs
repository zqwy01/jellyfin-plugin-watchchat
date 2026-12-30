#!/usr/bin/env node
/**
 * Bundles bridge/src/page.ts (official self-hosted-chat Engine + bot controller)
 * into bridge/dist/page.bundle.js (browser IIFE).
 *
 * Set SHC_SRC_DIR to the self-hosted-chat checkout (default: ~/Desktop/self-hosted-chat
 * or SHC_SRC env). Commit `2d2c5d2` (v1.18.0) is the tested engine version.
 */
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const candidates = [
  process.env.SHC_SRC_DIR,
  process.env.SHC_SRC,
  path.join(os.homedir(), 'Desktop/self-hosted-chat'),
  '/tmp/opencode/shc-src',
].filter(Boolean);

const shcDir = candidates.find((p) => fs.existsSync(path.join(p, 'web-ui/src/engine/index.ts')));
if (!shcDir) {
  console.error('self-hosted-chat source not found. Set SHC_SRC_DIR to a checkout of zqwy01/self-hosted-chat.');
  process.exit(1);
}

const engineEntry = path.join(shcDir, 'web-ui/src/engine/index.ts');
const outDir = path.join(here, 'dist');
fs.mkdirSync(outDir, { recursive: true });

const result = await esbuild.build({
  entryPoints: [path.join(here, 'src/page.ts')],
  bundle: true,
  outfile: path.join(outDir, 'page.bundle.js'),
  format: 'iife',
  platform: 'browser',
  target: ['chrome120'],
  splitting: false,
  sourcemap: false,
  minify: true,
  legalComments: 'none',
  alias: {
    '@shc-engine': engineEntry,
  },
  nodePaths: [path.join(here, 'node_modules')],
  logLevel: 'info',
  metafile: true,
});

// Guard: never bundle test-only helpers or Node builtins into browser page.
const inputs = Object.keys(result.metafile.inputs);
const bad = inputs.filter((f) => f.includes('.test.') || f.includes('node_modules/ws/') || f.startsWith('node:'));
if (bad.length) {
  console.error('Unexpected inputs in browser bundle:', bad);
  process.exit(1);
}
console.log(`Bundled from ${shcDir}: ${inputs.length} modules -> dist/page.bundle.js`);
