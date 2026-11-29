"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import {
  Store,
  ArrowRight,
  Pin,
  MessageCircle,
  Sparkles,
  CalendarRange,
  ChefHat,
  ShoppingBag,
  ShoppingCart,
  Wallet,
  Flame,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { buildWhatsAppUrl, formatMXN } from "@/types/gastrelia";

export default function DashboardPage() {
  const {
    activeSeason,
    suppliers,
    ingredients,
    notes,
    recipes,
    packages,
    orders,
    getIngredientPriceSummary,
    getSeasonFinancialSummary,
  } = useGastrelia();

  const financial = useMemo(
    () => (activeSeason ? getSeasonFinancialSummary(activeSeason.id) : null),
    [activeSeason, getSeasonFinancialSummary]
  );

  const seasonOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          (!activeSeason || o.seasonId === activeSeason.id) &&
          o.status !== "cancelled"
      ),
    [orders, activeSeason]
  );

  const seasonSoldTotal = useMemo(
    () => seasonOrders.reduce((sum, o) => sum + o.totalAmount, 0),
    [seasonOrders]
  );

  const priceChanges = useMemo(() => {
    return ingredients
      .map((ing) => ({
        ingredient: ing,
        summary: getIngredientPriceSummary(ing.id),
      }))
      .filter((item) => item.summary.latest !== undefined)
      .sort(
        (a, b) =>
          Math.abs(b.summary.changePct ?? 0) -
          Math.abs(a.summary.changePct ?? 0)
      );
  }, [ingredients, getIngredientPriceSummary]);

  const pinnedNotes = useMemo(
    () => notes.filter((n) => n.isPinned).slice(0, 3),
    [notes]
  );

  const favoriteSuppliers = useMemo(
    () => suppliers.filter((s) => s.isFavorite).slice(0, 4),
    [suppliers]
  );

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-3xl bg-[#1E3A2F] text-white p-6 sm:p-7 relative overflow-hidden shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#D4A373] bg-white/10 px-3 py-1 rounded-full">
              <Sparkles className="h-3.5 w-3.5" />
              {activeSeason ? activeSeason.name : "Temporada Navideña"}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl font-semibold mt-3 leading-tight">
              Tu cocina navideña, bajo control
            </h1>
            <p className="text-sm text-[#D0DDD6] mt-2 max-w-xl leading-relaxed">
              Consulta al instante dónde compras cada ingrediente, cómo han
              subido los precios respecto a años pasados y ten a la mano todas
              tus notas del cuaderno.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/pedidos"
              className="min-h-[46px] px-4 rounded-xl bg-[#D4A373] text-[#1E3A2F] font-semibold text-sm flex items-center gap-2 hover:bg-[#DFB285] transition"
            >
              <ShoppingBag className="h-4 w-4" />
              Pedidos
            </Link>
            <Link
              href="/cocina"
              className="min-h-[46px] px-4 rounded-xl bg-white/12 text-white border border-white/20 font-semibold text-sm flex items-center gap-2 hover:bg-white/20 transition"
            >
              <Flame className="h-4 w-4 text-[#D4A373]" />
              Hoja de cocina
            </Link>
            <Link
              href="/compras"
              className="min-h-[46px] px-4 rounded-xl bg-white/12 text-white border border-white/20 font-semibold text-sm flex items-center gap-2 hover:bg-white/20 transition"
            >
              <ShoppingCart className="h-4 w-4" />
              Compras
            </Link>
          </div>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <Link
          href="/recetario"
          className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5 hover:border-[#C6924A] transition"
        >
          <div className="h-10 w-10 rounded-2xl bg-[#1E3A2F]/10 text-[#1E3A2F] flex items-center justify-center">
            <ChefHat className="h-5 w-5" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#231F1D] mt-3 tabular-nums">
            {recipes.length}
          </p>
          <p className="text-xs font-medium text-[#6E655D] mt-0.5">
            Recetas · {packages.length} paquetes
          </p>
        </Link>

        <Link
          href="/pedidos"
          className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5 hover:border-[#C6924A] transition"
        >
          <div className="h-10 w-10 rounded-2xl bg-[#B85D3B]/10 text-[#B85D3B] flex items-center justify-center">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#231F1D] mt-3 tabular-nums">
            {seasonOrders.length}
          </p>
          <p className="text-xs font-medium text-[#6E655D] mt-0.5">
            Pedidos · {formatMXN(seasonSoldTotal)}
          </p>
        </Link>

        <Link
          href="/proveedores"
          className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5 hover:border-[#C6924A] transition"
        >
          <div className="h-10 w-10 rounded-2xl bg-[#C6924A]/15 text-[#9C6C28] flex items-center justify-center">
            <Store className="h-5 w-5" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#231F1D] mt-3 tabular-nums">
            {suppliers.length}
          </p>
          <p className="text-xs font-medium text-[#6E655D] mt-0.5">
            Proveedores y puestos
          </p>
        </Link>

        <Link
          href="/finanzas"
          className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5 hover:border-[#C6924A] transition"
        >
          <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <Wallet className="h-5 w-5" />
          </div>
          <p className="text-xl sm:text-2xl font-bold text-[#1E3A2F] mt-3 tabular-nums">
            {financial ? formatMXN(financial.netProfit) : "$0.00"}
          </p>
          <p className="text-xs font-medium text-[#6E655D] mt-0.5">
            Utilidad neta ({activeSeason?.year})
          </p>
        </Link>
      </section>

      {/* Main 2-Column Workspace (great on iPad Landscape) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Price Inflation Radar */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-xl font-semibold text-[#231F1D]">
                Pulso de precios e inflación
              </h2>
              <p className="text-xs text-[#6E655D] mt-0.5">
                Comparativa automática contra el registro anterior
              </p>
            </div>
            <Link
              href="/precios"
              className="text-xs font-semibold text-[#1E3A2F] inline-flex items-center gap-1 hover:underline"
            >
              Ver todos
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="space-y-2.5">
            {priceChanges.slice(0, 5).map(({ ingredient, summary }) => (
              <Link
                key={ingredient.id}
                href="/precios"
                className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF6F0]/75 border border-[#E7DDD0]/80 hover:border-[#C6924A] transition"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-[#231F1D] truncate">
                    {ingredient.name}
                  </p>
                  <p className="text-xs text-[#6E655D]">
                    {summary.historyCount}{" "}
                    {summary.historyCount === 1
                      ? "registro histórico"
                      : "versiones históricas"}
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <p className="font-bold text-sm text-[#1E3A2F] tabular-nums">
                      {summary.latest ? formatMXN(summary.latest.unitPrice) : "—"}
                    </p>
                    <p className="text-[11px] text-[#8A8077]">
                      / {ingredient.baseUnit}
                    </p>
                  </div>
                  {summary.changePct !== null && (
                    <span
                      className={`text-xs font-bold px-2.5 py-1 rounded-full tabular-nums ${
                        summary.changePct > 0
                          ? "bg-[#B85D3B]/12 text-[#B85D3B]"
                          : summary.changePct < 0
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-stone-100 text-stone-600"
                      }`}
                    >
                      {summary.changePct > 0 ? "+" : ""}
                      {summary.changePct}%
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Right: Pinned Notes & Favorite Suppliers */}
        <div className="lg:col-span-5 space-y-6">
          {/* Pinned Notes */}
          <section className="rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-[#231F1D] flex items-center gap-2">
                <Pin className="h-4 w-4 text-[#B85D3B]" />
                Notas fijadas
              </h2>
              <Link
                href="/cuaderno"
                className="text-xs font-semibold text-[#1E3A2F] hover:underline"
              >
                Ir al cuaderno
              </Link>
            </div>
            {pinnedNotes.length === 0 ? (
              <p className="text-xs text-[#6E655D]">
                Fija notas importantes en el cuaderno para verlas siempre aquí.
              </p>
            ) : (
              <div className="space-y-2.5">
                {pinnedNotes.map((n) => (
                  <div
                    key={n.id}
                    className="p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#E7DDD0]/80"
                  >
                    <p className="font-semibold text-sm text-[#231F1D]">
                      {n.title}
                    </p>
                    <p className="text-xs text-[#6E655D] mt-1 line-clamp-2">
                      {n.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Favorite Suppliers */}
          <section className="rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-[#231F1D] flex items-center gap-2">
                <Store className="h-4 w-4 text-[#1E3A2F]" />
                Proveedores clave
              </h2>
              <Link
                href="/proveedores"
                className="text-xs font-semibold text-[#1E3A2F] hover:underline"
              >
                Ver todos
              </Link>
            </div>
            <div className="space-y-2.5">
              {favoriteSuppliers.map((sup) => (
                <div
                  key={sup.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF6F0] border border-[#E7DDD0]/80"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-[#231F1D] truncate">
                      {sup.name}
                    </p>
                    <p className="text-xs text-[#6E655D] truncate">
                      {sup.location || sup.hours}
                    </p>
                  </div>
                  {sup.phone && (
                    <a
                      href={buildWhatsAppUrl(sup.whatsapp || sup.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="h-9 px-3 rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0 hover:bg-[#2C5243] transition"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Season Quick Link */}
      {activeSeason?.notes && (
        <section className="rounded-3xl bg-[#F4EDE3] border border-[#E7DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <CalendarRange className="h-5 w-5 text-[#1E3A2F] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6E655D]">
                Nota de {activeSeason.name}
              </p>
              <p className="text-sm text-[#231F1D] mt-0.5">
                {activeSeason.notes}
              </p>
            </div>
          </div>
          <Link
            href="/temporadas"
            className="text-xs font-semibold text-[#1E3A2F] hover:underline shrink-0"
          >
            Gestionar temporadas →
          </Link>
        </section>
      )}
    </div>
  );
}
