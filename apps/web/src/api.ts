/** Client for Mirador's server-side api/ functions. */

export interface Health {
  ok: boolean;
  vantor: boolean;
  llm: boolean;
  mode: 'live' | 'fixtures';
}

export interface QueryParams {
  place: string;
  bbox: string;
  from: string;
  to: string;
  maxCloudCover: number;
  source: 'llm' | 'parser';
}

export interface CatalogItemProps {
  id: string;
  collection: string;
  datetime: string;
  platform: string;
  gsd: number | null;
  cloudCover: number | null;
  areaCloudCover: number | null;
  offNadir: number | null;
  bbox: number[];
  browseAsset?: string;
}

export interface CatalogResult {
  type: 'FeatureCollection';
  source: 'live' | 'fixture';
  features: { type: 'Feature'; geometry: GeoJSON.Geometry; properties: CatalogItemProps }[];
}

export interface IpeRecipe {
  bands?: string;
  acomp?: boolean;
  hd?: boolean;
  dra?: boolean;
  note: string;
  source: 'llm' | 'parser';
}

export const getHealth = () =>
  fetch('/api/health').then(r => r.json()) as Promise<Health>;

export const nl2query = (text: string) =>
  fetch(`/api/nl2query?text=${encodeURIComponent(text)}`).then(r => r.json()) as Promise<QueryParams>;

export const searchCatalog = (q: QueryParams) =>
  fetch(`/api/catalog/search?bbox=${encodeURIComponent(q.bbox)}&from=${encodeURIComponent(q.from)}&to=${encodeURIComponent(q.to)}&cloud=${q.maxCloudCover}&limit=8`)
    .then(r => r.json()) as Promise<CatalogResult>;

/** Returns object URL + geo bounds + recipe headers for a PNG-producing endpoint. */
export async function fetchOverlay(url: string): Promise<{ url: string; bounds: [number, number, number, number]; recipe: IpeRecipe | null; source: string }> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`overlay ${r.status}`);
  const blob = await r.blob();
  const b = (r.headers.get('x-geo-bounds') ?? '').split(',').map(Number);
  const rawRecipe = r.headers.get('x-ipe-recipe');
  return {
    url: URL.createObjectURL(blob),
    bounds: (b.length === 4 && b.every(Number.isFinite) ? b : [-180, -85, 180, 85]) as [number, number, number, number],
    recipe: rawRecipe ? JSON.parse(decodeURIComponent(rawRecipe)) : null,
    source: r.headers.get('x-source') ?? 'live',
  };
}

export const fetchPreview = (item: string) => fetchOverlay(`/api/preview?item=${encodeURIComponent(item)}`);
export const fetchCompose = (item: string, intent: string) =>
  fetchOverlay(`/api/raster?item=${encodeURIComponent(item)}&intent=${encodeURIComponent(intent)}`);
