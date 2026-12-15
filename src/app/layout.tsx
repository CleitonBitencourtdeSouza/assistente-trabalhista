import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Assistente Trabalhista — eSocial, CLT e cálculos",
  description:
    "Chat gratuito que tira dúvidas sobre eSocial, CLT e leis trabalhistas com fontes oficiais, e calcula férias, 13º e rescisão com memória de cálculo.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f5132",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geist.variable} h-full antialiased`}>
      <body className="h-full">{children}</body>
    </html>
  );
}
