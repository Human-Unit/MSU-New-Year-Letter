export type Assets = {
  family: string;
  blue: HTMLImageElement;
  light: HTMLImageElement;
};

async function loadEmblem(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

export async function loadAssets(): Promise<Assets> {
  const [face, blue, light] = await Promise.all([
    new FontFace("NT Somic", "url(/fonts/nt-somic.woff2)", { weight: "400 700" }).load(),
    loadEmblem("/brand/emblem-blue.png"),
    loadEmblem("/brand/emblem-light.png"),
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
