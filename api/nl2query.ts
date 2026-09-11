/**
 * GET /api/nl2query?text=... — Spanish natural-language query → structured
 * discovery params. `source` in the response says whether the LLM or the
 * deterministic parser produced it.
 */
import { parseQuery } from './_lib/llm.js';

export default async function handler(req: Request): Promise<Response> {
  const text = new URL(req.url).searchParams.get('text') ?? '';
  if (!text.trim()) return new Response('missing text', { status: 400 });
  return Response.json(await parseQuery(text));
}
