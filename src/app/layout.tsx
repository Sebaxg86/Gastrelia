import type { Metadata, Viewport } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { GastreliaProvider } from "@/lib/store";
import { AppShell } from "@/components/AppShell";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gastrelia — Cenas Navideñas",
  description:
    "Organiza proveedores, historial de precios, recetario, pedidos y contabilidad de cenas navideñas desde tu iPad o iPhone.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Gastrelia",
  },
  icons: {
    icon: "/icon.svg",
    apple: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#1E3A2F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es-MX"
      className={`${plusJakarta.variable} ${fraunces.variable}`}
    >
      <body className="antialiased bg-[#FAF6F0] text-[#231F1D] selection:bg-[#1E3A2F]/15">
        <GastreliaProvider>
          <AppShell>{children}</AppShell>
        </GastreliaProvider>
      </body>
    </html>
  );
}
