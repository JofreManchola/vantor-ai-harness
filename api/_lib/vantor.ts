/**
 * vantor.ts — server-side Vantor Hub access for Mirador's api/ functions.
 *
 * Rules (docs/vantor-endpoints.md, ADR-0002):
 *  - host is api.maxar.com; auth is the `maxar-api-key` header.
 *  - every function falls back to recorded fixtures when the key or the
 *    network is unavailable — the demo must never die on stage.
 *  - the key never leaves the server: responses carry PNG/JSON only.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromArrayBuffer, fromUrl, type GeoTIFFImage } from 'geotiff';
import { PNG } from 'pngjs';

// MIRADOR_FORCE_FIXTURES=1 simulates a dead network/key on purpose — used to
// demo the fallback path live on stage.
export const hasVantorKey = () =>
  Boolean(process.env.VANTOR_API_KEY) && process.env.MIRADOR_FORCE_FIXTURES !== '1';
const authHeaders = () => ({ 'maxar-api-key': process.env.VANTOR_API_KEY as string });

export const API = 'https://api.maxar.com';

// Fixtures live at the repo root; vercel.json includeFiles ships them into
// each function bundle where cwd is the task root. cwd differs between vitest
// (api/), the dev server and Vercel, so probe a few candidate locations.
const FIXTURE_DIR = [
  join(process.cwd(), 'fixtures', 'vantor'),           // Vercel + repo-root runs
  join(process.cwd(), '..', 'fixtures', 'vantor'),     // vitest from api/
  join(process.cwd(), '..', '..', 'fixtures', 'vantor'),
].find(existsSync) ?? join(process.cwd(), 'fixtures', 'vantor');

export function fixtureText(name: string): string {
  return readFileSync(join(FIXTURE_DIR, name), 'utf8');
}
export function fixtureJson<T>(name: string): T {
  return JSON.parse(fixtureText(name)) as T;
}
export function fixtureBytes(name: string): Uint8Array {
  return readFileSync(join(FIXTURE_DIR, name));
}

// ---------------------------------------------------------------- Discovery

export interface SearchParams {
  bbox: string;          // "minLon,minLat,maxLon,maxLat" (EPSG:4326)
  from: string;          // ISO date
  to: string;            // ISO date
  maxCloudCover?: number; // 0-100, applied to area:cloud_cover_percentage when present
  limit?: number;
}

export interface CatalogItem {
  id: string;
  collection: string;
  datetime: string;
  platform: string;
  gsd: number;
  cloudCover: number | null;
  areaCloudCover: number | null;
  offNadir: number | null;
  bbox: number[];
  geometry: GeoJSON.Geometry;
  browseAsset?: string;
  properties: Record<string, unknown>;
}

export interface CatalogResult {
  type: 'FeatureCollection';
  source: 'live' | 'fixture';
  features: { type: 'Feature'; geometry: GeoJSON.Geometry; properties: CatalogItem }[];
}

export async function searchCatalog(p: SearchParams): Promise<CatalogResult> {
  if (hasVantorKey()) {
    try {
      const u = new URL(`${API}/discovery/v1/catalogs/imagery/search`);
      u.searchParams.set('bbox', p.bbox);
      u.searchParams.set('datetime', `${p.from}/${p.to}`);
      u.searchParams.set('limit', String(p.limit ?? 10));
      u.searchParams.set('area-based-calc', 'true');
      const r = await fetch(u, { headers: authHeaders(), signal: AbortSignal.timeout(20_000) });
      if (r.ok) return normalizeStac(await r.json(), p.maxCloudCover, 'live');
    } catch { /* fall through to fixture */ }
  }
  return normalizeStac(fixtureJson('discovery-search-aoi.json'), p.maxCloudCover, 'fixture');
}

