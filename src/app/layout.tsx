import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "LabControl", template: "%s · LabControl" },
  description: "Sistema de Gestión de Laboratorios — Ingeniería en Sistemas, UNAH Comayagua",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#142B49",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
