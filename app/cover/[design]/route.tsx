import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseDesign } from "../../../lib/cards/link";
import { formats } from "../../../lib/cards/model";

// Only the 21 public, neutral combinations exist on disk.
export async function GET(_request: Request, { params }: { params: Promise<{ design: string }> }) {
  const { design } = await params;
  const settings = parseDesign(design);
  if (!settings) return new Response(null, { status: 404 });
  const image = async (name: string) =>
    "data:image/png;base64," + (await readFile(join(process.cwd(), "covers", name + ".png"), "base64"));
  const [bg, card] = await Promise.all([image("greeting"), image(design)]);
  const h = settings.format === "square" ? 464 : 510;
  const w = Math.round((h * 1080) / formats[settings.format].height);
  return new ImageResponse(
    <div style={{ display: "flex", width: 1200, height: 630, backgroundImage: "url(" + bg + ")" }}>
      <div
        style={{
          position: "absolute",
          display: "flex",
          left: 874 - w / 2,
          top: (630 - h) / 2,
          width: w,
          height: h,
          transform: "rotate(6deg)",
          backgroundImage: "url(" + card + ")",
          backgroundSize: "100% 100%",
          boxShadow: "0 18px 32px #07176066",
        }}
      />
    </div>,
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
