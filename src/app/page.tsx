"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { ArrowRight, Plus, ShoppingCart, Flame } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  ORDER_STATUS_META,
  formatMXN,
  formatShortDate,
  getOrderPaidAmount,
} from "@/types/gastrelia";

export default function DashboardPage() {
  const {
    activeSeason,
    ingredients,
    orders,
    clients,
    suppliers,
    getIngredientPriceSummary,
    getSeasonFinancialSummary,
  } = useGastrelia();

  const financial = useMemo(
    () => (activeSeason ? getSeasonFinancialSummary(activeSeason.id) : null),
    [activeSeason, getSeasonFinancialSummary]
  );

  const upcomingOrders = useMemo(() => {
    return orders
      .filter(
        (o) =>
          (!activeSeason || o.seasonId === activeSeason.id) &&
          o.status !== "cancelled" &&
          o.status !== "delivered"
      )
      .sort((a, b) =>
        (a.deliveryDate ?? "9999").localeCompare(b.deliveryDate ?? "9999")
      )
      .slice(0, 6);
  }, [orders, activeSeason]);

  const pricePulse = useMemo(() => {
    return ingredients
      .map((ing) => ({
        ing,
        summary: getIngredientPriceSummary(ing.id),
        supplier: suppliers.find((s) => s.id === ing.preferredSupplierId),
      }))
      .filter((x) => x.summary.latest !== undefined)
      .sort(
        (a, b) =>
          Math.abs(b.summary.changePct ?? 0) -
          Math.abs(a.summary.changePct ?? 0)
      )
      .slice(0, 6);
  }, [ingredients, suppliers, getIngredientPriceSummary]);

  return (
    <div className="space-y-5">
      <StickyPageHeader>
        {/* Minimal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              {activeSeason?.name ?? "Resumen"}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/compras"
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 transition"
            >
              <ShoppingCart className="h-3.5 w-3.5 text-slate-500" />
              Compras
            </Link>
            <Link
              href="/cocina"
              className="h-9 px-3 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 transition"
            >
              <Flame className="h-3.5 w-3.5 text-indigo-600" />
              Cocina
            </Link>
            <Link
              href="/pedidos"
              className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 transition"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo pedido
            </Link>
          </div>
        </div>
      </StickyPageHeader>

      {/* Crisp 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Link
          href="/pedidos"
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition"
        >
          <p className="text-[11px] font-medium text-slate-500">
            Vendido ({financial?.ordersCount ?? 0} pedidos)
          </p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {formatMXN(financial?.totalSoldOrders ?? 0)}
          </p>
        </Link>

        <Link
          href="/pedidos"
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition"
        >
          <p className="text-[11px] font-medium text-slate-500">Por cobrar</p>
          <p className="text-2xl font-semibold text-indigo-600 mt-1 tabular-nums">
            {formatMXN(financial?.pendingReceivable ?? 0)}
          </p>
        </Link>

        <Link
          href="/finanzas"
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition"
        >
          <p className="text-[11px] font-medium text-slate-500">Egresos</p>
          <p className="text-2xl font-semibold text-slate-900 mt-1 tabular-nums">
            {formatMXN(financial?.totalExpenses ?? 0)}
          </p>
        </Link>

        <Link
          href="/finanzas"
          className="bg-white border border-slate-200 rounded-xl p-4 hover:border-slate-300 transition"
        >
          <p className="text-[11px] font-medium text-slate-500">
            Utilidad neta
          </p>
          <p className="text-2xl font-semibold text-emerald-600 mt-1 tabular-nums">
            {formatMXN(financial?.netProfit ?? 0)}
          </p>
        </Link>
      </div>

      {/* Two Clean Tables Side by Side on iPad */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Table 1: Upcoming Deliveries */}
        <section className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Próximas entregas
            </h2>
            <Link
              href="/pedidos"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {upcomingOrders.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">
              Sin entregas pendientes.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Cliente</th>
                    <th className="py-2.5 px-3 font-semibold">Entrega</th>
                    <th className="py-2.5 px-3 font-semibold">Estado</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Total</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {upcomingOrders.map((ord) => {
                    const cli = clients.find((c) => c.id === ord.clientId);
                    const paid = getOrderPaidAmount(ord);
                    const balance = Math.max(0, ord.totalAmount - paid);
                    const meta = ORDER_STATUS_META[ord.status];
                    return (
                      <tr
                        key={ord.id}
                        className="hover:bg-slate-50/80 transition"
                      >
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {cli?.name ?? "Cliente"}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {ord.deliveryDate
                            ? formatShortDate(ord.deliveryDate)
                            : "—"}
                          {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-md border ${meta.colorClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-900 tabular-nums">
                          {formatMXN(ord.totalAmount)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold tabular-nums ${
                            balance === 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {balance === 0 ? "Pagado" : formatMXN(balance)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Table 2: Price Changes */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Variación de precios
            </h2>
            <Link
              href="/precios"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
            >
              Ver todos <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Insumo</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Actual</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Cambio</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pricePulse.map(({ ing, summary, supplier }) => (
                  <tr key={ing.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900">{ing.name}</p>
                      {supplier && (
                        <p className="text-[11px] text-slate-400">
                          {supplier.name}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                      {summary.latest ? formatMXN(summary.latest.unitPrice) : "—"}
                      <span className="text-slate-400 font-normal">
                        /{ing.baseUnit}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right tabular-nums">
                      {summary.changePct !== null ? (
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            summary.changePct > 0
                              ? "bg-rose-50 text-rose-700"
                              : summary.changePct < 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {summary.changePct > 0 ? "+" : ""}
                          {summary.changePct}%
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
