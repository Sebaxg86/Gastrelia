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
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  BASE_UNITS,
  SUPPLIER_CATEGORIES,
  TRANSACTION_CATEGORIES,
  formatMXN,
  getOrderPaidAmount,
  type BaseUnit,
  type PaymentMethod,
  type PriceEntryType,
  type SupplierCategory,
  type TransactionCategory,
  type TransactionType,
} from "@/types/gastrelia";
import { OrderFormModal } from "@/components/OrderFormModal";
import { RecipeFormModal } from "@/components/RecipeFormModal";

type FabActionId =
  | "order"
  | "payment"
  | "price"
  | "stock"
  | "expense"
  | "client"
  | "supplier"
  | "recipe"
  | "note";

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

/**
 * Devuelve las acciones prioritarias para la ruta actual.
 * El orden visual del menú coloca los prioritarios más cerca del botón (+) abajo.
 */
function getPrioritiesForPath(pathname: string): FabActionId[] {
  if (pathname.startsWith("/pedidos")) {
    return ["order", "payment", "client"];
  }
  if (pathname.startsWith("/precios")) {
    return ["price", "stock", "supplier"];
  }
  if (pathname.startsWith("/compras")) {
    return ["stock", "price", "expense"];
  }
  if (pathname.startsWith("/recetario")) {
    return ["recipe", "price", "stock"];
  }
  if (pathname.startsWith("/proveedores")) {
    return ["supplier", "price"];
  }
  if (pathname.startsWith("/finanzas")) {
    return ["expense", "payment"];
  }
  if (pathname.startsWith("/cuaderno")) {
    return ["note", "price"];
  }
  if (pathname.startsWith("/cocina")) {
    return ["order", "stock", "note"];
  }
  return ["order", "price", "expense", "stock"];
}

