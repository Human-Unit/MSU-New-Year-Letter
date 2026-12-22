import type { marks } from "./model.ts";

// Use the same filled outlines for the catalog, the Konva stage and PNG export.
function spark(x: number, y: number, r: number) {
  const a = r * .19;
  return `M${x} ${y-r} Q${x+a} ${y-a} ${x+r} ${y} Q${x+a} ${y+a} ${x} ${y+r}
    Q${x-a} ${y+a} ${x-r} ${y} Q${x-a} ${y-a} ${x} ${y-r}Z`;
}

function radial(count: number, inner: number, outer: number) {
  return Array.from({ length: count * 2 }, (_, i) => {
    const angle = i * Math.PI / count;
    const radius = i % 2 ? inner : outer;
    return (i ? "L" : "M") + Math.round(outer + radius * Math.sin(angle)) + " " +
      Math.round(outer - radius * Math.cos(angle));
  }).join("") + "Z";
}

const burst = Array.from({ length: 18 }, (_, i) => {
  const angle = i * Math.PI / 9;
  const x = Math.sin(angle), y = -Math.cos(angle);
  const point = (r: number, shift = 0) =>
    Math.round(190 + r * x - shift * y) + " " + Math.round(190 + r * y + shift * x);
  const r = i % 2 ? 104 : 150;
  return `M${point(34)}L${point(r, -7)}L${point(r, 7)}Z M${point(r+16)}L${point(r+25, -7)}
    L${point(r+37)}L${point(r+25, 7)}Z`;
}).join("");

const lights = Array.from({ length: 11 }, (_, i) => {
  const x = 20 + 76 * i;
  const y = 126 * (1 - ((x - 400) / 400) ** 2);
  return `M${x-5} ${y}v18c-23 16 -9 54 5 54s28 -38 5 -54v-18Z`;
}).join("");

const forest = [185, 126, 240, 156, 193, 127, 217, 146, 248, 165, 201].map((h, i) => {
  const x = 50 + i * 80;
  return `M${x} ${260-h}l32 ${h*.39}h-14l26 ${h*.27}h-18l32 ${h*.34}h-116l32 ${-h*.34}h-18l26 ${-h*.27}h-14Z`;
}).join("");

type Outline = { viewBox: string; data: string };
const outlines: Partial<Record<keyof typeof marks, Outline>> = {
  heart: { viewBox: "0 0 320 300", data: "M160 285C135 258 6 174 6 88C6 0 117 -24 160 57C203 -24 314 0 314 88C314 174 185 258 160 285Z" },
  sparks: { viewBox: "0 0 360 320", data: spark(132, 171, 131) + spark(265, 68, 65) + spark(297, 230, 45) },
  comet: { viewBox: "0 0 600 310", data: spark(492, 106, 104) +
    "M0 305Q147 120 377 105Q149 154 0 305ZM87 303Q243 154 419 137Q278 167 87 303ZM244 259Q354 166 438 166Q356 184 244 259Z" },
  burst: { viewBox: "0 0 380 380", data: burst + spark(190, 190, 24) },
  lights: { viewBox: "0 0 800 200", data: "M0 0Q400 248 800 0V9Q400 257 0 9Z" + lights },
  forest: { viewBox: "-8 0 916 260", data: forest },
  banner: { viewBox: "0 0 780 180", data: "M0 0H780L723 90L780 180H0L57 90Z" },
  bubble: { viewBox: "0 0 540 340", data: "M68 0H472Q540 0 540 68V192Q540 260 472 260H196L72 340L96 260H68Q0 260 0 192V68Q0 0 68 0Z" },
  badge: { viewBox: "0 0 420 420", data: radial(20, 182, 210) },
  arch: { viewBox: "0 0 400 480", data: "M0 480V200A200 200 0 0 1 400 200V480Z" },
  drift: { viewBox: "0 0 1080 280", data: "M0 140C316 292 734 -87 1080 40V280H0Z" },
  diamond: { viewBox: "0 0 340 420", data: "M170 0L340 210L170 420L0 210Z" },
};

export function outline(key: string) {
  return outlines[key as keyof typeof marks];
}
