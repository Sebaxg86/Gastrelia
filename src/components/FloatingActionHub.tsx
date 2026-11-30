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
  PackageCheck,
  BookOpen,
  X,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import { useFloatingFilter } from "@/lib/floating-filter";
import { OrderFormModal } from "@/components/OrderFormModal";
import { RecipeFormModal } from "@/components/RecipeFormModal";
import {
  QuickActionModals,
  type QuickModalKind,
} from "@/components/QuickActionModals";

type FabActionId = "order" | "recipe" | QuickModalKind;

interface FabActionDef {
  id: FabActionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  area: "operacion" | "catalogo" | "gestion";
}

const ALL_ACTIONS: Record<FabActionId, FabActionDef> = {
  order: {
    id: "order",
    label: "Nuevo pedido",
    shortLabel: "Pedido",
    icon: ShoppingBag,
    area: "operacion",
  },
  shopping: {
    id: "shopping",
    label: "Agregar a compras",
    shortLabel: "Por comprar",
    icon: ShoppingCart,
    area: "operacion",
  },
  payment: {
    id: "payment",
    label: "Registrar pago",
    shortLabel: "Pago",
    icon: CreditCard,
    area: "operacion",
  },
  client: {
    id: "client",
    label: "Nuevo cliente",
    shortLabel: "Cliente",
    icon: Users,
    area: "operacion",
  },
  price: {
    id: "price",
    label: "Registrar precio",
    shortLabel: "Precio",
    icon: TrendingUp,
    area: "catalogo",
  },
  stock: {
    id: "stock",
    label: "Actualizar inventario",
    shortLabel: "Inventario",
    icon: PackageCheck,
    area: "catalogo",
  },
  recipe: {
    id: "recipe",
    label: "Nueva receta",
    shortLabel: "Receta",
    icon: ChefHat,
    area: "catalogo",
  },
  supplier: {
    id: "supplier",
    label: "Nuevo proveedor",
    shortLabel: "Proveedor",
    icon: Store,
    area: "catalogo",
  },
  expense: {
    id: "expense",
    label: "Gasto / ingreso",
    shortLabel: "Gasto / Ing.",
    icon: Wallet,
    area: "gestion",
  },
  note: {
    id: "note",
    label: "Nota rápida",
    shortLabel: "Nota",
    icon: BookOpen,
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
    items: ["price", "stock", "recipe", "supplier"],
  },
  {
    id: "gestion",
    title: "Finanzas y Notas",
    items: ["expense", "note"],
  },
];

function getPrioritiesForPath(pathname: string): FabActionId[] {
  if (pathname.startsWith("/pedidos")) return ["order", "payment", "client"];
  if (pathname.startsWith("/compras")) return ["shopping", "stock", "price"];
  if (pathname.startsWith("/precios")) return ["price", "stock", "shopping"];
  if (pathname.startsWith("/recetario")) return ["recipe", "price", "shopping"];
  if (pathname.startsWith("/proveedores")) return ["supplier", "price"];
  if (pathname.startsWith("/finanzas")) return ["expense", "payment"];
  if (pathname.startsWith("/cuaderno")) return ["note", "shopping"];
  if (pathname.startsWith("/cocina")) return ["shopping", "stock", "order"];
  return ["order", "shopping", "price"];
}

