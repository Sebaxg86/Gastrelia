"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  Store,
  CheckCircle2,
  Circle,
  MessageCircle,
  TrendingUp,
  X,
  ArrowLeft,
} from "lucide-react";
import { useGastrelia, type ShoppingListItem } from "@/lib/store";
import { buildWhatsAppUrl, formatMXN } from "@/types/gastrelia";

export default function ComprasPage() {
  const { activeSeason, getShoppingListForSeason, addPriceEntry } =
    useGastrelia();

  const [includeQuoted, setIncludeQuoted] = useState(false);
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  // Inline quick market price capture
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
      { supplierName: string; phone?: string; location?: string; items: ShoppingListItem[] }
    >();
    for (const item of items) {
      const key = item.supplier?.id ?? "unassigned";
      const existing = map.get(key) ?? {
        supplierName: item.supplier?.name ?? "Sin proveedor preferido asignado",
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
    setPriceNote("Compra registrada desde Modo Mercado");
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/pedidos"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A2F] hover:underline mb-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a Pedidos
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Lista de Compras (Modo Mercado)
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Calculada automáticamente explotando tus pedidos de{" "}
            <strong>{activeSeason?.name ?? "la temporada"}</strong> en insumos
            exactos agrupados por proveedor.
          </p>
        </div>

        <label className="inline-flex items-center gap-2.5 min-h-[44px] px-4 rounded-xl bg-white border border-[#E7DDD0] cursor-pointer shrink-0">
          <input
            type="checkbox"
            checked={includeQuoted}
            onChange={(e) => setIncludeQuoted(e.target.checked)}
            className="h-4 w-4 accent-[#1E3A2F]"
          />
          <span className="text-xs font-semibold text-[#231F1D]">
            Incluir pedidos &ldquo;Cotizados&rdquo;
          </span>
        </label>
      </div>

      {/* Budget & Progress Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl bg-[#1E3A2F] text-white p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C8D5CE]">
            Presupuesto estimado
          </p>
          <p className="text-2xl font-bold mt-1 tabular-nums">
            {formatMXN(totalEstimatedBudget)}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
            Avance de compras
          </p>
          <p className="text-2xl font-bold text-[#231F1D] mt-1 tabular-nums">
            {boughtCount} / {items.length} insumos
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
            Paradas / Proveedores
          </p>
          <p className="text-2xl font-bold text-[#B85D3B] mt-1 tabular-nums">
            {groupedBySupplier.length}
          </p>
        </div>
      </div>

      {/* Grouped Shopping Cards */}
      {groupedBySupplier.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center space-y-3">
          <ShoppingCart className="h-8 w-8 text-[#B85D3B] mx-auto opacity-70" />
          <p className="text-sm text-[#6E655D]">
            Aún no hay pedidos confirmados en esta temporada para generar la
            lista de compras.
          </p>
          <Link
            href="/pedidos"
            className="inline-flex min-h-[42px] px-4 rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold items-center"
          >
            Ir a Pedidos
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedBySupplier.map(([key, group]) => {
            const groupTotal = group.items.reduce(
              (s, i) => s + i.estimatedCost,
              0
            );
            const waList = `Hola ${group.supplierName}, te paso mi pedido de insumos:\n${group.items
              .map(
                (i) =>
                  `• ${i.totalQuantity} ${i.unit} de ${i.ingredient.name}`
              )
              .join("\n")}`;

            return (
              <section
                key={key}
                className="rounded-3xl bg-white border border-[#E7DDD0] overflow-hidden shadow-xs"
              >
                <div className="px-5 py-4 bg-[#FAF6F0]/80 border-b border-[#E7DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#231F1D] flex items-center gap-2">
                      <Store className="h-4 w-4 text-[#B85D3B]" />
                      {group.supplierName}
                    </h2>
                    {group.location && (
                      <p className="text-xs text-[#6E655D] mt-0.5">
                        {group.location}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-bold text-[#1E3A2F] tabular-nums">
                      Est. {formatMXN(groupTotal)}
                    </span>
                    {group.phone && (
                      <a
                        href={buildWhatsAppUrl(group.phone, waList)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[38px] px-3 rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#2C5243]"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        Pedir por WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                <div className="divide-y divide-[#E7DDD0]/70">
                  {group.items.map((item) => {
                    const checked = Boolean(checkedIds[item.ingredient.id]);
                    return (
                      <div
                        key={item.ingredient.id}
                        className={`px-5 py-3.5 flex items-center justify-between gap-3 transition ${
                          checked ? "bg-emerald-50/40" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleChecked(item.ingredient.id)}
                          className="flex items-center gap-3 text-left flex-1 min-w-0"
                        >
                          {checked ? (
                            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
                          ) : (
                            <Circle className="h-6 w-6 text-[#C4B8AB] shrink-0" />
                          )}
                          <div className="min-w-0">
                            <p
                              className={`font-semibold text-sm truncate ${
                                checked
                                  ? "line-through text-[#8A8077]"
                                  : "text-[#231F1D]"
                              }`}
                            >
                              {item.ingredient.name}
                            </p>
                            <p className="text-xs text-[#6E655D]">
                              Comprar{" "}
                              <strong className="text-[#1E3A2F]">
                                {item.totalQuantity} {item.unit}
                              </strong>{" "}
                              · Est. {formatMXN(item.estimatedCost)}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => openPriceCapture(item)}
                          className="min-h-[38px] px-3 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] text-xs font-semibold text-[#1E3A2F] inline-flex items-center gap-1.5 hover:border-[#C6924A] shrink-0"
                        >
                          <TrendingUp className="h-3.5 w-3.5 text-[#B85D3B]" />
                          Precio real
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

      {/* Quick Market Price Capture Modal */}
      {pricingItem && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setPricingItem(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                Anotar precio pagado
              </h2>
              <button
                type="button"
                onClick={() => setPricingItem(null)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSaveMarketPrice}
              className="p-5 space-y-4 pb-safe"
            >
              <p className="text-sm font-semibold text-[#1E3A2F]">
                {pricingItem.ingredient.name}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Total pagado (MXN)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={paidTotal}
                    onChange={(e) => setPaidTotal(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Cantidad ({pricingItem.unit})
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={paidQty}
                    onChange={(e) => setPaidQty(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                  Nota
                </label>
                <input
                  type="text"
                  value={priceNote}
                  onChange={(e) => setPriceNote(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                Guardar precio y marcar comprado ✓
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
