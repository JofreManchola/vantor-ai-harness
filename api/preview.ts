/**
 * GET /api/preview?item=<collectId> — PNG thumbnail of a collect via the IPE
 * `browse` function (8-bit RGB, atmospheric correction applied).
 * Returns image/png with X-Geo-Bounds "minLon,minLat,maxLon,maxLat".
 * Offline fallback: decodes the recorded browse GeoTIFF fixture.
 */
import { browseUrl } from './_lib/llm.ts';
import { fixtureBytes, geotiffUrlToPng, hasVantorKey, tiffBytesToPng } from './_lib/vantor.ts';

const FIXTURE_BOUNDS = [-76.20, 4.36, -76.10, 4.46];

export default async function handler(req: Request): Promise<Response> {
  const item = new URL(req.url).searchParams.get('item') ?? 'B030001100EE2610';
  try {
    const { png, bounds } = hasVantorKey()
      ? await geotiffUrlToPng(browseUrl(item))
      : { png: (await tiffBytesToPng(fixtureBytes('browse-B030001100EE2610.tif'))).png, bounds: FIXTURE_BOUNDS };
    return new Response(new Uint8Array(png), {
      headers: {
        'content-type': 'image/png',
        'x-geo-bounds': bounds.join(','),
        'x-source': hasVantorKey() ? 'live' : 'fixture',
        'cache-control': 'public, max-age=3600',
      },
    });
  } catch (e) {
    // A live decode can still fail (entitlement, oversized strip) — degrade to
    // the fixture rather than erroring during a demo.
    const { png } = await tiffBytesToPng(fixtureBytes('browse-B030001100EE2610.tif'));
    return new Response(new Uint8Array(png), {
      headers: { 'content-type': 'image/png', 'x-geo-bounds': FIXTURE_BOUNDS.join(','), 'x-source': 'fixture' },
    });
  }
}
