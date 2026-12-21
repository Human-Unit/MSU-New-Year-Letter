import { maxRequestBytes } from "../../../lib/cards/link-limits.ts";
import { shortBucket } from "../../../lib/cards/short-bucket.ts";
import { randomBytes } from "node:crypto";
import { shortParts } from "../../../lib/cards/short-parts.ts";
import { shortConfig, shortRpc } from "../../../lib/cards/short-db.ts";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", "X-Robots-Tag": "noindex" };
const respond = (data: object, status = 200) => Response.json(data, { status, headers });
export function GET(request: Request) {
  const config = shortConfig();
  return respond({ enabled: Boolean(config && shortBucket(request.headers, config.rateSecret)) });
}
export async function POST(request: Request) {
  const config = shortConfig();
  if (!config) return respond({ error: "disabled" }, 404);
  if (request.headers.get("origin") !== new URL(request.url).origin
      || !/^application\/json(?:;|$)/i.test(request.headers.get("content-type") ?? ""))
    return respond({ error: "origin" }, 403);
  const bucket = shortBucket(request.headers, config.rateSecret);
  if (!bucket) return respond({ error: "unavailable" }, 503);
  const length = request.headers.get("content-length");
  if (length && (!/^\d+$/.test(length) || Number(length) > maxRequestBytes)) return respond({ error: "size" }, 413);
  const reader = request.body?.getReader();
  if (!reader) return respond({ error: "invalid" }, 400);
  let body = "", bytes = 0;
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let payload: unknown;
  let timedOut = false;
  const deadline = setTimeout(() => { timedOut = true; void reader.cancel().catch(() => {}); }, 3000);
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxRequestBytes) { await reader.cancel(); return respond({ error: "size" }, 413); }
      body += decoder.decode(chunk.value, { stream: true });
    }
    if (timedOut) return respond({ error: "timeout" }, 408);
    payload = JSON.parse(body + decoder.decode());
  } catch { return respond({ error: "invalid" }, 400); }
  finally { clearTimeout(deadline); }
  const parts = shortParts(payload);
  if (!parts || Object.keys(payload as object).length !== 3) return respond({ error: "invalid" }, 400);
  const id = randomBytes(12).toString("base64url");
  try {
    const value = await shortRpc(config, "postcard_create", {
      p_id: id, p_design: parts.design, p_version: parts.version, p_tail: parts.tail, p_bucket: bucket, p_limit: config.limit,
    });
    if (value === null) return respond({ error: "limit" }, 429);
    if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw Error();
    return respond({ id, expiresAt: new Date(value).toISOString() }, 201);
  } catch { return respond({ error: "unavailable" }, 503); }
}
