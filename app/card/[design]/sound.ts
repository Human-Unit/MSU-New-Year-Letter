import { effectTrack, type Gift } from "../../../lib/cards/model.ts";
import { duration, shells } from "./show.ts";

export const rate = 24000;
const frames = duration * rate / 1000;

// Offline fallback. Both mixes use the same shell timings and stereo placement.
export function renderSound(left: Float32Array, right: Float32Array) {
  let seed = 2027;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const noise = () => 2 * random() - 1;
  function mix(i: number, value: number, pan: number) {
    left[i] += value * (1 - pan);
    right[i] += value * (1 + pan);
  }

  shells.forEach(({ at, side }, index) => {
    const hit = at * rate / 1000;
    const finale = index >= shells.length - 2;
    const pan = side * .26;
    const pitch = 400 + 390 * random();
    const rise = Math.round(rate * (.34 + random() * .25));
    const sweep = 340 + random() * 630;
    let phase = 0, air = 0;
    for (let i = 0; i < rise; i++) {
      const u = i / rise;
      air += .33 * (noise() - air);
      phase += 2 * Math.PI / rate * (pitch + sweep * u + 21 * Math.sin(38 * u) + air * 110);
      const whistle = Math.sin(phase) * (index % 2 ? .022 : .053) * u;
      mix(hit - rise + i, (whistle + air * .07) * Math.sin(Math.PI * u), pan);
    }

    // A sharp report, then a falling bass transient and rolling low-pass noise.
    let low = 0, mid = 0;
    const bass = 44 + random() * 25;
    for (let i = 0; i < 1.4 * rate; i++) {
      const t = i / rate;
      const n = noise();
      mid += .22 * (n - mid);
      low += .026 * (mid - low);
      const boom = Math.sin(2 * Math.PI * (bass * t + 5 * (1 - Math.exp(-32 * t))));
      const sound = .37 * n * Math.exp(-95 * t) + .77 * mid * Math.exp(-14 * t)
        + .32 * boom * Math.exp(-13 * t) + 1.55 * low * Math.exp(-3.1 * t);
      mix(hit + i, sound * (finale ? 1 : .8), pan);
    }

    // Sparks drift wider than the original burst.
    for (let j = 0; j < (finale ? 74 : 36); j++) {
      const delay = random() ** 1.4;
      const start = hit + Math.round(rate * (.09 + delay * (finale ? 1.22 : .68)));
      const place = pan + noise() * .65;
      const level = (.04 + .155 * random()) * (1 - delay * .7);
      const decay = .975 + .02 * random();
      let amplitude = level;
      for (let i = 0; i < .03 * rate; i++) {
        mix(start + i, noise() * amplitude, place);
        amplitude *= decay;
      }
    }
  });

  // Staggered reflections and a soft ceiling for overlapping explosions.
  for (let i = frames - 1; i >= 0; i--) {
    const l = left[i] + (right[i - 2904] || 0) * .26 + (left[i - 6336] || 0) * .16;
    const r = right[i] + (left[i - 3264] || 0) * .26 + (right[i - 7296] || 0) * .16;
    const level = .68 * Math.min(1, (frames - 1 - i) / (.2 * rate));
    left[i] = level * Math.tanh(l * 1.65);
    right[i] = level * Math.tanh(r * 1.65);
  }
}

async function loadMix(context: AudioContext, request: AbortController, effect: Gift["effect"]) {
  const timeout = window.setTimeout(() => request.abort(), 2000);
  try {
    const response = await fetch(effectTrack(effect), { signal: request.signal });
    if (!response.ok) throw new Error("Effect audio unavailable");
    return await context.decodeAudioData(await response.arrayBuffer());
  } catch (error) {
    if (context.state === "closed" || effect !== "fireworks") throw error;
    const buffer = context.createBuffer(2, frames, rate);
    renderSound(buffer.getChannelData(0), buffer.getChannelData(1));
    return buffer;
  } finally {
    window.clearTimeout(timeout);
  }
}

export function createSoundtrack(onError: () => void, effect: Gift["effect"] = "fireworks") {
  const context = new AudioContext();
  // Unlock from the click, including when the roulette has not finished yet.
  const request = new AbortController();
  let buffer: AudioBuffer | undefined;
  const ready = Promise.all([context.resume(), loadMix(context, request, effect)])
    .then(([, mix]) => { buffer = mix; });
  let source: AudioBufferSourceNode | undefined;
  function stop() {
    if (!source) return;
    source.stop();
    source.disconnect();
    source = undefined;
    void context.suspend().catch(onError);
  }
  return {
    ready,
    play(elapsed: number) {
      if (!buffer) return;
      stop();
      void context.resume().catch(onError);
      source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start(0, elapsed / 1000);
    },
    stop,
    close() {
      request.abort();
      source?.disconnect();
      source = undefined;
      void context.close().catch(onError);
    },
  };
}

export type Soundtrack = ReturnType<typeof createSoundtrack>;
