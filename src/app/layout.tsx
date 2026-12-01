import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/lib/auth";
import { GastreliaProvider } from "@/lib/store";
import { AuthGate } from "@/components/AuthGate";
import { AppShell } from "@/components/AppShell";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Gastrelia",
  description:
    "Sistema de gestión para cenas navideñas: pedidos, compras, recetario, precios y finanzas.",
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
  themeColor: "#0F172A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-MX" className={inter.variable}>
      <body className="antialiased bg-slate-50 text-slate-900 selection:bg-indigo-600/15">
        <AuthProvider>
          <GastreliaProvider>
            <AuthGate>
              <AppShell>{children}</AppShell>
            </AuthGate>
          </GastreliaProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
