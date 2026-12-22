import test from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  catalog,
  make,
  valid,
  resize,
  history,
  studioLink,
  readStudio,
} from "../../lib/studio/model.ts";
const origin = "https://example.test";
const item = make(blank, "text", { t: "С Новым годом, Дилшод!" });
const doc = { ...blank, items: [item] };
test("every catalog item survives a shared snapshot on the winter background", async () => {
  const keys = Object.values(catalog).flatMap(group => Object.keys(group));
  assert.equal(new Set(keys).size, keys.length);
  for (const k of keys) {
    const card = { ...blank, bg: "dusk", items: [make(blank, k)] };
    const url = new URL(await studioLink(card, origin));
    assert.deepEqual(await readStudio(url.hash), card);
  }
});
test("edge decorations stay aligned on resize and respect manual placement", () => {
  const items = ["pine", "rowan", "lights", "drift"].map(k => make(blank, k));
  for (const fmt of ["stories", "square"]) {
    const changed = resize({ ...blank, items }, fmt);
    for (const o of changed.items) assert.equal(o.y, make(changed, o.k).y);
  }
  const moved = make(blank, "pine", { y: 225 });
  assert.equal(resize({ ...blank, items: [moved] }, "square").items[0].y, 180);
});
test("studio coordinates and bounded coalesced history", () => {
  assert.equal(resize(doc, "stories").items[0].y, 960);
  assert.equal(resize(doc, "square").items[0].y, 540);
  const h = history(0);
  for (let i = 1; i <= 50; i++) h.push(i);
  for (let i = 0; i < 40; i++) h.undo();
  assert.equal(h.canUndo, false);
  assert.equal(h.redo(), 11);
  h.push(20, "size");
  h.push(30, "size");
  assert.equal(h.canRedo, false);
  assert.equal(h.undo(), 11);
});
test("studio snapshots are authenticated and versioned", async () => {
  const url = new URL(await studioLink(doc, origin));
  assert.equal(url.pathname, "/studio/view");
  assert.deepEqual(await readStudio(url.hash), doc);
  await assert.rejects(readStudio(url.hash.replace("s1", "s2")));
  await assert.rejects(readStudio(url.hash.slice(0, -3) + "AAA"));
});
test("reject untrusted assets, excessive URLs, duplicate ids and local photos", async () => {
  for (const patch of [
    { k: "https://invalid/" },
    { x: Infinity },
    { a: -1 },
    { weight: 2000 },
    { t: "a".repeat(501) },
  ])
    assert.equal(valid({ ...doc, items: [{ ...item, ...patch }] }), false);
  assert.equal(valid({ ...doc, items: [item, item] }), false);
  const local = { ...doc, items: [make(doc, "photo", { photo: "test" })] };
  assert.ok(valid(local, true));
  await assert.rejects(studioLink(local, origin));
  await assert.rejects(
    studioLink(
      { ...doc, items: Array.from({ length: 5 }, () => make(doc, "text", { t: "я".repeat(500) })) },
      origin,
    ),
  );
});