export function FloatingActionHub() {
  const pathname = usePathname();
  const { filterConfig, hideDock } = useFloatingFilter();

  const [openMenu, setOpenMenu] = useState<"none" | "add" | "filter">("none");
  const menuOpen = openMenu === "add";
  const filterOpen = openMenu === "filter";
  const anyOverlayOpen = openMenu !== "none";

  const [activeModal, setActiveModal] = useState<FabActionId | null>(null);
  const dockHidden = hideDock || activeModal !== null;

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
    const priorities = getPrioritiesForPath(pathname);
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
  }, [pathname]);

  const quickModalKind: QuickModalKind | null =
    activeModal && activeModal !== "order" && activeModal !== "recipe"
      ? activeModal
      : null;

  return (
    <>
      {/* Full-Screen Frosted Blur Backdrop */}
      <div
        onClick={() => setOpenMenu("none")}
        aria-hidden={!anyOverlayOpen}
        className={`fixed inset-0 z-40 backdrop-blur-md bg-slate-950/30 ${
          activeModal !== null
            ? "opacity-0 pointer-events-none transition-none"
            : anyOverlayOpen
            ? "opacity-100 pointer-events-auto transition-opacity duration-250 ease-out"
            : "opacity-0 pointer-events-none transition-opacity duration-250 ease-out"
        }`}
      />

      {/* Persistent Floating Dock (+ Button & Contextual White Filter Button) */}
      <div
        className={`fixed bottom-20 right-5 lg:bottom-7 lg:right-auto lg:left-[calc(50%+8rem)] lg:-translate-x-1/2 z-[45] flex flex-col items-end lg:items-center pointer-events-none ${
          dockHidden
            ? "opacity-0 scale-90 translate-y-2 transition-all duration-150 ease-out"
            : "opacity-100 scale-100 translate-y-0 transition-all duration-300 ease-out"
        }`}
      >
        {/* ================= ADD MENU: 2-Col Categorized Panel + Contextual Vertical Stack ================= */}
        <div
          className={`mb-4 flex flex-col items-end lg:items-center gap-3 ${
            menuOpen && !dockHidden
              ? "pointer-events-auto"
              : "pointer-events-none"
          } ${filterOpen || activeModal !== null ? "hidden" : ""}`}
        >
          {/* 1. General Actions in 2 Columns Grouped by Area */}
          {generalSections.length > 0 && (
            <div
              style={{ transitionDelay: menuOpen ? "45ms" : "0ms" }}
              className={`w-[300px] sm:w-[348px] rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl p-3.5 space-y-3 transition-all duration-300 ease-out origin-bottom-right lg:origin-bottom ${
                menuOpen
                  ? "opacity-100 translate-y-0 scale-100"
                  : "opacity-0 translate-y-4 scale-95"
              }`}
            >
              {generalSections.map((sec, sIdx) => (
                <div
                  key={sec.id}
                  className={
                    sIdx > 0 ? "pt-2.5 border-t border-slate-100" : ""
                  }
                >
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 px-1 mb-1.5">
                    {sec.title}
                  </p>
                  <div className="grid grid-cols-2 gap-1.5">
                    {sec.actions.map((action) => {
                      const Icon = action.icon;
                      return (
                        <button
                          key={action.id}
                          type="button"
                          onClick={() => {
                            setOpenMenu("none");
                            setActiveModal(action.id);
                          }}
                          className="cursor-pointer group flex items-center gap-2 px-2.5 h-10 rounded-xl bg-slate-50/90 border border-slate-200/70 hover:bg-white hover:border-slate-300 hover:shadow-xs active:scale-[0.96] transition-all duration-150 text-left"
                        >
                          <span className="h-6 w-6 rounded-lg bg-white border border-slate-200/80 text-slate-600 group-hover:text-indigo-600 group-hover:border-indigo-200 flex items-center justify-center shrink-0 transition-colors">
                            <Icon className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-xs font-medium text-slate-800 truncate">
                            {action.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 2. Contextual Priority Actions — Vertical Stack Closest to the (+) Button */}
          <div className="flex flex-col items-end lg:items-center gap-2">
            {contextualActions.map((action, idx) => {
              const Icon = action.icon;
              const reverseIdx = contextualActions.length - 1 - idx;
              const delayMs = menuOpen ? reverseIdx * 30 : idx * 15;

              return (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => {
                    setOpenMenu("none");
                    setActiveModal(action.id);
                  }}
                  style={{ transitionDelay: `${delayMs}ms` }}
                  className={`cursor-pointer group flex items-center gap-2.5 pl-4 pr-3 h-11 rounded-full bg-slate-900 text-white border border-slate-800 shadow-lg shadow-slate-900/25 hover:bg-slate-800 hover:-translate-y-0.5 active:scale-95 transition-all duration-250 ease-out ${
                    menuOpen
                      ? "opacity-100 translate-y-0 scale-100"
                      : "opacity-0 translate-y-4 scale-95"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                  <span className="text-xs font-medium whitespace-nowrap">
                    {action.label}
                  </span>
                  <span className="h-7 w-7 rounded-full bg-white/15 text-indigo-300 flex items-center justify-center shrink-0">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ================= FILTER MENU: Vertical Stack with Color Dots ================= */}
        {filterConfig && (
          <div
            className={`mb-4 flex flex-col items-end lg:items-center gap-2.5 transition-all duration-300 ${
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
                  className={`cursor-pointer flex items-center gap-2.5 pl-3.5 pr-3 h-11 rounded-full border shadow-lg transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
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
                : "w-16 lg:w-[72px] opacity-100 scale-100"
            }`}
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-7 lg:-inset-10 rounded-full blur-2xl transition-all duration-300 ${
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
              className={`cursor-pointer relative h-16 w-16 lg:h-[72px] lg:w-[72px] rounded-full text-white shadow-2xl ring-1 ring-white/20 flex items-center justify-center transition-all duration-300 ease-out hover:scale-105 active:scale-95 shrink-0 ${
                menuOpen
                  ? "bg-indigo-600 shadow-indigo-600/35"
                  : "bg-slate-900 shadow-slate-900/35 hover:bg-slate-800"
              }`}
            >
              <Plus
                className={`h-7 w-7 lg:h-8 lg:w-8 stroke-[2.25] transition-transform duration-300 ease-out ${
                  menuOpen ? "rotate-45" : "rotate-0"
                }`}
              />
            </button>
          </div>

          {filterConfig && (
            <div
              className={`transition-all duration-300 ease-out ${
                anyOverlayOpen ? "w-0" : "w-3.5"
              }`}
            />
          )}

          {/* White Contextual Filter Button */}
          {filterConfig && (
            <div
              className={`relative flex items-center justify-center transition-all duration-300 ease-out ${
                menuOpen
                  ? "w-0 opacity-0 scale-0 pointer-events-none overflow-hidden"
                  : "w-14 lg:w-16 opacity-100 scale-100"
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -inset-5 lg:-inset-8 rounded-full blur-xl transition-all duration-300 ${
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
                className={`cursor-pointer relative h-14 w-14 lg:h-16 lg:w-16 rounded-full border shadow-xl flex items-center justify-center transition-all duration-300 ease-out hover:scale-105 active:scale-95 shrink-0 ${
                  filterOpen
                    ? "bg-indigo-600 text-white border-indigo-500 shadow-indigo-600/30"
                    : "bg-white text-slate-800 border-slate-200/90 shadow-slate-900/15 hover:bg-slate-50"
                }`}
              >
                {filterOpen ? (
                  <X className="h-6 w-6 stroke-[2.25]" />
                ) : (
                  <SlidersHorizontal className="h-5 w-5 lg:h-6 lg:w-6 stroke-[2]" />
                )}
                {!filterOpen && filterConfig.value !== "all" && (
                  <span className="absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full bg-indigo-600 ring-2 ring-white" />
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
      <QuickActionModals
        activeModal={quickModalKind}
        onClose={() => setActiveModal(null)}
      />
    </>
  );
}
