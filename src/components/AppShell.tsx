"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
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
  HardDrive,
  ShieldCheck,
  LogOut,
  X,
  LayoutGrid,
  ChevronDown,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { useGastrelia } from "@/lib/store";
import { FloatingFilterProvider } from "@/lib/floating-filter";
import { ConfirmDialogProvider, useConfirm } from "@/lib/confirm-dialog";
import { FloatingActionHub } from "@/components/FloatingActionHub";
import { GastreliaLogo } from "@/components/GastreliaLogo";
import { getOrderPaymentStatus } from "@/types/gastrelia";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass?: string;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Operación",
    items: [
      {
        href: "/",
        label: "Inicio",
        shortLabel: "Inicio",
        icon: LayoutDashboard,
        accentClass: "bg-slate-100 text-slate-700",
      },
      {
        href: "/pedidos",
        label: "Pedidos y Clientes",
        shortLabel: "Pedidos",
        icon: ShoppingBag,
        accentClass: "bg-indigo-50 text-indigo-600",
      },
      {
        href: "/compras",
        label: "Lista de Compras",
        shortLabel: "Compras",
        icon: ShoppingCart,
        accentClass: "bg-sky-50 text-sky-600",
      },
      {
        href: "/cocina",
        label: "Cocina",
        shortLabel: "Cocina",
        icon: Flame,
        accentClass: "bg-amber-50 text-amber-600",
      },
    ],
  },
  {
    title: "Catálogo",
    items: [
      {
        href: "/recetario",
        label: "Recetas y Paquetes",
        shortLabel: "Recetas",
        icon: ChefHat,
        accentClass: "bg-rose-50 text-rose-600",
      },
      {
        href: "/precios",
        label: "Insumos y Precios",
        shortLabel: "Precios",
        icon: TrendingUp,
        accentClass: "bg-emerald-50 text-emerald-600",
      },
      {
        href: "/proveedores",
        label: "Proveedores",
        shortLabel: "Proveedores",
        icon: Store,
        accentClass: "bg-violet-50 text-violet-600",
      },
    ],
  },
  {
    title: "Gestión",
    items: [
      {
        href: "/finanzas",
        label: "Finanzas",
        shortLabel: "Finanzas",
        icon: Wallet,
        accentClass: "bg-emerald-50 text-emerald-600",
      },
      {
        href: "/cuaderno",
        label: "Cuaderno",
        shortLabel: "Cuaderno",
        icon: BookOpen,
        accentClass: "bg-slate-100 text-slate-700",
      },
      {
        href: "/temporadas",
        label: "Temporadas",
        shortLabel: "Temporadas",
        icon: CalendarRange,
        accentClass: "bg-indigo-50 text-indigo-600",
      },
    ],
  },
];

// Primary 4 thumb-first destinations in the floating mobile dock (+ 5th "Más" launcher)
const MOBILE_PRIMARY_TABS: NavItem[] = [
  { href: "/", label: "Inicio", shortLabel: "Inicio", icon: LayoutDashboard },
  { href: "/pedidos", label: "Pedidos", shortLabel: "Pedidos", icon: ShoppingBag },
  { href: "/compras", label: "Compras", shortLabel: "Compras", icon: ShoppingCart },
  { href: "/finanzas", label: "Finanzas", shortLabel: "Finanzas", icon: Wallet },
];

const MOBILE_PRIMARY_HREFS = new Set(MOBILE_PRIMARY_TABS.map((t) => t.href));

function UserAvatar({
  avatarUrl,
  initials,
  sizeClass = "h-8 w-8 text-xs",
}: {
  avatarUrl: string | null;
  initials: string;
  sizeClass?: string;
}) {
  const [imgErr, setImgErr] = useState(false);

  if (avatarUrl && !imgErr) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={avatarUrl}
        alt={initials}
        referrerPolicy="no-referrer"
        onError={() => setImgErr(true)}
        className={`${sizeClass} rounded-full object-cover border border-slate-200 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold flex items-center justify-center shrink-0`}
    >
      {initials}
    </div>
  );
}

