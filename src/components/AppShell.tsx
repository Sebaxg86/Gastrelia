"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  TrendingUp,
  Store,
  BookOpen,
  CalendarRange,
  Plus,
  ChefHat,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  Cloud,
  HardDrive,
  Sparkles,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { QuickCaptureModal } from "@/components/QuickCaptureModal";

const PRIMARY_NAV = [
  { href: "/", label: "Inicio", shortLabel: "Inicio", icon: LayoutDashboard, mobileTab: true },
  {
    href: "/pedidos",
    label: "Pedidos y Clientes",
    shortLabel: "Pedidos",
    icon: ShoppingBag,
    mobileTab: true,
  },
  {
    href: "/compras",
    label: "Lista de Compras",
    shortLabel: "Compras",
    icon: ShoppingCart,
    mobileTab: true,
  },
  {
    href: "/recetario",
    label: "Recetario y Costeo",
    shortLabel: "Recetas",
    icon: ChefHat,
    mobileTab: true,
  },
  {
    href: "/precios",
    label: "Insumos y Precios",
    shortLabel: "Precios",
    icon: TrendingUp,
    mobileTab: true,
  },
  {
    href: "/proveedores",
    label: "Proveedores",
    shortLabel: "Proveedores",
    icon: Store,
    mobileTab: false,
  },
  {
    href: "/cuaderno",
    label: "Cuaderno",
    shortLabel: "Cuaderno",
    icon: BookOpen,
    mobileTab: false,
  },
  {
    href: "/temporadas",
    label: "Temporadas",
    shortLabel: "Temporadas",
    icon: CalendarRange,
    mobileTab: false,
  },
];

const UPCOMING_NAV = [
  { label: "Contabilidad y Cocina", phase: "Fase 4", icon: Wallet },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { seasons, activeSeason, setActiveSeasonId, storageMode } =
    useGastrelia();
  const [quickOpen, setQuickOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-[#FAF6F0]">
      {/* ================= iPad Landscape / Desktop Sidebar ================= */}
      <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:fixed lg:inset-y-0 bg-[#1E3A2F] text-[#FAF6F0] border-r border-[#162C23] z-30">
        {/* Brand */}
        <div className="px-6 pt-6 pb-5 flex items-center gap-3">
          <div className="h-11 w-11 rounded-2xl bg-[#FAF6F0]/10 border border-[#D4A373]/30 flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5 text-[#D4A373]" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight leading-none text-white">
              Gastrelia
            </h1>
            <p className="text-xs text-[#C8D5CE] mt-1">
              Cenas Navideñas
            </p>
          </div>
        </div>

        {/* Active Season Switcher */}
        <div className="px-4 pb-4">
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#A9BEB3] px-2 mb-1.5">
            Temporada activa
          </label>
          <select
            value={activeSeason?.id ?? ""}
            onChange={(e) => setActiveSeasonId(e.target.value)}
            className="w-full min-h-[44px] rounded-xl bg-[#274A3C] border border-[#3B6454] px-3 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-[#D4A373]"
          >
            {seasons.map((s) => (
              <option key={s.id} value={s.id} className="text-[#231F1D] bg-white">
                {s.name} {s.status === "active" ? "• Activa" : s.status === "closed" ? "• Cerrada" : ""}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Capture CTA */}
        <div className="px-4 pb-5">
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="w-full min-h-[46px] rounded-xl bg-[#D4A373] text-[#1E3A2F] font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#DFB285] active:scale-[0.98] transition shadow-sm"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            Captura rápida
          </button>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 px-3.5 min-h-[46px] rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-[#FAF6F0] text-[#1E3A2F] shadow-xs"
                    : "text-[#DCE6E0] hover:bg-white/10"
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    active ? "text-[#B85D3B]" : "text-[#A9BEB3]"
                  }`}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {/* Roadmap Preview */}
          <div className="pt-5 pb-2 px-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8AA598]">
              Próximos módulos
            </p>
          </div>
          {UPCOMING_NAV.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-center justify-between px-3.5 min-h-[42px] rounded-xl text-sm text-[#9EB5A9]/80 cursor-default"
              >
                <div className="flex items-center gap-3">
                  <Icon className="h-4 w-4 shrink-0 opacity-70" />
                  <span>{item.label}</span>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/10 text-[#D4A373]">
                  {item.phase}
                </span>
              </div>
            );
          })}
        </nav>

        {/* Footer Sync Indicator */}
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-black/15 text-xs text-[#C8D5CE]">
            {storageMode === "supabase" ? (
              <>
                <Cloud className="h-4 w-4 text-emerald-300 shrink-0" />
                <span>Sincronizado con Supabase</span>
              </>
            ) : (
              <>
                <HardDrive className="h-4 w-4 text-[#D4A373] shrink-0" />
                <span>Modo local (listo para nube)</span>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* ================= Mobile / iPhone Top Bar ================= */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#1E3A2F] text-white px-4 pt-safe pb-3 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-white/10 border border-[#D4A373]/30 flex items-center justify-center shrink-0">
              <Sparkles className="h-4 w-4 text-[#D4A373]" />
            </div>
            <div className="min-w-0">
              <span className="font-display text-lg font-semibold leading-none block">
                Gastrelia
              </span>
              <select
                value={activeSeason?.id ?? ""}
                onChange={(e) => setActiveSeasonId(e.target.value)}
                aria-label="Cambiar temporada"
                className="mt-0.5 bg-transparent text-xs text-[#D4A373] font-medium focus:outline-none truncate max-w-[170px]"
              >
                {seasons.map((s) => (
                  <option
                    key={s.id}
                    value={s.id}
                    className="text-[#231F1D] bg-white"
                  >
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/cuaderno"
              aria-label="Cuaderno"
              className="h-10 w-10 rounded-xl bg-white/10 text-[#F3E5D0] flex items-center justify-center active:scale-95 transition"
            >
              <BookOpen className="h-4 w-4" />
            </Link>
            <Link
              href="/proveedores"
              aria-label="Proveedores"
              className="h-10 w-10 rounded-xl bg-white/10 text-[#F3E5D0] flex items-center justify-center active:scale-95 transition"
            >
              <Store className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="h-10 px-3.5 rounded-xl bg-[#D4A373] text-[#1E3A2F] font-semibold text-xs flex items-center gap-1.5 active:scale-95 transition shadow-xs"
            >
              <Plus className="h-4 w-4 stroke-[2.5]" />
              Anotar
            </button>
          </div>
        </div>
      </header>

      {/* ================= Main Workspace ================= */}
      <main className="flex-1 lg:pl-72 pb-24 lg:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-8">
          {children}
        </div>
      </main>

      {/* ================= Mobile / iPhone Bottom Tab Bar ================= */}
      <nav
        aria-label="Navegación principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E7DDD0] pb-safe"
      >
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {PRIMARY_NAV.filter((i) => i.mobileTab).map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  active ? "text-[#1E3A2F]" : "text-[#8A8077]"
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition ${
                    active ? "bg-[#1E3A2F]/10" : ""
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      active ? "text-[#1E3A2F] stroke-[2.25]" : ""
                    }`}
                  />
                </div>
                <span
                  className={`text-[10px] mt-0.5 font-medium ${
                    active ? "font-semibold text-[#1E3A2F]" : ""
                  }`}
                >
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Quick Capture Modal */}
      <QuickCaptureModal
        isOpen={quickOpen}
        onClose={() => setQuickOpen(false)}
      />
    </div>
  );
}
