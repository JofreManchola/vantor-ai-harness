/**
 * GET /api/preview?item=<collectId> — PNG thumbnail of a collect via the IPE
 * `browse` function (8-bit RGB, atmospheric correction applied).
 * Returns image/png with X-Geo-Bounds "minLon,minLat,maxLon,maxLat".
 * Offline fallback: decodes the recorded browse GeoTIFF fixture.
 */
import { assertCollectId, browseUrl } from './_lib/llm.js';
import { fixtureBytes, geotiffUrlToPng, hasVantorKey, tiffBytesToPng } from './_lib/vantor.js';

const FIXTURE_TIF = 'browse-B0400011009A9110.tif';

export default async function handler(req: Request): Promise<Response> {
  const item = new URL(req.url).searchParams.get('item') ?? 'B0400011009A9110';
  try {
    assertCollectId(item); // reject before it reaches a quoted IPE param
  } catch {
    return new Response('invalid item', { status: 400 });
  }
  try {
    const { png, bounds } = hasVantorKey()
      ? await geotiffUrlToPng(browseUrl(item))
      : await tiffBytesToPng(fixtureBytes(FIXTURE_TIF));
    return new Response(new Uint8Array(png), {
      headers: {
        'content-type': 'image/png',
        'x-geo-bounds': bounds.join(','),
        'x-source': hasVantorKey() ? 'live' : 'fixture',
        'cache-control': 'public, max-age=3600',
      },
    });
  } catch {
    // A live decode can still fail (entitlement, oversized strip) — degrade to
    // the fixture rather than erroring during a demo.
    const { png, bounds } = await tiffBytesToPng(fixtureBytes(FIXTURE_TIF));
    return new Response(new Uint8Array(png), {
      headers: { 'content-type': 'image/png', 'x-geo-bounds': bounds.join(','), 'x-source': 'fixture' },
    });
  }
}