export function FloatingActionHub() {
  const pathname = usePathname();
  const {
    ingredients,
    suppliers,
    orders,
    clients,
    activeSeason,
    addPriceEntry,
    setIngredientStock,
    adjustIngredientStock,
    addTransaction,
    addOrderPayment,
    addClient,
    addSupplier,
    addNote,
  } = useGastrelia();

  const { filterConfig, hideDock } = useFloatingFilter();

  const [openMenu, setOpenMenu] = useState<"none" | "add" | "filter">("none");
  const menuOpen = openMenu === "add";
  const filterOpen = openMenu === "filter";
  const anyOverlayOpen = openMenu !== "none";
  const [activeModal, setActiveModal] = useState<FabActionId | null>(null);
  const dockHidden = hideDock || activeModal !== null;
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Form states for lightweight inline modals
  const [ingId, setIngId] = useState("");
  const [supId, setSupId] = useState("");
  const [priceVal, setPriceVal] = useState("");
  const [pkgQty, setPkgQty] = useState("1");
  const [pkgUnit, setPkgUnit] = useState<BaseUnit>("kg");
  const [entryType, setEntryType] = useState<PriceEntryType>("purchase");

  const [stockMode, setStockMode] = useState<"add" | "set">("add");
  const [stockQty, setStockQty] = useState("");

  const [txType, setTxType] = useState<TransactionType>("expense");
  const [txCategory, setTxCategory] = useState<TransactionCategory>("insumos");
  const [txAmount, setTxAmount] = useState("");
  const [txMethod, setTxMethod] = useState<PaymentMethod>("efectivo");
  const [txDesc, setTxDesc] = useState("");

  const [payOrderId, setPayOrderId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("transferencia");

  const [cliName, setCliName] = useState("");
  const [cliPhone, setCliPhone] = useState("");
  const [cliDietary, setCliDietary] = useState("");

  const [supName, setSupName] = useState("");
  const [supCat, setSupCat] = useState<SupplierCategory>("mercado");
  const [supPhone, setSupPhone] = useState("");
  const [supLoc, setSupLoc] = useState("");

  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");

  // Close on Escape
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

  // Close menus on route change
  useEffect(() => {
    setOpenMenu("none");
  }, [pathname]);

  const { orderedActions, prioritySet } = useMemo(() => {
    const priorities = getPrioritiesForPath(pathname);
    const pSet = new Set<FabActionId>(priorities);
    const others = (Object.keys(ALL_ACTIONS) as FabActionId[]).filter(
      (id) => !pSet.has(id)
    );
    // Put others on top and priorities closest to the floating button at bottom!
    const ordered = [...others, ...[...priorities].reverse()].map(
      (id) => ALL_ACTIONS[id]
    );
    return { orderedActions: ordered, prioritySet: pSet };
  }, [pathname]);

  const pendingOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === "cancelled") return false;
      return o.totalAmount - getOrderPaidAmount(o) > 0;
    });
  }, [orders]);

  const openAction = (id: FabActionId) => {
    setOpenMenu("none");
    setSavedMsg(null);
    if (id === "price" || id === "stock") {
      const first = ingredients[0];
      setIngId(first?.id ?? "");
      setPkgUnit(first?.baseUnit ?? "kg");
      setSupId(first?.preferredSupplierId ?? "");
      setPriceVal("");
      setPkgQty("1");
      setStockQty("");
      setStockMode("add");
    } else if (id === "payment") {
      const firstOrd = pendingOrders[0];
      setPayOrderId(firstOrd?.id ?? "");
      if (firstOrd) {
        const rem = Math.max(
          0,
          firstOrd.totalAmount - getOrderPaidAmount(firstOrd)
        );
        setPayAmount(String(rem));
      } else {
        setPayAmount("");
      }
    } else if (id === "expense") {
      setTxType("expense");
      setTxCategory("insumos");
      setTxAmount("");
      setTxDesc("");
    }
    setActiveModal(id);
  };

  const finishQuickSave = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => {
      setSavedMsg(null);
      setActiveModal(null);
    }, 550);
  };

  const inputClass =
    "w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500";
  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1";

  return (
    <>
      {/* Full-Screen Frosted Blur Backdrop (smooth enter & exit) */}
      <div
        onClick={() => setOpenMenu("none")}
        aria-hidden={!anyOverlayOpen}
        className={`fixed inset-0 z-40 transition-all duration-300 ease-out ${
          anyOverlayOpen
            ? "opacity-100 backdrop-blur-md bg-slate-950/30 pointer-events-auto"
            : "opacity-0 backdrop-blur-none bg-slate-950/0 pointer-events-none"
        }`}
      />

      {/* Persistent Floating Dock (+ Button & Contextual White Filter Button) */}
      <div
        className={`fixed bottom-20 right-5 lg:bottom-7 lg:right-auto lg:left-[calc(50%+8rem)] lg:-translate-x-1/2 z-50 flex flex-col items-end lg:items-center pointer-events-none transition-all duration-300 ease-out ${
          dockHidden ? "opacity-0 scale-90 translate-y-3" : "opacity-100 scale-100 translate-y-0"
        }`}
      >
        {/* Speed Dial Items (Add Mode) */}
        <div
          className={`mb-4 flex flex-col items-end lg:items-center gap-2.5 transition-all duration-300 ${
            menuOpen && !dockHidden ? "pointer-events-auto" : "pointer-events-none"
          } ${filterOpen ? "hidden" : ""}`}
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
                onClick={() => openAction(action.id)}
                style={{ transitionDelay: `${delayMs}ms` }}
                className={`group flex items-center gap-2.5 pl-4 pr-3 h-11 rounded-full border shadow-lg transition-all duration-250 ease-out active:scale-95 ${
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
              filterOpen && !dockHidden ? "pointer-events-auto" : "pointer-events-none"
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
                  className={`flex items-center gap-2.5 pl-3.5 pr-3 h-11 rounded-full border shadow-lg transition-all duration-250 ease-out active:scale-95 ${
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
              aria-label={menuOpen ? "Cerrar menú rápido" : "Añadir cualquier cosa"}
              aria-expanded={menuOpen}
              className={`relative h-16 w-16 lg:h-[72px] lg:w-[72px] rounded-full text-white shadow-2xl ring-1 ring-white/20 flex items-center justify-center transition-all duration-300 ease-out hover:scale-105 active:scale-95 shrink-0 ${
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

          {/* Smooth animated gap between the two buttons */}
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
                  setOpenMenu((prev) => (prev === "filter" ? "none" : "filter"))
                }
                aria-label={filterConfig.title}
                aria-expanded={filterOpen}
                className={`relative h-14 w-14 lg:h-16 lg:w-16 rounded-full border shadow-xl flex items-center justify-center transition-all duration-300 ease-out hover:scale-105 active:scale-95 shrink-0 ${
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

      {/* Full Modals Reused Directly */}
      <OrderFormModal
        isOpen={activeModal === "order"}
        onClose={() => setActiveModal(null)}
      />
      <RecipeFormModal
        isOpen={activeModal === "recipe"}
        onClose={() => setActiveModal(null)}
      />

      {/* Lightweight On-the-Fly Modals for Everything Else */}
      {activeModal &&
        activeModal !== "order" &&
        activeModal !== "recipe" && (
          <div
            className="fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 backdrop-blur-md p-0 sm:p-4"
            onClick={() => setActiveModal(null)}
          >
            <div
              className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-900">
                  {ALL_ACTIONS[activeModal].label}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto pb-safe">
                {savedMsg ? (
                  <p className="py-10 text-center text-sm font-semibold text-emerald-600">
                    ✓ {savedMsg}
                  </p>
                ) : activeModal === "price" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const p = parseFloat(priceVal);
                      const q = parseFloat(pkgQty) || 1;
                      if (!ingId || isNaN(p) || p <= 0) return;
                      addPriceEntry({
                        ingredientId: ingId,
                        supplierId: supId || undefined,
                        seasonId: activeSeason?.id,
                        price: p,
                        packageQuantity: q,
                        packageUnit: pkgUnit,
                        entryType,
                        recordedAt: new Date().toISOString().slice(0, 10),
                        notes: "",
                      });
                      finishQuickSave("Precio guardado");
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className={labelClass}>Insumo</label>
                      <select
                        value={ingId}
                        onChange={(e) => {
                          setIngId(e.target.value);
                          const i = ingredients.find(
                            (x) => x.id === e.target.value
                          );
                          if (i) {
                            setPkgUnit(i.baseUnit);
                            if (i.preferredSupplierId)
                              setSupId(i.preferredSupplierId);
                          }
                        }}
                        className={inputClass}
                      >
                        {ingredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name} ({i.baseUnit})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className={labelClass}>Precio</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          placeholder="185"
                          value={priceVal}
                          onChange={(e) => setPriceVal(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Cant.</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          value={pkgQty}
                          onChange={(e) => setPkgQty(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Unidad</label>
                        <select
                          value={pkgUnit}
                          onChange={(e) =>
                            setPkgUnit(e.target.value as BaseUnit)
                          }
                          className={inputClass}
                        >
                          {BASE_UNITS.map((u) => (
                            <option key={u.value} value={u.value}>
                              {u.value}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>Proveedor</label>
                        <select
                          value={supId}
                          onChange={(e) => setSupId(e.target.value)}
                          className={inputClass}
                        >
                          <option value="">Sin proveedor</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>Tipo</label>
                        <select
                          value={entryType}
                          onChange={(e) =>
                            setEntryType(e.target.value as PriceEntryType)
                          }
                          className={inputClass}
                        >
                          <option value="purchase">Compra</option>
                          <option value="quote">Cotización</option>
                        </select>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      Guardar precio
                    </button>
                  </form>
                ) : activeModal === "stock" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const q = parseFloat(stockQty);
                      if (!ingId || isNaN(q)) return;
                      if (stockMode === "add") {
                        adjustIngredientStock(ingId, q);
                      } else {
                        setIngredientStock(ingId, q);
                      }
                      finishQuickSave("Inventario actualizado");
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className={labelClass}>Insumo</label>
                      <select
                        value={ingId}
                        onChange={(e) => setIngId(e.target.value)}
                        className={inputClass}
                      >
                        {ingredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name} — Actual: {i.stockQuantity} {i.baseUnit}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100">
                      <button
                        type="button"
                        onClick={() => setStockMode("add")}
                        className={`h-8 rounded-md text-xs font-medium ${
                          stockMode === "add"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Sumar / Restar
                      </button>
                      <button
                        type="button"
                        onClick={() => setStockMode("set")}
                        className={`h-8 rounded-md text-xs font-medium ${
                          stockMode === "set"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Fijar exacto
                      </button>
                    </div>
                    <div>
                      <label className={labelClass}>
                        {stockMode === "add"
                          ? "Cantidad a sumar (usa negativo para restar)"
                          : "Cantidad exacta en inventario"}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder={stockMode === "add" ? "Ej. 5" : "Ej. 10"}
                        value={stockQty}
                        onChange={(e) => setStockQty(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      Actualizar inventario
                    </button>
                  </form>
                ) : activeModal === "expense" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const amt = parseFloat(txAmount);
                      if (!activeSeason || isNaN(amt) || amt <= 0) return;
                      addTransaction({
                        seasonId: activeSeason.id,
                        type: txType,
                        category: txCategory,
                        amount: amt,
                        paymentMethod: txMethod,
                        occurredAt: new Date().toISOString().slice(0, 10),
                        description: txDesc.trim(),
                      });
                      finishQuickSave("Movimiento registrado");
                    }}
                    className="space-y-3.5"
                  >
                    <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setTxType("expense");
                          setTxCategory("insumos");
                        }}
                        className={`h-8 rounded-md text-xs font-medium ${
                          txType === "expense"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Gasto
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTxType("income");
                          setTxCategory("venta_extra");
                        }}
                        className={`h-8 rounded-md text-xs font-medium ${
                          txType === "income"
                            ? "bg-slate-900 text-white"
                            : "text-slate-600"
                        }`}
                      >
                        Ingreso
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>Monto (MXN)</label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={txAmount}
                          onChange={(e) => setTxAmount(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Método</label>
                        <select
                          value={txMethod}
                          onChange={(e) =>
                            setTxMethod(e.target.value as PaymentMethod)
                          }
                          className={inputClass}
                        >
                          <option value="efectivo">Efectivo</option>
                          <option value="transferencia">Transferencia</option>
                          <option value="tarjeta">Tarjeta</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Categoría</label>
                      <select
                        value={txCategory}
                        onChange={(e) =>
                          setTxCategory(e.target.value as TransactionCategory)
                        }
                        className={inputClass}
                      >
                        {TRANSACTION_CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Concepto</label>
                      <input
                        type="text"
                        required
                        placeholder="Ej. Gas, charolas, ayudante..."
                        value={txDesc}
                        onChange={(e) => setTxDesc(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      Guardar
                    </button>
                  </form>
                ) : activeModal === "payment" ? (
                  pendingOrders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-500">
                      No hay pedidos con saldo pendiente.
                    </p>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const amt = parseFloat(payAmount);
                        if (!payOrderId || isNaN(amt) || amt <= 0) return;
                        addOrderPayment(payOrderId, {
                          amount: amt,
                          method: payMethod,
                          paidAt: new Date().toISOString().slice(0, 10),
                          notes: "Pago rápido",
                        });
                        finishQuickSave("Pago registrado");
                      }}
                      className="space-y-3.5"
                    >
                      <div>
                        <label className={labelClass}>Pedido</label>
                        <select
                          value={payOrderId}
                          onChange={(e) => {
                            const id = e.target.value;
                            setPayOrderId(id);
                            const o = pendingOrders.find((x) => x.id === id);
                            if (o) {
                              setPayAmount(
                                String(
                                  Math.max(
                                    0,
                                    o.totalAmount - getOrderPaidAmount(o)
                                  )
                                )
                              );
                            }
                          }}
                          className={inputClass}
                        >
                          {pendingOrders.map((o) => {
                            const cli = clients.find(
                              (c) => c.id === o.clientId
                            );
                            const rem = Math.max(
                              0,
                              o.totalAmount - getOrderPaidAmount(o)
                            );
                            return (
                              <option key={o.id} value={o.id}>
                                {cli?.name ?? "Cliente"} — Resta{" "}
                                {formatMXN(rem)}
                              </option>
                            );
                          })}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelClass}>Monto (MXN)</label>
                          <input
                            type="number"
                            step="1"
                            min="1"
                            required
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Método</label>
                          <select
                            value={payMethod}
                            onChange={(e) =>
                              setPayMethod(e.target.value as PaymentMethod)
                            }
                            className={inputClass}
                          >
                            <option value="transferencia">Transferencia</option>
                            <option value="efectivo">Efectivo</option>
                            <option value="tarjeta">Tarjeta</option>
                          </select>
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                      >
                        Registrar pago
                      </button>
                    </form>
                  )
                ) : activeModal === "client" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!cliName.trim()) return;
                      addClient({
                        name: cliName.trim(),
                        phone: cliPhone.trim(),
                        whatsapp: cliPhone.replace(/\D/g, ""),
                        address: "",
                        dietaryNotes: cliDietary.trim(),
                        notes: "",
                      });
                      setCliName("");
                      setCliPhone("");
                      setCliDietary("");
                      finishQuickSave("Cliente guardado");
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className={labelClass}>Nombre / Familia</label>
                      <input
                        type="text"
                        required
                        value={cliName}
                        onChange={(e) => setCliName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>WhatsApp</label>
                      <input
                        type="tel"
                        value={cliPhone}
                        onChange={(e) => setCliPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Preferencias / Alergias</label>
                      <input
                        type="text"
                        placeholder="Ej. Sin pasas"
                        value={cliDietary}
                        onChange={(e) => setCliDietary(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      Guardar cliente
                    </button>
                  </form>
                ) : activeModal === "supplier" ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!supName.trim()) return;
                      addSupplier({
                        name: supName.trim(),
                        category: supCat,
                        contactName: "",
                        phone: supPhone.trim(),
                        whatsapp: supPhone.replace(/\D/g, ""),
                        location: supLoc.trim(),
                        hours: "",
                        paymentMethods: "",
                        notes: "",
                        isFavorite: false,
                      });
                      setSupName("");
                      setSupPhone("");
                      setSupLoc("");
                      finishQuickSave("Proveedor guardado");
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className={labelClass}>Nombre</label>
                      <input
                        type="text"
                        required
                        value={supName}
                        onChange={(e) => setSupName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelClass}>Categoría</label>
                        <select
                          value={supCat}
                          onChange={(e) =>
                            setSupCat(e.target.value as SupplierCategory)
                          }
                          className={inputClass}
                        >
                          {SUPPLIER_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelClass}>WhatsApp</label>
                        <input
                          type="tel"
                          value={supPhone}
                          onChange={(e) => setSupPhone(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                    <div>
                      <label className={labelClass}>Ubicación</label>
                      <input
                        type="text"
                        value={supLoc}
                        onChange={(e) => setSupLoc(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      Guardar proveedor
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!noteTitle.trim()) return;
                      addNote({
                        title: noteTitle.trim(),
                        content: noteContent.trim(),
                        tags: [],
                        seasonId: activeSeason?.id,
                        isPinned: false,
                      });
                      setNoteTitle("");
                      setNoteContent("");
                      finishQuickSave("Nota guardada");
                    }}
                    className="space-y-3.5"
                  >
                    <div>
                      <label className={labelClass}>Título</label>
                      <input
                        type="text"
                        required
                        value={noteTitle}
                        onChange={(e) => setNoteTitle(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Detalle</label>
                      <textarea
                        rows={4}
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full h-10 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                    >
                      Guardar nota
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        )}
    </>
  );
}
