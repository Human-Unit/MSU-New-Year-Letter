import { createHmac } from "node:crypto";
import { isIP } from "node:net";

export function shortBucket(headers: Headers, secret: string, now = Date.now()) {
  // Vercel replaces X-Forwarded-For with its trusted client IP. No other header is
  // accepted and production outside that trust boundary intentionally fails closed.
  if (process.env.VERCEL !== "1") return;
  const raw = headers.get("x-forwarded-for");
  if (!raw || raw.includes("%") || !isIP(raw)) return;
  const ip = isIP(raw) === 6 ? new URL("http://[" + raw + "]").hostname : raw;
  const hour = Math.floor(now / 3_600_000);
  return createHmac("sha256", Buffer.from(secret, "hex"))
    .update("postcard-short-write/v1:" + hour + ":" + ip).digest("hex");
}
