import test from "node:test";
import assert from "node:assert/strict";
import { createLink, createShareLink, designOf, openLink } from "../../lib/cards/link.ts";
import { initial, message } from "../../lib/cards/model.ts";
import { greetings } from "../../lib/cards/greetings.ts";

const origin = "https://example.org";
test("unsigned catalogue references only select official, unpersonalized text", async () => {
  for (const [category, group] of greetings.entries())
    for (const [choice] of group.items.entries()) {
      const m = { ...initial, category, choice, draft: "private hidden draft" };
      const url = new URL(await createShareLink(m, origin));
      assert.match(url.hash, /^#p[0-9a-z]{1,2}$/);
      assert.ok(url.href.length <= origin.length + 5 + 4);
      assert.deepEqual(await openLink(designOf(m), url.hash), { ...m, draft: "" });
    }
  for (const hash of ["#p", "#p-1", "#p00", "#pzz", "#p1/other", "#p0?text=hello"])
    await assert.rejects(openLink(designOf(initial), hash));
  for (const change of [{ sender: "А" }, { recipient: "А" }, { showCredit: false },
    { custom: true, draft: message(initial) }]) {
    const m = { ...initial, ...change };
    const url = new URL(await createShareLink(m, origin));
    assert.match(url.hash, /^#v[23]\./);
    assert.deepEqual(await openLink(designOf(m), url.hash), m);
  }
});

test("private messages pick the smaller encoding and preserve the complete visible card", async () => {
  const models = [
    { custom: true, draft: "Желаю уютных зимних вечеров, хороших встреч и радости в обычных мелочах!", recipient: "Вера", sender: "Миша" },
    { custom: true, draft: "Новый год\nвместе — хуб! Соли нав муборак! Ё, Ҷ, Ғ, Ӣ, Қ, Ҳ, Ӯ. 👩🏽‍🎓🎉\n«Спасибо»", showCredit: false },
    { custom: true, draft: "A little wish", sender: "S", recipient: "T" },
    { custom: true, draft: "\"\\ \u0001 & # % ? = 🥂", recipient: "Ду́ст" },
    { custom: true, draft: "🎄".repeat(200) },
    { custom: true, draft: "Ё".repeat(218) + "\nЯ", sender: "Я".repeat(40) },
  ];
  let saved = false;
  for (const extra of models) {
    const m = { ...initial, ...extra };
    const old = new URL(await createLink(m, origin));
    const candidate = new URL(await createShareLink(m, origin, old.href));
    assert.equal(candidate.pathname, old.pathname);
    assert.equal(candidate.search, "");
    assert.ok(candidate.href.length <= old.href.length);
    assert.deepEqual(await openLink(designOf(m), old.hash), m);
    assert.deepEqual(await openLink(designOf(m), candidate.hash), m);
    if (candidate.hash.startsWith("#v3.")) {
      saved = true;
      assert.ok(candidate.href.length < old.href.length);
      await assert.rejects(openLink(designOf(m), candidate.hash.replace("#v3.", "#v2.")));
      await assert.rejects(openLink(designOf(m), old.hash.replace("#v2.", "#v3.")));
    }
    assert.equal(await createShareLink(m, origin, candidate.href), candidate.href);
  }
  assert.ok(saved);
});

test("text size survives sharing and stays within editor bounds", async () => {
  for (const custom of [true, false]) for (const showCredit of [true, false]) {
    for (const textScale of [70, 115, 140]) {
      const model = { ...initial, textScale, custom, showCredit, draft: custom ? "Тепла и счастья!" : "" };
      for (const create of [createLink, createShareLink]) {
        const url = new URL(await create(model, origin));
        assert.deepEqual(await openLink(designOf(model), url.hash), model);
      }
    }
  }
  for (const textScale of [0, 69, 141, 110.5, "90"])
    await assert.rejects(createShareLink({ ...initial, textScale }, origin));
});
