/**
 * llm.ts — the LlmPort. Any OpenAI-compatible provider via env vars
 * (LLM_API_KEY, LLM_BASE_URL, LLM_MODEL — default Groq). Every function has a
 * deterministic fallback so the demo survives a dead provider or rate limit.
 */
import { API } from './vantor.js';

export const hasLlm = () =>
  Boolean(process.env.LLM_API_KEY && process.env.LLM_BASE_URL && process.env.LLM_MODEL)
  && process.env.MIRADOR_FORCE_FIXTURES !== '1';

async function chatJSON(system: string, user: string): Promise<Record<string, unknown> | null> {
  if (!hasLlm()) return null;
  try {
    const r = await fetch(`${process.env.LLM_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${process.env.LLM_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.LLM_MODEL,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
        response_format: { type: 'json_object' },
        temperature: 0,
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!r.ok) return null;
    const j = await r.json();
    return JSON.parse(j.choices?.[0]?.message?.content ?? 'null');
  } catch {
    return null;
  }
}

// ------------------------------------------------------------- NL → query

export interface QueryParams {
  place: string;
  bbox: string; // minLon,minLat,maxLon,maxLat
  from: string;
  to: string;
  maxCloudCover: number;
  source: 'llm' | 'parser';
}

const PLACES: Record<string, { place: string; bbox: string }> = {
  cartagena: { place: 'Cartagena', bbox: '-75.62,10.33,-75.45,10.50' },
  bogota: { place: 'Bogotá', bbox: '-74.25,4.45,-73.95,4.85' },
  bogotá: { place: 'Bogotá', bbox: '-74.25,4.45,-73.95,4.85' },
  medellin: { place: 'Medellín', bbox: '-75.70,6.10,-75.45,6.40' },
  medellín: { place: 'Medellín', bbox: '-75.70,6.10,-75.45,6.40' },
  cali: { place: 'Cali', bbox: '-76.65,3.25,-76.40,3.55' },
  roldanillo: { place: 'Roldanillo', bbox: '-76.20,4.36,-76.10,4.46' },
  barranquilla: { place: 'Barranquilla', bbox: '-74.90,10.85,-74.70,11.10' },
};

function deterministicParse(text: string): QueryParams {
  const t = text.toLowerCase();
  const place = Object.keys(PLACES).find(k => t.includes(k));
  const { place: name, bbox } = place ? PLACES[place] : PLACES.cartagena;

  const year = t.match(/\b(20\d\d)\b/)?.[1];
  const now = new Date();
  const from = year ? `${year}-01-01` : new Date(now.getTime() - 365 * 864e5).toISOString().slice(0, 10);
  const to = year ? `${year}-12-31` : now.toISOString().slice(0, 10);

  const maxCloudCover = /sin nubes|despejad/.test(t) ? 5
    : /pocas nubes|nubosidad baja/.test(t) ? 20
    : /nubes/.test(t) ? 50 : 50;

  return { place: name, bbox, from, to, maxCloudCover, source: 'parser' };
}

// Generous Colombia bounds used to detect a lat,lon-ordered bbox: if the
// model's bbox misses Colombia entirely but the swapped version fits, the
// coordinate order was flipped.
const COLOMBIA = [-80, -5, -66, 14];

function normBBox(v: unknown): string | null {
  let n = (Array.isArray(v) ? v : String(v ?? '').split(',')).map(Number);
  const valid = (b: number[]) =>
    b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3]
    && Math.abs(b[0]) <= 180 && Math.abs(b[2]) <= 180 && Math.abs(b[1]) <= 90 && Math.abs(b[3]) <= 90;
  const inColombia = (b: number[]) =>
    b[0] < COLOMBIA[2] && b[2] > COLOMBIA[0] && b[1] < COLOMBIA[3] && b[3] > COLOMBIA[1];
  if (!valid(n)) return null;
  if (!inColombia(n)) {
    const s = [n[1], n[0], n[3], n[2]];
    if (valid(s) && inColombia(s)) n = s;
  }
  return n.join(',');
}

export async function parseQuery(text: string): Promise<QueryParams> {
  const fallback = deterministicParse(text);
  const j = await chatJSON(
    'Translate a Spanish geospatial imagery request into JSON. Known places with bbox (minLon,minLat,maxLon,maxLat): ' +
    Object.entries(PLACES).map(([k, v]) => `${v.place}=${v.bbox}`).join('; ') +
    '. Reply ONLY JSON: {"place":string,"bbox":"minLon,minLat,maxLon,maxLat","from":"YYYY-MM-DD","to":"YYYY-MM-DD","maxCloudCover":number}. ' +
    'For any other place in Colombia estimate a tight bbox around it (about 0.1-0.3 degrees per side) from your own knowledge. ' +
    'Only use -79.5,-4.5,-66.5,13.5 (all of Colombia) when the place cannot be identified at all. "recientes" means the last 12 months.',
    text,
  );
  const bbox = normBBox(j?.bbox);
  if (bbox) {
    const cc = Number(j?.maxCloudCover);
    return {
      place: String(j?.place ?? fallback.place),
      bbox,
      from: String(j?.from ?? fallback.from),
      to: String(j?.to ?? fallback.to),
      // 0% cloud over a whole AOI is essentially empty-result bait; clamp.
      maxCloudCover: Number.isFinite(cc) ? Math.min(100, Math.max(5, cc)) : fallback.maxCloudCover,
      source: 'llm',
    };
  }
  return fallback;
}

// ------------------------------------------------------ intent → IPE recipe

export interface IpeRecipe {
  bands?: string;
  acomp?: boolean;
  hd?: boolean;
  dra?: boolean;
  note: string;
  source: 'llm' | 'parser';
}

export const BAND_WHITELIST = /^(red|green|blue|pan|coastal|yellow|rededge|nir1|nir2)(,(red|green|blue|pan|coastal|yellow|rededge|nir1|nir2))*$/;

// Collect ids are interpolated into quoted IPE params — restrict to the real
// shape so nothing can break out of the quotes and inject extra p= params.
const SAFE_COLLECT_ID = /^[A-Za-z0-9_-]+$/;
export const assertCollectId = (id: string) => {
  if (!SAFE_COLLECT_ID.test(id)) throw new Error('invalid collect identifier');
};

function deterministicRecipe(text: string): IpeRecipe {
  const t = text.toLowerCase();
  if (/neblina|niebla|haze|nube/.test(t))
    return { acomp: true, dra: true, note: 'compensación atmosférica (acomp) + ajuste de rango (dra)', source: 'parser' };
  if (/vegetaci|falso color|infrarroj|nir/.test(t))
    return { bands: 'nir1,red,green', dra: true, note: 'falso color infrarrojo (nir1,red,green): la vegetación se ve roja', source: 'parser' };
  if (/detalle|nitid|sharp|hd|resoluci/.test(t))
    return { hd: true, acomp: true, dra: true, note: 'procesamiento HD + corrección atmosférica', source: 'parser' };
  return { acomp: true, dra: true, note: 'corrección atmosférica + ajuste de rango (composición por defecto)', source: 'parser' };
}

export async function ipeRecipe(text: string): Promise<IpeRecipe> {
  const fallback = deterministicRecipe(text);
  const j = await chatJSON(
    'Translate a Spanish image-processing intent into Vantor IPE parameters for the ortho function of script ortho-with-overviews. ' +
    'Reply ONLY JSON using these optional keys: {"bands":"comma,separated","acomp":bool,"hd":bool,"dra":bool,"note":"short Spanish explanation"}. ' +
    'Valid bands: red,green,blue,pan,coastal,yellow,rededge,nir1,nir2. Never invent indices like NDVI. ' +
    'Haze/cloud removal → acomp:true. Vegetation → bands:"nir1,red,green". Sharpness → hd:true. Always dra:true for display.',
    text,
  );
  if (j) {
    const recipe: IpeRecipe = {
      acomp: j.acomp === true,
      hd: j.hd === true,
      dra: j.dra !== false,
      note: typeof j.note === 'string' ? j.note : fallback.note,
      source: 'llm',
    };
    if (typeof j.bands === 'string' && BAND_WHITELIST.test(j.bands)) recipe.bands = j.bands;
    return recipe;
  }
  return fallback;
}

// ------------------------------------------------------------- IPE URL

export function ipeUrl(collectId: string, recipe: IpeRecipe, crs = 'EPSG:4326'): string {
  assertCollectId(collectId);
  const p = [`collect_identifier="${collectId}"`, `crs="${crs}"`];
  if (recipe.bands && BAND_WHITELIST.test(recipe.bands)) p.push(`bands="${recipe.bands}"`);
  if (recipe.acomp) p.push('acomp=true');
  if (recipe.hd) p.push('hd=true');
  if (recipe.dra !== false) p.push('dra=true');
  const qs = p.map(x => 'p=' + encodeURIComponent(x)).join('&');
  return `${API}/analytics/v1/raster/ortho-with-overviews/geotiff?function=ortho&${qs}`;
}

export function browseUrl(collectId: string, crs = 'EPSG:4326'): string {
  assertCollectId(collectId);
  return `${API}/analytics/v1/raster/browse/geotiff?function=browse&p=` +
    encodeURIComponent(`collect_identifier="${collectId}"`) + '&p=' + encodeURIComponent(`crs="${crs}"`);
}