// Raw STAC payloads are `any` here on purpose: the shape varies by collection
// and gets normalised into CatalogItem immediately below.
function normalizeStac(fc: any, maxCloud: number | undefined, source: 'live' | 'fixture'): CatalogResult {
  const features = (fc.features ?? [])
    .map((f: any) => ({
      type: 'Feature' as const,
      geometry: f.geometry,
      properties: {
        id: f.id,
        collection: f.collection,
        datetime: f.properties?.datetime ?? '',
        platform: f.properties?.platform ?? 'desconocido',
        gsd: f.properties?.gsd ?? null,
        cloudCover: f.properties?.['eo:cloud_cover'] ?? null,
        areaCloudCover: f.properties?.['area:cloud_cover_percentage'] ?? null,
        offNadir: f.properties?.['view:off_nadir'] ?? f.properties?.['area:avg_off_nadir_angle'] ?? null,
        bbox: f.bbox ?? [],
        browseAsset: f.assets?.browse?.href,
        properties: {},
      } as CatalogItem,
    }))
    .filter((f: any) => maxCloud == null
      || (f.properties.areaCloudCover ?? f.properties.cloudCover ?? 0) <= maxCloud);
  return { type: 'FeatureCollection', source, features };
}

// --------------------------------------------------- virtual GeoTIFF → PNG

/**
 * Read a "virtual GeoTIFF" (IPE requires HTTP Range requests) with real
 * range-driven reads: pick the smallest adequate overview and stream only its
 * tiles. Returns PNG + EPSG:4326 bounds.
 */
export async function geotiffUrlToPng(url: string, targetPx = 1400): Promise<{ png: Buffer; bounds: number[] }> {
  const tiff = await fromUrl(url, { headers: authHeaders(), allowFullFile: false });
  const count = await tiff.getImageCount();
  // Only the base image carries the affine transform — overviews don't.
  const bounds = (await tiff.getImage(0)).getBoundingBox();
  let image: GeoTIFFImage | null = null;
  for (let i = 0; i < count; i++) {
    const img = await tiff.getImage(i);
    if (!image || Math.abs(Math.max(img.getWidth(), img.getHeight()) - targetPx)
        < Math.abs(Math.max(image.getWidth(), image.getHeight()) - targetPx)) {
      image = img;
    }
  }
  if (!image) throw new Error('virtual GeoTIFF has no images');
  const width = image.getWidth(), height = image.getHeight();
  const raster = await image.readRasters({ interleave: true }) as Uint8Array | Uint16Array;
  return { png: rasterToPng(raster, width, height), bounds };
}

function rasterToPng(raster: Uint8Array | Uint16Array, width: number, height: number): Buffer {
  const samples = raster.length / (width * height);
  const out = new PNG({ width, height });
  const data = out.data;
  const is16 = raster.BYTES_PER_ELEMENT === 2;
  for (let i = 0, j = 0; i < width * height; i++, j += 4) {
    if (samples >= 3) {
      data[j] = byte(raster[i * samples], is16);
      data[j + 1] = byte(raster[i * samples + 1], is16);
      data[j + 2] = byte(raster[i * samples + 2], is16);
    } else {
      const g = byte(raster[i * samples], is16);
      data[j] = data[j + 1] = data[j + 2] = g;
    }
    data[j + 3] = samples === 4 ? byte(raster[i * samples + 3], is16) : 255;
  }
  return PNG.sync.write(out);
}

export async function tiffBytesToPng(bytes: Uint8Array): Promise<{ png: Buffer; bounds: number[] }> {
  const tiff = await fromArrayBuffer(bytes.slice().buffer);
  const image: GeoTIFFImage = await tiff.getImage();
  const bounds = image.getBoundingBox();

  // Cap output at ~1400px on the long edge — enough for a demo overlay.
  const scale = Math.min(1, 1400 / Math.max(image.getWidth(), image.getHeight()));
  const width = Math.max(1, Math.round(image.getWidth() * scale));
  const height = Math.max(1, Math.round(image.getHeight() * scale));

  const raster = await image.readRasters({ width, height, interleave: true }) as Uint8Array | Uint16Array;
  return { png: rasterToPng(raster, width, height), bounds };
}

const byte = (v: number, is16: boolean) => (is16 ? Math.min(255, v >> 8) : Math.min(255, v));
