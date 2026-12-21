import type { NextConfig } from "next";
import { existsSync } from "node:fs";

if (process.env.VERCEL_ENV === "production") {
  const assets = [
    "brand/emblem-blue.png",
    "brand/emblem-light.png",
    "brand/emblem-blue.webp",
    "brand/emblem-light.webp",
    "fonts/nt-somic.woff2",
    "fonts/LICENSE.txt",
  ];
  if (
    process.env.NEXT_PUBLIC_APPROVED_BRAND !== "1" ||
    assets.some((file) => !existsSync("public/" + file))
  ) {
    throw new Error("Публичный выпуск требует утверждённых ресурсов ФМГУ. См. README.md");
  }
}

const config: NextConfig = {
  outputFileTracingIncludes: { "/cover/*": ["./covers/*.png"] },
  async headers() {
    return ["assets", "brand", "fonts", "ice"].map((folder) => ({
      source: "/" + folder + "/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
    }));
  },
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
};
export default config;
