"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Edit3,
  Trash2,
  ChefHat,
  Layers,
  Clock,
  Scale,
  AlertTriangle,
  Sparkles,
  BookOpen,
  Calculator,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { parseInstructionSteps } from "@/lib/kitchen-helpers";
import {
  formatMXN,
  getRecipeCategoryLabel,
  type Recipe,
  type RecipeCategory,
} from "@/types/gastrelia";

export const RECIPE_CAT_STYLE: Record<
  RecipeCategory,
  {
    bar: string;
    badge: string;
    dot: string;
  }
> = {
  plato_fuerte: {
    bar: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
  },
  guarnicion: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 border-amber-200/80",
    dot: "bg-amber-500",
  },
  ensalada: {
    bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  salsa_adobo: {
    bar: "bg-orange-500",
    badge: "bg-orange-50 text-orange-700 border-orange-200/80",
    dot: "bg-orange-500",
  },
  postre: {
    bar: "bg-violet-500",
    badge: "bg-violet-50 text-violet-700 border-violet-200/80",
    dot: "bg-violet-500",
  },
  subreceta: {
    bar: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    dot: "bg-indigo-500",
  },
};

interface RecipeDetailModalProps {
  recipe: Recipe | null;
  onEdit: (recipe: Recipe) => void;
  onClose: () => void;
}

