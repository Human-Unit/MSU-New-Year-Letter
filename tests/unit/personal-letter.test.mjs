import test from "node:test";
import assert from "node:assert/strict";
import { balanceClosingLines, wrap } from "../../lib/cards/text-layout.ts";

const measure = (value) => Array.from(value).length;
test("a personal greeting balances a short last line without losing words", () => {
  const text = "Желаю счастья и тепла";
  const greedy = wrap(text, 16, measure);
  const result = balanceClosingLines(greedy, text, 16, measure);
  assert.deepEqual(result, ["Желаю счастья", "и тепла"]);
  assert.equal(result.join(" "), text);
  assert.ok(result.every((line) => measure(line) <= 16));
});
test("explicit breaks, unbreakable words and deliberate spacing are left alone", () => {
  for (const text of ["Мира,\n\nсчастья!", "Сверхдлинноепожелание", "Два  слова здесь", "Слово\u00a0слово"]) {
    const greedy = wrap(text, 7, measure);
    assert.deepEqual(balanceClosingLines(greedy, text, 7, measure), greedy);
  }
});
