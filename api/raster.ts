/**
 * GET /api/raster?item=<collectId>&intent=<spanish text>
 *   or ?item=<id>&bands=...&acomp=1&hd=1  (explicit params)
 *
 * Intent is translated to an IPE recipe by the LLM (deterministic fallback),
 * the recipe composes an ortho-with-overviews URL, and the virtual GeoTIFF is
 * range-read and returned as PNG + X-Geo-Bounds. The recipe is echoed back in
 * X-Ipe-Recipe so the UI can show what the agent decided.
 */
import { ipeRecipe, ipeUrl, type IpeRecipe } from './_lib/llm.ts';
import { fixtureBytes, geotiffUrlToPng, hasVantorKey, tiffBytesToPng } from './_lib/vantor.ts';

const FIXTURE_BOUNDS = [-76.20, 4.36, -76.10, 4.46];

export default async function handler(req: Request): Promise<Response> {
  const u = new URL(req.url);
  const item = u.searchParams.get('item') ?? 'B030001100EE2610';

  let recipe: IpeRecipe;
  if (u.searchParams.has('intent')) {
    recipe = await ipeRecipe(u.searchParams.get('intent') as string);
  } else {
    recipe = {
      bands: u.searchParams.get('bands') ?? undefined,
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
  } catch {
    const { png } = await tiffBytesToPng(fixtureBytes('browse-B030001100EE2610.tif'));
    return new Response(new Uint8Array(png), {
      headers: { ...headers, 'x-geo-bounds': FIXTURE_BOUNDS.join(','), 'x-source': 'fixture' },
    });
  }
}
