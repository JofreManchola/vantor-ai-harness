/**
 * GET /api/tiles?z&x&y — proxies a Vivid Standard (30 cm) WMTS tile.
 * The API key is injected here, server-side; the browser only sees this URL.
 * Without a key the client should be pointed at OSM instead (see /api/health).
 */
import { API, hasVantorKey } from './_lib/vantor.ts';

export default async function handler(req: Request): Promise<Response> {
  if (!hasVantorKey()) return new Response('no key', { status: 404 });
  const u = new URL(req.url);
  const z = u.searchParams.get('z'), x = u.searchParams.get('x'), y = u.searchParams.get('y');
  // Digits only — these are interpolated into the upstream WMTS URL and raw
  // values would let a caller smuggle extra params under our key.
  if (!z || !x || !y || ![z, x, y].every(v => /^\d+$/.test(v))) {
    return new Response('missing or invalid z/x/y', { status: 400 });
  }

  const upstream = `${API}/basemaps/v1/ogc/gwc/service/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0` +
    `&LAYER=Maxar%3AVividStandard&STYLE=&TILEMATRIXSET=EPSG%3A3857&TILEMATRIX=EPSG%3A3857%3A${z}` +
    `&TILEROW=${y}&TILECOL=${x}&FORMAT=image%2Fjpeg`;

  const r = await fetch(upstream, {
    headers: { 'maxar-api-key': process.env.VANTOR_API_KEY as string },
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) return new Response(`upstream ${r.status}`, { status: r.status === 404 ? 404 : 502 });
  return new Response(r.body, {
    headers: {
      'content-type': r.headers.get('content-type') ?? 'image/jpeg',
      'cache-control': 'public, max-age=86400',
    },
  });
}
