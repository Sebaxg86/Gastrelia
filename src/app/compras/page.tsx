"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  TrendingUp,
  Trash2,
  X,
  Plus,
  ShoppingCart,
  ChevronRight,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import { useConfirm } from "@/lib/confirm-dialog";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  convertQuantityToBaseUnit,
  formatMXN,
  type ShoppingItem,
} from "@/types/gastrelia";

const SHOPPING_FILTER_OPTIONS = [
  { value: "all", label: "Todos", dotClass: "bg-slate-400" },
  { value: "pending", label: "Por comprar", dotClass: "bg-indigo-500" },
  { value: "purchased", label: "Comprados", dotClass: "bg-emerald-500" },
];

export default function ComprasPage() {
  const {
    activeSeason,
    ingredients,
    suppliers,
    shoppingItems,
    addShoppingItem,
    toggleShoppingItemPurchased,
    deleteShoppingItem,
    clearPurchasedShoppingItems,
    getShoppingListForSeason,
    getIngredientPriceSummary,
    addPriceEntry,
  } = useGastrelia();

  const { setFilterConfig, setHideDock } = useFloatingFilter();
  const confirm = useConfirm();

  const [tab, setTab] = useState<"list" | "suggested">("list");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Detail & price modal for a shopping list row
  const [activeRow, setActiveRow] = useState<ShoppingItem | null>(null);
  const [modalClosing, setModalClosing] = useState(false);
  const [paidTotal, setPaidTotal] = useState("");
  const [paidQty, setPaidQty] = useState("");

  const closeRowModal = () => {
    if (!activeRow || modalClosing) return;
    setModalClosing(true);
  };

  useEffect(() => {
    if (!modalClosing) return;
    const t = setTimeout(() => {
      setActiveRow(null);
      setModalClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [modalClosing]);

  useEffect(() => {
    if (!activeRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeRow]);

  useEffect(() => {
    if (tab === "list") {
      setFilterConfig({
        title: "Filtrar lista de compras",
        value: statusFilter,
        options: SHOPPING_FILTER_OPTIONS,
        onChange: setStatusFilter,
      });
    } else {
      setFilterConfig(null);
    }
    return () => setFilterConfig(null);
  }, [tab, statusFilter, setFilterConfig]);

  useEffect(() => {
    setHideDock(activeRow !== null);
    return () => setHideDock(false);
  }, [activeRow, setHideDock]);

  const seasonList = useMemo(() => {
    if (!activeSeason) return [];
    return shoppingItems
      .filter((it) => it.seasonId === activeSeason.id)
      .filter((it) => {
        if (statusFilter === "pending") return !it.isPurchased;
        if (statusFilter === "purchased") return it.isPurchased;
        return true;
      });
  }, [shoppingItems, activeSeason, statusFilter]);

  const allSeasonManual = useMemo(
    () =>
      activeSeason
        ? shoppingItems.filter((it) => it.seasonId === activeSeason.id)
        : [],
    [shoppingItems, activeSeason]
  );

  const orderSuggestions = useMemo(() => {
    if (!activeSeason) return [];
    return getShoppingListForSeason(activeSeason.id, false).filter(
      (i) => i.toBuyQuantity > 0
    );
  }, [activeSeason, getShoppingListForSeason]);

  const getItemEstimate = (it: ShoppingItem): number => {
    const ing = ingredients.find((x) => x.id === it.ingredientId);
    if (!ing) return 0;
    const sum = getIngredientPriceSummary(ing.id);
    const unitPrice = sum.latest?.unitPrice ?? 0;
    const baseQty = convertQuantityToBaseUnit(it.quantity, it.unit, ing.baseUnit);
    return Number((baseQty * unitPrice).toFixed(2));
  };

  const groupedManual = useMemo(() => {
    const map = new Map<
      string,
      {
        supplierName: string;
        rows: ShoppingItem[];
      }
    >();
    for (const row of seasonList) {
      const sup = suppliers.find((s) => s.id === row.supplierId);
      const key = sup?.id ?? "unassigned";
      const existing = map.get(key) ?? {
        supplierName: sup?.name ?? "Sin proveedor",
        rows: [],
      };
      existing.rows.push(row);
      map.set(key, existing);
    }
    return Array.from(map.entries());
  }, [seasonList, suppliers]);

  const pendingCount = allSeasonManual.filter((x) => !x.isPurchased).length;
  const purchasedCount = allSeasonManual.filter((x) => x.isPurchased).length;
  const pendingEstimatedTotal = allSeasonManual
    .filter((x) => !x.isPurchased)
    .reduce((sum, row) => sum + getItemEstimate(row), 0);

  const importSuggestionToList = (s: (typeof orderSuggestions)[number]) => {
    if (!activeSeason) return;
    addShoppingItem({
      seasonId: activeSeason.id,
      ingredientId: s.ingredient.id,
      supplierId: s.supplier?.id,
      quantity: s.toBuyQuantity,
      unit: s.unit,
      notes: "",
    });
  };

  const importAllSuggestions = () => {
    if (!activeSeason) return;
    const alreadyPendingIngIds = new Set(
      allSeasonManual.filter((x) => !x.isPurchased).map((x) => x.ingredientId)
    );
    for (const s of orderSuggestions) {
      if (!alreadyPendingIngIds.has(s.ingredient.id)) {
        importSuggestionToList(s);
      }
    }
    setTab("list");
  };

  const openRowModal = (row: ShoppingItem) => {
    setModalClosing(false);
    setActiveRow(row);
    setPaidQty(String(row.quantity));
    const est = getItemEstimate(row);
    setPaidTotal(est > 0 ? String(Math.round(est)) : "");
  };

  const handleSavePriceAndBuy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRow || !activeSeason) return;
    const price = parseFloat(paidTotal);
    const qty = parseFloat(paidQty) || activeRow.quantity;
    if (isNaN(price) || price <= 0) return;

    addPriceEntry({
      ingredientId: activeRow.ingredientId,
      supplierId: activeRow.supplierId,
      seasonId: activeSeason.id,
      price,
      packageQuantity: qty,
      packageUnit: activeRow.unit,
      entryType: "purchase",
      recordedAt: new Date().toISOString().slice(0, 10),
      notes: "Comprado desde Lista de Compras",
    });
    if (!activeRow.isPurchased) {
      toggleShoppingItemPurchased(activeRow.id);
    }
    closeRowModal();
  };

  const activeIngredient = activeRow
    ? ingredients.find((i) => i.id === activeRow.ingredientId)
    : null;
  const activeSupplier = activeRow
    ? suppliers.find((s) => s.id === activeRow.supplierId)
    : null;

  return (
    <div className="space-y-4 min-w-0">
      <StickyPageHeader>
        {/* Clean Header */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-baseline gap-3">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              Lista de Compras
            </h1>
            {tab === "list" && pendingEstimatedTotal > 0 && (
              <span className="text-xs sm:text-sm font-semibold text-slate-500 tabular-nums">
                Est. {formatMXN(pendingEstimatedTotal)}
              </span>
            )}
          </div>
          {tab === "list" && purchasedCount > 0 && (
            <button
              type="button"
              onClick={async () => {
                if (!activeSeason) return;
                const ok = await confirm({
                  title: `¿Limpiar ${purchasedCount} comprados?`,
                  description:
                    "Se quitarán de tu lista de compras los insumos ya marcados (tu inventario se conserva).",
                  confirmLabel: "Limpiar",
                  tone: "warning",
                });
                if (ok) clearPurchasedShoppingItems(activeSeason.id);
              }}
              className="cursor-pointer h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition-all"
            >
              Limpiar comprados ({purchasedCount})
            </button>
          )}
        </div>

        {/* Full-Width Animated Segmented Control */}
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
              tab === "suggested" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => {
              if (tab !== "list") {
                setTabAnimated(true);
                setTab("list");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
              tab === "list"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Mi lista ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab !== "suggested") {
                setTabAnimated(true);
                setTab("suggested");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
              tab === "suggested"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Faltantes ({orderSuggestions.length})
          </button>
        </div>
      </StickyPageHeader>

      {/* Tab Content */}
      <div key={tab} className={tabAnimated ? "animate-tab-enter" : ""}>
        {tab === "suggested" ? (
          /* ================= TAB 2: FALTANTES DE PEDIDOS ================= */
          <div className="space-y-4">
            {orderSuggestions.length > 0 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={importAllSuggestions}
                  className="cursor-pointer h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Pasar todos a Mi lista
                </button>
              </div>
            )}

            {orderSuggestions.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                <p className="text-base font-semibold text-slate-900">
                  Todo cubierto
                </p>
                <p className="text-sm text-slate-400">
                  Tu inventario actual alcanza para tus pedidos confirmados.
                </p>
              </div>
            ) : (
              <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100">
                {orderSuggestions.map((s) => (
                  <div
                    key={s.ingredient.id}
                    className="px-5 py-4 flex items-center justify-between gap-4 hover:bg-slate-50/80 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm sm:text-[15px] font-semibold text-slate-900 truncate">
                        {s.ingredient.name}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                        Stock {s.stockQuantity} {s.unit} · Necesitas{" "}
                        {s.totalQuantity} {s.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-sm font-bold text-indigo-600 tabular-nums">
                        {s.toBuyQuantity} {s.unit}
                      </span>
                      <button
                        type="button"
                        onClick={() => importSuggestionToList(s)}
                        className="cursor-pointer h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 active:scale-95 inline-flex items-center gap-1 transition-all"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Agregar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : groupedManual.length === 0 ? (
          /* ================= EMPTY MANUAL LIST ================= */
          <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <ShoppingCart className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-slate-900">
              Tu lista está vacía
            </p>
            <p className="text-sm text-slate-400">
              Usa el botón <strong>+</strong> abajo para agregar insumos por
              comprar.
            </p>
          </div>
        ) : (
          /* ================= TAB 1: MI LISTA LIMPIA POR PROVEEDOR ================= */
          <div className="space-y-4">
            {groupedManual.map(([key, group]) => {
              const pendingRows = group.rows.filter((r) => !r.isPurchased);
              const groupEst = pendingRows.reduce(
                (s, r) => s + getItemEstimate(r),
                0
              );

              return (
                <section
                  key={key}
                  className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs"
                >
                  <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-3">
                    <h2 className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                      {group.supplierName}
                    </h2>
                    {groupEst > 0 && (
                      <span className="text-xs sm:text-sm font-semibold text-slate-500 tabular-nums shrink-0">
                        {formatMXN(groupEst)}
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100">
                    {group.rows.map((row) => {
                      const ing = ingredients.find(
                        (i) => i.id === row.ingredientId
                      );

                      return (
                        <div
                          key={row.id}
                          className={`px-5 py-4 flex items-center justify-between gap-3 transition-colors ${
                            row.isPurchased
                              ? "bg-emerald-50/35"
                              : "hover:bg-slate-50/70"
                          }`}
                        >
                          {/* Tap Check to mark bought & update inventory */}
                          <button
                            type="button"
                            onClick={() => toggleShoppingItemPurchased(row.id)}
                            className="cursor-pointer flex items-center gap-3.5 min-w-0 flex-1 text-left group"
                          >
                            {row.isPurchased ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                            ) : (
                              <Circle className="h-5 w-5 text-slate-300 group-hover:text-indigo-500 shrink-0 transition-colors" />
                            )}
                            <div className="min-w-0">
                              <p
                                className={`text-sm sm:text-[15px] font-semibold truncate ${
                                  row.isPurchased
                                    ? "line-through text-slate-400"
                                    : "text-slate-900"
                                }`}
                              >
                                {ing?.name ?? "Insumo"}
                              </p>
                              {row.notes && (
                                <p className="text-xs text-slate-400 truncate mt-0.5">
                                  {row.notes}
                                </p>
                              )}
                            </div>
                          </button>

                          {/* Quantity + Tap to open Price / Detail Modal */}
                          <button
                            type="button"
                            onClick={() => openRowModal(row)}
                            className="cursor-pointer flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl hover:bg-slate-100 active:scale-95 transition-all shrink-0"
                          >
                            <span
                              className={`text-sm sm:text-[15px] font-bold tabular-nums ${
                                row.isPurchased
                                  ? "text-slate-400"
                                  : "text-slate-900"
                              }`}
                            >
                              {row.quantity} {row.unit}
                            </span>
                            <ChevronRight className="h-4 w-4 text-slate-300" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* ================= ITEM DETAIL & PRICE MODAL ================= */}
      {activeRow && (
        <div
          onClick={closeRowModal}
          className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center bg-slate-950/40 backdrop-blur-md p-0 sm:p-4 ${
            modalClosing
              ? "modal-backdrop-out pointer-events-none"
              : "modal-backdrop-in pointer-events-auto"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden ${
              modalClosing ? "modal-card-out" : "modal-card-in"
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <TrendingUp className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-base font-bold text-slate-900 truncate">
                    {activeIngredient?.name ?? "Insumo"}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {activeSupplier?.name ?? "Sin proveedor"} · Stock:{" "}
                    {activeIngredient?.stockQuantity ?? 0}{" "}
                    {activeIngredient?.baseUnit}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeRowModal}
                className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center shrink-0 transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePriceAndBuy}>
              <div className="p-5 space-y-4">
                <p className="text-xs font-medium text-slate-500">
                  Registra cuánto pagaste para actualizar tu historial de
                  precios y sumar la compra al inventario.
                </p>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Total pagado (MXN)
                    </label>
                    <div className="relative">
                      <span className="text-sm font-semibold text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                        $
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        autoFocus
                        placeholder="0.00"
                        value={paidTotal}
                        onChange={(e) => setPaidTotal(e.target.value)}
                        className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-3 text-sm font-semibold text-slate-900 tabular-nums hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                      Cantidad ({activeRow.unit})
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      required
                      value={paidQty}
                      onChange={(e) => setPaidQty(e.target.value)}
                      className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 text-sm font-semibold text-slate-900 tabular-nums hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                    />
                  </div>
                </div>
              </div>

              <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 pb-safe">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirm({
                      title: `¿Quitar "${activeIngredient?.name ?? "insumo"}"?`,
                      description: "Se quitará este insumo de tu lista de compras.",
                      confirmLabel: "Quitar",
                    });
                    if (ok) {
                      deleteShoppingItem(activeRow.id);
                      closeRowModal();
                    }
                  }}
                  className="cursor-pointer h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-95 inline-flex items-center gap-1.5 shrink-0 transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                  Quitar
                </button>
                <button
                  type="submit"
                  className="cursor-pointer flex-1 h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all shadow-sm"
                >
                  {activeRow.isPurchased
                    ? "Guardar precio"
                    : "Guardar y sumar stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
