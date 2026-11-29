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
  Flame,
  Cloud,
  HardDrive,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { QuickCaptureModal } from "@/components/QuickCaptureModal";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Operación",
    items: [
      { href: "/", label: "Inicio", shortLabel: "Inicio", icon: LayoutDashboard },
      { href: "/pedidos", label: "Pedidos y Clientes", shortLabel: "Pedidos", icon: ShoppingBag },
      { href: "/compras", label: "Lista de Compras", shortLabel: "Compras", icon: ShoppingCart },
      { href: "/cocina", label: "Cocina", shortLabel: "Cocina", icon: Flame },
    ],
  },
  {
    title: "Catálogo",
    items: [
      { href: "/precios", label: "Insumos y Precios", shortLabel: "Precios", icon: TrendingUp },
      { href: "/recetario", label: "Recetas y Paquetes", shortLabel: "Recetas", icon: ChefHat },
      { href: "/proveedores", label: "Proveedores", shortLabel: "Proveedores", icon: Store },
    ],
  },
  {
    title: "Gestión",
    items: [
      { href: "/finanzas", label: "Finanzas", shortLabel: "Finanzas", icon: Wallet },
      { href: "/cuaderno", label: "Cuaderno", shortLabel: "Notas", icon: BookOpen },
      { href: "/temporadas", label: "Temporadas", shortLabel: "Temporadas", icon: CalendarRange },
    ],
  },
];

const MOBILE_TABS: NavItem[] = [
  { href: "/", label: "Inicio", shortLabel: "Inicio", icon: LayoutDashboard },
  { href: "/pedidos", label: "Pedidos", shortLabel: "Pedidos", icon: ShoppingBag },
  { href: "/precios", label: "Precios", shortLabel: "Precios", icon: TrendingUp },
  { href: "/recetario", label: "Recetas", shortLabel: "Recetas", icon: ChefHat },
  { href: "/finanzas", label: "Finanzas", shortLabel: "Finanzas", icon: Wallet },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { seasons, activeSeason, setActiveSeasonId, storageMode } =
    useGastrelia();
  const [quickOpen, setQuickOpen] = useState(false);

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* ================= iPad Landscape / Desktop Sidebar ================= */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        {/* Brand */}
        <div className="px-5 h-16 flex items-center justify-between border-b border-slate-100">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-sm tracking-tight">
              G
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-900">
              Gastrelia
            </span>
          </Link>
          <span className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
            {activeSeason?.year ?? "2026"}
          </span>
        </div>

        {/* Season Switcher + Quick Action */}
        <div className="p-3.5 space-y-2 border-b border-slate-100">
          <select
            value={activeSeason?.id ?? ""}
            onChange={(e) => setActiveSeasonId(e.target.value)}
            aria-label="Temporada activa"
            className="w-full h-9 rounded-lg bg-slate-50 border border-slate-200 px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
          >
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="w-full h-9 rounded-lg bg-slate-900 text-white font-medium text-xs flex items-center justify-center gap-1.5 hover:bg-slate-800 active:scale-[0.99] transition"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
            Anotar rápido
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 px-3 py-3 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-[13px] font-medium transition ${
                        active
                          ? "bg-slate-900 text-white"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? "text-indigo-300" : "text-slate-400"
                        }`}
                      />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer Sync Badge */}
        <div className="px-4 py-3 border-t border-slate-100">
          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            {storageMode === "supabase" ? (
              <>
                <Cloud className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                <span>Nube activa</span>
              </>
            ) : (
              <>
                <HardDrive className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>Modo local</span>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* ================= Mobile / iPhone Top Bar ================= */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 pt-safe pb-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-7 rounded-md bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0">
              G
            </div>
            <select
              value={activeSeason?.id ?? ""}
              onChange={(e) => setActiveSeasonId(e.target.value)}
              aria-label="Cambiar temporada"
              className="bg-transparent text-sm font-semibold text-slate-900 focus:outline-none truncate max-w-[140px]"
            >
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Link
              href="/compras"
              aria-label="Compras"
              className="h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 flex items-center justify-center"
            >
              <ShoppingCart className="h-4 w-4" />
            </Link>
            <Link
              href="/cocina"
              aria-label="Cocina"
              className="h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 flex items-center justify-center"
            >
              <Flame className="h-4 w-4" />
            </Link>
            <Link
              href="/cuaderno"
              aria-label="Cuaderno"
              className="h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 text-slate-700 flex items-center justify-center"
            >
              <BookOpen className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              className="h-9 px-3 rounded-lg bg-slate-900 text-white font-medium text-xs flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Anotar
            </button>
          </div>
        </div>
      </header>

      {/* ================= Main Workspace ================= */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-5 lg:py-6">
          {children}
        </div>
      </main>

      {/* ================= Mobile / iPhone Bottom Tab Bar ================= */}
      <nav
        aria-label="Navegación principal"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-5 px-1 pt-1.5">
          {MOBILE_TABS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center py-1 transition ${
                  active ? "text-slate-900" : "text-slate-400"
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    active ? "text-indigo-600 stroke-[2.25]" : ""
                  }`}
                />
                <span
                  className={`text-[10px] mt-0.5 ${
                    active ? "font-semibold text-slate-900" : "font-medium"
                  }`}
                >
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      <QuickCaptureModal
        isOpen={quickOpen}
        onClose={() => setQuickOpen(false)}
      />
    </div>
  );
}
