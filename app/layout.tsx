import "./globals.css";

export const viewport = { viewportFit: "cover", interactiveWidget: "resizes-content" };

export const metadata = {
  icons: { icon: "/brand/emblem-blue.webp" },
  title: "Новогодние открытки 2027 | Студсовет ФМГУ",
  description: "Создай открытку и поздравь близких с Новым годом.",
  robots: process.env.NEXT_PUBLIC_APPROVED_BRAND === "1" ? undefined : { index: false },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
