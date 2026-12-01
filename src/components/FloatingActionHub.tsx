"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Plus,
  ShoppingBag,
  ShoppingCart,
  TrendingUp,
  Wallet,
  CreditCard,
  Users,
  Store,
  ChefHat,
  Gift,
  PackageCheck,
  Package,
  Scale,
  BookOpen,
  CalendarRange,
  X,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import { useFloatingFilter } from "@/lib/floating-filter";
import { OrderFormModal } from "@/components/OrderFormModal";
import { RecipeFormModal } from "@/components/RecipeFormModal";
import { PackageFormModal } from "@/components/PackageFormModal";
import { SupplierFormModal } from "@/components/SupplierFormModal";
import { NoteFormModal } from "@/components/NoteFormModal";
import { SeasonFormModal } from "@/components/SeasonFormModal";
import { TransactionFormModal } from "@/components/TransactionFormModal";
import {
  QuickActionModals,
  type QuickModalKind,
} from "@/components/QuickActionModals";

type FabActionId = "order" | "recipe" | "package" | "season" | QuickModalKind;

interface FabActionDef {
  id: FabActionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  area: "operacion" | "catalogo" | "gestion";
}

const ALL_ACTIONS: Record<FabActionId, FabActionDef> = {
  order: {
    id: "order",
    label: "Nuevo pedido",
    icon: ShoppingBag,
    area: "operacion",
  },
  shopping: {
    id: "shopping",
    label: "Agregar a compras",
    icon: ShoppingCart,
    area: "operacion",
  },
  payment: {
    id: "payment",
    label: "Registrar pago",
    icon: CreditCard,
    area: "operacion",
  },
  client: {
    id: "client",
    label: "Nuevo cliente",
    icon: Users,
    area: "operacion",
  },
  price: {
    id: "price",
    label: "Registrar precio",
    icon: TrendingUp,
    area: "catalogo",
  },
  ingredient: {
    id: "ingredient",
    label: "Agregar insumo",
    icon: Package,
    area: "catalogo",
  },
  comparison: {
    id: "comparison",
    label: "Agregar comparativa",
    icon: Scale,
    area: "catalogo",
  },
  stock: {
    id: "stock",
    label: "Actualizar inventario",
    icon: PackageCheck,
    area: "catalogo",
  },
  recipe: {
    id: "recipe",
    label: "Nueva receta",
    icon: ChefHat,
    area: "catalogo",
  },
  package: {
    id: "package",
    label: "Nuevo paquete",
    icon: Gift,
    area: "catalogo",
  },
  supplier: {
    id: "supplier",
    label: "Nuevo proveedor",
    icon: Store,
    area: "catalogo",
  },
  expense: {
    id: "expense",
    label: "Gasto / ingreso",
    icon: Wallet,
    area: "gestion",
  },
  note: {
    id: "note",
    label: "Nota rápida",
    icon: BookOpen,
    area: "gestion",
  },
  season: {
    id: "season",
    label: "Nueva temporada",
    icon: CalendarRange,
    area: "gestion",
  },
};

const AREA_SECTIONS: {
  id: "operacion" | "catalogo" | "gestion";
  title: string;
  items: FabActionId[];
}[] = [
  {
    id: "operacion",
    title: "Operación",
    items: ["order", "shopping", "payment", "client"],
  },
  {
    id: "catalogo",
    title: "Catálogo e Inventario",
    items: [
      "package",
      "recipe",
      "ingredient",
      "comparison",
      "price",
      "stock",
      "supplier",
    ],
  },
  {
    id: "gestion",
    title: "Finanzas y Gestión",
    items: ["expense", "note", "season"],
  },
];

