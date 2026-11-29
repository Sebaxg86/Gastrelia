"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  MessageCircle,
  TrendingUp,
  X,
  PackagePlus,
} from "lucide-react";
import { useGastrelia, type ShoppingListItem } from "@/lib/store";
import { buildWhatsAppUrl, formatMXN } from "@/types/gastrelia";

export default function ComprasPage() {
  const {
    activeSeason,
    getShoppingListForSeason,
    addPriceEntry,
    adjustIngredientStock,
  } = useGastrelia();

  const [includeQuoted, setIncludeQuoted] = useState(false);
  const [pricingItem, setPricingItem] = useState<ShoppingListItem | null>(null);
  const [paidTotal, setPaidTotal] = useState("");
  const [paidQty, setPaidQty] = useState("");
  const [priceNote, setPriceNote] = useState("");

  const items = useMemo(() => {
    if (!activeSeason) return [];
    return getShoppingListForSeason(activeSeason.id, includeQuoted);
  }, [activeSeason, includeQuoted, getShoppingListForSeason]);

  const groupedBySupplier = useMemo(() => {
    const map = new Map<
      string,
      {
        supplierName: string;
        phone?: string;
        location?: string;
        items: ShoppingListItem[];
      }
    >();
    for (const item of items) {
      const key = item.supplier?.id ?? "unassigned";
      const existing = map.get(key) ?? {
        supplierName: item.supplier?.name ?? "Sin proveedor asignado",
        phone: item.supplier?.whatsapp || item.supplier?.phone,
        location: item.supplier?.location,
        items: [],
      };
      existing.items.push(item);
      map.set(key, existing);
    }
    return Array.from(map.entries());
  }, [items]);

  const totalEstimatedBudget = useMemo(
    () => items.reduce((sum, i) => sum + i.estimatedCost, 0),
    [items]
  );

  const coveredCount = items.filter((i) => i.toBuyQuantity === 0).length;

  const handleQuickBuyToInventory = (item: ShoppingListItem) => {
    if (item.toBuyQuantity <= 0) return;
    adjustIngredientStock(item.ingredient.id, item.toBuyQuantity);
  };

  const openPriceCapture = (item: ShoppingListItem) => {
    setPricingItem(item);
    const defaultQty =
      item.toBuyQuantity > 0 ? item.toBuyQuantity : item.totalQuantity;
    setPaidQty(String(defaultQty));
    setPaidTotal(
      item.latestUnitPrice > 0
        ? String(Math.round(defaultQty * item.latestUnitPrice))
        : ""
    );
    setPriceNote("Compra en mercado");
  };

  const handleSaveMarketPrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingItem) return;
    const price = parseFloat(paidTotal);
    const qty = parseFloat(paidQty) || 0;
    if (isNaN(price) || price <= 0 || qty <= 0) return;

    addPriceEntry({
      ingredientId: pricingItem.ingredient.id,
      supplierId: pricingItem.supplier?.id,
      seasonId: activeSeason?.id,
      price,
      packageQuantity: qty,
      packageUnit: pricingItem.unit,
      entryType: "purchase",
      recordedAt: new Date().toISOString().slice(0, 10),
      notes: priceNote.trim(),
    });
    // Automatically add purchased quantity to inventory!
    adjustIngredientStock(pricingItem.ingredient.id, qty);
    setPricingItem(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Lista de Compras
        </h1>
        <label className="inline-flex items-center gap-2 h-9 px-3 rounded-lg bg-white border border-slate-200 cursor-pointer text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={includeQuoted}
            onChange={(e) => setIncludeQuoted(e.target.checked)}
            className="h-3.5 w-3.5 accent-indigo-600"
          />
          Incluir cotizados
        </label>
      </div>

      {/* Compact KPI Bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            Falta gastar (est.)
          </p>
          <p className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatMXN(totalEstimatedBudget)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">
            Cubiertos en stock
          </p>
          <p className="text-lg font-semibold text-emerald-600 tabular-nums">
            {coveredCount} / {items.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Proveedores</p>
          <p className="text-lg font-semibold text-slate-900 tabular-nums">
            {groupedBySupplier.length}
          </p>
        </div>
      </div>

      {groupedBySupplier.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-400">
          Sin insumos pendientes. Confirma pedidos para generar la lista.
        </div>
      ) : (
        <div className="space-y-4">
          {groupedBySupplier.map(([key, group]) => {
            const pendingItems = group.items.filter((i) => i.toBuyQuantity > 0);
            const groupTotal = group.items.reduce(
              (s, i) => s + i.estimatedCost,
              0
            );
            const waList = `Hola ${group.supplierName}, pedido de insumos:\n${pendingItems
              .map(
                (i) =>
                  `• ${i.toBuyQuantity} ${i.unit} de ${i.ingredient.name}`
              )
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
                      {formatMXN(groupTotal)}
                    </span>
                    {group.phone && pendingItems.length > 0 && (
                      <a
                        href={buildWhatsAppUrl(group.phone, waList)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-7 px-2.5 rounded-md bg-emerald-600 text-white text-[11px] font-medium inline-flex items-center gap-1 hover:bg-emerald-700"
                      >
                        <MessageCircle className="h-3 w-3" />
                        Pedir
                      </a>
                    )}
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 text-[10px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="py-2 px-4 font-semibold">Insumo</th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Necesario
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          En stock
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Por comprar
                        </th>
                        <th className="py-2 px-3 font-semibold text-right hidden sm:table-cell">
                          Est.
                        </th>
                        <th className="py-2 px-4 font-semibold text-right">
                          Acción
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {group.items.map((item) => {
                        const covered = item.toBuyQuantity === 0;
                        return (
                          <tr
                            key={item.ingredient.id}
                            className={
                              covered ? "bg-emerald-50/35" : "hover:bg-slate-50"
                            }
                          >
                            <td className="py-2.5 px-4 font-medium text-slate-900">
                              <span
                                className={
                                  covered ? "text-slate-400 line-through" : ""
                                }
                              >
                                {item.ingredient.name}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums whitespace-nowrap">
                              {item.totalQuantity} {item.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right text-emerald-700 font-medium tabular-nums whitespace-nowrap">
                              {item.stockQuantity} {item.unit}
                            </td>
                            <td className="py-2.5 px-3 text-right font-semibold tabular-nums whitespace-nowrap">
                              {covered ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 text-[11px]">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Listo
                                </span>
                              ) : (
                                <span className="text-indigo-600">
                                  {item.toBuyQuantity} {item.unit}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500 tabular-nums whitespace-nowrap hidden sm:table-cell">
                              {covered ? "—" : formatMXN(item.estimatedCost)}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                {!covered && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleQuickBuyToInventory(item)
                                    }
                                    title="Marcar comprado y sumar al inventario"
                                    className="h-7 px-2.5 rounded-md bg-slate-900 text-white text-[11px] font-medium inline-flex items-center gap-1 hover:bg-slate-800"
                                  >
                                    <PackagePlus className="h-3 w-3" />
                                    Comprado
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => openPriceCapture(item)}
                                  className="h-7 px-2 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 hover:bg-slate-50"
                                >
                                  <TrendingUp className="h-3 w-3 text-indigo-600" />
                                  Precio
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {pricingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPricingItem(null)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                {pricingItem.ingredient.name}
              </h2>
              <button
                type="button"
                onClick={() => setPricingItem(null)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSaveMarketPrice}
              className="p-5 space-y-3.5 pb-safe"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Pagado (MXN)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={paidTotal}
                    onChange={(e) => setPaidTotal(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Comprado ({pricingItem.unit})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={paidQty}
                    onChange={(e) => setPaidQty(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800"
              >
                Guardar precio y sumar a inventario
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
