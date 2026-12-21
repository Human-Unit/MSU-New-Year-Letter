import { randomBytes } from "node:crypto";
import { shortParts } from "../../../lib/cards/short-parts.ts";
import { shortConfig, shortRpc } from "../../../lib/cards/short-db.ts";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex" };
const respond = (data: object, status = 200) => Response.json(data, { status, headers });
export function GET() {
  return respond({ enabled: Boolean(shortConfig()) });
}
export async function POST(request: Request) {
  const config = shortConfig();
  if (!config) return respond({ error: "disabled" }, 404);
  if (request.headers.get("origin") !== new URL(request.url).origin
      || !/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? ""))
    return respond({ error: "origin" }, 403);
  const reader = request.body?.getReader();
  if (!reader) return respond({ error: "invalid" }, 400);
  let body = "", bytes = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let payload: unknown;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 2300) { await reader.cancel(); return respond({ error: "size" }, 413); }
      body += decoder.decode(chunk.value, { stream: true });
    }
    payload = JSON.parse(body + decoder.decode());
  } catch { return respond({ error: "invalid" }, 400); }
  const parts = shortParts(payload);
  if (!parts || Object.keys(payload as object).length !== 3) return respond({ error: "invalid" }, 400);
  const id = randomBytes(12).toString("base64url");
  try {
    const value = await shortRpc(config, "postcard_create", {
      p_id: id, p_design: parts.design, p_version: parts.version, p_tail: parts.tail,
    });
    if (value === null) return respond({ error: "capacity" }, 429);
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw Error();
    return respond({ id, expiresAt: new Date(value).toISOString() }, 201);
  } catch { return respond({ error: "unavailable" }, 503); }
}
