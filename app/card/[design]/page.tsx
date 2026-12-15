import type { Metadata } from "next";
import { headers } from "next/headers";
import { parseDesign } from "../../../lib/cards/link";
import { templates } from "../../../lib/cards/templates";
import { Received } from "./Received";

type Props = { params: Promise<{ design: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { design } = await params;
  const settings = parseDesign(design);
  const title = "Тебе новогодняя открытка! • ФМГУ 2027";
  const common: Metadata = { title, robots: { index: false, follow: false }, referrer: "no-referrer" };
  if (!settings) return common;
  const h = await headers();
  const host = h.get("host") ?? "localhost:3000";
  const origin =
    process.env.SITE_ORIGIN ||
    (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http://" : "https://") + host;
  const description =
    "Открой поздравление в стиле «" + templates[settings.style].name + "» и создай свою открытку.";
  const url = new URL("/cover/" + design, origin).href;
  return {
    ...common,
    description,
    openGraph: {
      type: "website",
      locale: "ru_RU",
      title,
      description,
      images: [{ url, width: 1200, height: 630, alt: "С Новым годом! Студенческий совет ФМГУ" }],
    },
    twitter: { card: "summary_large_image", title, description, images: [url] },
  };
}
export default async function Page({ params }: Props) {
  const { design } = await params;
  return <Received key={design} design={design} />;
}
