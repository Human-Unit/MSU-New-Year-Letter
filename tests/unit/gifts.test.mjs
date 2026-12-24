import { test } from "node:test";
import assert from "node:assert/strict";
import { initial, effects } from "../../lib/cards/model.ts";
import { createShareLink, createLink, designOf, openLink } from "../../lib/cards/link.ts";
import { splitShortCard } from "../../lib/cards/short-parts.ts";

const site = "https://example.org";

test("gift settings survive private single and roulette links without changing catalogue URLs", async () => {
  assert.match(await createShareLink(initial, site), /#p/);
  for (const effect of effects) {
    for (const envelope of [true, false]) for (const midnight of [true, false]) {
      const gift = { effect, envelope, midnight };
      for (const model of [
        { ...initial, gift },
        { ...initial, recipient: "Снег", sender: "Иней", gift, showCredit: false, textScale: 90,
          roulette: [{ style: 1 }, { style: 5 }] },
        { ...initial, gift, custom: true, draft: "Финал", roulette: [{ style: 4, draft: "Начало" }] },
      ]) {
        for (const create of [createLink, createShareLink]) {
          const url = new URL(await create(model, site));
          assert.equal(url.pathname + url.search, "/c/00");
          assert.ok(splitShortCard(url.href, site));
          assert.deepEqual(await openLink(designOf(model), url.hash), model);
        }
      }
    }
  }
});

test("unknown gift effects are rejected", async () => {
  await assert.rejects(createShareLink({ ...initial, gift: { effect: "unknown", envelope: false, midnight: true } }, site));
});
