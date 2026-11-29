"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Layers } from "lucide-react";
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

  const scheduleOrders = useMemo(() => {
    if (!activeSeason) return [];
    const allowed = includeQuoted
      ? new Set(["quoted", "confirmed", "preparing", "ready"])
      : new Set(["confirmed", "preparing", "ready"]);

    return orders
      .filter((o) => o.seasonId === activeSeason.id && allowed.has(o.status))
      .sort((a, b) => {
        const da = `${a.deliveryDate ?? "9999"} ${a.deliveryTime || "23:59"}`;
        const db = `${b.deliveryDate ?? "9999"} ${b.deliveryTime || "23:59"}`;
        return da.localeCompare(db);
      });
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
    if (st === "confirmed" || st === "quoted") return "Preparar";
    if (st === "preparing") return "Marcar listo";
    return "Entregar";
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Producción de Cocina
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

      {/* Table 1: Totals to Cook */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Totales a cocinar ({batches.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Receta</th>
                <th className="py-2.5 px-3 font-semibold text-right">Lotes</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Total rendimiento
                </th>
                <th className="py-2.5 px-4 font-semibold text-right">Tiempo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batches.map((b) => (
                <tr key={b.recipe.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-slate-900 flex items-center gap-1.5">
                    {b.recipe.isSubrecipe && (
                      <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    )}
                    {b.recipe.name}
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-indigo-600 tabular-nums">
                    {b.totalBatches}×
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                    {b.totalYield} {b.recipe.yieldUnit}
                  </td>
                  <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
                    {b.recipe.prepMinutes + b.recipe.cookMinutes} min
                  </td>
                </tr>
              ))}
              {batches.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-slate-400">
                    Sin platillos pendientes.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Table 2: Delivery Schedule */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Agenda de entregas ({scheduleOrders.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Fecha / Hora</th>
                <th className="py-2.5 px-3 font-semibold">Cliente</th>
                <th className="py-2.5 px-3 font-semibold">Platillos y Notas</th>
                <th className="py-2.5 px-3 font-semibold">Estado</th>
                <th className="py-2.5 px-4 font-semibold text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scheduleOrders.map((ord) => {
                const cli = clients.find((c) => c.id === ord.clientId);
                const meta = ORDER_STATUS_META[ord.status];
                return (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 whitespace-nowrap font-semibold text-slate-900 tabular-nums">
                      {ord.deliveryDate
                        ? formatShortDate(ord.deliveryDate)
                        : "—"}
                      <p className="text-[11px] font-normal text-slate-500">
                        {ord.deliveryTime || "Sin hora"} ·{" "}
                        {ord.deliveryType === "delivery" ? "Envío" : "Recoge"}
                      </p>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900">
                      {cli?.name ?? "Cliente"}
                    </td>
                    <td className="py-3 px-3">
                      <p className="text-slate-800">
                        {ord.items
                          .map((it) => `${it.quantity}× ${getItemLabel(it)}`)
                          .join(", ")}
                      </p>
                      {(cli?.dietaryNotes || ord.notes) && (
                        <p className="text-[11px] text-amber-700 font-medium mt-0.5">
                          {[cli?.dietaryNotes, ord.notes]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${meta.colorClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          updateOrder(ord.id, {
                            status: nextKitchenStatus(ord.status),
                          })
                        }
                        className="h-8 px-3 rounded-lg bg-slate-900 text-white text-[11px] font-medium inline-flex items-center gap-1 hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {nextKitchenLabel(ord.status)}
                      </button>
                    </td>
                  </tr>
                );
              })}
              {scheduleOrders.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    Sin entregas programadas.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