function getPrioritiesForPath(
  pathname: string,
  fabContext: string | null
): FabActionId[] {
  if (fabContext === "precios:insumos") {
    return ["ingredient", "stock", "price"];
  }
  if (fabContext === "precios:comparativa") {
    return ["comparison", "supplier", "price"];
  }
  if (fabContext === "pedidos:clients") {
    return ["client", "order", "payment"];
  }
  if (fabContext === "pedidos:orders") {
    return ["order", "payment", "client"];
  }
  if (fabContext === "recetario:packages") {
    return ["package", "recipe", "price"];
  }
  if (fabContext === "recetario:recipes") {
    return ["recipe", "package", "price"];
  }
  if (fabContext === "cocina:pedidos") {
    return ["order", "shopping", "stock"];
  }
  if (fabContext === "finanzas:receivables") {
    return ["payment", "expense", "order"];
  }
  if (fabContext === "finanzas:ledger") {
    return ["expense", "payment"];
  }
  if (pathname.startsWith("/pedidos")) return ["order", "payment", "client"];
  if (pathname.startsWith("/compras")) return ["shopping", "stock", "price"];
  if (pathname.startsWith("/precios")) return ["ingredient", "stock", "price"];
  if (pathname.startsWith("/recetario")) return ["package", "recipe", "price"];
  if (pathname.startsWith("/proveedores")) return ["supplier", "comparison", "price"];
  if (pathname.startsWith("/finanzas")) return ["expense", "payment"];
  if (pathname.startsWith("/cuaderno")) return ["note", "shopping"];
  if (pathname.startsWith("/temporadas")) return ["season", "order", "expense"];
  if (pathname.startsWith("/cocina")) return ["shopping", "stock", "order"];
  return ["order", "shopping", "price"];
}

