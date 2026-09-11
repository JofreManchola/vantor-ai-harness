/**
 * GET /api/catalog?bbox&from&to&cloud&limit — normalized Discovery results.
 * Falls back to the recorded fixture when the key or network is missing.
 */
import { searchCatalog } from '../_lib/vantor.js';

export default async function handler(req: Request): Promise<Response> {
  const u = new URL(req.url);
  const result = await searchCatalog({
    bbox: u.searchParams.get('bbox') ?? '-75.62,10.33,-75.45,10.50',
    from: u.searchParams.get('from') ?? '2023-01-01',
    to: u.searchParams.get('to') ?? new Date().toISOString().slice(0, 10),
    maxCloudCover: u.searchParams.has('cloud') ? Number(u.searchParams.get('cloud')) : undefined,
    limit: u.searchParams.has('limit') ? Number(u.searchParams.get('limit')) : 10,
  });
  return Response.json(result);
}
