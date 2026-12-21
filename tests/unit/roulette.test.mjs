import { shareCard } from "../../lib/cards/share-card.ts";
import { compactDesign } from "../../lib/cards/link.ts";
import { maxTailChars } from "../../lib/cards/link-limits.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../../lib/cards/model.ts";
import { designOf, createShareLink, openLink } from "../../lib/cards/link.ts";

const origin = "https://example.org";
test("roulette preserves the landing card, stable IDs and both message modes", async () => {
  for (const individual of [false, true]) {
    const base = individual ? { ...initial, custom: true, draft: "Итог" } : initial;
    const model = { ...base, roulette: Array.from({ length: 15 }, (_, i) =>
      individual ? { style: i + 1, draft: "Я".repeat(218) + i } : { style: i + 1 }) };
    const url = new URL(await createShareLink(model, origin));
    assert.match(url.hash, /^#v[23]\./);
    assert.deepEqual(await openLink(designOf(model), url.hash), model);
  }
});
test("roulette refuses duplicate, empty and inconsistent frames", async () => {
  for (const roulette of [[], [{style:0}], [{style:1},{style:1}], [{style:1,draft:" "}],
    [{style:2},{style:3,draft:"Текст"}], [{style:4,draft:"Я".repeat(221)}]]) {
    await assert.rejects(createShareLink({ ...initial, custom:true, draft:"Итог", roulette }, origin));
  }
});

test("16 distinct max-length messages shorten to 82 characters and recover without compression", async (t) => {
  const site = "https://msu-new-year-letter.vercel.app";
  const id = "test-ref-0123456";
  const originalCompression = globalThis.CompressionStream;
  t.after(() => { globalThis.CompressionStream = originalCompression; });
  globalThis.CompressionStream = undefined;
  const saved = [];
  t.mock.method(globalThis, "fetch", async (path, init) => {
    assert.equal(path, "/api/short-card");
    saved.push(JSON.parse(init.body));
    return Response.json({ id }, { status: 201 });
  });
  for (const [version, char] of [["v3", "Я"], ["v2", "🎁"]]) {
    const frame = style => ({ style, draft: String(style).padStart(2,"0") + char.repeat(218) });
    const model = { ...initial, custom: true, ...frame(0), recipient: "А".repeat(40), sender: "Б".repeat(40),
      roulette: Array.from({length:15}, (_, i) => frame(i+1)) };
    const url = new URL(await shareCard(model, site));
    assert.equal(url.href.length, 82);
    assert.equal(url.pathname, "/s/" + id);
    assert.equal(url.hash.length, 25);
    const parts = saved.at(-1);
    assert.deepEqual(Object.keys(parts).sort(), ["design","tail","version"]);
    assert.equal(parts.version, version);
    assert.ok(parts.tail.length > 2048 && parts.tail.length <= maxTailChars);
    assert.ok(!JSON.stringify(parts).includes(url.hash.slice(1)));
    const hash = "#" + parts.version + "." + url.hash.slice(1) + parts.tail;
    assert.deepEqual(await openLink(compactDesign(parts.design), hash), model);
    assert.equal(await shareCard(model, site, url.href), url.href);
  }
  assert.equal(saved.length, 2);
});

test("oversize grapheme sequences fail before a request", async () => {
  const draft = "а" + "\u0301".repeat(17000);
  await assert.rejects(createShareLink({...initial, custom:true, draft, roulette:[{style:1}]}, origin), /size/);
});
