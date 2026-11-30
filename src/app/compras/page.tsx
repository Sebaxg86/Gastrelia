"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  MessageCircle,
  TrendingUp,
  Trash2,
  X,
  Plus,
  Sparkles,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  buildWhatsAppUrl,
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

  const [tab, setTab] = useState<"list" | "suggested">("list");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Quick price log modal on a shopping list row
  const [pricingRow, setPricingRow] = useState<ShoppingItem | null>(null);
  const [pricingClosing, setPricingClosing] = useState(false);
  const [paidTotal, setPaidTotal] = useState("");
  const [paidQty, setPaidQty] = useState("");

  const closePriceModal = () => {
    if (!pricingRow || pricingClosing) return;
    setPricingClosing(true);
  };

  useEffect(() => {
    if (!pricingClosing) return;
    const t = setTimeout(() => {
      setPricingRow(null);
      setPricingClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [pricingClosing]);

  useEffect(() => {
    if (!pricingRow) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPricingClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pricingRow]);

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
    setHideDock(pricingRow !== null);
    return () => setHideDock(false);
  }, [pricingRow, setHideDock]);

  // Manual shopping items for active season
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

  // Order-derived missing ingredients (suggestions)
  const orderSuggestions = useMemo(() => {
    if (!activeSeason) return [];
    return getShoppingListForSeason(activeSeason.id, false).filter(
      (i) => i.toBuyQuantity > 0
    );
  }, [activeSeason, getShoppingListForSeason]);

  // Estimate cost for a manual shopping item
  const getItemEstimate = (it: ShoppingItem): number => {
    const ing = ingredients.find((x) => x.id === it.ingredientId);
    if (!ing) return 0;
    const sum = getIngredientPriceSummary(ing.id);
    const unitPrice = sum.latest?.unitPrice ?? 0;
    const baseQty = convertQuantityToBaseUnit(it.quantity, it.unit, ing.baseUnit);
    return Number((baseQty * unitPrice).toFixed(2));
  };

  // Group manual shopping list by supplier
  const groupedManual = useMemo(() => {
    const map = new Map<
      string,
      {
        supplierName: string;
        phone?: string;
        location?: string;
        rows: ShoppingItem[];
      }
    >();
    for (const row of seasonList) {
      const sup = suppliers.find((s) => s.id === row.supplierId);
      const key = sup?.id ?? "unassigned";
      const existing = map.get(key) ?? {
        supplierName: sup?.name ?? "Sin proveedor asignado",
        phone: sup?.whatsapp || sup?.phone,
        location: sup?.location,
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
      notes: "Sugerido por pedidos confirmados",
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

  const openPriceLog = (row: ShoppingItem) => {
    setPricingClosing(false);
    setPricingRow(row);
    setPaidQty(String(row.quantity));
    const est = getItemEstimate(row);
    setPaidTotal(est > 0 ? String(Math.round(est)) : "");
  };

  const handleSavePriceAndBuy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingRow || !activeSeason) return;
    const price = parseFloat(paidTotal);
    const qty = parseFloat(paidQty) || pricingRow.quantity;
    if (isNaN(price) || price <= 0) return;

    addPriceEntry({
      ingredientId: pricingRow.ingredientId,
      supplierId: pricingRow.supplierId,
      seasonId: activeSeason.id,
      price,
      packageQuantity: qty,
      packageUnit: pricingRow.unit,
      entryType: "purchase",
      recordedAt: new Date().toISOString().slice(0, 10),
      notes: "Comprado desde Lista de Compras",
    });
    if (!pricingRow.isPurchased) {
      toggleShoppingItemPurchased(pricingRow.id);
    }
    closePriceModal();
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Lista de Compras
        </h1>
        {tab === "list" && purchasedCount > 0 && (
          <button
            type="button"
            onClick={() => {
              if (activeSeason) clearPurchasedShoppingItems(activeSeason.id);
            }}
            className="cursor-pointer h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition-all"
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
          onClick={() => setTab("list")}
          className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
            tab === "list"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Mi lista ({pendingCount})
        </button>
        <button
          type="button"
          onClick={() => setTab("suggested")}
          className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
            tab === "suggested"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Faltantes de pedidos ({orderSuggestions.length})
        </button>
      </div>

      {/* Compact KPI Bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Por comprar</p>
          <p className="text-lg font-semibold text-indigo-600 tabular-nums">
            {pendingCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Estimado</p>
          <p className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatMXN(pendingEstimatedTotal)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Comprados</p>
          <p className="text-lg font-semibold text-emerald-600 tabular-nums">
            {purchasedCount}
          </p>
        </div>
      </div>

      {/* Tab Content */}
      <div key={tab} className="animate-tab-enter">
        {tab === "suggested" ? (
          /* ================= TAB 2: FALTANTES CALCULADOS DE PEDIDOS ================= */
          <div className="space-y-3">
            {orderSuggestions.length > 0 && (
              <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-indigo-50/70 border border-indigo-200/70">
                <p className="text-xs text-indigo-950 font-medium inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  Calculado según tus pedidos confirmados descontando tu stock.
                </p>
                <button
                  type="button"
                  onClick={importAllSuggestions}
                  className="cursor-pointer h-8 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 active:scale-95 transition-all shrink-0"
                >
                  + Pasar todos a Mi lista
                </button>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2.5 px-4 font-semibold">Insumo</th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Necesario
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Stock
                      </th>
                      <th className="py-2.5 px-3 font-semibold text-right">
                        Falta
                      </th>
                      <th className="py-2.5 px-4 font-semibold text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orderSuggestions.map((s) => (
                      <tr key={s.ingredient.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-medium text-slate-900">
                            {s.ingredient.name}
                          </p>
                          {s.supplier && (
                            <p className="text-[11px] text-slate-400">
                              {s.supplier.name}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right text-slate-600 tabular-nums whitespace-nowrap">
                          {s.totalQuantity} {s.unit}
                        </td>
                        <td className="py-3 px-3 text-right text-emerald-700 tabular-nums whitespace-nowrap">
                          {s.stockQuantity} {s.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-indigo-600 tabular-nums whitespace-nowrap">
                          {s.toBuyQuantity} {s.unit}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => importSuggestionToList(s)}
                            className="cursor-pointer h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 active:scale-95 inline-flex items-center gap-1 transition-all"
                          >
                            <Plus className="h-3 w-3" />
                            A lista
                          </button>
                        </td>
                      </tr>
                    ))}
                    {orderSuggestions.length === 0 && (
                      <tr>
                        <td
                          colSpan={5}
                          className="py-10 text-center text-slate-400"
                        >
                          ¡Todo cubierto! Tu inventario actual alcanza para tus
                          pedidos confirmados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        ) : groupedManual.length === 0 ? (
          /* ================= EMPTY MANUAL LIST ================= */
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-700">
              Tu lista de compras está vacía
            </p>
            <p className="text-xs text-slate-400">
              Toca el botón <strong>+</strong> abajo y elige{" "}
              <strong>Agregar a compras</strong>, o revisa{" "}
              <strong>Faltantes de pedidos</strong>.
            </p>
          </div>
        ) : (
          /* ================= TAB 1: MI LISTA AGRUPADA POR PROVEEDOR ================= */
          <div className="space-y-4">
            {groupedManual.map(([key, group]) => {
              const pendingRows = group.rows.filter((r) => !r.isPurchased);
              const groupEst = pendingRows.reduce(
                (s, r) => s + getItemEstimate(r),
                0
              );
              const waText = `Hola ${group.supplierName}, necesito pedir:\n${pendingRows
                .map((r) => {
                  const ing = ingredients.find((i) => i.id === r.ingredientId);
                  return `• ${r.quantity} ${r.unit} de ${ing?.name ?? "Insumo"}${
                    r.notes ? ` (${r.notes})` : ""
                  }`;
                })
                .join("\n")}`;

              return (
                <section
                  key={key}
                  className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-semibold text-slate-900">
                        {group.supplierName}
                      </h2>
                      {group.location && (
                        <p className="text-[11px] text-slate-500">
                          {group.location}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold text-slate-700 tabular-nums">
                        {formatMXN(groupEst)}
                      </span>
                      {group.phone && pendingRows.length > 0 && (
                        <a
                          href={buildWhatsAppUrl(group.phone, waText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cursor-pointer h-7 px-2.5 rounded-md bg-emerald-600 text-white text-[11px] font-medium inline-flex items-center gap-1 hover:bg-emerald-700 active:scale-95 transition-all"
                        >
                          <MessageCircle className="h-3 w-3" />
                          Pedir
                        </a>
                      )}
                    </div>
                  </div>

                  <table className="w-full text-left text-xs">
                    <tbody className="divide-y divide-slate-100">
                      {group.rows.map((row) => {
                        const ing = ingredients.find(
                          (i) => i.id === row.ingredientId
                        );
                        const est = getItemEstimate(row);

                        return (
                          <tr
                            key={row.id}
                            className={
                              row.isPurchased
                                ? "bg-emerald-50/35"
                                : "hover:bg-slate-50"
                            }
                          >
                            <td className="py-3 px-4">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleShoppingItemPurchased(row.id)
                                }
                                className="cursor-pointer flex items-start gap-2.5 text-left group"
                              >
                                {row.isPurchased ? (
                                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                                ) : (
                                  <Circle className="h-4 w-4 text-slate-300 group-hover:text-indigo-500 shrink-0 mt-0.5 transition-colors" />
                                )}
                                <div>
                                  <p
                                    className={`font-medium ${
                                      row.isPurchased
                                        ? "line-through text-slate-400"
                                        : "text-slate-900"
                                    }`}
                                  >
                                    {ing?.name ?? "Insumo"}
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    Stock actual: {ing?.stockQuantity ?? 0}{" "}
                                    {ing?.baseUnit}
                                    {row.notes ? ` · ${row.notes}` : ""}
                                  </p>
                                </div>
                              </button>
                            </td>
                            <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {row.quantity} {row.unit}
                            </td>
                            <td className="py-3 px-3 text-right text-slate-500 tabular-nums whitespace-nowrap hidden sm:table-cell">
                              {est > 0 ? formatMXN(est) : "—"}
                            </td>
                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openPriceLog(row)}
                                  className="cursor-pointer h-7 px-2.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 hover:bg-slate-100 active:scale-95 inline-flex items-center gap-1 transition-all"
                                >
                                  <TrendingUp className="h-3 w-3 text-indigo-600" />
                                  Precio
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteShoppingItem(row.id)}
                                  className="cursor-pointer h-7 w-7 rounded-md text-slate-300 hover:text-rose-600 hover:bg-rose-50 active:scale-90 inline-flex items-center justify-center transition-all"
                                  aria-label="Quitar"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </section>
              );
            })}
          </div>
        )}
      </div>

      {/* Log Market Price Modal (updates price history + marks bought + updates stock) */}
      {pricingRow && (
        <div
          onClick={closePriceModal}
          className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center bg-slate-950/35 backdrop-blur-md p-0 sm:p-4 ${
            pricingClosing
              ? "modal-backdrop-out pointer-events-none"
              : "modal-backdrop-in pointer-events-auto"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden ${
              pricingClosing ? "modal-card-out" : "modal-card-in"
            }`}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <TrendingUp className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900 truncate">
                    {ingredients.find((i) => i.id === pricingRow.ingredientId)
                      ?.name ?? "Registrar precio"}
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    Registra el pago y suma a tu inventario
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closePriceModal}
                className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150 shrink-0"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSavePriceAndBuy}>
              <div className="p-5 grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Pagado (MXN)
                  </label>
                  <div className="relative">
                    <span className="text-xs font-semibold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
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
                      className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50/80 pl-7 pr-3 text-xs font-semibold text-slate-900 tabular-nums hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    Cant. ({pricingRow.unit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.01"
                    required
                    value={paidQty}
                    onChange={(e) => setPaidQty(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-200 bg-slate-50/80 px-3 text-xs font-semibold text-slate-900 tabular-nums hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150"
                  />
                </div>
              </div>
              <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex justify-end pb-safe">
                <button
                  type="submit"
                  className="cursor-pointer w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150 shadow-sm"
                >
                  {pricingRow.isPurchased
                    ? "Guardar precio en historial"
                    : "Guardar precio y sumar a inventario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
