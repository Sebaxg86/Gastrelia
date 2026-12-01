"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Flame,
  Clock,
  AlertTriangle,
  ChefHat,
  CheckCircle2,
  Circle,
  Sparkles,
  Truck,
  Store,
  PackageCheck,
  Undo2,
  Layers,
  UtensilsCrossed,
  ListChecks,
  BookOpen,
  ArrowRight,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  formatDayMonth,
  formatElapsedTime,
  formatKitchenQty,
  getKitchenAlerts,
  parseInstructionSteps,
  resolveOrderKitchenBlocks,
} from "@/lib/kitchen-helpers";
import {
  KITCHEN_STAGES,
  KITCHEN_STAGE_META,
  type KitchenStage,
  type Order,
} from "@/types/gastrelia";

interface KitchenComandaModalProps {
  order: Order | null;
  checkedKeys: Set<string>;
  checkedStepKeys: Set<string>;
  onToggleIngredient: (key: string) => void;
  onToggleStep: (key: string) => void;
  onSendToKitchen: (orderId: string) => void;
  onMoveStage: (orderId: string, stage: KitchenStage) => void;
  onDeliver: (orderId: string) => void;
  onRemoveFromKitchen: (orderId: string) => void;
  onClose: () => void;
}

export function KitchenComandaModal({
  order,
  checkedKeys,
  checkedStepKeys,
  onToggleIngredient,
  onToggleStep,
  onSendToKitchen,
  onMoveStage,
  onDeliver,
  onRemoveFromKitchen,
  onClose,
}: KitchenComandaModalProps) {
  const { clients, recipes, packages, ingredients } = useGastrelia();

  const [renderedOrder, setRenderedOrder] = useState<Order | null>(order);
  const [isClosing, setIsClosing] = useState(false);
  const prevIdRef = useRef<string | null>(null);

  const [activeDishIdx, setActiveDishIdx] = useState(0);
  const [mobilePane, setMobilePane] = useState<"ingredients" | "steps">(
    "ingredients"
  );

  useEffect(() => {
    if (order) {
      if (order.id !== prevIdRef.current) {
        setActiveDishIdx(0);
        setMobilePane("ingredients");
      }
      prevIdRef.current = order.id;
      setRenderedOrder(order);
      setIsClosing(false);
    } else if (prevIdRef.current) {
      prevIdRef.current = null;
      setIsClosing(true);
    }
  }, [order]);

  useEffect(() => {
    if (!isClosing) return;
    const t = setTimeout(() => {
      setRenderedOrder(null);
      setIsClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [isClosing]);

  useEffect(() => {
    if (!renderedOrder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedOrder, onClose]);

  const blocks = useMemo(() => {
    if (!renderedOrder) return [];
    return resolveOrderKitchenBlocks(
      renderedOrder,
      recipes,
      packages,
      ingredients
    );
  }, [renderedOrder, recipes, packages, ingredients]);

  const safeDishIdx = Math.min(activeDishIdx, Math.max(0, blocks.length - 1));
  const activeBlock = blocks[safeDishIdx] ?? null;

  const activeSteps = useMemo(
    () => (activeBlock ? parseInstructionSteps(activeBlock.instructions) : []),
    [activeBlock]
  );

  if (!renderedOrder) return null;

  const client = clients.find((c) => c.id === renderedOrder.clientId);
  const stage = renderedOrder.kitchenStage;
  const stageMeta = stage ? KITCHEN_STAGE_META[stage] : null;
  const alerts = getKitchenAlerts(client?.dietaryNotes, renderedOrder.notes);
  const hasAlerts = Boolean(alerts.dietary || alerts.orderNote);
  const elapsed = formatElapsedTime(renderedOrder.kitchenSentAt);

  const activeIngTotal = activeBlock?.ingredients.length ?? 0;
  const activeIngChecked = activeBlock
    ? activeBlock.ingredients.filter((ing) =>
        checkedKeys.has(`${renderedOrder.id}:${ing.key}`)
      ).length
    : 0;
  const ingPct =
    activeIngTotal > 0 ? Math.round((activeIngChecked / activeIngTotal) * 100) : 0;

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 lg:p-5 backdrop-blur-xl bg-slate-950/50 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full h-full max-w-[1200px] max-h-[calc(100dvh-1.25rem)] sm:max-h-[calc(100dvh-2.5rem)] rounded-2xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Top Stage Color Strip */}
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${
            stageMeta ? stageMeta.barClass : "bg-slate-900"
          }`}
        />

        {/* ================= PINNED FOCUS HEADER ================= */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-slate-200/80 bg-white shrink-0 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`h-10 w-10 sm:h-11 sm:w-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-200 ${
                  stageMeta
                    ? stageMeta.badgeClass
                    : "bg-slate-100 text-slate-700 border-slate-200"
                }`}
              >
                <ChefHat className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-xl font-bold text-slate-900 truncate">
                    {client?.name ?? "Cliente"}
                  </h2>
                  {stageMeta && (
                    <span
                      className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${stageMeta.badgeClass}`}
                    >
                      {stageMeta.label}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-xs text-slate-500 mt-0.5 flex-wrap">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 tabular-nums">
                    <Clock className="h-3.5 w-3.5 text-slate-400" />
                    {formatDayMonth(renderedOrder.deliveryDate)}
                    {renderedOrder.deliveryTime
                      ? ` · ${renderedOrder.deliveryTime}`
                      : ""}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    {renderedOrder.deliveryType === "delivery" ? (
                      <>
                        <Truck className="h-3.5 w-3.5 text-indigo-500" />
                        Envío
                      </>
                    ) : (
                      <>
                        <Store className="h-3.5 w-3.5 text-slate-400" />
                        Recoge
                      </>
                    )}
                  </span>
                  {elapsed && (
                    <span className="text-slate-400 hidden sm:inline">
                      · {elapsed}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Salir de modo enfoque"
              className="cursor-pointer h-10 w-10 rounded-xl border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 flex items-center justify-center shrink-0 transition-all duration-150"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Real Kitchen Alert Strip (only if meaningful note/allergy exists) */}
          {hasAlerts && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/90 px-3.5 py-2 flex items-center gap-2.5 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
              <p className="font-medium leading-snug">
                {alerts.dietary && (
                  <span className="font-bold">Alergia: {alerts.dietary}</span>
                )}
                {alerts.dietary && alerts.orderNote && " · "}
                {alerts.orderNote && <span>{alerts.orderNote}</span>}
              </p>
            </div>
          )}

          {/* Multi-Dish Selector Pills (when comanda has 2+ dishes) */}
          {blocks.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {blocks.map((b, i) => {
                const isActive = i === safeDishIdx;
                const bChecked = b.ingredients.filter((ing) =>
                  checkedKeys.has(`${renderedOrder.id}:${ing.key}`)
                ).length;
                const bTotal = b.ingredients.length;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setActiveDishIdx(i)}
                    className={`cursor-pointer h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 shrink-0 active:scale-95 transition-all duration-150 ${
                      isActive
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold tabular-nums ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-slate-200/80 text-slate-700"
                      }`}
                    >
                      {formatKitchenQty(b.multiplier)}×
                    </span>
                    <span className="max-w-[200px] truncate">{b.title}</span>
                    {bTotal > 0 && (
                      <span
                        className={`text-[10px] tabular-nums ${
                          bChecked === bTotal
                            ? "text-emerald-400 font-bold"
                            : isActive
                            ? "text-slate-300"
                            : "text-slate-400"
                        }`}
                      >
                        {bChecked}/{bTotal}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Mobile-only pane switcher inside Focus Mode */}
          {activeBlock && (
            <div className="md:hidden relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
              <div
                aria-hidden="true"
                className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-250 ease-out ${
                  mobilePane === "steps" ? "translate-x-full" : "translate-x-0"
                }`}
              />
              <button
                type="button"
                onClick={() => setMobilePane("ingredients")}
                className={`cursor-pointer relative z-10 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  mobilePane === "ingredients"
                    ? "text-slate-900"
                    : "text-slate-500"
                }`}
              >
                <ListChecks className="h-3.5 w-3.5 text-indigo-600" />
                Ingredientes ({activeIngChecked}/{activeIngTotal})
              </button>
              <button
                type="button"
                onClick={() => setMobilePane("steps")}
                className={`cursor-pointer relative z-10 h-8 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  mobilePane === "steps" ? "text-slate-900" : "text-slate-500"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
                Preparación
              </button>
            </div>
          )}
        </header>

        {/* ================= MAIN SPLIT FOCUS WORKSPACE ================= */}
        {activeBlock ? (
          <div
            key={activeBlock.key}
            className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden animate-tab-enter"
          >
            {/* LEFT COLUMN: Mise-en-Place Ingredients Checklist */}
            <section
              className={`md:col-span-5 md:border-r border-slate-200/80 bg-slate-50/70 flex flex-col min-h-0 overflow-hidden ${
                mobilePane === "steps" ? "hidden md:flex" : "flex"
              }`}
            >
              <div className="px-5 py-3.5 border-b border-slate-200/70 bg-slate-50/95 shrink-0 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-600 inline-flex items-center gap-1.5">
                    <UtensilsCrossed className="h-3.5 w-3.5 text-indigo-600" />
                    Ingredientes ({formatKitchenQty(activeBlock.multiplier)}×)
                  </span>
                  <span
                    className={`text-xs font-bold tabular-nums ${
                      activeIngTotal > 0 && activeIngChecked === activeIngTotal
                        ? "text-emerald-600"
                        : "text-indigo-600"
                    }`}
                  >
                    {activeIngChecked} / {activeIngTotal}
                  </span>
                </div>
                {activeIngTotal > 0 && (
                  <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      style={{ width: `${ingPct}%` }}
                      className="h-full rounded-full bg-emerald-500 transition-all duration-300 ease-out"
                    />
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {activeBlock.ingredients.map((ing) => {
                  const fullKey = `${renderedOrder.id}:${ing.key}`;
                  const isChecked = checkedKeys.has(fullKey);
                  return (
                    <button
                      key={ing.key}
                      type="button"
                      onClick={() => onToggleIngredient(fullKey)}
                      className={`cursor-pointer w-full flex items-center gap-3 px-3.5 py-3 rounded-xl border text-left active:scale-[0.98] transition-all duration-150 ${
                        isChecked
                          ? "bg-emerald-50/80 border-emerald-200"
                          : ing.isSubrecipe
                          ? "bg-indigo-50/50 border-indigo-200/80 hover:bg-indigo-50"
                          : "bg-white border-slate-200/90 hover:border-slate-300 hover:shadow-2xs"
                      }`}
                    >
                      {isChecked ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                      ) : (
                        <Circle className="h-5 w-5 text-slate-300 shrink-0" />
                      )}

                      <span
                        className={`min-w-[4.5rem] px-2.5 py-1 rounded-lg text-center text-xs font-bold tabular-nums shrink-0 ${
                          isChecked
                            ? "bg-emerald-100/80 text-emerald-700"
                            : "bg-slate-900 text-white"
                        }`}
                      >
                        {formatKitchenQty(ing.quantity)} {ing.unit}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold leading-snug ${
                            isChecked
                              ? "line-through text-slate-400"
                              : "text-slate-900"
                          }`}
                        >
                          {ing.isSubrecipe && (
                            <Layers className="inline h-3.5 w-3.5 text-indigo-600 mr-1 -mt-0.5" />
                          )}
                          {ing.name}
                        </p>
                        {ing.notes && (
                          <p className="text-xs text-slate-500 mt-0.5">
                            {ing.notes}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
                {activeBlock.ingredients.length === 0 && (
                  <p className="py-10 text-center text-xs text-slate-400">
                    Sin ingredientes registrados para este platillo.
                  </p>
                )}
              </div>
            </section>

            {/* RIGHT COLUMN: Large Readable Recipe & Step-by-Step Preparation */}
            <section
              className={`md:col-span-7 bg-white flex flex-col min-h-0 overflow-y-auto p-5 sm:p-6 space-y-5 ${
                mobilePane === "ingredients" ? "hidden md:flex" : "flex"
              }`}
            >
              {/* Dish Title & Kitchen Specs */}
              <div className="space-y-2.5">
                {activeBlock.packageBadge && (
                  <span className="inline-block text-[11px] font-semibold uppercase tracking-wider text-indigo-600">
                    {activeBlock.packageBadge}
                  </span>
                )}
                <div className="flex items-start gap-2.5 flex-wrap">
                  <span className="inline-flex items-center justify-center h-8 px-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold tabular-nums shrink-0">
                    {formatKitchenQty(activeBlock.multiplier)}×
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
                    {activeBlock.title}
                  </h3>
                </div>

                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {activeBlock.yieldLabel && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-semibold tabular-nums">
                      Rinde {activeBlock.yieldLabel}
                    </span>
                  )}
                  {activeBlock.prepMinutes > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium tabular-nums">
                      Prep {activeBlock.prepMinutes} min
                    </span>
                  )}
                  {activeBlock.cookMinutes > 0 && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200/80 text-amber-900 font-semibold tabular-nums">
                      Cocción {activeBlock.cookMinutes} min
                    </span>
                  )}
                </div>

                {activeBlock.itemNotes && (
                  <p className="text-xs font-medium text-amber-800 bg-amber-50/80 border border-amber-200/80 rounded-lg px-3 py-2">
                    Nota del platillo: {activeBlock.itemNotes}
                  </p>
                )}
              </div>

              {/* Interactive Step-by-Step Instructions */}
              <div className="space-y-2.5">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Preparación paso a paso
                </p>

                {activeSteps.length > 0 ? (
                  <div className="space-y-2.5">
                    {activeSteps.map((step, sIdx) => {
                      const stepKey = `${renderedOrder.id}:${activeBlock.key}:step-${sIdx}`;
                      const stepDone = checkedStepKeys.has(stepKey);
                      return (
                        <button
                          key={stepKey}
                          type="button"
                          onClick={() => onToggleStep(stepKey)}
                          className={`cursor-pointer w-full flex items-start gap-3.5 p-3.5 sm:p-4 rounded-2xl border text-left active:scale-[0.99] transition-all duration-150 ${
                            stepDone
                              ? "bg-emerald-50/60 border-emerald-200/90"
                              : "bg-slate-50/80 border-slate-200/80 hover:bg-white hover:border-slate-300"
                          }`}
                        >
                          <span
                            className={`h-7 w-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 transition-colors ${
                              stepDone
                                ? "bg-emerald-600 text-white"
                                : "bg-slate-900 text-white"
                            }`}
                          >
                            {stepDone ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              sIdx + 1
                            )}
                          </span>
                          <p
                            className={`text-sm sm:text-[15px] leading-relaxed pt-0.5 ${
                              stepDone
                                ? "line-through text-slate-400"
                                : "text-slate-800"
                            }`}
                          >
                            {step}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-6 text-center text-xs text-slate-400">
                    Sin pasos escritos para esta receta.
                  </div>
                )}
              </div>

              {/* Chef Tips */}
              {activeBlock.chefTips && (
                <div className="rounded-2xl bg-indigo-50/80 border border-indigo-200/80 p-4 flex items-start gap-3">
                  <Sparkles className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-indigo-950 leading-relaxed">
                    <span className="font-bold">Tip del chef: </span>
                    {activeBlock.chefTips}
                  </div>
                </div>
              )}
            </section>
          </div>
        ) : (
          <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-400">
            Este pedido no tiene platillos con receta vinculada.
          </div>
        )}

        {/* ================= PINNED FOCUS FOOTER CONTROLS ================= */}
        <footer className="px-4 sm:px-6 py-3.5 border-t border-slate-200 bg-slate-50/90 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 pb-safe">
          {stage ? (
            <>
              {/* 1-Tap 3-Stage Color Pills */}
              <div className="flex items-center gap-1.5">
                {KITCHEN_STAGES.map((st) => {
                  const meta = KITCHEN_STAGE_META[st];
                  const active = stage === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onMoveStage(renderedOrder.id, st)}
                      className={`cursor-pointer flex-1 sm:flex-none h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                        active
                          ? meta.activePillClass
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          active ? "bg-white" : meta.dotClass
                        }`}
                      />
                      {meta.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onRemoveFromKitchen(renderedOrder.id);
                    onClose();
                  }}
                  title="Regresar a Pedidos"
                  className="cursor-pointer h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-100 active:scale-95 inline-flex items-center gap-1.5 transition-all duration-150"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Pedidos</span>
                </button>

                {stage === "queued" && (
                  <button
                    type="button"
                    onClick={() => onMoveStage(renderedOrder.id, "cooking")}
                    className="cursor-pointer flex-1 sm:flex-none h-10 px-5 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all duration-150"
                  >
                    <Flame className="h-4 w-4" />
                    Iniciar cocción
                  </button>
                )}
                {stage === "cooking" && (
                  <button
                    type="button"
                    onClick={() => onMoveStage(renderedOrder.id, "ready")}
                    className="cursor-pointer flex-1 sm:flex-none h-10 px-5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all duration-150"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    Marcar listo
                  </button>
                )}
                {stage === "ready" && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeliver(renderedOrder.id);
                      onClose();
                    }}
                    className="cursor-pointer flex-1 sm:flex-none h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all duration-150"
                  >
                    <PackageCheck className="h-4 w-4 text-emerald-400" />
                    Marcar entregado
                  </button>
                )}
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                onSendToKitchen(renderedOrder.id);
                onClose();
              }}
              className="cursor-pointer w-full h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-lg active:scale-[0.98] inline-flex items-center justify-center gap-2 transition-all duration-200"
            >
              <Flame className="h-4 w-4 text-amber-400" />
              Mandar a Cocina
              <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
