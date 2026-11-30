"use client";

import React, { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import {
  Plus,
  ShoppingBag,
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
  icon: React.ComponentType<{ className?: string }>;
}

const ALL_ACTIONS: Record<FabActionId, FabActionDef> = {
  order: { id: "order", label: "Nuevo pedido", icon: ShoppingBag },
  payment: { id: "payment", label: "Registrar pago", icon: CreditCard },
  price: { id: "price", label: "Registrar precio", icon: TrendingUp },
  stock: { id: "stock", label: "Actualizar inventario", icon: PackageCheck },
  expense: { id: "expense", label: "Registrar gasto / ingreso", icon: Wallet },
  client: { id: "client", label: "Nuevo cliente", icon: Users },
  supplier: { id: "supplier", label: "Nuevo proveedor", icon: Store },
  recipe: { id: "recipe", label: "Nueva receta", icon: ChefHat },
  note: { id: "note", label: "Nota rápida", icon: BookOpen },
};

function getPrioritiesForPath(pathname: string): FabActionId[] {
  if (pathname.startsWith("/pedidos")) return ["order", "payment", "client"];
  if (pathname.startsWith("/precios")) return ["price", "stock", "supplier"];
  if (pathname.startsWith("/compras")) return ["stock", "price", "expense"];
  if (pathname.startsWith("/recetario")) return ["recipe", "price", "stock"];
  if (pathname.startsWith("/proveedores")) return ["supplier", "price"];
  if (pathname.startsWith("/finanzas")) return ["expense", "payment"];
  if (pathname.startsWith("/cuaderno")) return ["note", "price"];
  if (pathname.startsWith("/cocina")) return ["order", "stock", "note"];
  return ["order", "price", "expense", "stock"];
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

  const { orderedActions, prioritySet } = useMemo(() => {
    const priorities = getPrioritiesForPath(pathname);
    const pSet = new Set<FabActionId>(priorities);
    const others = (Object.keys(ALL_ACTIONS) as FabActionId[]).filter(
      (id) => !pSet.has(id)
    );
    const ordered = [...others, ...[...priorities].reverse()].map(
      (id) => ALL_ACTIONS[id]
    );
    return { orderedActions: ordered, prioritySet: pSet };
  }, [pathname]);

  const quickModalKind: QuickModalKind | null =
    activeModal && activeModal !== "order" && activeModal !== "recipe"
      ? activeModal
      : null;

  return (
    <>
      {/* Full-Screen Frosted Blur Backdrop (instant handoff when a modal opens to avoid double-blur) */}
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
        {/* Speed Dial Items (Add Mode — instant hide when handing off to a modal so items never ghost behind it!) */}
        <div
          className={`mb-4 flex flex-col items-end lg:items-center gap-2.5 ${
            menuOpen && !dockHidden
              ? "pointer-events-auto"
              : "pointer-events-none"
          } ${filterOpen || activeModal !== null ? "hidden" : ""}`}
        >
          {orderedActions.map((action, idx) => {
            const Icon = action.icon;
            const isPriority = prioritySet.has(action.id);
            const reverseIdx = orderedActions.length - 1 - idx;
            const delayMs = menuOpen ? reverseIdx * 24 : idx * 14;

            return (
              <button
                key={action.id}
                type="button"
                onClick={() => {
                  setOpenMenu("none");
                  setActiveModal(action.id);
                }}
                style={{ transitionDelay: `${delayMs}ms` }}
                className={`cursor-pointer group flex items-center gap-2.5 pl-4 pr-3 h-11 rounded-full border shadow-lg transition-all duration-200 ease-out hover:-translate-y-0.5 active:scale-95 ${
                  isPriority
                    ? "bg-slate-900 text-white border-slate-800 shadow-slate-900/25 hover:bg-slate-800"
                    : "bg-white text-slate-800 border-slate-200/90 shadow-slate-900/10 hover:bg-slate-50"
                } ${
                  menuOpen
                    ? "opacity-100 translate-y-0 scale-100"
                    : "opacity-0 translate-y-4 scale-95"
                }`}
              >
                {isPriority && (
                  <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 shrink-0" />
                )}
                <span className="text-xs font-medium whitespace-nowrap">
                  {action.label}
                </span>
                <span
                  className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 ${
                    isPriority
                      ? "bg-white/15 text-indigo-300"
                      : "bg-slate-100 text-slate-600 group-hover:text-indigo-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Speed Dial Items (Filter Mode — with semantic color dots!) */}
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

        {/* Buttons Row: Active button glides to center, inactive button smoothly collapses */}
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

          {/* Smooth animated gap */}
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

      {/* Full Modals */}
      <OrderFormModal
        isOpen={activeModal === "order"}
        onClose={() => setActiveModal(null)}
      />
      <RecipeFormModal
        isOpen={activeModal === "recipe"}
        onClose={() => setActiveModal(null)}
      />

      {/* Polished Animated Quick Action Modals (with nested Supplier & Ingredient creation) */}
      <QuickActionModals
        activeModal={quickModalKind}
        onClose={() => setActiveModal(null)}
      />
    </>
  );
}
