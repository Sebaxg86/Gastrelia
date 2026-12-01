"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Check,
  X,
  CalendarRange,
  BarChart3,
  TrendingUp,
  TrendingDown,
  Award,
  ShoppingBag,
  Tag,
  BookOpen,
  Edit3,
  Trash2,
  ChevronRight,
  Sparkles,
  Archive,
  FileText,
} from "lucide-react";
import { useGastrelia, type SeasonFinancialSummary } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  SEASON_STATUS_STYLE,
  SeasonFormModal,
} from "@/components/SeasonFormModal";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  formatMXN,
  getTransactionCategoryLabel,
  type Season,
  type SeasonStatus,
} from "@/types/gastrelia";

type CompareMetric = "summary" | "income" | "expenses" | "profit";

interface EnrichedSeason {
  season: Season;
  summary: SeasonFinancialSummary;
  priceCount: number;
  noteCount: number;
}

export default function TemporadasPage() {
  const {
    seasons,
    activeSeason,
    setActiveSeasonId,
    updateSeason,
    deleteSeason,
    getSeasonFinancialSummary,
    prices,
    notes,
  } = useGastrelia();
  const confirm = useConfirm();
  const { setFilterConfig, setHideDock } = useFloatingFilter();

  const [activeTab, setActiveTab] = useState<"analysis" | "manage">("analysis");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [compareMetric, setCompareMetric] = useState<CompareMetric>("summary");

  // Blurred Detail Modal state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedSeason, setRenderedSeason] = useState<Season | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevIdRef = useRef<string | null>(null);

  // Blurred Edit Modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editingSeason, setEditingSeason] = useState<Season | null>(null);

  const liveSelected = useMemo(
    () =>
      selectedId ? seasons.find((s) => s.id === selectedId) ?? null : null,
    [seasons, selectedId]
  );

  // Hide floating dock while any modal is open
  useEffect(() => {
    setHideDock(renderedSeason !== null || editOpen);
    return () => setHideDock(false);
  }, [renderedSeason, editOpen, setHideDock]);

  // White contextual Filter FAB next to (+)
  useEffect(() => {
    setFilterConfig({
      title: "Filtrar temporadas",
      value: statusFilter,
      onChange: (val) => setStatusFilter(val),
      options: [
        { value: "all", label: "Todas las temporadas", dotClass: "bg-slate-400" },
        { value: "active", label: "Activas", dotClass: "bg-emerald-500" },
        { value: "planning", label: "Planeación", dotClass: "bg-indigo-500" },
        { value: "closed", label: "Cerradas", dotClass: "bg-slate-500" },
      ],
    });
    return () => setFilterConfig(null);
  }, [statusFilter, setFilterConfig]);

  // Smooth modal enter/exit lifecycle
  useEffect(() => {
    if (liveSelected) {
      prevIdRef.current = liveSelected.id;
      setRenderedSeason(liveSelected);
      setDetailClosing(false);
    } else if (prevIdRef.current) {
      prevIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveSelected]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedSeason(null);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  useEffect(() => {
    if (!renderedSeason) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedSeason]);

  // Enrich every season with live financial summary & activity counts
  const enrichedSeasons = useMemo<EnrichedSeason[]>(() => {
    return seasons
      .map((season) => ({
        season,
        summary: getSeasonFinancialSummary(season.id),
        priceCount: prices.filter((p) => p.seasonId === season.id).length,
        noteCount: notes.filter((n) => n.seasonId === season.id).length,
      }))
      .sort((a, b) => {
        if (b.season.year !== a.season.year) return b.season.year - a.season.year;
        return b.season.createdAt.localeCompare(a.season.createdAt);
      });
  }, [seasons, getSeasonFinancialSummary, prices, notes]);

  const filteredSeasons = useMemo(() => {
    if (statusFilter === "all") return enrichedSeasons;
    return enrichedSeasons.filter((e) => e.season.status === statusFilter);
  }, [enrichedSeasons, statusFilter]);

  // Comparative scaling metrics
  const compareStats = useMemo(() => {
    let totalIncome = 0;
    let totalExpenses = 0;
    let maxBarValue = 0;
    let bestProfitId: string | null = null;
    let bestProfitVal = 0;

    for (const row of filteredSeasons) {
      totalIncome += row.summary.totalIncome;
      totalExpenses += row.summary.totalExpenses;
      const candidateMax = Math.max(
        row.summary.totalIncome,
        row.summary.totalExpenses,
        Math.abs(row.summary.netProfit)
      );
      if (candidateMax > maxBarValue) maxBarValue = candidateMax;
      if (row.summary.netProfit > bestProfitVal) {
        bestProfitVal = row.summary.netProfit;
        bestProfitId = row.season.id;
      }
    }

    const totalProfit = Number((totalIncome - totalExpenses).toFixed(2));
    return {
      totalIncome: Number(totalIncome.toFixed(2)),
      totalExpenses: Number(totalExpenses.toFixed(2)),
      totalProfit,
      maxBarValue: Math.max(maxBarValue, 1),
      bestProfitId: filteredSeasons.length > 1 ? bestProfitId : null,
    };
  }, [filteredSeasons]);

  // Order for single-metric comparison view
  const chartRows = useMemo(() => {
    if (compareMetric === "summary") return filteredSeasons;
    return [...filteredSeasons].sort((a, b) => {
      if (compareMetric === "income")
        return b.summary.totalIncome - a.summary.totalIncome;
      if (compareMetric === "expenses")
        return b.summary.totalExpenses - a.summary.totalExpenses;
      return b.summary.netProfit - a.summary.netProfit;
    });
  }, [filteredSeasons, compareMetric]);

  const activeFilterMeta = useMemo(() => {
    if (statusFilter === "all") return null;
    const style = SEASON_STATUS_STYLE[statusFilter as SeasonStatus];
    return style ? { label: style.label, dot: style.dot } : null;
  }, [statusFilter]);

  const detailRow = useMemo(
    () =>
      renderedSeason
        ? enrichedSeasons.find((e) => e.season.id === renderedSeason.id) ?? null
        : null,
    [renderedSeason, enrichedSeasons]
  );

  const detailPortal =
    renderedSeason && detailRow && typeof document !== "undefined"
      ? (() => {
          const { summary, priceCount, noteCount } = detailRow;
          const isCurrent = activeSeason?.id === renderedSeason.id;
          const statusStyle = SEASON_STATUS_STYLE[renderedSeason.status];
          const expenseRatioPct =
            summary.totalIncome > 0
              ? Math.min(
                  100,
                  Math.max(
                    0,
                    Math.round(
                      (summary.totalExpenses / summary.totalIncome) * 100
                    )
                  )
                )
              : summary.totalExpenses > 0
              ? 100
              : 0;
          const isLoss = summary.netProfit < 0;

          return createPortal(
            <div
              onClick={() => setSelectedId(null)}
              className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
                detailClosing
                  ? "modal-backdrop-out pointer-events-none"
                  : "modal-backdrop-in pointer-events-auto"
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full sm:max-w-xl max-h-[89dvh] sm:max-h-[86dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                  detailClosing ? "modal-card-out" : "modal-card-in"
                }`}
              >
                <div
                  className={`h-1.5 w-full shrink-0 ${
                    isCurrent ? "bg-indigo-600" : statusStyle.bar
                  }`}
                />
                <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
                  <div className="h-1 w-10 rounded-full bg-slate-300/80" />
                </div>

                {/* Pinned Header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${statusStyle.badge}`}
                    >
                      <CalendarRange className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                          {renderedSeason.name}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-bold tabular-nums shrink-0">
                          {renderedSeason.year}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {isCurrent
                          ? "Temporada activa en la app"
                          : `Estado: ${statusStyle.label}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {seasons.length > 1 && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: `¿Eliminar "${renderedSeason.name}"?`,
                            description:
                              "Se eliminará esta temporada de tu historial.",
                            confirmLabel: "Eliminar temporada",
                          });
                          if (ok) {
                            deleteSeason(renderedSeason.id);
                            setSelectedId(null);
                          }
                        }}
                        aria-label="Eliminar temporada"
                        className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Cerrar"
                      className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
                  {/* Quick Switcher: Activate + Status */}
                  <div className="space-y-2.5">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => setActiveSeasonId(renderedSeason.id)}
                        className="cursor-pointer w-full h-10 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-sm font-semibold hover:bg-indigo-100 active:scale-[0.98] inline-flex items-center justify-center gap-2 transition-all"
                      >
                        <Check className="h-4 w-4" />
                        Usar esta temporada en toda la app
                      </button>
                    )}

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { value: "planning", label: "Planeación", icon: Sparkles },
                          { value: "active", label: "Activa", icon: Check },
                          { value: "closed", label: "Cerrada", icon: Archive },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = renderedSeason.status === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              updateSeason(renderedSeason.id, {
                                status: opt.value,
                              })
                            }
                            className={`cursor-pointer h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                              active
                                ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Graphic Financial Breakdown */}
                  <div className="rounded-2xl bg-slate-50/90 border border-slate-200/85 p-4 space-y-3.5">
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-slate-400">
                          Ingresos
                        </p>
                        <p className="text-sm sm:text-lg font-bold text-indigo-600 tabular-nums mt-0.5 truncate">
                          {formatMXN(summary.totalIncome)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] font-medium text-slate-400">
                          Egresos
                        </p>
                        <p className="text-sm sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5 truncate">
                          {formatMXN(summary.totalExpenses)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] font-medium text-slate-400">
                          Ganancia
                        </p>
                        <p
                          className={`text-sm sm:text-lg font-bold tabular-nums mt-0.5 truncate ${
                            isLoss ? "text-rose-600" : "text-emerald-600"
                          }`}
                        >
                          {isLoss ? "" : "+"}
                          {formatMXN(summary.netProfit)}
                        </p>
                      </div>
                    </div>

                    {(summary.totalIncome > 0 || summary.totalExpenses > 0) && (
                      <div className="space-y-1.5">
                        <div
                          className={`h-2.5 w-full rounded-full overflow-hidden flex ${
                            isLoss ? "bg-rose-500" : "bg-emerald-500"
                          }`}
                        >
                          <div
                            style={{ width: `${expenseRatioPct}%` }}
                            className="h-full bg-slate-800 transition-all duration-300"
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-semibold">
                          <span className="text-slate-500 tabular-nums">
                            Egresos {expenseRatioPct}%
                          </span>
                          <span
                            className={
                              isLoss ? "text-rose-600" : "text-emerald-700"
                            }
                          >
                            {summary.marginPct !== null
                              ? `Margen neto ${summary.marginPct}%`
                              : "Sin ingresos cobrados"}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Secondary receivables line */}
                    {(summary.totalSoldOrders > 0 ||
                      summary.pendingReceivable > 0) && (
                      <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between text-xs">
                        <span className="text-slate-500">
                          Vendido en pedidos:{" "}
                          <strong className="text-slate-800 tabular-nums">
                            {formatMXN(summary.totalSoldOrders)}
                          </strong>
                        </span>
                        {summary.pendingReceivable > 0 && (
                          <span className="font-semibold text-amber-700 tabular-nums">
                            Por cobrar {formatMXN(summary.pendingReceivable)}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Expenses by Category Breakdown */}
                  {summary.expensesByCategory.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Egresos por categoría
                      </p>
                      <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                        {summary.expensesByCategory.map((cat) => {
                          const share =
                            summary.totalExpenses > 0
                              ? Math.round(
                                  (cat.amount / summary.totalExpenses) * 100
                                )
                              : 0;
                          return (
                            <div key={cat.category} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-700">
                                  {getTransactionCategoryLabel(cat.category)}
                                </span>
                                <span className="font-bold text-slate-900 tabular-nums">
                                  {formatMXN(cat.amount)}{" "}
                                  <span className="text-slate-400 font-medium">
                                    ({share}%)
                                  </span>
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  style={{ width: `${share}%` }}
                                  className="h-full bg-slate-800 rounded-full"
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Activity Strip + Notes */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
                      <ShoppingBag className="h-4 w-4 text-indigo-600 mx-auto mb-1" />
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {summary.ordersCount}
                      </p>
                      <p className="text-[11px] text-slate-400">Pedidos</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
                      <Tag className="h-4 w-4 text-emerald-600 mx-auto mb-1" />
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {priceCount}
                      </p>
                      <p className="text-[11px] text-slate-400">Precios</p>
                    </div>
                    <div className="rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-center">
                      <BookOpen className="h-4 w-4 text-slate-500 mx-auto mb-1" />
                      <p className="text-base font-bold text-slate-900 tabular-nums">
                        {noteCount}
                      </p>
                      <p className="text-[11px] text-slate-400">Notas</p>
                    </div>
                  </div>

                  {renderedSeason.notes && (
                    <div className="rounded-2xl bg-indigo-50/60 border border-indigo-200/70 p-3.5 flex items-start gap-2.5">
                      <FileText className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                      <p className="text-sm text-indigo-950 leading-relaxed whitespace-pre-line">
                        {renderedSeason.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Pinned Footer (Single Edit CTA) */}
                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Resultado neto
                    </p>
                    <p
                      className={`text-base font-bold tabular-nums ${
                        isLoss ? "text-rose-600" : "text-emerald-600"
                      }`}
                    >
                      {isLoss ? "" : "+"}
                      {formatMXN(summary.netProfit)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = renderedSeason;
                      setSelectedId(null);
                      setTimeout(() => {
                        setEditingSeason(target);
                        setEditOpen(true);
                      }, 220);
                    }}
                    className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
                  >
                    <Edit3 className="h-4 w-4" />
                    Editar temporada
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()
      : null;

  return (
    <div className="space-y-4">
      <StickyPageHeader>
        {/* Clean Header (No top + button) */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Temporadas
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums">
              {filteredSeasons.length}
            </span>
            {activeFilterMeta && (
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className="cursor-pointer inline-flex items-center gap-1.5 h-7 pl-2.5 pr-2 rounded-full bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 active:scale-95 transition-all"
              >
                <span
                  className={`h-2 w-2 rounded-full ${activeFilterMeta.dot}`}
                />
                {activeFilterMeta.label}
                <X className="h-3.5 w-3.5 text-slate-400" />
              </button>
            )}
          </div>
        </div>

        {/* Standardized Full-Width Animated Segmented Selector: Análisis | Temporadas */}
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
              activeTab === "manage" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "analysis") {
                setTabAnimated(true);
                setActiveTab("analysis");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              activeTab === "analysis"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <BarChart3
              className={`h-4 w-4 ${
                activeTab === "analysis" ? "text-indigo-600" : "text-slate-400"
              }`}
            />
            <span>Análisis</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "manage") {
                setTabAnimated(true);
                setActiveTab("manage");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              activeTab === "manage"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <CalendarRange
              className={`h-4 w-4 ${
                activeTab === "manage" ? "text-emerald-600" : "text-slate-400"
              }`}
            />
            <span>Temporadas ({filteredSeasons.length})</span>
          </button>
        </div>
      </StickyPageHeader>

      {filteredSeasons.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <CalendarRange className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            Sin temporadas con este filtro
          </p>
          <p className="text-sm text-slate-400">
            Usa el botón <strong>+</strong> abajo para crear una nueva temporada
            o cambia el filtro.
          </p>
        </div>
      ) : (
        <div
          key={activeTab}
          className={`space-y-5 ${tabAnimated ? "animate-tab-enter" : ""}`}
        >
          {activeTab === "analysis" ? (
            /* ================= TAB 1: ANÁLISIS COMPARATIVO ================= */
            <>
              {/* Clean 3-Card Cumulative Totals Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
                <div className="rounded-2xl bg-white border border-slate-200/85 p-4 shadow-xs">
                  <p className="text-xs font-semibold text-slate-400">
                    Ingresos
                  </p>
                  <p className="text-lg sm:text-2xl font-bold text-indigo-600 tabular-nums mt-1 truncate">
                    {formatMXN(compareStats.totalIncome)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-slate-200/85 p-4 shadow-xs">
                  <p className="text-xs font-semibold text-slate-400">
                    Egresos
                  </p>
                  <p className="text-lg sm:text-2xl font-bold text-slate-900 tabular-nums mt-1 truncate">
                    {formatMXN(compareStats.totalExpenses)}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white border border-slate-200/85 p-4 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-400">
                      Ganancia neta
                    </p>
                    {compareStats.totalIncome > 0 && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                          compareStats.totalProfit < 0
                            ? "bg-rose-50 text-rose-700"
                            : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {Math.round(
                          (compareStats.totalProfit / compareStats.totalIncome) *
                            100
                        )}
                        % margen
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xl sm:text-2xl font-bold tabular-nums mt-1 ${
                      compareStats.totalProfit < 0
                        ? "text-rose-600"
                        : "text-emerald-600"
                    }`}
                  >
                    {compareStats.totalProfit < 0 ? "" : "+"}
                    {formatMXN(compareStats.totalProfit)}
                  </p>
                </div>
              </div>

              {/* Comparativa Gráfica entre Temporadas */}
              <section className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden">
                {/* Header + Interactive Metric Switcher */}
                <div className="px-4 sm:px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Comparativa entre temporadas
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Toca cualquier temporada para ver su desglose completo
                    </p>
                  </div>

                  {/* Clean Segmented Metric Pills */}
                  <div className="grid grid-cols-4 sm:inline-flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200/70 w-full sm:w-auto">
                    {(
                      [
                        { id: "summary", label: "Resumen" },
                        { id: "income", label: "Ingresos" },
                        { id: "expenses", label: "Egresos" },
                        { id: "profit", label: "Ganancia" },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCompareMetric(tab.id)}
                        className={`cursor-pointer h-8 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-xs font-semibold transition-all text-center truncate ${
                          compareMetric === tab.id
                            ? "bg-white text-slate-900 shadow-2xs"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Legend (only in Resumen view) */}
                {compareMetric === "summary" && (
                  <div className="px-5 pt-3.5 pb-1 flex items-center gap-4 text-[11px] font-semibold text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-indigo-600" />
                      Ingresos
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                      Egresos
                    </span>
                  </div>
                )}

                {/* Animated Comparison Rows */}
                <div className="p-4 sm:p-5 space-y-3.5 sm:space-y-4">
                  {chartRows.map((row) => {
                    const { season, summary } = row;
                    const isBest = compareStats.bestProfitId === season.id;
                    const isCurrent = activeSeason?.id === season.id;
                    const isLoss = summary.netProfit < 0;

                    const incomePct = Math.round(
                      (summary.totalIncome / compareStats.maxBarValue) * 100
                    );
                    const expensePct = Math.round(
                      (summary.totalExpenses / compareStats.maxBarValue) * 100
                    );
                    const profitPct = Math.round(
                      (Math.abs(summary.netProfit) / compareStats.maxBarValue) *
                        100
                    );

                    return (
                      <div
                        key={season.id}
                        onClick={() => setSelectedId(season.id)}
                        className="cursor-pointer group rounded-2xl p-3.5 -mx-1.5 hover:bg-slate-50/90 transition-colors"
                      >
                        <div className="flex items-center justify-between gap-3 mb-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {season.name}
                            </span>
                            <span className="text-xs font-semibold text-slate-400 tabular-nums shrink-0">
                              {season.year}
                            </span>
                            {isBest && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[10px] font-bold shrink-0">
                                <Award className="h-3 w-3" />
                                Mejor
                              </span>
                            )}
                            {isCurrent && (
                              <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold shrink-0">
                                En uso
                              </span>
                            )}
                          </div>

                          {/* Right Highlight Number */}
                          {compareMetric === "summary" ? (
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`text-sm font-bold tabular-nums ${
                                  isLoss ? "text-rose-600" : "text-emerald-600"
                                }`}
                              >
                                {isLoss ? "" : "+"}
                                {formatMXN(summary.netProfit)}
                              </span>
                              {summary.marginPct !== null && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                                    isLoss
                                      ? "bg-rose-50 text-rose-700"
                                      : "bg-emerald-50 text-emerald-700"
                                  }`}
                                >
                                  {summary.marginPct}%
                                </span>
                              )}
                            </div>
                          ) : compareMetric === "income" ? (
                            <span className="text-sm font-bold text-indigo-600 tabular-nums shrink-0">
                              {formatMXN(summary.totalIncome)}
                            </span>
                          ) : compareMetric === "expenses" ? (
                            <span className="text-sm font-bold text-slate-800 tabular-nums shrink-0">
                              {formatMXN(summary.totalExpenses)}
                            </span>
                          ) : (
                            <span
                              className={`text-sm font-bold tabular-nums inline-flex items-center gap-1 shrink-0 ${
                                isLoss ? "text-rose-600" : "text-emerald-600"
                              }`}
                            >
                              {isLoss ? (
                                <TrendingDown className="h-3.5 w-3.5" />
                              ) : (
                                <TrendingUp className="h-3.5 w-3.5" />
                              )}
                              {isLoss ? "" : "+"}
                              {formatMXN(summary.netProfit)}
                            </span>
                          )}
                        </div>

                        {/* Visual Proportional Bars */}
                        {compareMetric === "summary" ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-3">
                              <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  style={{
                                    width: `${
                                      summary.totalIncome > 0
                                        ? Math.max(3, incomePct)
                                        : 0
                                    }%`,
                                  }}
                                  className="h-full rounded-full bg-indigo-600 transition-all duration-500 ease-out"
                                />
                              </div>
                              <span className="w-20 sm:w-24 text-right text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                                {formatMXN(summary.totalIncome)}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5 sm:gap-3">
                              <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  style={{
                                    width: `${
                                      summary.totalExpenses > 0
                                        ? Math.max(3, expensePct)
                                        : 0
                                    }%`,
                                  }}
                                  className={`h-full rounded-full transition-all duration-500 ease-out ${
                                    isLoss ? "bg-rose-500" : "bg-slate-400"
                                  }`}
                                />
                              </div>
                              <span className="w-20 sm:w-24 text-right text-xs font-medium text-slate-400 tabular-nums shrink-0">
                                {formatMXN(summary.totalExpenses)}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              style={{
                                width: `${
                                  compareMetric === "income"
                                    ? summary.totalIncome > 0
                                      ? Math.max(3, incomePct)
                                      : 0
                                    : compareMetric === "expenses"
                                    ? summary.totalExpenses > 0
                                      ? Math.max(3, expensePct)
                                      : 0
                                    : summary.netProfit !== 0
                                    ? Math.max(3, profitPct)
                                    : 0
                                }%`,
                              }}
                              className={`h-full rounded-full transition-all duration-500 ease-out ${
                                compareMetric === "income"
                                  ? "bg-indigo-600"
                                  : compareMetric === "expenses"
                                  ? "bg-slate-700"
                                  : isLoss
                                  ? "bg-rose-500"
                                  : "bg-emerald-500"
                              }`}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Clean Per-Season Key Indicators */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredSeasons.map(({ season, summary }) => {
                  const avgTicket =
                    summary.ordersCount > 0
                      ? summary.totalSoldOrders / summary.ordersCount
                      : 0;
                  const isLoss = summary.netProfit < 0;
                  return (
                    <article
                      key={season.id}
                      onClick={() => setSelectedId(season.id)}
                      className="cursor-pointer group rounded-2xl bg-white border border-slate-200/85 p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 transition-all duration-200 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {season.name}
                          </h3>
                          <span className="text-xs font-semibold text-slate-400 tabular-nums">
                            {season.year}
                          </span>
                        </div>
                        <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition-all shrink-0" />
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100">
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">
                            Pedidos
                          </p>
                          <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                            {summary.ordersCount}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">
                            Ticket prom.
                          </p>
                          <p className="text-sm font-bold text-slate-900 tabular-nums mt-0.5">
                            {formatMXN(avgTicket)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] font-medium text-slate-400">
                            {summary.pendingReceivable > 0
                              ? "Por cobrar"
                              : "Margen neto"}
                          </p>
                          <p
                            className={`text-sm font-bold tabular-nums mt-0.5 ${
                              summary.pendingReceivable > 0
                                ? "text-amber-600"
                                : isLoss
                                ? "text-rose-600"
                                : "text-emerald-600"
                            }`}
                          >
                            {summary.pendingReceivable > 0
                              ? formatMXN(summary.pendingReceivable)
                              : summary.marginPct !== null
                              ? `${summary.marginPct}%`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          ) : (
            /* ================= TAB 2: GESTIÓN (ACTIVAR / DESACTIVAR TEMPORADAS) ================= */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSeasons.map(({ season, summary, priceCount }) => {
                const isCurrent = activeSeason?.id === season.id;
                const statusStyle = SEASON_STATUS_STYLE[season.status];
                const isLoss = summary.netProfit < 0;

                return (
                  <article
                    key={season.id}
                    onClick={() => setSelectedId(season.id)}
                    className={`cursor-pointer group rounded-2xl bg-white border shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                      isCurrent
                        ? "border-indigo-300 ring-1 ring-indigo-500/15"
                        : "border-slate-200/85 hover:border-slate-300"
                    }`}
                  >
                    <div>
                      <div
                        className={`h-1 w-full transition-colors ${
                          isCurrent ? "bg-indigo-600" : statusStyle.bar
                        }`}
                      />

                      <div className="p-5 space-y-4">
                        {/* Top Header: Name + Year + Active Workspace Switch */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${statusStyle.badge}`}
                            >
                              <CalendarRange className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base font-bold text-slate-900 leading-snug truncate">
                                {season.name}
                              </h3>
                              <p className="text-xs font-semibold text-slate-400 tabular-nums mt-0.5">
                                {season.year} · {summary.ordersCount}{" "}
                                {summary.ordersCount === 1
                                  ? "pedido"
                                  : "pedidos"}{" "}
                                · {priceCount}{" "}
                                {priceCount === 1 ? "precio" : "precios"}
                              </p>
                            </div>
                          </div>

                          {isCurrent ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200/80 text-indigo-700 text-xs font-bold shrink-0">
                              <Check className="h-3.5 w-3.5" />
                              En uso
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveSeasonId(season.id);
                              }}
                              className="cursor-pointer h-8 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 active:scale-95 transition-all shrink-0"
                            >
                              Usar en app
                            </button>
                          )}
                        </div>

                        {/* 1-Tap Status Toggle: Planeación | Activa | Cerrada */}
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100/90 border border-slate-200/70"
                        >
                          {(
                            [
                              {
                                value: "planning",
                                label: "Planeación",
                                icon: Sparkles,
                              },
                              {
                                value: "active",
                                label: "Activa",
                                icon: Check,
                              },
                              {
                                value: "closed",
                                label: "Cerrada",
                                icon: Archive,
                              },
                            ] as const
                          ).map((opt) => {
                            const Icon = opt.icon;
                            const selected = season.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() =>
                                  updateSeason(season.id, { status: opt.value })
                                }
                                className={`cursor-pointer h-9 sm:h-8 px-1 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 active:scale-95 transition-all ${
                                  selected
                                    ? opt.value === "active"
                                      ? "bg-emerald-600 text-white shadow-2xs"
                                      : opt.value === "planning"
                                      ? "bg-indigo-600 text-white shadow-2xs"
                                      : "bg-slate-800 text-white shadow-2xs"
                                    : "text-slate-500 hover:text-slate-800 hover:bg-white/60"
                                }`}
                              >
                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{opt.label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {season.notes && (
                          <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                            {season.notes}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Clean Footer */}
                    <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold tabular-nums ${
                          isLoss ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {isLoss ? "" : "+"}
                        {formatMXN(summary.netProfit)} ganancia
                      </span>

                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingSeason(season);
                            setEditOpen(true);
                          }}
                          className="cursor-pointer inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-400 group-hover:text-indigo-600 transition-colors">
                          Detalle
                          <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {detailPortal}

      <SeasonFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        editing={editingSeason}
        onSaved={(saved) => setSelectedId(saved.id)}
      />
    </div>
  );
}
