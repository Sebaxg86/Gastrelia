"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Gift,
  Users,
  Edit3,
  Trash2,
  X,
  ChefHat,
  Package,
  ArrowRight,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { PackageFormModal } from "@/components/PackageFormModal";
import { formatMXN, type ChristmasPackage } from "@/types/gastrelia";

interface PackagesTabProps {
  search: string;
  onInspectRecipe: (recipeId: string) => void;
  onModalStateChange: (isOpen: boolean) => void;
}

export function PackagesTab({
  search,
  onInspectRecipe,
  onModalStateChange,
}: PackagesTabProps) {
  const { packages, deletePackage, getPackageCostSummary } = useGastrelia();
  const confirm = useConfirm();

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedPkg, setRenderedPkg] = useState<ChristmasPackage | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevIdRef = useRef<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState<ChristmasPackage | null>(null);

  const liveSelected = useMemo(
    () =>
      selectedId ? packages.find((p) => p.id === selectedId) ?? null : null,
    [packages, selectedId]
  );

  useEffect(() => {
    onModalStateChange(renderedPkg !== null || formOpen);
    return () => onModalStateChange(false);
  }, [renderedPkg, formOpen, onModalStateChange]);

  useEffect(() => {
    if (liveSelected) {
      prevIdRef.current = liveSelected.id;
      setRenderedPkg(liveSelected);
      setDetailClosing(false);
    } else if (prevIdRef.current) {
      prevIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveSelected]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedPkg(null);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  useEffect(() => {
    if (!renderedPkg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedPkg]);

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return packages;
    return packages.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }, [packages, search]);

  const detailSummary = useMemo(
    () => (renderedPkg ? getPackageCostSummary(renderedPkg.id) : null),
    [renderedPkg, getPackageCostSummary]
  );

  const detailPortal =
    renderedPkg && detailSummary && typeof document !== "undefined"
      ? createPortal(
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
              className={`w-full sm:max-w-xl max-h-[88dvh] sm:max-h-[85dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                detailClosing ? "modal-card-out" : "modal-card-in"
              }`}
            >
              <div className="h-1.5 w-full bg-indigo-600 shrink-0" />

              {/* Pinned Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                    <Gift className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                      {renderedPkg.name}
                    </h2>
                    <p className="text-xs text-slate-500 inline-flex items-center gap-1.5 mt-0.5">
                      <Users className="h-3.5 w-3.5 text-slate-400" />
                      Para {renderedPkg.servesPeople} personas ·{" "}
                      {formatMXN(detailSummary.costPerPerson)}/pers. de costo
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const target = renderedPkg;
                      setSelectedId(null);
                      setTimeout(() => {
                        setEditingPkg(target);
                        setFormOpen(true);
                      }, 220);
                    }}
                    className="cursor-pointer h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: `¿Eliminar "${renderedPkg.name}"?`,
                        description:
                          "Este paquete dejará de estar disponible para nuevos pedidos.",
                        confirmLabel: "Eliminar paquete",
                      });
                      if (ok) {
                        deletePackage(renderedPkg.id);
                        setSelectedId(null);
                      }
                    }}
                    aria-label="Eliminar paquete"
                    className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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

              {/* Body */}
              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
                {renderedPkg.description && (
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {renderedPkg.description}
                  </p>
                )}

                {/* Visual Financial Breakdown */}
                {(() => {
                  const costPct =
                    renderedPkg.salePrice > 0
                      ? Math.min(
                          100,
                          Math.max(
                            0,
                            Math.round(
                              (detailSummary.totalCost / renderedPkg.salePrice) *
                                100
                            )
                          )
                        )
                      : 0;
                  return (
                    <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">
                            Costo
                          </p>
                          <p className="text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                            {formatMXN(detailSummary.totalCost)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[11px] font-medium text-slate-400">
                            Venta
                          </p>
                          <p className="text-base sm:text-lg font-bold text-indigo-600 tabular-nums mt-0.5">
                            {formatMXN(renderedPkg.salePrice)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] font-medium text-slate-400">
                            Ganancia
                          </p>
                          <p className="text-base sm:text-lg font-bold text-emerald-600 tabular-nums mt-0.5">
                            +{formatMXN(detailSummary.profitAmount)}
                          </p>
                        </div>
                      </div>

                      {renderedPkg.salePrice > 0 && (
                        <div className="space-y-1.5">
                          <div className="h-2.5 w-full rounded-full bg-emerald-500 overflow-hidden flex">
                            <div
                              style={{ width: `${costPct}%` }}
                              className="h-full bg-slate-800 transition-all duration-300"
                            />
                          </div>
                          <div className="flex items-center justify-between text-[11px] font-semibold">
                            <span className="text-slate-500">
                              Costo {costPct}%
                            </span>
                            <span className="text-emerald-700">
                              Margen {detailSummary.realMarginPct ?? 0}%
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Package Contents (Click any recipe to open its recipe modal!) */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Contenido ({renderedPkg.items.length})
                  </p>
                  <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden divide-y divide-slate-100">
                    {renderedPkg.items.map((item) => {
                      const bRow = detailSummary.breakdown.find(
                        (b) => b.itemId === item.id
                      );
                      const isRecipe = Boolean(item.recipeId);
                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            if (item.recipeId) {
                              const targetRecId = item.recipeId;
                              setSelectedId(null);
                              setTimeout(
                                () => onInspectRecipe(targetRecId),
                                240
                              );
                            }
                          }}
                          className={`px-4 py-3.5 flex items-center justify-between gap-3 ${
                            isRecipe
                              ? "cursor-pointer hover:bg-slate-50 active:bg-indigo-50/40 transition-colors group"
                              : ""
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isRecipe
                                  ? "bg-indigo-50 text-indigo-600"
                                  : "bg-slate-100 text-slate-500"
                              }`}
                            >
                              {isRecipe ? (
                                <ChefHat className="h-4 w-4" />
                              ) : (
                                <Package className="h-4 w-4" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 truncate">
                                <span className="font-bold text-indigo-600 tabular-nums mr-1.5">
                                  {item.quantity}×
                                </span>
                                {bRow?.name ?? "Elemento"}
                              </p>
                              <p className="text-[11px] text-slate-400">
                                {isRecipe ? "Toca para ver receta" : "Empaque / extra"}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-sm font-bold text-slate-900 tabular-nums">
                              {formatMXN(bRow?.totalCost ?? 0)}
                            </span>
                            {isRecipe && (
                              <ArrowRight className="h-3.5 w-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Precio sugerido ({renderedPkg.targetMarginPct}%)
                  </p>
                  <p className="text-base font-bold text-slate-900 tabular-nums">
                    {formatMXN(detailSummary.suggestedPrice)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = renderedPkg;
                    setSelectedId(null);
                    setTimeout(() => {
                      setEditingPkg(target);
                      setFormOpen(true);
                    }, 220);
                  }}
                  className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
                >
                  <Edit3 className="h-4 w-4" />
                  Editar paquete
                </button>
              </div>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="space-y-4">
      {filteredPackages.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Gift className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            Sin paquetes todavía
          </p>
          <p className="text-sm text-slate-400">
            Usa el botón <strong>+</strong> abajo para armar tu primer paquete.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredPackages.map((pkg) => {
            const summary = getPackageCostSummary(pkg.id);
            const marginPct = summary.realMarginPct ?? 0;
            const costPct =
              pkg.salePrice > 0
                ? Math.min(
                    100,
                    Math.max(0, Math.round((summary.totalCost / pkg.salePrice) * 100))
                  )
                : 0;
            const visibleItems = summary.breakdown.slice(0, 3);
            const extraCount = Math.max(
              0,
              summary.breakdown.length - visibleItems.length
            );

            return (
              <article
                key={pkg.id}
                onClick={() => setSelectedId(pkg.id)}
                className="cursor-pointer group rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
              >
                <div>
                  <div className="h-1 w-full bg-indigo-600" />
                  <div className="p-5 space-y-3.5">
                    {/* Top: Icon + Name + People pill */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                          <Gift className="h-5 w-5" />
                        </div>
                        <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                          {pkg.name}
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums shrink-0">
                        <Users className="h-3.5 w-3.5 text-slate-400" />
                        {pkg.servesPeople}
                      </span>
                    </div>

                    {/* Visual Included Dishes Pills */}
                    {visibleItems.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {visibleItems.map((b) => (
                          <span
                            key={b.itemId}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-700 max-w-full"
                          >
                            <strong className="text-slate-900 tabular-nums">
                              {b.quantity}×
                            </strong>
                            <span className="truncate max-w-[190px]">
                              {b.name}
                            </span>
                          </span>
                        ))}
                        {extraCount > 0 && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold">
                            +{extraCount} más
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Bottom Visual Financial Bar */}
                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-bold text-slate-900 tabular-nums">
                        {formatMXN(pkg.salePrice)}
                      </span>
                      <span className="text-xs font-semibold text-emerald-600 tabular-nums">
                        +{formatMXN(summary.profitAmount)}
                      </span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                        marginPct >= pkg.targetMarginPct - 5
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {marginPct}% margen
                    </span>
                  </div>

                  {pkg.salePrice > 0 && (
                    <div className="h-1.5 w-full rounded-full bg-emerald-500/85 overflow-hidden flex">
                      <div
                        style={{ width: `${costPct}%` }}
                        className="h-full bg-slate-800/80"
                      />
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detailPortal}

      <PackageFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editingPkg}
        onSaved={(saved) => setSelectedId(saved.id)}
      />
    </div>
  );
}
