#!/usr/bin/env node
/**
 * dev-api.mjs — local stand-in for Vercel's /api runtime on port 8787.
 * Imports the Web-standard handlers from api/*.ts directly (Node ≥22 strips
 * types), so local dev needs no vercel CLI and no build step.
 */
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

try {
  for (const line of readFileSync(resolve(root, '.env'), 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch { /* .env optional — fixture mode */ }

const server = createServer(async (req, res) => {
  try {
    const name = new URL(req.url, 'http://localhost').pathname.replace(/^\/api\//, '');
    if (!/^[a-z][a-z0-9/-]*$/.test(name)) { res.writeHead(404).end(); return; }
    const mod = await import(pathToFileURL(resolve(root, 'api', `${name}.ts`)).href);
    const handler = mod.GET || mod.default;
    if (!handler) { res.writeHead(404).end('no handler'); return; }
    const response = await handler(new Request(new URL(req.url, 'http://localhost:8787'), {
      method: req.method,
      headers: req.headers,
    }));
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    res.writeHead(500, { 'content-type': 'text/plain' }).end('internal error');
  }
});

server.listen(8787, () => console.log(`api dev server → http://localhost:8787/api/* (vantor key: ${Boolean(process.env.VANTOR_API_KEY)})`));