export function FloatingActionHub() {
  const pathname = usePathname();
  const {
    filterConfig,
    hideDock,
    fabContext,
    quickModalRequest,
    clearQuickModalRequest,
  } = useFloatingFilter();

  const [openMenu, setOpenMenu] = useState<"none" | "add" | "filter">("none");
  const menuOpen = openMenu === "add";
  const filterOpen = openMenu === "filter";
  const anyOverlayOpen = openMenu !== "none";

  const [activeModal, setActiveModal] = useState<FabActionId | null>(null);
  const [presetIngredientId, setPresetIngredientId] = useState<
    string | undefined
  >(undefined);
  const dockHidden = hideDock || activeModal !== null;

  useEffect(() => {
    if (!quickModalRequest) return;
    setOpenMenu("none");
    setPresetIngredientId(quickModalRequest.ingredientId);
    setActiveModal(quickModalRequest.kind);
    clearQuickModalRequest();
  }, [quickModalRequest, clearQuickModalRequest]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenMenu("none");
        setActiveModal(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    setOpenMenu("none");
  }, [pathname]);

  const { contextualActions, generalSections } = useMemo(() => {
    const priorities = getPrioritiesForPath(pathname, fabContext);
    const pSet = new Set<FabActionId>(priorities);

    // Closest to the (+) button: primary contextual actions stacked vertically
    const contextual = [...priorities].reverse().map((id) => ALL_ACTIONS[id]);

    // Above that: remaining actions grouped by area in 2 compact columns
    const sections = AREA_SECTIONS.map((sec) => ({
      ...sec,
      actions: sec.items
        .filter((id) => !pSet.has(id))
        .map((id) => ALL_ACTIONS[id]),
    })).filter((sec) => sec.actions.length > 0);

    return { contextualActions: contextual, generalSections: sections };
  }, [pathname, fabContext]);

  const quickModalKind: QuickModalKind | null =
    activeModal &&
    activeModal !== "order" &&
    activeModal !== "recipe" &&
    activeModal !== "package" &&
    activeModal !== "supplier" &&
    activeModal !== "note" &&
    activeModal !== "season" &&
    activeModal !== "expense"
      ? activeModal
      : null;

  return (
    <>
      {/* Full-Screen Frosted Blur Backdrop */}
      <div
        onClick={() => setOpenMenu("none")}
        aria-hidden={!anyOverlayOpen}
        className={`fixed inset-0 z-40 backdrop-blur-md bg-slate-950/35 ${
          activeModal !== null
            ? "opacity-0 pointer-events-none transition-none"
            : anyOverlayOpen
            ? "opacity-100 pointer-events-auto transition-opacity duration-250 ease-out"
            : "opacity-0 pointer-events-none transition-opacity duration-250 ease-out"
        }`}
      />

      {/* Persistent Floating Dock (+ Button & Contextual White Filter Button) */}
      <div
        className={`fixed bottom-[calc(5.15rem+env(safe-area-inset-bottom,0px))] right-4 lg:bottom-7 lg:right-auto lg:left-[calc(50%+8rem)] lg:-translate-x-1/2 z-[45] flex flex-col items-end lg:items-center pointer-events-none ${
          dockHidden
            ? "opacity-0 scale-90 translate-y-2 transition-all duration-150 ease-out"
            : "opacity-100 scale-100 translate-y-0 transition-all duration-300 ease-out"
        }`}
      >
        {/* ================= ADD MENU: Floating White Pills (2 Cols by Area) + Contextual Vertical Stack ================= */}
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpenMenu("none");
          }}
          className={`mb-3.5 w-[calc(100vw-2rem)] max-w-[460px] lg:w-[580px] xl:w-[640px] lg:max-w-[calc(100vw-19rem)] max-h-[calc(100dvh-11.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] lg:max-h-none overflow-y-auto lg:overflow-visible no-scrollbar overscroll-contain py-1 flex flex-col items-end lg:items-center gap-3 lg:gap-4 ${
            menuOpen && !dockHidden ? "pointer-events-auto" : "pointer-events-none"
          } ${filterOpen || activeModal !== null ? "hidden" : ""}`}
        >
          {/* 1. General Actions — Classic Floating White Pills in 2 Wide Columns Separated by Area */}
          {generalSections.length > 0 && (
            <div className="w-full space-y-3 lg:space-y-3.5">
              {generalSections.map((sec, sIdx) => {
                const reverseSecIdx = generalSections.length - 1 - sIdx;
                const baseDelay = menuOpen
                  ? 50 + reverseSecIdx * 35
                  : sIdx * 18;

                return (
                  <div key={sec.id} className="space-y-1.5 lg:space-y-2">
                    {/* Floating Area Label */}
                    <div
                      style={{ transitionDelay: `${baseDelay}ms` }}
                      className={`flex items-center gap-2.5 px-2 transition-all duration-250 ease-out ${
                        menuOpen
                          ? "opacity-100 translate-y-0"
                          : "opacity-0 translate-y-3"
                      }`}
                    >
                      <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-white/95 drop-shadow-[0_1px_3px_rgba(15,23,42,0.7)] whitespace-nowrap">
                        {sec.title}
                      </span>
                      <span className="h-px flex-1 bg-white/30 rounded-full" />
                    </div>

                    {/* 2-Column Floating White Pills */}
                    <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
                      {sec.actions.map((action, aIdx) => {
                        const Icon = action.icon;
                        const itemDelay = menuOpen
                          ? baseDelay + aIdx * 18
                          : sIdx * 12;

                        return (
                          <button
                            key={action.id}
                            type="button"
                            onClick={() => {
                              setOpenMenu("none");
                              setActiveModal(action.id);
                            }}
                            style={{ transitionDelay: `${itemDelay}ms` }}
                            className={`cursor-pointer group w-full flex items-center justify-between gap-1.5 sm:gap-2 pl-3.5 sm:pl-4 pr-2 sm:pr-2.5 h-10 sm:h-12 rounded-full bg-white text-slate-800 border border-slate-200/90 shadow-lg shadow-slate-900/15 hover:bg-slate-50 hover:border-slate-300 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 transition-all duration-250 ease-out ${
                              menuOpen && !dockHidden
                                ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
                                : "opacity-0 translate-y-4 scale-95 pointer-events-none"
                            }`}
                          >
                            <span className="text-[12px] sm:text-[13px] font-medium text-slate-800 truncate">
                              {action.label}
                            </span>
                            <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-slate-100 text-slate-600 group-hover:bg-indigo-50 group-hover:text-indigo-600 flex items-center justify-center shrink-0 transition-colors">
                              <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 2. Contextual Priority Actions — Vertical Stack in Black */}
          <div className="w-full flex flex-col items-end lg:items-center gap-2 lg:gap-2.5">
            {contextualActions.map((action, idx) => {
              const Icon = action.icon;
              const reverseIdx = contextualActions.length - 1 - idx;
              const delayMs = menuOpen ? reverseIdx * 28 : idx * 14;

              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    setOpenMenu("none");
                    setActiveModal(action.id);
                  }}
                  style={{ transitionDelay: `${delayMs}ms` }}
                  className={`cursor-pointer group w-[min(248px,76%)] sm:w-[calc(50%-0.3125rem)] flex items-center justify-between gap-2 pl-4 pr-2.5 h-11 sm:h-12 rounded-full bg-slate-900 text-white border border-slate-800 shadow-lg shadow-slate-900/25 hover:bg-slate-800 hover:border-slate-700 hover:-translate-y-0.5 hover:shadow-xl active:scale-95 transition-all duration-250 ease-out ${
                    menuOpen && !dockHidden
                      ? "opacity-100 translate-y-0 scale-100 pointer-events-auto"
                      : "opacity-0 translate-y-4 scale-95 pointer-events-none"
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                    <span className="text-[13px] font-medium text-white truncate">
                      {action.label}
                    </span>
                  </span>
                  <span className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-white/15 text-indigo-300 group-hover:bg-indigo-500/30 group-hover:text-indigo-200 flex items-center justify-center shrink-0 transition-colors">
                    <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ================= FILTER MENU: Vertical Stack with Color Dots ================= */}
        {filterConfig && (
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpenMenu("none");
            }}
            className={`mb-3.5 max-h-[calc(100dvh-11.5rem-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px))] lg:max-h-none overflow-y-auto lg:overflow-visible no-scrollbar overscroll-contain py-1 flex flex-col items-end lg:items-center gap-2 lg:gap-2.5 transition-all duration-300 ${
              filterOpen && !dockHidden
                ? "pointer-events-auto"
                : "pointer-events-none"
            } ${menuOpen ? "hidden" : ""}`}
          >
            {filterConfig.options.map((opt, idx) => {
              const isSelected = filterConfig.value === opt.value;
              const reverseIdx = filterConfig.options.length - 1 - idx;
              const delayMs = filterOpen ? reverseIdx * 24 : idx * 14;

              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    filterConfig.onChange(opt.value);
                    setOpenMenu("none");
                  }}
                  style={{ transitionDelay: `${delayMs}ms` }}
                  className={`cursor-pointer flex items-center gap-2.5 pl-3.5 pr-3 h-10 sm:h-11 rounded-full border shadow-lg shrink-0 transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
                    isSelected
                      ? "bg-slate-900 text-white border-slate-800 shadow-slate-900/25"
                      : "bg-white text-slate-800 border-slate-200/90 shadow-slate-900/10 hover:bg-slate-50"
                  } ${
                    filterOpen
                      ? "opacity-100 translate-y-0 scale-100"
                      : "opacity-0 translate-y-4 scale-95"
                  }`}
                >
                  <span
                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                      opt.dotClass ?? "bg-slate-400"
                    }`}
                  />
                  <span className="text-xs font-medium whitespace-nowrap">
                    {opt.label}
                  </span>
                  <span
                    className={`h-6 w-6 rounded-full flex items-center justify-center shrink-0 ${
                      isSelected
                        ? "bg-indigo-500 text-white"
                        : "bg-slate-100 text-transparent"
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* ================= Buttons Row (Active glides to center) ================= */}
        <div
          className={`flex items-center justify-center ${
            dockHidden ? "pointer-events-none" : "pointer-events-auto"
          }`}
        >
          {/* Main Floating (+) Button */}
          <div
            className={`relative flex items-center justify-center transition-all duration-300 ease-out ${
              filterOpen
                ? "w-0 opacity-0 scale-0 pointer-events-none overflow-hidden"
                : "w-14 lg:w-[72px] opacity-100 scale-100"
            }`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-6 lg:-inset-10 rounded-full blur-2xl transition-all duration-300 ${
                menuOpen ? "opacity-100 scale-110" : "opacity-85 scale-100"
              }`}
              style={{
                background:
                  "radial-gradient(circle, rgba(79,70,229,0.45) 0%, rgba(15,23,42,0.24) 45%, rgba(15,23,42,0) 72%)",
              }}
            />
            <button
              type="button"
              onClick={() =>
                setOpenMenu((prev) => (prev === "add" ? "none" : "add"))
              }
              aria-label={
                menuOpen ? "Cerrar menú rápido" : "Añadir cualquier cosa"
              }
              aria-expanded={menuOpen}
              className={`cursor-pointer relative h-14 w-14 lg:h-[72px] lg:w-[72px] rounded-full text-white shadow-2xl ring-1 ring-white/20 flex items-center justify-center transition-all duration-300 ease-out hover:scale-105 active:scale-95 shrink-0 ${
                menuOpen
                  ? "bg-indigo-600 shadow-indigo-600/35"
                  : "bg-slate-900 shadow-slate-900/35 hover:bg-slate-800"
              }`}
            >
              <Plus
                className={`h-6 w-6 lg:h-8 lg:w-8 stroke-[2.25] transition-transform duration-300 ease-out ${
                  menuOpen ? "rotate-45" : "rotate-0"
                }`}
              />
            </button>
          </div>

          {filterConfig && (
            <div
              className={`transition-all duration-300 ease-out ${
                anyOverlayOpen ? "w-0" : "w-2.5 lg:w-3.5"
              }`}
            />
          )}

          {/* White Contextual Filter Button */}
          {filterConfig && (
            <div
              className={`relative flex items-center justify-center transition-all duration-300 ease-out ${
                menuOpen
                  ? "w-0 opacity-0 scale-0 pointer-events-none overflow-hidden"
                  : "w-12 lg:w-16 opacity-100 scale-100"
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-4 lg:-inset-8 rounded-full blur-xl transition-all duration-300 ${
                  filterOpen ? "opacity-95 scale-110" : "opacity-75 scale-100"
                }`}
                style={{
                  background:
                    "radial-gradient(circle, rgba(148,163,184,0.38) 0%, rgba(15,23,42,0.14) 48%, rgba(15,23,42,0) 72%)",
                }}
              />
              <button
                type="button"
                onClick={() =>
                  setOpenMenu((prev) =>
                    prev === "filter" ? "none" : "filter"
                  )
                }
                aria-label={filterConfig.title}
                aria-expanded={filterOpen}
                className={`cursor-pointer relative h-12 w-12 lg:h-16 lg:w-16 rounded-full border shadow-xl flex items-center justify-center transition-all duration-300 ease-out hover:scale-105 active:scale-95 shrink-0 ${
                  filterOpen
                    ? "bg-indigo-600 text-white border-indigo-500 shadow-indigo-600/30"
                    : "bg-white text-slate-800 border-slate-200/90 shadow-slate-900/15 hover:bg-slate-50"
                }`}
              >
                {filterOpen ? (
                  <X className="h-5 w-5 lg:h-6 lg:w-6 stroke-[2.25]" />
                ) : (
                  <SlidersHorizontal className="h-5 w-5 lg:h-6 lg:w-6 stroke-[2]" />
                )}
                {!filterOpen && filterConfig.value !== "all" && (
                  <span className="absolute top-2 right-2 lg:top-2.5 lg:right-2.5 h-2.5 w-2.5 rounded-full bg-indigo-600 ring-2 ring-white" />
                )}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Full & Quick Modals */}
      <OrderFormModal
        isOpen={activeModal === "order"}
        onClose={() => setActiveModal(null)}
      />
      <RecipeFormModal
        isOpen={activeModal === "recipe"}
        onClose={() => setActiveModal(null)}
      />
      <PackageFormModal
        isOpen={activeModal === "package"}
        onClose={() => setActiveModal(null)}
      />
      <SupplierFormModal
        isOpen={activeModal === "supplier"}
        onClose={() => setActiveModal(null)}
      />
      <NoteFormModal
        isOpen={activeModal === "note"}
        onClose={() => setActiveModal(null)}
      />
      <SeasonFormModal
        isOpen={activeModal === "season"}
        onClose={() => setActiveModal(null)}
      />
      <TransactionFormModal
        isOpen={activeModal === "expense"}
        onClose={() => setActiveModal(null)}
      />
      <QuickActionModals
        activeModal={quickModalKind}
        presetIngredientId={presetIngredientId}
        onClose={() => {
          setActiveModal(null);
          setPresetIngredientId(undefined);
        }}
      />
    </>
  );
}
