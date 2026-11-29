"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  Flame,
  ChefHat,
  Clock,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Layers,
  MapPin,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  ORDER_STATUS_META,
  formatShortDate,
  type Order,
  type OrderStatus,
} from "@/types/gastrelia";

export default function CocinaPage() {
  const {
    activeSeason,
    orders,
    clients,
    packages,
    recipes,
    updateOrder,
    getKitchenProductionForSeason,
  } = useGastrelia();

  const [includeQuoted, setIncludeQuoted] = useState(false);

  const batches = useMemo(() => {
    if (!activeSeason) return [];
    return getKitchenProductionForSeason(activeSeason.id, includeQuoted);
  }, [activeSeason, includeQuoted, getKitchenProductionForSeason]);

  const scheduleByDate = useMemo(() => {
    if (!activeSeason) return [];
    const allowed = includeQuoted
      ? new Set(["quoted", "confirmed", "preparing", "ready"])
      : new Set(["confirmed", "preparing", "ready"]);

    const activeOrders = orders
      .filter((o) => o.seasonId === activeSeason.id && allowed.has(o.status))
      .sort((a, b) => {
        const da = `${a.deliveryDate ?? "9999"} ${a.deliveryTime || "23:59"}`;
        const db = `${b.deliveryDate ?? "9999"} ${b.deliveryTime || "23:59"}`;
        return da.localeCompare(db);
      });

    const map = new Map<string, Order[]>();
    for (const o of activeOrders) {
      const key = o.deliveryDate || "Sin fecha definida";
      const list = map.get(key) ?? [];
      list.push(o);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [activeSeason, orders, includeQuoted]);

  const getItemLabel = (it: Order["items"][number]) => {
    if (it.packageId) {
      return packages.find((p) => p.id === it.packageId)?.name ?? "Paquete";
    }
    if (it.recipeId) {
      return recipes.find((r) => r.id === it.recipeId)?.name ?? "Platillo";
    }
    return it.customName || "Extra";
  };

  const nextKitchenStatus = (st: OrderStatus): OrderStatus => {
    if (st === "confirmed" || st === "quoted") return "preparing";
    if (st === "preparing") return "ready";
    return "delivered";
  };

  const nextKitchenLabel = (st: OrderStatus): string => {
    if (st === "confirmed" || st === "quoted") return "Iniciar cocina";
    if (st === "preparing") return "Marcar listo";
    return "Marcar entregado";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D] flex items-center gap-2.5">
            <Flame className="h-7 w-7 text-[#B85D3B]" />
            Hoja de Producción (Cocina)
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Vista limpia para tener el iPad en la cocina: cuánto cocinar en
            total y el orden exacto de entregas ({activeSeason?.name}).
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

      {/* Section 1: Total Batches to Cook */}
      <section className="rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-xl font-semibold text-[#231F1D] flex items-center gap-2">
            <ChefHat className="h-5 w-5 text-[#1E3A2F]" />
            Totales a preparar ({batches.length})
          </h2>
          <Link
            href="/recetario"
            className="text-xs font-semibold text-[#1E3A2F] hover:underline"
          >
            Abrir recetario →
          </Link>
        </div>

        {batches.length === 0 ? (
          <p className="text-sm text-[#6E655D] py-6 text-center">
            No hay platillos pendientes de preparación en esta temporada.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {batches.map((b) => (
              <div
                key={b.recipe.id}
                className={`p-4 rounded-2xl border ${
                  b.recipe.isSubrecipe
                    ? "bg-[#F4EDE3]/60 border-[#D4A373]/60"
                    : "bg-[#FAF6F0] border-[#E7DDD0]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B85D3B] flex items-center gap-1">
                    {b.recipe.isSubrecipe && <Layers className="h-3 w-3" />}
                    {b.recipe.isSubrecipe ? "Sub-receta base" : "Platillo"}
                  </span>
                  <span className="text-xs text-[#6E655D] inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {b.recipe.prepMinutes + b.recipe.cookMinutes} min
                  </span>
                </div>
                <p className="font-display text-lg font-semibold text-[#231F1D] mt-1">
                  {b.recipe.name}
                </p>
                <div className="mt-3 flex items-baseline justify-between">
                  <span className="text-2xl font-bold text-[#1E3A2F] tabular-nums">
                    {b.totalBatches}×{" "}
                    <span className="text-xs font-medium text-[#6E655D]">
                      lotes
                    </span>
                  </span>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white border border-[#E7DDD0] text-[#231F1D]">
                    Total: {b.totalYield} {b.recipe.yieldUnit}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Delivery Timeline for Kitchen */}
      <section className="space-y-4">
        <h2 className="font-display text-xl font-semibold text-[#231F1D] flex items-center gap-2">
          <Calendar className="h-5 w-5 text-[#B85D3B]" />
          Cronograma de entregas
        </h2>

        {scheduleByDate.length === 0 ? (
          <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center text-sm text-[#6E655D]">
            Sin entregas programadas para preparar.
          </div>
        ) : (
          scheduleByDate.map(([dateKey, dayOrders]) => (
            <div
              key={dateKey}
              className="rounded-3xl bg-white border border-[#E7DDD0] overflow-hidden shadow-xs"
            >
              <div className="px-5 py-3.5 bg-[#1E3A2F] text-white flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">
                  {dateKey === "Sin fecha definida"
                    ? dateKey
                    : formatShortDate(dateKey)}
                </h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white/15 text-[#F3E5D0]">
                  {dayOrders.length}{" "}
                  {dayOrders.length === 1 ? "entrega" : "entregas"}
                </span>
              </div>

              <div className="divide-y divide-[#E7DDD0]">
                {dayOrders.map((ord) => {
                  const cli = clients.find((c) => c.id === ord.clientId);
                  const meta = ORDER_STATUS_META[ord.status];

                  return (
                    <div
                      key={ord.id}
                      className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-base font-bold text-[#1E3A2F] bg-[#FAF6F0] border border-[#E7DDD0] px-3 py-1 rounded-xl tabular-nums">
                            {ord.deliveryTime || "Sin hora"}
                          </span>
                          <p className="font-display text-xl font-semibold text-[#231F1D]">
                            {cli?.name ?? "Cliente"}
                          </p>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${meta.colorClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          {ord.items.map((it) => (
                            <span
                              key={it.id}
                              className="text-xs font-semibold px-3 py-1.5 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] text-[#231F1D]"
                            >
                              {it.quantity}× {getItemLabel(it)}
                              {it.notes ? ` (${it.notes})` : ""}
                            </span>
                          ))}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs text-[#6E655D]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {ord.deliveryType === "delivery"
                              ? `Envío: ${ord.deliveryAddress || "Domicilio"}`
                              : "Recoge en casa"}
                          </span>
                        </div>

                        {(cli?.dietaryNotes || ord.notes) && (
                          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                            <div>
                              {cli?.dietaryNotes && (
                                <p>
                                  <strong>Preferencia cliente:</strong>{" "}
                                  {cli.dietaryNotes}
                                </p>
                              )}
                              {ord.notes && (
                                <p>
                                  <strong>Nota pedido:</strong> {ord.notes}
                                </p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            updateOrder(ord.id, {
                              status: nextKitchenStatus(ord.status),
                            })
                          }
                          className="w-full lg:w-auto min-h-[48px] px-5 rounded-2xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] active:scale-[0.98] transition shadow-xs"
                        >
                          <CheckCircle2 className="h-4 w-4 text-[#D4A373]" />
                          {nextKitchenLabel(ord.status)}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  );
}
