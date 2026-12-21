import { templates, type Part } from "./templates";
export type Assets = {
  family: string;
  blue: HTMLImageElement;
  light: HTMLImageElement;
};

type Priority = "high" | "auto" | "low";
type ImageEntry = { image: HTMLImageElement; promise: Promise<HTMLImageElement> };
const cache = new Map<string, ImageEntry>();

function image(src: string, priority: Priority = "auto") {
  const cached = cache.get(src);
  if (cached) {
    // A speculative request can become the visible card while it is in flight.
    if (priority === "high") cached.image.fetchPriority = "high";
    return cached.promise;
  }
  const node = new Image();
  node.fetchPriority = priority;
  node.src = src;
  const promise = node.decode().then(() => node).catch((error) => {
    cache.delete(src);
    throw error;
  });
  cache.set(src, { image: node, promise });
  return promise;
}

let font: Promise<string> | undefined;
export function loadFont(): Promise<string> {
  if (!font) font = (async () => {
    const face = await new FontFace("NT Somic", "url(/fonts/nt-somic.woff2)", { weight: "400 700" }).load();
    document.fonts.add(face);
    try {
      const loaded = await Promise.all(
        [400, 500, 600, 700].map((weight) =>
          document.fonts.load(`${weight} 48px "NT Somic"`, "С Новым годом! 2027"),
        ),
      );
      if (loaded.some((faces) => !faces.includes(face))) throw new Error("NT Somic");
      return '"NT Somic", sans-serif';
    } catch (error) {
      document.fonts.delete(face);
      throw error;
    }
  })().catch((error) => { font = undefined; throw error; });
  return font;
}

let brand: Promise<Assets> | undefined;
export function loadAssets(): Promise<Assets> {
  if (!brand) brand = Promise.all([
    loadFont(), image("/brand/emblem-blue.webp", "high"), image("/brand/emblem-light.webp", "high"),
  ]).then(([family, blue, light]) => ({ family, blue, light }))
    .catch((error) => { brand = undefined; throw error; });
  return brand;
}

export type Artwork = Partial<Record<Part, HTMLImageElement>>;
// Retain only a short swipe history. Each decoded 1080 × 1920 layer can cost 8 MiB.
const maxFullStyles = 4;
const fullArt = new Map<number, Artwork>();
const smallArt = new Map<number, Artwork>();

export function cachedArt(style: number, small = false) {
  return (small ? smallArt : fullArt).get(style);
}

export async function loadArt(style: number, small = false, priority: Priority = "auto"): Promise<Artwork> {
  const ready = small ? smallArt : fullArt;
  const cached = ready.get(style);
  if (cached) {
    ready.delete(style);
    ready.set(style, cached);
    return cached;
  }
  const entries = await Promise.all(
    templates[style].parts.map(async (key) => {
      const src = "/assets/" + (small ? "small/" : "") + key + ".webp";
      return [key, await image(src, priority)] as const;
    }),
  );
  // Concurrent requests for the same style share the exact ready object.
  const art = ready.get(style) ?? Object.fromEntries(entries);
  ready.set(style, art);
  if (!small && fullArt.size > maxFullStyles) {
    const oldest = fullArt.keys().next().value!;
    fullArt.delete(oldest);
    // Shared layers (notably paper) stay decoded for the remaining cards.
    for (const key of templates[oldest].parts) {
      if (![...fullArt.values()].some((other) => other[key]))
        cache.delete("/assets/" + key + ".webp");
    }
  }
  return art;
}
