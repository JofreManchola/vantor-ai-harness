#!/usr/bin/env node
/**
 * assemble-dist.mjs — builds the static deploy root:
 *   dist/index.html   landing (from public/)
 *   dist/app/         Mirador build (apps/web/dist)
 *   dist/slides/      slide deck build (apps/slides/dist, when it exists)
 * Vercel serves dist/ as the static root and api/ as functions.
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
cpSync(resolve(root, 'public'), dist, { recursive: true });

for (const app of ['web', 'slides']) {
  const built = resolve(root, 'apps', app, 'dist');
  const target = app === 'web' ? 'app' : 'slides';
  if (existsSync(built)) cpSync(built, resolve(dist, target), { recursive: true });
}
console.log('dist/ assembled');
