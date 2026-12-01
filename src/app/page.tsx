"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ShoppingBag,
  ShoppingCart,
  Flame,
  Clock,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  Truck,
  Store,
  Wallet,
  Sparkles,
  ChefHat,
  Gift,
  ChevronRight,
  Compass,
  BarChart3,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  ORDER_STATUS_META,
  convertQuantityToBaseUnit,
  formatMXN,
  formatShortDate,
  getOrderPaymentStatus,
} from "@/types/gastrelia";

type HomeTab = "operacion" | "resumen";

export default function DashboardPage() {
  const {
    activeSeason,
    ingredients,
    orders,
    clients,
    suppliers,
    packages,
    recipes,
    shoppingItems,
    getIngredientPriceSummary,
    getSeasonFinancialSummary,
    getShoppingListForSeason,
  } = useGastrelia();

  const [tab, setTab] = useState<HomeTab>("operacion");
  const [tabAnimated, setTabAnimated] = useState(false);

  const financial = useMemo(
    () => (activeSeason ? getSeasonFinancialSummary(activeSeason.id) : null),
    [activeSeason, getSeasonFinancialSummary]
  );

  // Operational metrics for active season
  const ops = useMemo(() => {
    const seasonOrders = orders.filter(
      (o) =>
        (!activeSeason || o.seasonId === activeSeason.id) &&
        o.status !== "cancelled"
    );

    const undelivered = seasonOrders
      .filter((o) => o.status !== "delivered")
      .sort((a, b) => {
        const da = `${a.deliveryDate ?? "9999"} ${a.deliveryTime || "23:59"}`;
        const db = `${b.deliveryDate ?? "9999"} ${b.deliveryTime || "23:59"}`;
        return da.localeCompare(db);
      });

    const inKitchen = undelivered.filter((o) => Boolean(o.kitchenStage));
    const cookingCount = inKitchen.filter(
      (o) => o.kitchenStage === "cooking"
    ).length;
    const readyCount = inKitchen.filter(
      (o) => o.kitchenStage === "ready"
    ).length;

    const pendingShopping = activeSeason
      ? shoppingItems.filter(
          (it) => it.seasonId === activeSeason.id && !it.isPurchased
        )
      : [];

    let pendingShoppingEst = 0;
    for (const row of pendingShopping) {
      const ing = ingredients.find((i) => i.id === row.ingredientId);
      if (!ing) continue;
      const unitPrice = getIngredientPriceSummary(ing.id).latest?.unitPrice ?? 0;
      const baseQty = convertQuantityToBaseUnit(
        row.quantity,
        row.unit,
        ing.baseUnit
      );
      pendingShoppingEst += baseQty * unitPrice;
    }

    const orderSuggestions = activeSeason
      ? getShoppingListForSeason(activeSeason.id, false).filter(
          (x) => x.toBuyQuantity > 0
        )
      : [];

    return {
      upcomingOrders: undelivered.slice(0, 6),
      undeliveredCount: undelivered.length,
      inKitchenCount: inKitchen.length,
      cookingCount,
      readyCount,
      pendingShopping: pendingShopping.slice(0, 5),
      pendingShoppingTotalCount: pendingShopping.length,
      pendingShoppingEst: Number(pendingShoppingEst.toFixed(2)),
      orderSuggestions: orderSuggestions.slice(0, 5),
      orderSuggestionsCount: orderSuggestions.length,
    };
  }, [
    orders,
    activeSeason,
    shoppingItems,
    ingredients,
    getIngredientPriceSummary,
    getShoppingListForSeason,
  ]);

  // Top ordered packages / recipes in active season
  const topMenuItems = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        label: string;
        kind: "package" | "recipe" | "custom";
        quantity: number;
        revenue: number;
      }
    >();

    const validOrders = orders.filter(
      (o) =>
        (!activeSeason || o.seasonId === activeSeason.id) &&
        o.status !== "cancelled"
    );

    for (const o of validOrders) {
      for (const it of o.items) {
        const key = it.packageId
          ? `pkg:${it.packageId}`
          : it.recipeId
          ? `rec:${it.recipeId}`
          : `cus:${it.customName ?? "extra"}`;
        const label = it.packageId
          ? packages.find((p) => p.id === it.packageId)?.name ?? "Paquete"
          : it.recipeId
          ? recipes.find((r) => r.id === it.recipeId)?.name ?? "Platillo"
          : it.customName || "Extra";
        const kind = it.packageId
          ? "package"
          : it.recipeId
          ? "recipe"
          : "custom";
        const prev = map.get(key) ?? {
          key,
          label,
          kind,
          quantity: 0,
          revenue: 0,
        };
        prev.quantity += it.quantity;
        prev.revenue = Number(
          (prev.revenue + it.quantity * it.unitPrice).toFixed(2)
        );
        map.set(key, prev);
      }
    }

    const sorted = Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
    const maxRev = Math.max(sorted[0]?.revenue ?? 1, 1);
    return { items: sorted, maxRev };
  }, [orders, activeSeason, packages, recipes]);

  // Top price variations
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
      .slice(0, 5);
  }, [ingredients, suppliers, getIngredientPriceSummary]);

  const getItemSummary = (ord: (typeof orders)[number]) => {
    if (ord.items.length === 0) return "Sin conceptos";
    const first = ord.items[0];
    const label = first.packageId
      ? packages.find((p) => p.id === first.packageId)?.name ?? "Paquete"
      : first.recipeId
      ? recipes.find((r) => r.id === first.recipeId)?.name ?? "Platillo"
      : first.customName || "Extra";
    const rest = ord.items.length - 1;
    return rest > 0
      ? `${first.quantity}× ${label} +${rest} más`
      : `${first.quantity}× ${label}`;
  };

  const switchTab = (next: HomeTab) => {
    if (next === tab) return;
    setTabAnimated(true);
    setTab(next);
  };

  const todayLabel = useMemo(() => {
    try {
      return new Intl.DateTimeFormat("es-MX", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }).format(new Date());
    } catch {
      return "";
    }
  }, []);

  const isLoss = (financial?.netProfit ?? 0) < 0;
  const collectedPct =
    financial && financial.totalSoldOrders > 0
      ? Math.min(
          100,
          Math.round(
            (financial.orderPaymentsIncome / financial.totalSoldOrders) * 100
          )
        )
      : 0;
  const expenseRatioPct =
    financial && financial.totalIncome > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((financial.totalExpenses / financial.totalIncome) * 100)
          )
        )
      : financial && financial.totalExpenses > 0
      ? 100
      : 0;

  return (
    <div className="space-y-4 min-w-0">
      <StickyPageHeader>
        {/* Clean Header (Zero redundant top buttons — + FAB handles creation!) */}
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
              {activeSeason?.name ?? "Inicio"}
            </h1>
            {todayLabel && (
              <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 text-xs font-semibold capitalize shrink-0">
                {todayLabel}
              </span>
            )}
          </div>
        </div>

        {/* Standardized 2-Tab Animated Switcher: Operación | Resumen */}
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
              tab === "resumen" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => switchTab("operacion")}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              tab === "operacion"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Compass
              className={`h-4 w-4 ${
                tab === "operacion" ? "text-indigo-600" : "text-slate-400"
              }`}
            />
            <span>Operación</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab("resumen")}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              tab === "resumen"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <BarChart3
              className={`h-4 w-4 ${
                tab === "resumen" ? "text-emerald-600" : "text-slate-400"
              }`}
            />
            <span>Resumen</span>
          </button>
        </div>
      </StickyPageHeader>

      {/* ================= TAB CONTENT ================= */}
      <div
        key={tab}
        className={`space-y-5 ${tabAnimated ? "animate-tab-enter" : ""}`}
      >
        {tab === "operacion" ? (
          /* ================= TAB 1: OPERACIÓN DIARIA ================= */
          <>
            {/* Priority Actionable Alerts (Only shown when action is needed!) */}
            {((financial?.deliveredUnpaidCount ?? 0) > 0 ||
              ops.cookingCount > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {(financial?.deliveredUnpaidCount ?? 0) > 0 && (
                  <Link
                    href="/finanzas?tab=receivables"
                    className="rounded-2xl bg-amber-50 border border-amber-200/90 px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-amber-100/70 active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                        <AlertTriangle className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-amber-950 truncate">
                          {financial!.deliveredUnpaidCount}{" "}
                          {financial!.deliveredUnpaidCount === 1
                            ? "entregado"
                            : "entregados"}{" "}
                          sin liquidar
                        </p>
                        <p className="text-xs text-amber-800 tabular-nums">
                          Cobrar {formatMXN(financial!.deliveredUnpaidAmount)}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-amber-600 shrink-0" />
                  </Link>
                )}

                {ops.cookingCount > 0 && (
                  <Link
                    href="/cocina"
                    className="rounded-2xl bg-orange-50 border border-orange-200/90 px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-orange-100/70 active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-orange-100 text-orange-600 flex items-center justify-center shrink-0">
                        <Flame className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-orange-950 truncate">
                          {ops.cookingCount}{" "}
                          {ops.cookingCount === 1 ? "comanda" : "comandas"} en
                          fuego
                        </p>
                        <p className="text-xs text-orange-800">
                          {ops.readyCount > 0
                            ? `${ops.readyCount} listas para entregar`
                            : "Abrir tablero de cocina"}
                        </p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 text-orange-500 shrink-0" />
                  </Link>
                )}
              </div>
            )}

            {/* 4-Card Live Operational Pulse */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-3.5">
              <Link
                href="/pedidos"
                className="group rounded-2xl bg-white border border-slate-200/85 p-3.5 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 active:scale-[0.98] transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    Por entregar
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                    <ShoppingBag className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
                  {ops.undeliveredCount}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1 truncate">
                  {(financial?.paidUndeliveredCount ?? 0) > 0
                    ? `${financial!.paidUndeliveredCount} ya liquidados`
                    : `${financial?.confirmedOrdersCount ?? 0} confirmados`}
                </p>
              </Link>

              <Link
                href="/cocina"
                className="group rounded-2xl bg-white border border-slate-200/85 p-3.5 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 active:scale-[0.98] transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    En cocina
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                    <Flame className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
                  {ops.inKitchenCount}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1 truncate">
                  {ops.cookingCount > 0
                    ? `${ops.cookingCount} en fuego · ${ops.readyCount} listos`
                    : ops.readyCount > 0
                    ? `${ops.readyCount} listos para entregar`
                    : "Sin comandas activas"}
                </p>
              </Link>

              <Link
                href="/compras"
                className="group rounded-2xl bg-white border border-slate-200/85 p-3.5 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 active:scale-[0.98] transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    Por comprar
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                </div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums mt-2">
                  {ops.pendingShoppingTotalCount > 0
                    ? ops.pendingShoppingTotalCount
                    : ops.orderSuggestionsCount}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1 truncate tabular-nums">
                  {ops.pendingShoppingTotalCount > 0
                    ? ops.pendingShoppingEst > 0
                      ? `Est. ${formatMXN(ops.pendingShoppingEst)}`
                      : "En tu lista de compras"
                    : ops.orderSuggestionsCount > 0
                    ? "Faltantes para pedidos"
                    : "Inventario cubierto"}
                </p>
              </Link>

              <Link
                href="/finanzas?tab=receivables"
                className="group rounded-2xl bg-white border border-slate-200/85 p-3.5 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 active:scale-[0.98] transition-all"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-400">
                    Por cobrar
                  </span>
                  <div className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <Wallet className="h-4 w-4" />
                  </div>
                </div>
                <p
                  className={`text-lg sm:text-2xl font-bold tabular-nums mt-2 truncate ${
                    (financial?.pendingReceivable ?? 0) > 0
                      ? "text-indigo-600"
                      : "text-emerald-600"
                  }`}
                >
                  {formatMXN(financial?.pendingReceivable ?? 0)}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1 truncate tabular-nums">
                  Cobrado {formatMXN(financial?.totalIncome ?? 0)}
                </p>
              </Link>
            </div>

            {/* 2-Column Main Operational Workspace */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Left: Próximas Entregas (Spacious Rows with Decoupled Delivery + Payment Badges) */}
              <section className="xl:col-span-7 rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Próximas entregas
                  </h2>
                  <Link
                    href="/pedidos"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                  >
                    Ver pedidos <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {ops.upcomingOrders.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                    <p className="text-sm font-semibold text-slate-900">
                      Sin entregas pendientes
                    </p>
                    <p className="text-xs text-slate-400">
                      Todos tus pedidos confirmados ya fueron entregados.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {ops.upcomingOrders.map((ord) => {
                      const cli = clients.find((c) => c.id === ord.clientId);
                      const pay = getOrderPaymentStatus(ord);
                      const meta = ORDER_STATUS_META[ord.status];

                      return (
                        <Link
                          key={ord.id}
                          href="/pedidos"
                          className="px-5 py-4 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <p className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                                {cli?.name ?? "Cliente"}
                              </p>
                              <span
                                className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.colorClass}`}
                              >
                                {meta.label}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 truncate mt-1">
                              {getItemSummary(ord)}
                            </p>
                            <div className="flex items-center gap-2.5 mt-1.5 text-xs text-slate-400">
                              <span className="inline-flex items-center gap-1 tabular-nums">
                                <Clock className="h-3 w-3" />
                                {ord.deliveryDate
                                  ? formatShortDate(ord.deliveryDate)
                                  : "Sin fecha"}
                                {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                {ord.deliveryType === "delivery" ? (
                                  <>
                                    <Truck className="h-3 w-3 text-indigo-500" />
                                    Envío
                                  </>
                                ) : (
                                  <>
                                    <Store className="h-3 w-3" />
                                    Recoge
                                  </>
                                )}
                              </span>
                            </div>
                          </div>

                          <div className="text-right shrink-0 space-y-1">
                            <p className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatMXN(ord.totalAmount)}
                            </p>
                            {pay.state === "paid" ? (
                              <span className="inline-block px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                                Liquidado
                              </span>
                            ) : (
                              <span className="inline-block text-xs font-semibold text-rose-600 tabular-nums">
                                Debe {formatMXN(pay.balance)}
                              </span>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Right: Compras Pendientes (Smart fallback to Order Suggestions!) */}
              <section className="xl:col-span-5 rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden flex flex-col justify-between">
                <div>
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      {ops.pendingShopping.length > 0
                        ? "Lista de compras"
                        : "Faltantes de pedidos"}
                    </h2>
                    <Link
                      href="/compras"
                      className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                    >
                      Abrir <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {ops.pendingShopping.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {ops.pendingShopping.map((row) => {
                        const ing = ingredients.find(
                          (i) => i.id === row.ingredientId
                        );
                        const sup = suppliers.find(
                          (s) => s.id === row.supplierId
                        );
                        return (
                          <Link
                            key={row.id}
                            href="/compras"
                            className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                {ing?.name ?? "Insumo"}
                              </p>
                              <p className="text-xs text-slate-400 truncate mt-0.5">
                                {sup?.name ?? "Sin proveedor"}
                              </p>
                            </div>
                            <span className="text-sm font-bold text-indigo-600 tabular-nums shrink-0">
                              {row.quantity} {row.unit}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  ) : ops.orderSuggestions.length > 0 ? (
                    <div className="divide-y divide-slate-100">
                      {ops.orderSuggestions.map((s) => (
                        <Link
                          key={s.ingredient.id}
                          href="/compras"
                          className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">
                              {s.ingredient.name}
                            </p>
                            <p className="text-xs text-slate-400 tabular-nums mt-0.5">
                              Stock {s.stockQuantity} · Requieres{" "}
                              {s.totalQuantity} {s.unit}
                            </p>
                          </div>
                          <span className="text-sm font-bold text-indigo-600 tabular-nums shrink-0">
                            {s.toBuyQuantity} {s.unit}
                          </span>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <div className="p-10 text-center space-y-2">
                      <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                      <p className="text-sm font-semibold text-slate-900">
                        Sin compras pendientes
                      </p>
                      <p className="text-xs text-slate-400">
                        Tu lista y tu inventario están al día.
                      </p>
                    </div>
                  )}
                </div>

                {ops.pendingShoppingTotalCount > 5 && (
                  <Link
                    href="/compras"
                    className="px-5 py-3 border-t border-slate-100 bg-slate-50/60 text-center text-xs font-semibold text-indigo-600 hover:bg-indigo-50/50 transition-colors"
                  >
                    Ver los {ops.pendingShoppingTotalCount - 5} insumos
                    restantes →
                  </Link>
                )}
              </section>
            </div>
          </>
        ) : (
          /* ================= TAB 2: RESUMEN FINANCIERO Y CATÁLOGO ================= */
          <>
            {/* Executive Balance Card (Clickable to /finanzas) */}
            {financial && (
              <Link
                href="/finanzas"
                className="block rounded-2xl bg-slate-900 text-white p-5 sm:p-6 shadow-md hover:bg-slate-800/95 transition-colors space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                        Utilidad neta actual
                      </p>
                      {financial.marginPct !== null && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                            isLoss
                              ? "bg-rose-500/20 text-rose-300"
                              : "bg-emerald-500/20 text-emerald-300"
                          }`}
                        >
                          {financial.marginPct}% margen
                        </span>
                      )}
                    </div>
                    <p
                      className={`text-3xl sm:text-4xl font-bold tracking-tight tabular-nums mt-1 ${
                        isLoss ? "text-rose-300" : "text-white"
                      }`}
                    >
                      {isLoss ? "" : "+"}
                      {formatMXN(financial.netProfit)}
                    </p>
                  </div>

                  {financial.pendingReceivable > 0 && (
                    <div className="rounded-xl bg-white/8 border border-white/10 px-4 py-2.5 sm:text-right">
                      <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-indigo-300" />
                        Utilidad proyectada
                      </p>
                      <p className="text-lg font-bold text-indigo-200 tabular-nums mt-0.5">
                        {financial.projectedProfit < 0 ? "" : "+"}
                        {formatMXN(financial.projectedProfit)}
                      </p>
                    </div>
                  )}
                </div>

                {(financial.totalIncome > 0 || financial.totalExpenses > 0) && (
                  <div className="space-y-2">
                    <div
                      className={`h-2.5 w-full rounded-full overflow-hidden flex ${
                        isLoss ? "bg-rose-500" : "bg-emerald-400"
                      }`}
                    >
                      <div
                        style={{ width: `${expenseRatioPct}%` }}
                        className="h-full bg-slate-600 transition-all duration-500"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-medium text-slate-400 tabular-nums">
                      <span>Egresos {formatMXN(financial.totalExpenses)}</span>
                      <span className="text-emerald-300">
                        Cobrado {formatMXN(financial.totalIncome)}
                      </span>
                    </div>
                  </div>
                )}
              </Link>
            )}

            {/* Cobranza Progress Card */}
            {financial && (
              <section className="rounded-2xl bg-white border border-slate-200/85 p-5 shadow-xs space-y-3.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">
                      Avance de cobranza
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                      {formatMXN(financial.orderPaymentsIncome)} cobrados de{" "}
                      {formatMXN(financial.totalSoldOrders)} confirmados
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold tabular-nums">
                    {collectedPct}% cobrado
                  </span>
                </div>

                <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    style={{ width: `${collectedPct}%` }}
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                  {financial.deliveredUnpaidCount > 0 && (
                    <Link
                      href="/finanzas?tab=receivables"
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 font-semibold tabular-nums hover:bg-amber-100 transition-colors"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      {financial.deliveredUnpaidCount} entregados sin liquidar (
                      {formatMXN(financial.deliveredUnpaidAmount)})
                    </Link>
                  )}
                  {financial.paidUndeliveredCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-50 border border-indigo-200/70 text-indigo-800 font-semibold tabular-nums">
                      <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                      {financial.paidUndeliveredCount} liquidados por entregar
                    </span>
                  )}
                  {financial.quotedOrdersCount > 0 && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-600 font-semibold tabular-nums">
                      {financial.quotedOrdersCount} cotizados sin confirmar (
                      {formatMXN(financial.quotedAmount)})
                    </span>
                  )}
                </div>
              </section>
            )}

            {/* 2-Column Insights: Top Menu Sellers + Price Pulse */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
              {/* Top Ordered Packages / Recipes */}
              <section className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Lo más pedido
                  </h2>
                  <Link
                    href="/recetario"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                  >
                    Catálogo <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {topMenuItems.items.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-400">
                    Aún no hay pedidos registrados en esta temporada.
                  </p>
                ) : (
                  <div className="p-5 space-y-3.5">
                    {topMenuItems.items.map((item) => {
                      const pct = Math.round(
                        (item.revenue / topMenuItems.maxRev) * 100
                      );
                      return (
                        <div key={item.key} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="h-6 w-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                                {item.kind === "package" ? (
                                  <Gift className="h-3.5 w-3.5" />
                                ) : (
                                  <ChefHat className="h-3.5 w-3.5" />
                                )}
                              </span>
                              <span className="text-sm font-semibold text-slate-900 truncate">
                                {item.label}
                              </span>
                              <span className="text-xs font-bold text-slate-400 tabular-nums shrink-0">
                                {item.quantity}×
                              </span>
                            </div>
                            <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                              {formatMXN(item.revenue)}
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              style={{ width: `${Math.max(6, pct)}%` }}
                              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Price Variations */}
              <section className="xl:col-span-6 rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900">
                    Pulso de precios
                  </h2>
                  <Link
                    href="/precios"
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                  >
                    Ver precios <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                {pricePulse.length === 0 ? (
                  <p className="p-8 text-center text-sm text-slate-400">
                    Registra precios de insumos para ver variaciones aquí.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {pricePulse.map(({ ing, summary, supplier }) => (
                      <Link
                        key={ing.id}
                        href="/precios"
                        className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {ing.name}
                          </p>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {supplier?.name ?? "Sin proveedor preferido"}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {summary.latest
                              ? formatMXN(summary.latest.unitPrice)
                              : "—"}
                            <span className="text-xs font-normal text-slate-400">
                              /{ing.baseUnit}
                            </span>
                          </span>
                          {summary.changePct !== null && (
                            <span
                              className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                summary.changePct > 0
                                  ? "bg-rose-50 text-rose-700"
                                  : summary.changePct < 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {summary.changePct > 0 ? (
                                <TrendingUp className="h-3 w-3" />
                              ) : summary.changePct < 0 ? (
                                <TrendingDown className="h-3 w-3" />
                              ) : null}
                              {summary.changePct > 0 ? "+" : ""}
                              {summary.changePct}%
                            </span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
