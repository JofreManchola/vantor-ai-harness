#!/usr/bin/env node
/**
 * validate-vantor.mjs — repeatable smoke test for the Vantor Hub endpoints
 * Mirador depends on. Reads .env, never prints secret values.
 *
 * Usage:
 *   node scripts/validate-vantor.mjs            # check live endpoints
 *   node scripts/validate-vantor.mjs --fixtures # also verify fixture files exist
 *
 * Exit code is non-zero if any check fails, so it can gate commits/deploys.
 * Confirmed against the live API on 2026-09-10. See docs/vantor-endpoints.md.
 */
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// --- minimal .env loader (no dependency) ------------------------------------
function loadEnv() {
  try {
    for (const line of readFileSync(resolve(root, '.env'), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch { /* .env is optional */ }
}
loadEnv();

const KEY = process.env.VANTOR_API_KEY;
const AUTH = KEY ? { 'maxar-api-key': KEY } : {};

// Demo AOI is not fixed. Default: Cartagena de Indias. Override with
// VANTOR_DEMO_BBOX="minLon,minLat,maxLon,maxLat" and matching WMTS tile via
// VANTOR_DEMO_TILE="z/col/row".
const AOI_4326 = process.env.VANTOR_DEMO_BBOX || '-75.60,10.37,-75.50,10.47';
const [TILE_Z, TILE_COL, TILE_ROW] = (process.env.VANTOR_DEMO_TILE || '10/297/482').split('/');

const checks = [
  {
    name: `Discovery: imagery STAC search (AOI ${AOI_4326})`,
    url: `https://api.maxar.com/discovery/v1/catalogs/imagery/search?bbox=${AOI_4326}&datetime=2023-01-01/2026-12-31&limit=1&area-based-calc=true`,
    expect: { status: 200, type: 'application/json' },
    verify: async (r) => (await r.json()).features?.length > 0,
  },
  {
    name: 'Basemaps: WMTS tile, Maxar:VividStandard 30cm',
    url: `https://api.maxar.com/basemaps/v1/ogc/gwc/service/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=Maxar%3AVividStandard&STYLE=&TILEMATRIXSET=EPSG%3A3857&TILEMATRIX=EPSG%3A3857%3A${TILE_Z}&TILEROW=${TILE_ROW}&TILECOL=${TILE_COL}&FORMAT=image%2Fjpeg`,
    expect: { status: 200, type: 'image/jpeg' },
  },
  {
    name: 'Raster Analytics (IPE): virtual GeoTIFF honours Range requests',
    url: 'https://api.maxar.com/analytics/v1/raster/browse/geotiff?function=browse&p=collect_identifier=%22B0400011009A9110%22',
    headers: { Range: 'bytes=0-1023' },
    expect: { status: 206, type: 'image/tiff' },
  },
  {
    name: 'Vector Analytics: change-detection WFS GetFeature (SAR 2024, Colombia)',
    // NOTE: bbox must be in the layer native SRS (EPSG:3857), not lon/lat.
    url: 'https://api.maxar.com/analytics/v1/vector/change-detection/Maxar/ows?service=WFS&version=1.1.0&request=GetFeature&typeName=Maxar%3Alayer_pcm_sar_2024&outputFormat=application%2Fjson&bbox=-8800000,-100000,-7350000,1400000,EPSG%3A3857&maxFeatures=1', // Colombia-wide
    expect: { status: 200, type: 'application/json' },
    verify: async (r) => (await r.json()).features?.length > 0,
  },
];

const FIXTURES = [
  'fixtures/vantor/discovery-search-aoi.json',
  'fixtures/vantor/basemap-vividstandard-z10-tile.jpeg',
  'fixtures/vantor/browse-B0400011009A9110.tif',
  'fixtures/vantor/preview-cartagena.png',
  'fixtures/vantor/raster-falsocolor-cartagena.png',
  'fixtures/vantor/cm-sar-2024-wms-empty.png',
];

let failed = 0;

if (!KEY) {
  console.log('VANTOR_API_KEY not set — live checks skipped (fixture fallback mode).');
} else {
  for (const c of checks) {
    try {
      const r = await fetch(c.url, { headers: { ...AUTH, ...(c.headers || {}) }, signal: AbortSignal.timeout(30_000) });
      const type = r.headers.get('content-type') || '';
      let ok = r.status === c.expect.status && type.includes(c.expect.type);
      if (ok && c.verify) ok = await c.verify(r.clone());
      console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}  [${r.status} ${type.split(';')[0]}]`);
      if (!ok) failed++;
    } catch (e) {
      console.log(`FAIL  ${c.name}  [${e.message}]`);
      failed++;
    }
  }
}

if (process.argv.includes('--fixtures')) {
  for (const f of FIXTURES) {
    const ok = existsSync(resolve(root, f));
    console.log(`${ok ? 'PASS' : 'FAIL'}  fixture present: ${f}`);
    if (!ok) failed++;
  }
}

console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed');
process.exit(failed ? 1 : 0);
