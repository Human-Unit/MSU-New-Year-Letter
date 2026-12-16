import { templates, type Part } from "./templates";
export type Assets = {
  family: string;
  blue: HTMLImageElement;
  light: HTMLImageElement;
};

async function decodeImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function loadAssets(): Promise<Assets> {
  const [face, blue, light] = await Promise.all([
    new FontFace("NT Somic", "url(/fonts/nt-somic.woff2)", { weight: "400 700" }).load(),
    decodeImage("/brand/emblem-blue.png"),
    decodeImage("/brand/emblem-light.png"),
  ]);

  document.fonts.add(face);
  const loaded = await Promise.all(
    [400, 500, 600, 700].map((weight) =>
      document.fonts.load(`${weight} 48px "NT Somic"`, "С Новым годом! 2027"),
    ),
  );
  await document.fonts.ready;
  if (loaded.some((faces) => !faces.includes(face))) throw new Error("NT Somic");
  return { family: '"NT Somic", sans-serif', blue, light };
}

export type Artwork = Partial<Record<Part, HTMLImageElement>>;
const cache = new Map<string, Promise<HTMLImageElement>>();
function image(src: string) {
  const cached = cache.get(src);
  if (cached) return cached;
  const pending = decodeImage(src).catch((error) => {
    cache.delete(src);
    throw error;
  });
  cache.set(src, pending);
  return pending;
}

const readyArt = new Map<number, Artwork>();

export function cachedArt(style: number) {
  return readyArt.get(style);
}

export async function loadArt(style: number, small = false): Promise<Artwork> {
  const cached = !small && cachedArt(style);
  if (cached) return cached;
  const entries = await Promise.all(
    templates[style].parts.map(async (key) => {
      const src = "/assets/" + (small ? "small/" : "") + key + ".webp";
      return [key, await image(src)] as const;
    }),
  );
  const art = Object.fromEntries(entries);
  if (!small) readyArt.set(style, art);
  return art;
}
