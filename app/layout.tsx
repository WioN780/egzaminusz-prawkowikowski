import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "egzaminuszPrawkowikowski — testy na prawo jazdy",
    template: "%s | egzaminuszPrawkowikowski",
  },
  description:
    "Darmowe, realistyczne testy na prawo jazdy. Symulacja egzaminu teoretycznego 1:1 z prawdziwymi zasadami: 32 pytania, 25 minut, próg 68/74.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
