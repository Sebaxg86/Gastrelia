"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  TrendingUp,
  Store,
  BookOpen,
  CalendarRange,
  ChefHat,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  Flame,
  Cloud,
  HardDrive,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { FloatingFilterProvider } from "@/lib/floating-filter";
import { ConfirmDialogProvider } from "@/lib/confirm-dialog";
import { FloatingActionHub } from "@/components/FloatingActionHub";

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
  const router = useRouter();
  const { seasons, activeSeason, setActiveSeasonId, storageMode } =
    useGastrelia();

  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [leavingFromPath, setLeavingFromPath] = useState<string | null>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Derived synchronously on render -> ZERO 1-frame flash when pathname changes!
  const isLeaving = leavingFromPath !== null && leavingFromPath === pathname;

  // Scroll to top before browser paint on route change
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  // Clean up navigation timers when pathname settles
  useEffect(() => {
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    setLeavingFromPath(null);
    setPendingPath(null);
  }, [pathname]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    };
  }, []);

  const isPathActive = (targetPath: string, href: string) =>
    href === "/" ? targetPath === "/" : targetPath.startsWith(href);

  const handleNav = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0
      ) {
        return;
      }
      if (isPathActive(pathname, href)) {
        e.preventDefault();
        return;
      }
      e.preventDefault();
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);

      setPendingPath(href);
      setLeavingFromPath(pathname);

      navTimerRef.current = setTimeout(() => {
        router.push(href);
      }, 125);

      safetyTimerRef.current = setTimeout(() => {
        setLeavingFromPath(null);
        setPendingPath(null);
      }, 750);
    },
    [pathname, router]
  );

  const effectivePath = isLeaving && pendingPath ? pendingPath : pathname;

  return (
    <FloatingFilterProvider>
    <ConfirmDialogProvider>
    <div className="min-h-dvh flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* ================= iPad Landscape / Desktop Sidebar ================= */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        {/* Brand */}
        <div className="px-5 h-16 flex items-center justify-between border-b border-slate-100">
          <Link
            href="/"
            onClick={(e) => handleNav(e, "/")}
            className="flex items-center gap-2.5 active:scale-95 transition-transform"
          >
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

        {/* Season Switcher */}
        <div className="p-3.5 border-b border-slate-100">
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
                  const active = isPathActive(effectivePath, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={(e) => handleNav(e, item.href)}
                      className={`flex items-center gap-2.5 px-2.5 h-9 rounded-lg text-[13px] font-medium active:scale-[0.98] transition-all duration-200 ${
                        active
                          ? "bg-slate-900 text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors duration-200 ${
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
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 pt-[env(safe-area-inset-top,0px)]">
        <div className="h-[3.25rem] flex items-center justify-between gap-2">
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
              onClick={(e) => handleNav(e, "/compras")}
              aria-label="Compras"
              className={`h-9 w-9 rounded-lg border flex items-center justify-center active:scale-90 transition-all ${
                isPathActive(effectivePath, "/compras")
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <ShoppingCart className="h-4 w-4" />
            </Link>
            <Link
              href="/cocina"
              onClick={(e) => handleNav(e, "/cocina")}
              aria-label="Cocina"
              className={`h-9 w-9 rounded-lg border flex items-center justify-center active:scale-90 transition-all ${
                isPathActive(effectivePath, "/cocina")
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <Flame className="h-4 w-4" />
            </Link>
            <Link
              href="/cuaderno"
              onClick={(e) => handleNav(e, "/cuaderno")}
              aria-label="Cuaderno"
              className={`h-9 w-9 rounded-lg border flex items-center justify-center active:scale-90 transition-all ${
                isPathActive(effectivePath, "/cuaderno")
                  ? "bg-slate-900 text-white border-slate-900"
                  : "border-slate-200 bg-slate-50 text-slate-700"
              }`}
            >
              <BookOpen className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* ================= Main Workspace (Standardized Enter/Exit Page Transitions) ================= */}
      <main className="flex-1 min-w-0 w-full lg:pl-64 pb-44 lg:pb-36">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-7 py-5 lg:py-6">
          <div
            key={pathname}
            className={isLeaving ? "page-exit" : "page-enter"}
          >
            {children}
          </div>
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
            const active = isPathActive(effectivePath, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleNav(e, item.href)}
                className={`flex flex-col items-center justify-center py-1 active:scale-90 transition-all duration-150 ${
                  active ? "text-slate-900" : "text-slate-400"
                }`}
              >
                <Icon
                  className={`h-5 w-5 transition-colors ${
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

      <FloatingActionHub />
    </div>
    </ConfirmDialogProvider>
    </FloatingFilterProvider>
  );
}
