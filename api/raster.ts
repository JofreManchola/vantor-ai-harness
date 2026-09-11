/**
 * GET /api/raster?item=<collectId>&intent=<spanish text>
 *   or ?item=<id>&bands=...&acomp=1&hd=1  (explicit params)
 *
 * Intent is translated to an IPE recipe by the LLM (deterministic fallback),
 * the recipe composes an ortho-with-overviews URL, and the virtual GeoTIFF is
 * range-read and returned as PNG + X-Geo-Bounds. The recipe is echoed back in
 * X-Ipe-Recipe so the UI can show what the agent decided.
 */
import { assertCollectId, BAND_WHITELIST, ipeRecipe, ipeUrl, type IpeRecipe } from './_lib/llm.js';
import { fixtureBytes, geotiffUrlToPng, hasVantorKey } from './_lib/vantor.js';

const FIXTURE_PNG = 'raster-falsocolor-cartagena.png';
const FIXTURE_BOUNDS = '-75.5975,10.3454,-75.4480,10.5145';

export default async function handler(req: Request): Promise<Response> {
  const u = new URL(req.url);
  const item = u.searchParams.get('item') ?? 'B0400011009A9110';

  // Reject bad ids before burning an LLM call on the recipe.
  try {
    assertCollectId(item);
  } catch {
    return new Response('invalid item', { status: 400 });
  }

  let recipe: IpeRecipe;
  if (u.searchParams.has('intent')) {
    recipe = await ipeRecipe(u.searchParams.get('intent') as string);
  } else {
    const bands = u.searchParams.get('bands');
    recipe = {
      bands: bands && BAND_WHITELIST.test(bands) ? bands : undefined, // same whitelist as the LLM path
      acomp: u.searchParams.get('acomp') === '1',
      hd: u.searchParams.get('hd') === '1',
      dra: u.searchParams.get('dra') !== '0',
      note: 'parámetros explícitos',
      source: 'parser',
    };
  }

  const headers = {
    'content-type': 'image/png',
    'x-ipe-recipe': encodeURIComponent(JSON.stringify({ bands: recipe.bands, acomp: recipe.acomp, hd: recipe.hd, dra: recipe.dra, note: recipe.note, source: recipe.source })),
  } as Record<string, string>;

  try {
    if (!hasVantorKey()) throw new Error('fixture mode');
    const { png, bounds } = await geotiffUrlToPng(ipeUrl(item, recipe));
    return new Response(new Uint8Array(png), {
      headers: { ...headers, 'x-geo-bounds': bounds.join(','), 'x-source': 'live', 'cache-control': 'public, max-age=3600' },
    });
  } catch (e) {
    if (e instanceof Error && e.message === 'invalid collect identifier') {
      return new Response('invalid item', { status: 400 });
    }
    return new Response(new Uint8Array(fixtureBytes(FIXTURE_PNG)), {
      headers: { ...headers, 'x-geo-bounds': FIXTURE_BOUNDS, 'x-source': 'fixture' },
    });
  }
}
