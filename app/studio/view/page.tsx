import Loader from "../Loader";
export const metadata = {
  title: "Вам новогодняя открытка!",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Page() {
  return <Loader view />;
}
