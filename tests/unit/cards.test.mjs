import { openLink, createLink, designOf, compactCode, compactDesign, seal } from "../../lib/cards/link.ts";
import test from "node:test";
import assert from "node:assert/strict";
import { initial, randomGreeting, message, validate, credit, selectStyle, suggestedGreeting } from "../../lib/cards/model.ts";
import { count, wrap } from "../../lib/cards/text-layout.ts";
import { greetings } from "../../lib/cards/greetings.ts";
import { templates } from "../../lib/cards/templates.ts";

test("catalog", () => {
  assert.equal(greetings.length, 7);
  assert.equal(new Set(greetings.flatMap((group) => group.items)).size, 42);
  for (const group of greetings) {
    assert.equal(group.items.length, 6);
    for (const item of group.items) assert.ok(count(item) > 0 && count(item) <= 220);
  }
  assert.equal(new Set(templates.map((t) => t.id)).size, 16);
  assert.deepEqual(
    templates.map((t) => t.id),
    [
      "cobalt", "campus", "winter", "festive", "postcard", "typography", "collage",
      "polaris", "moon", "bridge", "silver", "airmail", "rhythm", "flight", "cocoa", "diploma",
    ],
  );
});
test("shuffle covers every other greeting without repeating", () => {
  const alternatives = greetings.flatMap((group) => group.items).length - 1;
  for (let category = 0; category < greetings.length; category++)
    for (let choice = 0; choice < 6; choice++) {
      const model = { ...initial, category, choice };
      const choices = new Set(
        Array.from({ length: alternatives }, (_, i) =>
          message({ ...model, ...randomGreeting(model, (i + 0.5) / alternatives) }),
        ),
      );
      assert.equal(choices.size, alternatives);
      assert.ok(!choices.has(message(model)));
    }
});
test("blank and invisible input", () => {
  for (const draft of ["", "  \n ", "\u200B"]) assert.ok(validate({ ...initial, custom: true, draft }));
});
test("grapheme limits", () => {
  const glyph = "👩🏽‍🎓";
  assert.equal(count("е\u0301" + glyph), 2);
  for (const [field, max] of [
    ["draft", 220],
    ["recipient", 40],
    ["sender", 40],
  ]) {
    for (const n of [max, max + 1]) {
      const error = validate({ ...initial, custom: true, draft: "Текст", [field]: glyph.repeat(n) });
      assert.equal(!!error, n > max);
    }
  }
});
test("long words and manual breaks", () => {
  assert.deepEqual(wrap("раз два\n\nодин\r\n👩🏽‍🎓123456", 4, count), [
    "раз",
    "два",
    "",
    "один",
    "👩🏽‍🎓123",
    "456",
  ]);
});
test("personal attribution and initial state", () => {
  const custom = { ...initial, custom: true, draft: "<b>Зима</b>" };
  assert.equal(message(custom), custom.draft);
  assert.equal(credit(custom), credit({ ...initial, sender: "А" }));
  assert.notEqual(credit(custom), credit(initial));
  assert.equal(initial.style, 0);
  assert.equal(initial.custom, false);
  assert.equal(initial.recipient + initial.sender + initial.draft, "");
  assert.equal(message(initial), greetings[4].items[0]);
});
test("links carry the chosen values across devices for 16 × 3 variants", async () => {
  for (const format of ["stories", "post", "square"])
    for (const [style] of templates.entries()) {
      const model = {
        ...initial,
        style,
        format,
        custom: true,
        draft: "Ё".repeat(218) + "\nЯ",
        recipient: "И".repeat(40),
        sender: "Я".repeat(40),
      };
      const url = new URL(await createLink(model, "https://example.org"));
      assert.equal(url.pathname, "/c/" + compactCode(model));
      assert.equal(compactDesign(compactCode(model)), designOf(model));
      assert.deepEqual(await openLink(designOf(model), url.hash), model);
      assert.notEqual(url.href, await createLink(model, "https://example.org"));
      assert.ok(!decodeURIComponent(url.href).includes(model.recipient));
    }
});
test("invalid links, tampering and accidental disclosure of hidden drafts", async () => {
  const model = { ...initial, draft: "Не делиться" };
  const { hash } = new URL(await createLink(model, "https://example.org"));
  assert.deepEqual(await openLink(designOf(model), hash), initial);
  await assert.rejects(openLink("campus-stories", hash));
  for (const token of [
    "",
    "#",
    "abc",
    hash.slice(0, -8),
    hash + "_",
    hash.slice(0, 80) + (hash[80] === "A" ? "B" : "A") + hash.slice(81),
  ])
    await assert.rejects(openLink(designOf(model), token));
  await assert.rejects(createLink({ ...model, custom: true, draft: "" }, "https://example.org"));
});