function SidebarAccountFooter({
  storageMode,
}: {
  storageMode: "supabase" | "local";
}) {
  const { profile, signOut } = useAuth();
  const confirm = useConfirm();

  const handleSignOut = async () => {
    const ok = await confirm({
      title: "¿Cerrar sesión?",
      description:
        "Tus datos quedan seguros en la nube. Tendrás que volver a entrar con Google para acceder.",
      confirmLabel: "Cerrar sesión",
      tone: "warning",
    });
    if (ok) await signOut();
  };

  if (!profile) {
    return (
      <div className="px-4 py-3 border-t border-slate-100">
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          {storageMode === "supabase" ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
              <span>Nube protegida</span>
            </>
          ) : (
            <>
              <HardDrive className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span>Modo local</span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="px-3 py-3 border-t border-slate-100 space-y-2">
      <div className="flex items-center gap-2.5 px-1.5">
        <UserAvatar
          avatarUrl={profile.avatarUrl}
          initials={profile.initials}
          sizeClass="h-8 w-8 text-[11px]"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-slate-900 truncate leading-tight">
            {profile.displayName}
          </p>
          <p className="text-[10px] text-emerald-600 font-medium inline-flex items-center gap-1 mt-0.5">
            <ShieldCheck className="h-3 w-3 shrink-0" />
            <span className="truncate">Nube protegida</span>
          </p>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
          className="cursor-pointer h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center shrink-0 transition-all"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function MobileAccountButton() {
  const { profile, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, 220);
    return () => clearTimeout(t);
  }, [closing]);

  if (!profile) return null;

  const closeSheet = () => {
    if (!open || closing) return;
    setClosing(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setClosing(false);
          setOpen(true);
        }}
        aria-label="Cuenta"
        className="cursor-pointer active:scale-90 transition-transform shrink-0 rounded-full ring-2 ring-white shadow-2xs"
      >
        <UserAvatar
          avatarUrl={profile.avatarUrl}
          initials={profile.initials}
          sizeClass="h-9 w-9 text-xs"
        />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={closeSheet}
            className={`fixed inset-0 z-50 flex items-end justify-center bg-slate-950/40 backdrop-blur-md p-0 ${
              closing
                ? "modal-backdrop-out pointer-events-none"
                : "modal-backdrop-in pointer-events-auto"
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full rounded-t-3xl bg-white border-t border-slate-200 shadow-2xl px-5 pt-2.5 pb-safe space-y-4 ${
                closing ? "modal-card-out" : "modal-card-in"
              }`}
            >
              {/* iOS Sheet Grab Handle */}
              <div className="flex justify-center pb-1">
                <div className="h-1 w-10 rounded-full bg-slate-300/80" />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar
                    avatarUrl={profile.avatarUrl}
                    initials={profile.initials}
                    sizeClass="h-11 w-11 text-sm"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 truncate">
                      {profile.displayName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {profile.email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeSheet}
                  aria-label="Cerrar"
                  className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 active:scale-90 flex items-center justify-center shrink-0 transition-transform"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="rounded-xl bg-emerald-50/80 border border-emerald-200/80 px-3.5 py-2.5 flex items-center gap-2 text-xs font-medium text-emerald-900">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Tu información está protegida y privada en la nube.</span>
              </div>

              <button
                type="button"
                onClick={async () => {
                  closeSheet();
                  await signOut();
                }}
                className="cursor-pointer w-full h-12 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold hover:bg-rose-100 active:scale-[0.98] inline-flex items-center justify-center gap-2 transition-all"
              >
                <LogOut className="h-4 w-4" />
                Cerrar sesión
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    seasons,
    activeSeason,
    setActiveSeasonId,
    storageMode,
    orders,
    shoppingItems,
  } = useGastrelia();

  const [pendingPath, setPendingPath] = useState<string | null>(null);
  const [leavingFromPath, setLeavingFromPath] = useState<string | null>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const safetyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Mobile "Más" full app-launcher bottom sheet
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreClosing, setMoreClosing] = useState(false);

  // Live lightweight badge counts for navigation cues (Mobile & Desktop)
  const navBadges = useMemo(() => {
    const seasonOrders = orders.filter(
      (o) =>
        (!activeSeason || o.seasonId === activeSeason.id) &&
        o.status !== "cancelled"
    );
    const pendingDelivery = seasonOrders.filter(
      (o) => o.status !== "delivered"
    ).length;
    const inKitchen = seasonOrders.filter(
      (o) => o.status !== "delivered" && Boolean(o.kitchenStage)
    ).length;
    const deliveredUnpaid = seasonOrders.filter(
      (o) => o.status === "delivered" && getOrderPaymentStatus(o).balance > 0
    ).length;
    const pendingShopping = activeSeason
      ? shoppingItems.filter(
          (it) => it.seasonId === activeSeason.id && !it.isPurchased
        ).length
      : 0;

    const map: Record<string, { count: number; urgent?: boolean }> = {};
    if (pendingDelivery > 0) map["/pedidos"] = { count: pendingDelivery };
    if (pendingShopping > 0) map["/compras"] = { count: pendingShopping };
    if (inKitchen > 0) map["/cocina"] = { count: inKitchen, urgent: true };
    if (deliveredUnpaid > 0) {
      map["/finanzas"] = { count: deliveredUnpaid, urgent: true };
    }
    return map;
  }, [orders, shoppingItems, activeSeason]);

  // Derived synchronously on render -> ZERO 1-frame flash when pathname changes!
  const isLeaving = leavingFromPath !== null && leavingFromPath === pathname;

  // Scroll to top before browser paint on route change
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [pathname]);

  // Clean up navigation timers & close More sheet when pathname settles
  useEffect(() => {
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    setLeavingFromPath(null);
    setPendingPath(null);
    setMoreOpen(false);
    setMoreClosing(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreClosing) return;
    const t = setTimeout(() => {
      setMoreOpen(false);
      setMoreClosing(false);
    }, 220);
    return () => clearTimeout(t);
  }, [moreClosing]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (safetyTimerRef.current) clearTimeout(safetyTimerRef.current);
    };
  }, []);

  const closeMoreSheet = useCallback(() => {
    if (!moreOpen || moreClosing) return;
    setMoreClosing(true);
  }, [moreOpen, moreClosing]);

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
      if (moreOpen) {
        setMoreOpen(false);
        setMoreClosing(false);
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
      }, 120);

      safetyTimerRef.current = setTimeout(() => {
        setLeavingFromPath(null);
        setPendingPath(null);
      }, 750);
    },
    [pathname, router, moreOpen]
  );

  const effectivePath = isLeaving && pendingPath ? pendingPath : pathname;
  const isSecondaryRouteActive = !Array.from(MOBILE_PRIMARY_HREFS).some((h) =>
    isPathActive(effectivePath, h)
  );
  const kitchenAlertCount = navBadges["/cocina"]?.count ?? 0;

  // Mobile "Más" App Sheet Portal (gives effortless 1-thumb access to ALL 10 sections!)
  const moreSheetPortal =
    moreOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            onClick={closeMoreSheet}
            className={`lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 backdrop-blur-md p-0 ${
              moreClosing
                ? "modal-backdrop-out pointer-events-none"
                : "modal-backdrop-in pointer-events-auto"
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-h-[86dvh] rounded-t-3xl bg-white border-t border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                moreClosing ? "modal-card-out" : "modal-card-in"
              }`}
            >
              {/* iOS Grab Handle */}
              <div className="flex justify-center pt-2.5 pb-1 shrink-0 bg-white">
                <div className="h-1 w-10 rounded-full bg-slate-300/80" />
              </div>

              {/* Header */}
              <div className="px-5 pb-3.5 pt-1 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GastreliaLogo className="h-8 w-8 shadow-2xs shrink-0" />
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 leading-tight">
                      Menú de Gastrelia
                    </h2>
                    <p className="text-xs text-slate-400 truncate">
                      {activeSeason?.name ?? "Temporada activa"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeMoreSheet}
                  aria-label="Cerrar menú"
                  className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 active:scale-90 flex items-center justify-center shrink-0 transition-transform"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Scrollable Grouped Sections Grid */}
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 pb-safe space-y-5">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title} className="space-y-2">
                    <p className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {group.title}
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {group.items.map((item) => {
                        const Icon = item.icon;
                        const active = isPathActive(effectivePath, item.href);
                        const badge = navBadges[item.href];

                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={(e) => handleNav(e, item.href)}
                            className={`relative flex items-center gap-3 p-3 rounded-2xl border active:scale-[0.97] transition-all ${
                              active
                                ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                                : "bg-slate-50/85 text-slate-800 border-slate-200/80 hover:bg-slate-100"
                            }`}
                          >
                            <div
                              className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                                active
                                  ? "bg-white/15 text-indigo-300"
                                  : item.accentClass ??
                                    "bg-white border border-slate-200 text-slate-600"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className={`text-[13px] font-semibold leading-tight truncate ${
                                  active ? "text-white" : "text-slate-900"
                                }`}
                              >
                                {item.shortLabel}
                              </p>
                              {badge && (
                                <p
                                  className={`text-[10px] font-semibold mt-0.5 tabular-nums ${
                                    active
                                      ? "text-indigo-200"
                                      : badge.urgent
                                      ? "text-amber-600"
                                      : "text-slate-400"
                                  }`}
                                >
                                  {badge.count}{" "}
                                  {item.href === "/cocina"
                                    ? badge.count === 1
                                      ? "comanda"
                                      : "comandas"
                                    : item.href === "/finanzas"
                                    ? "por cobrar"
                                    : item.href === "/compras"
                                    ? "pend."
                                    : "activos"}
                                </p>
                              )}
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <FloatingFilterProvider>
      <ConfirmDialogProvider>
        <div className="min-h-dvh flex flex-col lg:flex-row bg-slate-50 text-slate-900">
          {/* ================= iPad Landscape / Desktop Sidebar ================= */}
          <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200/90 z-30">
            {/* Brand */}
            <div className="px-5 h-16 flex items-center justify-between border-b border-slate-100">
              <Link
                href="/"
                onClick={(e) => handleNav(e, "/")}
                className="flex items-center gap-2.5 active:scale-95 transition-transform"
              >
                <GastreliaLogo className="h-8 w-8 shadow-xs" />
                <span className="text-base font-semibold tracking-tight text-slate-900">
                  Gastrelia
                </span>
              </Link>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 tabular-nums">
                {activeSeason?.year ?? "2026"}
              </span>
            </div>

            {/* Season Switcher */}
            <div className="p-3.5 border-b border-slate-100">
              <div className="relative">
                <select
                  value={activeSeason?.id ?? ""}
                  onChange={(e) => setActiveSeasonId(e.target.value)}
                  aria-label="Temporada activa"
                  className="cursor-pointer w-full h-9 appearance-none rounded-xl bg-slate-50 border border-slate-200 pl-3 pr-8 text-xs font-semibold text-slate-800 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                >
                  {seasons.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>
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
                      const badge = navBadges[item.href];
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={(e) => handleNav(e, item.href)}
                          className={`flex items-center justify-between gap-2 px-2.5 h-9 rounded-xl text-[13px] font-medium active:scale-[0.98] transition-all duration-200 ${
                            active
                              ? "bg-slate-900 text-white shadow-xs"
                              : "text-slate-600 hover:bg-slate-100/90 hover:text-slate-900"
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`h-4 w-4 shrink-0 transition-colors duration-200 ${
                                active ? "text-indigo-300" : "text-slate-400"
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badge && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums shrink-0 ${
                                active
                                  ? "bg-white/15 text-indigo-200"
                                  : badge.urgent
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {badge.count}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </nav>

            {/* Footer Account & Protected Sync Badge */}
            <SidebarAccountFooter storageMode={storageMode} />
          </aside>

          {/* ================= Mobile / iPhone 14 Minimal Top Bar ================= */}
          <header className="lg:hidden sticky top-0 z-30 bg-white/88 backdrop-blur-xl border-b border-slate-200/80 px-4 pt-[env(safe-area-inset-top,0px)]">
            <div className="h-12 flex items-center justify-between gap-3">
              {/* Brand Logo + Pill Season Switcher */}
              <div className="flex items-center gap-2.5 min-w-0">
                <Link
                  href="/"
                  onClick={(e) => handleNav(e, "/")}
                  aria-label="Inicio"
                  className="active:scale-90 transition-transform shrink-0"
                >
                  <GastreliaLogo className="h-7 w-7 shadow-2xs" />
                </Link>
                <div className="relative flex items-center min-w-0">
                  <select
                    value={activeSeason?.id ?? ""}
                    onChange={(e) => setActiveSeasonId(e.target.value)}
                    aria-label="Cambiar temporada"
                    className="appearance-none rounded-full bg-slate-100/90 border border-slate-200/80 pl-3.5 pr-8 h-9 text-sm font-semibold text-slate-900 focus:outline-none focus:border-indigo-500 truncate max-w-[205px]"
                  >
                    {seasons.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Right: Quick Cocina Shortcut (when live comandas exist) + Account */}
              <div className="flex items-center gap-2 shrink-0">
                {kitchenAlertCount > 0 && !isPathActive(effectivePath, "/cocina") && (
                  <Link
                    href="/cocina"
                    onClick={(e) => handleNav(e, "/cocina")}
                    aria-label={`Cocina: ${kitchenAlertCount} activas`}
                    className="h-9 px-3 rounded-full bg-amber-50 border border-amber-200/90 text-amber-800 text-xs font-bold inline-flex items-center gap-1 active:scale-90 transition-transform tabular-nums"
                  >
                    <Flame className="h-3.5 w-3.5 text-amber-500" />
                    {kitchenAlertCount}
                  </Link>
                )}
                <MobileAccountButton />
              </div>
            </div>
          </header>

          {/* ================= Main Workspace ================= */}
          <main className="flex-1 min-w-0 w-full lg:pl-64 pb-44 lg:pb-36">
            <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-6">
              <div
                key={pathname}
                className={isLeaving ? "page-exit" : "page-enter"}
              >
                {children}
              </div>
            </div>
          </main>

          {/* ================= Mobile / iPhone 14 Floating Glass Pill Bottom Dock ================= */}
          <nav
            aria-label="Navegación principal"
            className="lg:hidden fixed inset-x-3 bottom-[max(0.65rem,env(safe-area-inset-bottom,0px))] z-30 pointer-events-none flex justify-center"
          >
            <div className="pointer-events-auto w-full max-w-[420px] grid grid-cols-5 items-center gap-0.5 p-1.5 rounded-[24px] bg-white/90 backdrop-blur-2xl border border-slate-200/85 shadow-[0_14px_38px_-10px_rgba(15,23,42,0.24)] ring-1 ring-slate-900/[0.04]">
              {MOBILE_PRIMARY_TABS.map((item) => {
                const Icon = item.icon;
                const active = isPathActive(effectivePath, item.href);
                const badge = navBadges[item.href];

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleNav(e, item.href)}
                    className={`relative flex flex-col items-center justify-center h-[50px] rounded-[18px] active:scale-95 transition-all duration-200 ${
                      active
                        ? "bg-slate-900 text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <span className="relative">
                      <Icon
                        className={`h-[19px] w-[19px] transition-colors ${
                          active
                            ? "text-indigo-300 stroke-[2.2]"
                            : "stroke-[1.85]"
                        }`}
                      />
                      {badge && !active && (
                        <span
                          className={`absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full ring-2 ring-white ${
                            badge.urgent ? "bg-amber-500" : "bg-indigo-500"
                          }`}
                        />
                      )}
                    </span>
                    <span
                      className={`text-[10px] leading-none mt-1 tracking-tight ${
                        active ? "font-semibold text-white" : "font-medium"
                      }`}
                    >
                      {item.shortLabel}
                    </span>
                  </Link>
                );
              })}

              {/* 5th Slot: "Más" — Opens Full Blurred App Launcher for ALL 10 Modules */}
              <button
                type="button"
                onClick={() => {
                  setMoreClosing(false);
                  setMoreOpen(true);
                }}
                aria-label="Más secciones"
                aria-expanded={moreOpen}
                className={`cursor-pointer relative flex flex-col items-center justify-center h-[50px] rounded-[18px] active:scale-95 transition-all duration-200 ${
                  moreOpen || isSecondaryRouteActive
                    ? "bg-slate-900 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span className="relative">
                  <LayoutGrid
                    className={`h-[19px] w-[19px] transition-colors ${
                      moreOpen || isSecondaryRouteActive
                        ? "text-indigo-300 stroke-[2.2]"
                        : "stroke-[1.85]"
                    }`}
                  />
                  {kitchenAlertCount > 0 &&
                    !moreOpen &&
                    !isSecondaryRouteActive && (
                      <span className="absolute -top-0.5 -right-1.5 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white" />
                    )}
                </span>
                <span
                  className={`text-[10px] leading-none mt-1 tracking-tight ${
                    moreOpen || isSecondaryRouteActive
                      ? "font-semibold text-white"
                      : "font-medium"
                  }`}
                >
                  Más
                </span>
              </button>
            </div>
          </nav>

          {moreSheetPortal}
          <FloatingActionHub />
        </div>
      </ConfirmDialogProvider>
    </FloatingFilterProvider>
  );
}
