import test from "node:test";
import assert from "node:assert/strict";
import { splitShortCard } from "../../lib/cards/short-parts.ts";
import { GET, POST } from "../../app/api/short-card/route.ts";
import { GET as receive } from "../../app/s/[id]/route.ts";

const origin = "https://example.test";
const prefix = "Ab".repeat(12), tail = "A".repeat(40);
const parts = { design: "20", version: "v2", tail };
const id = "test-ref-0123456";
const request = (body, from = origin) => new Request(origin + "/api/short-card", {
  method: "POST", headers: { Origin: from, "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

test("only the opaque tail is submitted, legacy/cross-origin/public links are not sent", () => {
  assert.deepEqual(splitShortCard(origin + "/c/20#v2." + prefix + tail, origin), { prefix, remote: parts });
  assert.equal(splitShortCard("https://other.test/c/20#v2." + prefix + tail, origin), undefined);
  assert.equal(splitShortCard(origin + "/c/20#p0", origin), undefined);
});

test("disabled, RPC creation, unavailable, cap and reader expiry use distinct outcomes", async () => {
  const keys = ["POSTCARD_SHORT_LINKS_ENABLED", "POSTCARD_SUPABASE_URL", "POSTCARD_SUPABASE_SERVICE_ROLE_KEY"];
  const previous = keys.map((k) => process.env[k]);
  const nativeFetch = globalThis.fetch;
  try {
    delete process.env[keys[0]];
    assert.equal((await GET().json()).enabled, false);
    assert.equal((await POST(request(parts))).status, 404);
    keys.forEach((k, n) => { process.env[k] = ["1", "https://fictional.supabase.co", "test-server-key"][n]; });
    assert.equal((await GET().json()).enabled, true);
    assert.equal((await POST(request(parts, "https://other.test"))).status, 403);
    assert.equal((await POST(request({ ...parts, prefix }))).status, 400);
    assert.equal((await POST(request({ ...parts, tail: "A".repeat(3500) }))).status, 413);
    let value = new Date(Date.now() + 60_000).toISOString();
    globalThis.fetch = async (url, opts) => {
      assert.equal(new URL(url).origin, "https://fictional.supabase.co");
      assert.equal(opts.redirect, "error");
      assert.equal(opts.cache, "no-store");
      const body = JSON.parse(opts.body);
      if (String(url).endsWith("postcard_create")) {
        assert.equal(body.p_tail, tail);
        assert.equal(Object.keys(body).length, 4);
        assert.match(body.p_id, /^[A-Za-z0-9_-]{16}$/);
      } else assert.deepEqual(body, { p_id: id });
      assert.ok(!opts.body.includes(prefix));
      return Response.json(value);
    };
    const created = await POST(request(parts));
    assert.equal(created.status, 201);
    assert.match(created.headers.get("cache-control"), /no-store/);
    value = null;
    assert.equal((await POST(request(parts))).status, 429);
    const ctx = { params: Promise.resolve({ id }) };
    const req = new Request(origin + "/s/" + id);
    value = [{ ...parts, expires_at: new Date(Date.now() + 60_000).toISOString() }];
    const active = await receive(req, ctx);
    assert.equal(active.status, 200);
    assert.match(active.headers.get("x-robots-tag"), /noindex/);
    const html = await active.text();
    assert.match(html, /<time datetime=/);
    assert.match(html, /id="short-open" hidden/);
    assert.ok(!html.includes(prefix));
    value = [];
    assert.equal((await receive(req, ctx)).status, 404);
    value = [{ ...parts, expires_at: new Date(Date.now() - 60_000).toISOString() }];
    assert.equal((await receive(req, ctx)).status, 404);
    globalThis.fetch = async () => { throw new Error("offline"); };
    assert.equal((await POST(request(parts))).status, 503);
    assert.equal((await receive(req, ctx)).status, 503);
  } finally {
    globalThis.fetch = nativeFetch;
    keys.forEach((k, n) => previous[n] === undefined ? delete process.env[k] : (process.env[k] = previous[n]));
  }
});
