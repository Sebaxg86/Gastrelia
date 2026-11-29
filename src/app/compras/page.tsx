"use client";

import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  Circle,
  MessageCircle,
  TrendingUp,
  X,
} from "lucide-react";
import { useGastrelia, type ShoppingListItem } from "@/lib/store";
import { buildWhatsAppUrl, formatMXN } from "@/types/gastrelia";

export default function ComprasPage() {
  const { activeSeason, getShoppingListForSeason, addPriceEntry } =
    useGastrelia();

  const [includeQuoted, setIncludeQuoted] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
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

  const boughtCount = items.filter((i) => checkedIds[i.ingredient.id]).length;

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const openPriceCapture = (item: ShoppingListItem) => {
    setPricingItem(item);
    setPaidQty(String(item.totalQuantity));
    setPaidTotal(
      item.estimatedCost > 0 ? String(Math.round(item.estimatedCost)) : ""
    );
    setPriceNote("Compra en mercado");
  };

  const handleSaveMarketPrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pricingItem) return;
    const price = parseFloat(paidTotal);
    const qty = parseFloat(paidQty) || 1;
    if (isNaN(price) || price <= 0) return;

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
    setCheckedIds((prev) => ({ ...prev, [pricingItem.ingredient.id]: true }));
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
            Presupuesto est.
          </p>
          <p className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatMXN(totalEstimatedBudget)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Comprados</p>
          <p className="text-lg font-semibold text-emerald-600 tabular-nums">
            {boughtCount} / {items.length}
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
            const groupTotal = group.items.reduce(
              (s, i) => s + i.estimatedCost,
              0
            );
            const waList = `Hola ${group.supplierName}, pedido de insumos:\n${group.items
              .map(
                (i) =>
                  `• ${i.totalQuantity} ${i.unit} de ${i.ingredient.name}`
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
                    {group.phone && (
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

                <table className="w-full text-left text-xs">
                  <tbody className="divide-y divide-slate-100">
                    {group.items.map((item) => {
                      const checked = Boolean(checkedIds[item.ingredient.id]);
                      return (
                        <tr
                          key={item.ingredient.id}
                          className={
                            checked ? "bg-emerald-50/40" : "hover:bg-slate-50"
                          }
                        >
                          <td className="py-2.5 px-4">
                            <button
                              type="button"
                              onClick={() => toggleChecked(item.ingredient.id)}
                              className="flex items-center gap-2.5 text-left"
                            >
                              {checked ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                              ) : (
                                <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                              )}
                              <span
                                className={`font-medium ${
                                  checked
                                    ? "line-through text-slate-400"
                                    : "text-slate-900"
                                }`}
                              >
                                {item.ingredient.name}
                              </span>
                            </button>
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {item.totalQuantity} {item.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-500 tabular-nums whitespace-nowrap">
                            {formatMXN(item.estimatedCost)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => openPriceCapture(item)}
                              className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 hover:bg-slate-50"
                            >
                              <TrendingUp className="h-3 w-3 text-indigo-600" />
                              Precio
                            </button>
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
                    Cant. ({pricingItem.unit})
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
                Guardar y marcar comprado
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