test("compact presets, original V1 compatibility and shortened links", async () => {
  for (const [category, group] of greetings.entries())
    for (const [choice] of group.items.entries()) {
      const model = { ...initial, category, choice };
      const url = new URL(await createLink(model, "https://example.org"));
      assert.ok(url.href.length < 110);
      assert.deepEqual(await openLink(designOf(model), url.hash), model);
    }
  const design = designOf(initial);
  const legacy = "#v1." + await seal(design, new TextEncoder().encode(
    JSON.stringify([message(initial), "", "", false])));
  assert.deepEqual(await openLink(design, legacy), initial);
  assert.equal(compactDesign("d2"), "flight-square");
  assert.equal(compactDesign("e0"), "cocoa-stories");
  assert.equal(compactDesign("f1"), "diploma-post");
  assert.equal(compactDesign("g2"), null);
  assert.equal(compactDesign("z2"), null);
  assert.equal(compactDesign("a3"), null);
});

test("optional council credit is preserved across all 48 card variants", async () => {
  assert.ok(credit(initial));
  for (const format of ["stories", "post", "square"])
    for (const [style] of templates.entries()) {
      const model = { ...initial, format, style, showCredit: false };
      assert.equal(credit(model), "");
      const url = new URL(await createLink(model, "https://example.org"));
      assert.deepEqual(await openLink(designOf(model), url.hash), model);
      const custom = { ...model, custom: true, draft: "С Новым годом!", sender: "Друг" };
      const personalized = new URL(await createLink(custom, "https://example.org"));
      assert.deepEqual(await openLink(designOf(custom), personalized.hash), custom);
    }
});

test("theme suggestions are valid and preserve explicit choices", () => {
  for (const [style] of templates.entries()) {
    const next = selectStyle({ ...initial, style: (style + 1) % templates.length }, style, true);
    const suggested = suggestedGreeting(style);
    assert.equal(next.category, suggested.category);
    assert.equal(next.choice, suggested.choice);
    assert.equal(validate(next), "");
  }
  const cocoa = selectStyle(initial, 14, true);
  assert.equal(cocoa.category, 6);
  const diploma = selectStyle(cocoa, 15, true);
  assert.equal(diploma.category, 0);
  assert.deepEqual(selectStyle(cocoa, 14, true), cocoa);
  const personal = { ...initial, category: 2, choice: 3, recipient: "Друг", sender: "Я", showCredit: false };
  assert.deepEqual(selectStyle(personal, 15, false), { ...personal, style: 15 });
  const custom = { ...personal, custom: true, draft: "Мой текст" };
  assert.deepEqual(selectStyle(custom, 14, true), { ...custom, style: 14 });
});

test("suggested greetings are encoded without changing frozen V2 IDs", async () => {
  for (const [style] of templates.entries()) {
    const model = { ...initial, style, ...suggestedGreeting(style) };
    const url = new URL(await createLink(model, "https://example.org"));
    assert.deepEqual(await openLink(designOf(model), url.hash), model);
  }
});
