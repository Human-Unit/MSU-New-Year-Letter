import { compactDesign } from "../../../lib/cards/link";
import CardPage, { generateMetadata as cardMetadata } from "../../card/[design]/page";

type Props = { params: Promise<{ code: string }> };
async function designParams(params: Props["params"]) {
  const { code } = await params;
  return { design: compactDesign(code) ?? "invalid" };
}
export async function generateMetadata({ params }: Props) {
  return cardMetadata({ params: designParams(params) });
}
export default async function Page({ params }: Props) {
  return CardPage({ params: designParams(params) });
}
