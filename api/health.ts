/**
 * GET /api/health — reports which capabilities are live. Never returns values,
 * only booleans, so the UI can badge "En vivo" vs "Fixtures".
 */
import { hasVantorKey } from './_lib/vantor.js';
import { hasLlm } from './_lib/llm.js';

export default function handler(): Response {
  return Response.json({
    ok: true,
    vantor: hasVantorKey(),
    llm: hasLlm(),
    mode: hasVantorKey() ? 'live' : 'fixtures',
  });
}
