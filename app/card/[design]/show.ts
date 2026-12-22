import type { Style } from "../../../lib/cards/templates";

export const gold = "#ffb947", ice = "#56caff", rose = "#ff4264", pearl = "#fff4cf";
export const cobalt = "#527aff";
export const duration = 5000;
export const shells = [
  { at: 650, side: -1, height: .62, color: gold },
  { at: 1370, side: 1, height: .48, color: ice },
  { at: 2110, side: -1, height: .53, color: rose },
  { at: 2540, side: 1, height: .62, color: ice },
  { at: 3370, side: -1, height: .60, color: gold },
  { at: 3450, side: 1, height: .58, color: gold },
];
export type EffectQuality = "full" | "mobile" | "lite";
export const limits = {
  full: { particles: 1200, digits: 420, rays: 80, close: 64 },
  mobile: { particles: 550, digits: 220, rays: 48, close: 32 },
  lite: { particles: 250, digits: 120, rays: 30, close: 16 },
};
type FireworkShape = "ring" | "star" | "heart" | "snow" | "fan" | "willow" | "peony"
  | "spiral" | "saturn" | "plane" | "arc" | "burst" | "fountain";
type TemplateEffectProfile = [FireworkShape, string, FireworkShape, string];
const profiles: Record<Style["id"], TemplateEffectProfile> = {
  cobalt: ["fan", cobalt, "burst", rose],
  campus: ["fan", ice, "fan", gold],
  winter: ["willow", pearl, "ring", ice],
  festive: ["burst", rose, "burst", gold],
  postcard: ["plane", pearl, "spiral", gold],
  typography: ["ring", cobalt, "ring", rose],
  collage: ["star", rose, "star", ice],
  polaris: ["star", gold, "star", cobalt],
  moon: ["saturn", pearl, "ring", ice],
  bridge: ["arc", ice, "arc", gold],
  silver: ["snow", pearl, "snow", ice],
  airmail: ["arc", rose, "arc", cobalt],
  rhythm: ["ring", rose, "burst", cobalt],
  flight: ["spiral", ice, "spiral", gold],
  cocoa: ["heart", rose, "heart", rose],
  diploma: ["star", rose, "star", gold],
};
type ShowCue = {
  at: number; x: number; y: number; radius: number; color: string;
  shape: FireworkShape; accent?: boolean;
};

export function sequence(id: Style["id"], quality: EffectQuality) {
  const [left, primary, right, secondary] = profiles[id];
  const cues: ShowCue[] = [
    { at: 450, x: .14, y: .52, radius: .26, color: gold, shape: "fan" },
    { at: 520, x: .86, y: .52, radius: .26, color: gold, shape: "fan" },
    { at: 720, x: .21, y: .22, radius: .17, color: ice, shape: "snow" },
    { at: 910, x: .78, y: .24, radius: .17, color: gold, shape: "star" },
    { at: 1330, x: .23, y: .23, radius: id === "polaris" ? .25 : .19, color: primary, shape: left, accent: true },
    { at: id === "rhythm" ? 1680 : 1490, x: .77, y: .23, radius: .19, color: secondary, shape: right, accent: true },
    { at: 2140, x: .14, y: .45, radius: .23, color: gold, shape: "burst" },
    { at: 2310, x: .86, y: .45, radius: .23, color: ice, shape: "spiral" },
    { at: 3370, x: .17, y: .29, radius: .31, color: gold, shape: "willow" },
    { at: 3440, x: .83, y: .29, radius: .31, color: gold, shape: "willow" },
  ];
  if (quality !== "lite") cues.push(
    { at: 1050, x: .1, y: .44, radius: .14, color: rose, shape: "peony" },
    { at: 1180, x: .9, y: .4, radius: .16, color: ice, shape: "ring" },
    { at: 1890, x: .11, y: .52, radius: .25, color: pearl, shape: "fountain" },
    { at: 1980, x: .89, y: .52, radius: .25, color: gold, shape: "fountain" },
    { at: 2480, x: .21, y: .23, radius: .16, color: ice, shape: "saturn" },
    { at: 2570, x: .79, y: .23, radius: .17, color: rose, shape: "peony" },
  );
  if (quality === "full") {
    for (const x of [.08, .92]) cues.push(
      { at: 610, x, y: .39, radius: .11, color: cobalt, shape: "peony" },
      { at: 1720, x, y: .3, radius: .1, color: gold, shape: "spiral" },
      { at: 3500, x, y: .58, radius: .28, color: pearl, shape: "fountain" },
    );
  }
  return cues;
}

