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