export function RecipeDetailModal({
  recipe,
  onEdit,
  onClose,
}: RecipeDetailModalProps) {
  const { deleteRecipe, getRecipeCostSummary } = useGastrelia();
  const confirm = useConfirm();

  const [rendered, setRendered] = useState<Recipe | null>(recipe);
  const [isClosing, setIsClosing] = useState(false);
  const prevIdRef = useRef<string | null>(null);

  const [scaleFactor, setScaleFactor] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<"cost" | "steps">("cost");

  useEffect(() => {
    if (recipe) {
      if (recipe.id !== prevIdRef.current) {
        setScaleFactor(1);
        setActiveTab("cost");
      }
      prevIdRef.current = recipe.id;
      setRendered(recipe);
      setIsClosing(false);
    } else if (prevIdRef.current) {
      prevIdRef.current = null;
      setIsClosing(true);
    }
  }, [recipe]);

  useEffect(() => {
    if (!isClosing) return;
    const t = setTimeout(() => {
      setRendered(null);
      setIsClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [isClosing]);

  useEffect(() => {
    if (!rendered) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [rendered, onClose]);

  const costSummary = useMemo(
    () => (rendered ? getRecipeCostSummary(rendered.id, scaleFactor) : null),
    [rendered, scaleFactor, getRecipeCostSummary]
  );

  const steps = useMemo(
    () => (rendered ? parseInstructionSteps(rendered.instructions) : []),
    [rendered]
  );

  if (!rendered || !costSummary || typeof document === "undefined") return null;

  const style = RECIPE_CAT_STYLE[rendered.category] ?? RECIPE_CAT_STYLE.plato_fuerte;
  const totalMins = rendered.prepMinutes + rendered.cookMinutes;
  const scaledYield = Number((rendered.yieldQuantity * scaleFactor).toFixed(2));
  const scaledSale = rendered.salePrice
    ? Number((rendered.salePrice * scaleFactor).toFixed(2))
    : null;
  const costRatioPct =
    scaledSale && scaledSale > 0
      ? Math.min(100, Math.max(0, Math.round((costSummary.totalCost / scaledSale) * 100)))
      : 0;

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-2xl max-h-[89dvh] sm:max-h-[86dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Top Category Accent Strip */}
        <div className={`h-1.5 w-full shrink-0 ${style.bar}`} />

        {/* Pinned Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${style.badge}`}
            >
              {rendered.isSubrecipe ? (
                <Layers className="h-5 w-5" />
              ) : (
                <ChefHat className="h-5 w-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                {rendered.name}
              </h2>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                <span>{getRecipeCategoryLabel(rendered.category)}</span>
                {totalMins > 0 && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    · <Clock className="h-3 w-3 text-slate-400" />
                    {totalMins} min
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                setTimeout(() => onEdit(rendered), 220);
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
                  title: `¿Eliminar "${rendered.name}"?`,
                  description:
                    "Se eliminará esta receta y sus ingredientes configurados.",
                  confirmLabel: "Eliminar receta",
                });
                if (ok) {
                  deleteRecipe(rendered.id);
                  onClose();
                }
              }}
              aria-label="Eliminar receta"
              className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all"
            >
              <Trash2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Live Scaler + 2-Tab Bar */}
        <div className="px-5 pt-3.5 pb-2 space-y-3 shrink-0 bg-white">
          {/* Interactive Scaler */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
              <Scale className="h-3.5 w-3.5 text-indigo-600" />
              Rinde{" "}
              <strong className="text-slate-900 tabular-nums">
                {scaledYield} {rendered.yieldUnit}
              </strong>
            </span>
            <div className="flex items-center gap-1">
              {[0.5, 1, 2, 3, 5].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setScaleFactor(m)}
                  className={`cursor-pointer h-7 px-2.5 rounded-lg text-xs font-bold tabular-nums active:scale-95 transition-all ${
                    scaleFactor === m
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                  }`}
                >
                  {m}×
                </button>
              ))}
            </div>
          </div>

          {/* 2-Tab Segmented Switcher */}
          <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            <div
              aria-hidden="true"
              className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
                activeTab === "steps" ? "translate-x-full" : "translate-x-0"
              }`}
            />
            <button
              type="button"
              onClick={() => setActiveTab("cost")}
              className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                activeTab === "cost"
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <Calculator className="h-3.5 w-3.5 text-indigo-600" />
              Escandallo ({costSummary.breakdown.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("steps")}
              className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                activeTab === "steps"
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
              Preparación
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div
          key={activeTab}
          className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4 animate-tab-enter"
        >
          {activeTab === "cost" ? (
            <>
              {/* Graphic Cost vs Profit Visual Summary */}
              <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">
                      Costo
                    </p>
                    <p className="text-base sm:text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                      {formatMXN(costSummary.totalCost)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium text-slate-400">
                      {scaledSale ? "Precio venta" : "Sugerido"}
                    </p>
                    <p className="text-base sm:text-lg font-bold text-indigo-600 tabular-nums mt-0.5">
                      {formatMXN(scaledSale ?? costSummary.suggestedPrice)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium text-slate-400">
                      {costSummary.profitAmount !== null
                        ? "Utilidad"
                        : `Por ${rendered.yieldUnit}`}
                    </p>
                    <p className="text-base sm:text-lg font-bold text-emerald-600 tabular-nums mt-0.5">
                      {costSummary.profitAmount !== null
                        ? `+${formatMXN(costSummary.profitAmount)}`
                        : formatMXN(costSummary.costPerYieldUnit)}
                    </p>
                  </div>
                </div>

                {/* Graphic Margin Bar */}
                {scaledSale && scaledSale > 0 && costSummary.realMarginPct !== null && (
                  <div className="space-y-1.5">
                    <div className="h-2.5 w-full rounded-full bg-emerald-500 overflow-hidden flex">
                      <div
                        style={{ width: `${costRatioPct}%` }}
                        className="h-full bg-slate-800 transition-all duration-300"
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-semibold">
                      <span className="text-slate-500">
                        Costo {costRatioPct}%
                      </span>
                      <span className="text-emerald-700">
                        Margen real {costSummary.realMarginPct}%
                      </span>
                    </div>
                  </div>
                )}

                {costSummary.missingPricesCount > 0 && (
                  <p className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2 flex items-center gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                    {costSummary.missingPricesCount} insumo(s) aún sin precio
                    registrado.
                  </p>
                )}
              </div>

              {/* Clean Scaled Ingredients List */}
              <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden divide-y divide-slate-100">
                {costSummary.breakdown.map((row) => (
                  <div
                    key={row.itemId}
                    className="px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="min-w-[4.25rem] px-2.5 py-1 rounded-lg bg-slate-100 text-slate-900 text-xs font-bold tabular-nums text-center shrink-0">
                        {row.quantity} {row.unit}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate flex items-center gap-1.5">
                          {row.isSubrecipe && (
                            <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                          )}
                          <span className="truncate">{row.name}</span>
                        </p>
                        {row.missingPrice && (
                          <p className="text-[11px] font-medium text-amber-600">
                            Sin precio base
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                      {formatMXN(row.totalCost)}
                    </span>
                  </div>
                ))}
                {costSummary.breakdown.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-400">
                    Sin ingredientes registrados.
                  </p>
                )}
              </div>
            </>
          ) : (
            /* ---------- TAB 2: PREPARACIÓN ---------- */
            <div className="space-y-4">
              {totalMins > 0 && (
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {rendered.prepMinutes > 0 && (
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold tabular-nums">
                      Prep {rendered.prepMinutes} min
                    </span>
                  )}
                  {rendered.cookMinutes > 0 && (
                    <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 font-semibold tabular-nums">
                      Cocción {rendered.cookMinutes} min
                    </span>
                  )}
                </div>
              )}

              {steps.length > 0 ? (
                <div className="space-y-2.5">
                  {steps.map((step, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70"
                    >
                      <span className="h-7 w-7 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {i + 1}
                      </span>
                      <p className="text-sm sm:text-[15px] text-slate-800 leading-relaxed pt-0.5">
                        {step}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="py-10 text-center text-sm text-slate-400">
                  Sin pasos de preparación escritos.
                </p>
              )}

              {rendered.chefTips && (
                <div className="rounded-2xl bg-indigo-50/75 border border-indigo-200/80 p-4 flex items-start gap-3">
                  <Sparkles className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-indigo-950 leading-relaxed">
                    <strong className="font-semibold">Tip del chef: </strong>
                    {rendered.chefTips}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Costo ({scaleFactor}×)
            </p>
            <p className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
              {formatMXN(costSummary.totalCost)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              setTimeout(() => onEdit(rendered), 220);
            }}
            className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
          >
            <Edit3 className="h-4 w-4" />
            Editar receta
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