// Sample the outline once per launch so points expand together without jitter.
function sparkVector(shape: FireworkShape, index: number, count: number) {
  const fraction = index / count;
  const angle = fraction * Math.PI * 2;
  if (shape === "spiral") {
    const a = angle * 1.4 + (index % 2) * Math.PI;
    return { dx: Math.cos(a) * fraction, dy: Math.sin(a) * fraction };
  }
  if (shape === "arc") return { dx: fraction * 2 - 1, dy: .48 - Math.sin(angle / 2) };
  if (shape === "saturn") {
    const ring = index % 3 !== 0;
    const dx = Math.cos(angle) * (ring ? 1 : .43);
    return { dx, dy: Math.sin(angle) * (ring ? .21 : .43) - dx * .35 };
  }
  if (shape === "plane") {
    const edges = [[-1, -.14], [1, -.8], [-.16, .85], [-.32, .2], [1, -.8], [-.6, .08], [-1, -.14]];
    const pos = fraction * 6, i = Math.floor(pos), u = pos - i;
    return { dx: edges[i][0] * (1-u) + edges[i+1][0] * u, dy: edges[i][1] * (1-u) + edges[i+1][1] * u };
  }
  if (shape === "fountain") return { dx: Math.cos(angle) * .18, dy: -Math.random() };
  if (shape === "heart") {
    const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle)
      - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
    return { dx: Math.sin(angle) ** 3, dy: -(y + 2) / 16 };
  }
  if (shape === "star") {
    const edge = fraction * 10;
    const corner = Math.floor(edge);
    const step = edge - corner;
    const a = corner * Math.PI / 5 - Math.PI / 2;
    const b = a + Math.PI / 5;
    const inner = corner % 2 ? .46 : 1;
    const outer = corner % 2 ? 1 : .46;
    return {
      dx: Math.cos(a) * inner * (1 - step) + Math.cos(b) * outer * step,
      dy: Math.sin(a) * inner * (1 - step) + Math.sin(b) * outer * step,
    };
  }
  if (shape === "snow") {
    const arm = (index % 6) * Math.PI / 3 - Math.PI / 2;
    const point = Math.floor(index / 6) % 12;
    if (count < 72) {
      const length = (point + 1) / (count / 6);
      return { dx: Math.cos(arm) * length, dy: Math.sin(arm) * length };
    }
    const along = point < 8 ? (point + 1) / 8 : .7 + (point % 2) * .1;
    const across = point < 8 ? 0 : (point < 10 ? -1 : 1) * (along - .6);
    return {
      dx: Math.cos(arm) * along - Math.sin(arm) * across,
      dy: Math.sin(arm) * along + Math.cos(arm) * across,
    };
  }
  const direction = shape === "fan" ? -Math.PI / 2 + ((index % 9) - 4) * .28 : angle;
  const speed = shape === "ring" ? 1 : .44 + Math.random() * .56;
  return { dx: Math.cos(direction) * speed, dy: Math.sin(direction) * speed };
}


export function makeBursts(id: Style["id"], quality: EffectQuality) {
  return sequence(id, quality).map(shell => {
    const outline = ["star", "heart", "snow", "ring", "saturn", "plane", "arc"].includes(shell.shape);
    const count = shell.shape === "snow" && quality !== "lite" ? 72 : limits[quality].rays;
    return {
      ...shell, outline,
      gravity: outline ? .075 : shell.shape === "willow" ? .57 : .29,
      sparks: Array.from({ length: count }, (_, index) => ({
        ...sparkVector(shell.shape, index, count),
        color: index % 4 ? shell.color : pearl,
        life: (outline ? .88 : 1.12) + Math.random() * .26,
        phase: Math.random() * 6.28,
      })),
    };
  });
}
