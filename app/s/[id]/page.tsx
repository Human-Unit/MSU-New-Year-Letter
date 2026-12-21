import { Received } from "../../card/[design]/Received";

export const metadata = {
  title: "Тебе новогодняя открытка! • ФМГУ 2027",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Received key={id} design="" short={id} />;
}
