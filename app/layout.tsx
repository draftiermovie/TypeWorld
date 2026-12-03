import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Typetrainer – Typetest",
  description: "Oefen je typesnelheid en nauwkeurigheid.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="nl">
      <body className="min-h-screen antialiased font-sans">{children}</body>
    </html>
  );
}
