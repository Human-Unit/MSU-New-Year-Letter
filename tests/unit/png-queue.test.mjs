import test from "node:test";
import assert from "node:assert/strict";
import { createPngQueue } from "../../lib/cards/png-queue.ts";

test("encode an isolated edit immediately; never start two encodes together", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let time = 0, release;
  const queue = createPngQueue(() => time);
  const started = [];
  queue(async () => {
    started.push("first");
    await new Promise((resolve) => { release = resolve; });
  });
  t.mock.timers.tick(0);
  assert.deepEqual(started, ["first"]);
  for (const label of ["old", "new"]) {
    time += 20;
    queue(async () => { started.push(label); });
    t.mock.timers.tick(20);
  }
  time += 100;
  t.mock.timers.tick(100);
  assert.deepEqual(started, ["first"]);
  release();
  await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(0);
  assert.deepEqual(started, ["first", "new"]);
});

test("a superseded or unmounted frame does not encode", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let time = 0;
  const queue = createPngQueue(() => time);
  const started = [];
  const old = queue(async () => { started.push("old"); });
  time += 10;
  const current = queue(async () => { started.push("current"); });
  old();
  t.mock.timers.tick(89);
  assert.deepEqual(started, []);
  current();
  t.mock.timers.tick(300);
  assert.deepEqual(started, []);
  time += 400;
  queue(async () => { started.push("settled"); });
  t.mock.timers.tick(0);
  assert.deepEqual(started, ["settled"]);
});

test("continuous typing only encodes the last settled draft", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let time = 0;
  const queue = createPngQueue(() => time);
  const started = [];
  for (let i = 0; i < 10; i++) {
    queue(async () => { started.push(i); }, true);
    time += 110;
    t.mock.timers.tick(110);
  }
  t.mock.timers.tick(169);
  assert.deepEqual(started, []);
  t.mock.timers.tick(1);
  assert.deepEqual(started, [9]);
});
