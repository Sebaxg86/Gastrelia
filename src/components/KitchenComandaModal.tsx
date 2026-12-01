"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Flame,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Sparkles,
  Truck,
  Store,
  PackageCheck,
  Undo2,
  Layers,
  ListChecks,
  BookOpen,
  FileText,
  ArrowRight,
  MessageCircle,
  MapPin,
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
  buildWhatsAppUrl,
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

type FocusTab = "ingredients" | "steps" | "details";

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
  const [activeTab, setActiveTab] = useState<FocusTab>("steps");

  useEffect(() => {
    if (order) {
      if (order.id !== prevIdRef.current) {
        setActiveDishIdx(0);
        setActiveTab(order.kitchenStage === "cooking" ? "steps" : "ingredients");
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

  if (!renderedOrder || typeof document === "undefined") return null;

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
    activeIngTotal > 0
      ? Math.round((activeIngChecked / activeIngTotal) * 100)
      : 0;

  const tabIndex =
    activeTab === "ingredients" ? 0 : activeTab === "steps" ? 1 : 2;

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 backdrop-blur-xl bg-slate-950/45 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-4xl h-[93dvh] sm:h-[86dvh] sm:max-h-[840px] rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Top Stage Color Accent */}
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${
            stageMeta ? stageMeta.barClass : "bg-slate-900"
          }`}
        />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* ================= CALM, SPACIOUS HEADER ================= */}
        <header className="px-4 sm:px-7 pt-3 sm:pt-5 pb-3.5 sm:pb-4 border-b border-slate-100 bg-white shrink-0 space-y-3 sm:space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                {stageMeta && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-0.5 rounded-full border ${stageMeta.badgeClass}`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${stageMeta.dotClass}`}
                    />
                    {stageMeta.label}
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {formatDayMonth(renderedOrder.deliveryDate)}
                  {renderedOrder.deliveryTime
                    ? ` · ${renderedOrder.deliveryTime}`
                    : ""}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                  {renderedOrder.deliveryType === "delivery" ? (
                    <>
                      <Truck className="h-3.5 w-3.5 text-indigo-500" />
                      Envío
                    </>
                  ) : (
                    <>
                      <Store className="h-3.5 w-3.5" />
                      Recoge
                    </>
                  )}
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 truncate">
                {client?.name ?? "Cliente"}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar modo enfoque"
              className="cursor-pointer h-10 w-10 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center shrink-0 transition-all duration-150"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Multi-Dish Selector (only when comanda has 2+ dishes) */}
          {blocks.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
              {blocks.map((b, i) => {
                const isActive = i === safeDishIdx;
                return (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() => setActiveDishIdx(i)}
                    className={`cursor-pointer h-9 px-3.5 rounded-full border text-xs font-semibold inline-flex items-center gap-2 shrink-0 active:scale-95 transition-all duration-150 ${
                      isActive
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <span className="font-bold tabular-nums opacity-80">
                      {formatKitchenQty(b.multiplier)}×
                    </span>
                    <span className="max-w-[200px] truncate">{b.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Separated Responsibilities: 3 Calm Focus Tabs */}
          <div className="relative grid grid-cols-3 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
            <div
              aria-hidden="true"
              style={{ transform: `translateX(${tabIndex * 100}%)` }}
              className="absolute top-1 bottom-1 left-1 w-[calc(33.333%-2.67px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out"
            />
            <button
              type="button"
              onClick={() => setActiveTab("ingredients")}
              className={`cursor-pointer relative z-10 h-9 px-1 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
                activeTab === "ingredients"
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <ListChecks className="hidden sm:block h-4 w-4 text-indigo-600 shrink-0" />
              <span className="truncate">Ingredientes</span>
              {activeIngTotal > 0 && (
                <span className="text-[11px] text-slate-400 tabular-nums hidden sm:inline">
                  {activeIngChecked}/{activeIngTotal}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("steps")}
              className={`cursor-pointer relative z-10 h-9 px-1 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
                activeTab === "steps"
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <BookOpen className="hidden sm:block h-4 w-4 text-indigo-600 shrink-0" />
              <span className="truncate">Preparación</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("details")}
              className={`cursor-pointer relative z-10 h-9 px-1 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
                activeTab === "details"
                  ? "text-slate-900"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <FileText className="hidden sm:block h-4 w-4 text-indigo-600 shrink-0" />
              <span className="truncate">Detalles</span>
              {hasAlerts && (
                <span className="h-2 w-2 rounded-full bg-amber-500 shrink-0" />
              )}
            </button>
          </div>
        </header>

        {/* ================= SINGLE-PURPOSE SPACIOUS CONTENT ================= */}
        <div
          key={`${activeBlock?.key ?? "none"}-${activeTab}`}
          className="flex-1 min-h-0 overflow-y-auto px-5 sm:px-8 py-6 animate-tab-enter"
        >
          {(activeTab === "ingredients" || activeTab === "steps") &&
            !activeBlock && (
              <p className="py-16 text-center text-sm text-slate-400">
                Este pedido no tiene una receta vinculada. Revisa la pestaña{" "}
                <strong>Detalles</strong>.
              </p>
            )}

          {activeTab === "ingredients" && activeBlock && (
            <div className="max-w-3xl mx-auto space-y-6">
              {/* Dish Title + Clean Progress */}
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  {activeBlock.packageBadge && (
                    <p className="text-xs font-semibold text-indigo-600 mb-0.5">
                      {activeBlock.packageBadge}
                    </p>
                  )}
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                    {formatKitchenQty(activeBlock.multiplier)}×{" "}
                    {activeBlock.title}
                  </h3>
                  {activeBlock.yieldLabel && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Rinde {activeBlock.yieldLabel}
                    </p>
                  )}
                </div>
                {activeIngTotal > 0 && (
                  <div className="sm:w-44 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-semibold tabular-nums">
                      <span className="text-slate-500">Listos</span>
                      <span
                        className={
                          activeIngChecked === activeIngTotal
                            ? "text-emerald-600"
                            : "text-slate-900"
                        }
                      >
                        {activeIngChecked} de {activeIngTotal}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        style={{ width: `${ingPct}%` }}
                        className="h-full rounded-full bg-emerald-500 transition-all duration-300 ease-out"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Airy 2-Column Ingredient List */}
              {activeBlock.ingredients.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {activeBlock.ingredients.map((ing) => {
                    const fullKey = `${renderedOrder.id}:${ing.key}`;
                    const isChecked = checkedKeys.has(fullKey);
                    return (
                      <button
                        key={ing.key}
                        type="button"
                        onClick={() => onToggleIngredient(fullKey)}
                        className={`cursor-pointer w-full flex items-center gap-3.5 px-4 py-3.5 rounded-2xl border text-left active:scale-[0.98] transition-all duration-150 ${
                          isChecked
                            ? "bg-emerald-50/60 border-emerald-200/80"
                            : "bg-slate-50/70 border-slate-200/70 hover:bg-white hover:border-slate-300 hover:shadow-xs"
                        }`}
                      >
                        {isChecked ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
                        ) : (
                          <Circle className="h-5 w-5 text-slate-300 shrink-0" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-sm font-semibold leading-snug ${
                              isChecked
                                ? "line-through text-slate-400"
                                : "text-slate-900"
                            }`}
                          >
                            {ing.isSubrecipe && (
                              <Layers className="inline h-3.5 w-3.5 text-indigo-500 mr-1 -mt-0.5" />
                            )}
                            {ing.name}
                          </p>
                          {ing.notes && (
                            <p className="text-xs text-slate-400 mt-0.5">
                              {ing.notes}
                            </p>
                          )}
                        </div>
                        <span
                          className={`text-sm font-bold tabular-nums shrink-0 ${
                            isChecked ? "text-emerald-600" : "text-indigo-600"
                          }`}
                        >
                          {formatKitchenQty(ing.quantity)} {ing.unit}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="py-12 text-center text-sm text-slate-400">
                  Esta receta no tiene ingredientes registrados.
                </p>
              )}
            </div>
          )}

          {activeTab === "steps" && activeBlock && (
            <div className="max-w-2xl mx-auto space-y-6">
              {/* Dish Title & Times */}
              <div className="space-y-2">
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {formatKitchenQty(activeBlock.multiplier)}×{" "}
                  {activeBlock.title}
                </h3>
                <div className="flex items-center gap-2 flex-wrap text-xs">
                  {activeBlock.yieldLabel && (
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold">
                      Rinde {activeBlock.yieldLabel}
                    </span>
                  )}
                  {activeBlock.prepMinutes > 0 && (
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 font-medium tabular-nums">
                      Prep {activeBlock.prepMinutes} min
                    </span>
                  )}
                  {activeBlock.cookMinutes > 0 && (
                    <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 font-semibold tabular-nums">
                      Cocción {activeBlock.cookMinutes} min
                    </span>
                  )}
                </div>
              </div>

              {/* Generous Cookbook-Style Numbered Steps */}
              {activeSteps.length > 0 ? (
                <div className="space-y-3">
                  {activeSteps.map((step, sIdx) => {
                    const stepKey = `${renderedOrder.id}:${activeBlock.key}:step-${sIdx}`;
                    const stepDone = checkedStepKeys.has(stepKey);
                    return (
                      <button
                        key={stepKey}
                        type="button"
                        onClick={() => onToggleStep(stepKey)}
                        className={`cursor-pointer w-full flex items-start gap-4 p-4 sm:p-5 rounded-2xl border text-left active:scale-[0.99] transition-all duration-150 ${
                          stepDone
                            ? "bg-emerald-50/50 border-emerald-200/80"
                            : "bg-slate-50/70 border-slate-200/70 hover:bg-white hover:border-slate-300"
                        }`}
                      >
                        <span
                          className={`h-8 w-8 rounded-full text-sm font-bold flex items-center justify-center shrink-0 transition-colors ${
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
                          className={`text-sm sm:text-base leading-relaxed pt-1 ${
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
                <p className="py-12 text-center text-sm text-slate-400">
                  Sin pasos de preparación escritos para esta receta.
                </p>
              )}

              {/* Chef Tip */}
              {activeBlock.chefTips && (
                <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/70 p-4 sm:p-5 flex items-start gap-3">
                  <Sparkles className="h-5 w-5 text-indigo-600 shrink-0 mt-0.5" />
                  <p className="text-sm text-indigo-950 leading-relaxed">
                    <strong className="font-semibold">Tip del chef: </strong>
                    {activeBlock.chefTips}
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === "details" && (
            <div className="max-w-2xl mx-auto space-y-5">
              {/* Alerts / Notes */}
              {hasAlerts && (
                <div className="rounded-2xl bg-amber-50 border border-amber-200/90 p-4 flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1 text-sm text-amber-950">
                    {alerts.dietary && (
                      <p>
                        <strong className="font-semibold">
                          Alergias / Preferencias:{" "}
                        </strong>
                        {alerts.dietary}
                      </p>
                    )}
                    {alerts.orderNote && (
                      <p>
                        <strong className="font-semibold">Nota: </strong>
                        {alerts.orderNote}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Order Summary Card */}
              <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Cliente y entrega
                    </p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">
                      {client?.name ?? "Cliente"}
                    </p>
                  </div>
                  {(client?.whatsapp || client?.phone) && (
                    <a
                      href={buildWhatsAppUrl(
                        client.whatsapp || client.phone
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cursor-pointer h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      WhatsApp
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-200/70 text-sm">
                  <div>
                    <p className="text-xs text-slate-400">Fecha y hora</p>
                    <p className="font-semibold text-slate-800 mt-0.5 tabular-nums">
                      {formatDayMonth(renderedOrder.deliveryDate)}
                      {renderedOrder.deliveryTime
                        ? ` · ${renderedOrder.deliveryTime}`
                        : ""}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Modalidad</p>
                    <p className="font-semibold text-slate-800 mt-0.5">
                      {renderedOrder.deliveryType === "delivery"
                        ? "Envío a domicilio"
                        : "Recoge en cocina"}
                    </p>
                  </div>
                </div>

                {renderedOrder.deliveryType === "delivery" &&
                  (renderedOrder.deliveryAddress || client?.address) && (
                    <div className="pt-3 border-t border-slate-200/70 flex items-start gap-2 text-sm text-slate-700">
                      <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>
                        {renderedOrder.deliveryAddress || client?.address}
                      </span>
                    </div>
                  )}

                {elapsed && (
                  <p className="pt-3 border-t border-slate-200/70 text-xs text-slate-400">
                    En cocina: {elapsed}
                  </p>
                )}
              </div>

              {/* Dishes Overview */}
              <div className="rounded-2xl bg-slate-50/80 border border-slate-200/80 p-5 space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Platillos de esta comanda
                </p>
                <div className="space-y-2">
                  {blocks.map((b, i) => (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => {
                        setActiveDishIdx(i);
                        setActiveTab("steps");
                      }}
                      className="cursor-pointer w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200/80 hover:border-indigo-300 active:scale-[0.99] transition-all text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="px-2 py-0.5 rounded-lg bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                          {formatKitchenQty(b.multiplier)}×
                        </span>
                        <span className="text-sm font-semibold text-slate-900 truncate">
                          {b.title}
                        </span>
                      </div>
                      <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Return to Pedidos action lives cleanly here */}
              {stage && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onRemoveFromKitchen(renderedOrder.id);
                      onClose();
                    }}
                    className="cursor-pointer h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 inline-flex items-center gap-2 transition-all"
                  >
                    <Undo2 className="h-3.5 w-3.5" />
                    Regresar comanda a Pedidos
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ================= CALM PINNED FOOTER ================= */}
        <footer className="px-5 sm:px-7 py-4 border-t border-slate-100 bg-slate-50/80 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 pb-safe">
          {stage ? (
            <>
              <div className="flex items-center gap-1.5">
                {KITCHEN_STAGES.map((st) => {
                  const meta = KITCHEN_STAGE_META[st];
                  const active = stage === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onMoveStage(renderedOrder.id, st)}
                      className={`cursor-pointer flex-1 sm:flex-none h-10 px-2.5 sm:px-4 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 sm:gap-2 active:scale-95 transition-all duration-150 ${
                        active
                          ? meta.activePillClass
                          : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          active ? "bg-white" : meta.dotClass
                        }`}
                      />
                      <span className="truncate">{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {stage === "queued" && (
                <button
                  type="button"
                  onClick={() => onMoveStage(renderedOrder.id, "cooking")}
                  className="cursor-pointer h-11 px-6 rounded-xl bg-amber-500 text-white text-sm font-semibold hover:bg-amber-600 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-2 transition-all"
                >
                  <Flame className="h-4 w-4" />
                  Iniciar cocción
                </button>
              )}
              {stage === "cooking" && (
                <button
                  type="button"
                  onClick={() => onMoveStage(renderedOrder.id, "ready")}
                  className="cursor-pointer h-11 px-6 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-2 transition-all"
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
                  className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-2 transition-all"
                >
                  <PackageCheck className="h-4 w-4 text-emerald-400" />
                  Entregar pedido
                </button>
              )}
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
    </div>,
    document.body
  );
}
