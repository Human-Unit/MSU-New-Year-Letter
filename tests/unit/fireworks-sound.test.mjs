import test from "node:test";
import assert from "node:assert/strict";
import { duration, shells } from "../../app/card/[design]/show.ts";
import { rate, renderSound } from "../../app/card/[design]/sound.ts";

test("the stereo mix follows the visible shells and leaves headroom at the finale", () => {
  const left = new Float32Array(rate * duration / 1000);
  const right = new Float32Array(left.length);
  renderSound(left, right);
  const rms = (channel, ms) => {
    const window = channel.subarray(ms * rate / 1000, (ms + 50) * rate / 1000);
    return Math.sqrt(window.reduce((sum, x) => sum + x * x, 0) / window.length);
  };
  for (const channel of [left, right]) {
    assert.ok(channel.every(sample => Math.abs(sample) < .7));
    assert.equal(channel[0], 0);
    assert.ok(rms(channel, duration - 50) < .003);
    assert.ok(rms(channel, 450) > .005);
  }
  for (const { at, side } of shells) {
    const near = side < 0 ? left : right;
    const far = side < 0 ? right : left;
    assert.ok(rms(near, at) > .1);
    assert.ok(rms(near, at) > rms(far, at));
  }
});
