import { shortId, shortParts } from "../../../../lib/cards/short-parts.ts";
import { shortConfig, shortRpc } from "../../../../lib/cards/short-db.ts";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" };
const empty = (status: number) => new Response(null, { status, headers });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!shortId.test(id)) return empty(404);
  const config = shortConfig();
  if (!config) return empty(503);
  try {
    const rows = await shortRpc(config, "postcard_read", { p_id: id });
    if (!Array.isArray(rows)) return empty(503);
    if (!rows.length) return empty(404);
    const card = shortParts(rows[0]);
    const expires = Date.parse(rows[0].expires_at);
    if (!card || !Number.isFinite(expires)) return empty(503);
    if (expires <= Date.now()) return empty(404);
    return Response.json(card, { headers });
  } catch { return empty(503); }
}
