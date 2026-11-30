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
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  formatKitchenQty,
  resolveOrderKitchenBlocks,
} from "@/lib/kitchen-helpers";
import {
  KITCHEN_STAGES,
  KITCHEN_STAGE_META,
  formatShortDate,
  type KitchenStage,
  type Order,
} from "@/types/gastrelia";

interface KitchenComandaModalProps {
  order: Order | null;
  checkedKeys: Set<string>;
  onToggleIngredient: (key: string) => void;
  onSendToKitchen: (orderId: string) => void;
  onMoveStage: (orderId: string, stage: KitchenStage) => void;
  onDeliver: (orderId: string) => void;
  onRemoveFromKitchen: (orderId: string) => void;
  onClose: () => void;
}

export function KitchenComandaModal({
  order,
  checkedKeys,
  onToggleIngredient,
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

  useEffect(() => {
    if (order) {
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

  const totalIngredientRows = useMemo(
    () => blocks.reduce((acc, b) => acc + b.ingredients.length, 0),
    [blocks]
  );

  const checkedCount = useMemo(
    () =>
      blocks.reduce(
        (acc, b) =>
          acc +
          b.ingredients.filter((ing) =>
            checkedKeys.has(`${renderedOrder?.id}:${ing.key}`)
          ).length,
        0
      ),
    [blocks, checkedKeys, renderedOrder?.id]
  );

  if (!renderedOrder) return null;

  const client = clients.find((c) => c.id === renderedOrder.clientId);
  const stage = renderedOrder.kitchenStage;
  const stageMeta = stage ? KITCHEN_STAGE_META[stage] : null;
  const hasAlerts = Boolean(client?.dietaryNotes || renderedOrder.notes);

  return (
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
        className={`w-full sm:max-w-2xl max-h-[90vh] sm:max-h-[86vh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Top Stage Color Accent */}
        <div
          className={`h-1.5 w-full shrink-0 ${
            stageMeta ? stageMeta.barClass : "bg-slate-900"
          }`}
        />

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                stageMeta
                  ? stageMeta.badgeClass
                  : "bg-slate-100 text-slate-700 border-slate-200"
              }`}
            >
              <ChefHat className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {client?.name ?? "Cliente"}
                </h2>
                {stageMeta && (
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${stageMeta.badgeClass}`}
                  >
                    {stageMeta.label}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 text-[11px] text-slate-500 mt-0.5 flex-wrap">
                <span className="inline-flex items-center gap-1 font-medium text-slate-700 tabular-nums">
                  <Clock className="h-3 w-3 text-slate-400" />
                  {renderedOrder.deliveryDate
                    ? formatShortDate(renderedOrder.deliveryDate)
                    : "Sin fecha"}
                  {renderedOrder.deliveryTime
                    ? ` · ${renderedOrder.deliveryTime}`
                    : ""}
                </span>
                <span className="inline-flex items-center gap-1">
                  {renderedOrder.deliveryType === "delivery" ? (
                    <>
                      <Truck className="h-3 w-3 text-indigo-500" />
                      Envío
                    </>
                  ) : (
                    <>
                      <Store className="h-3 w-3 text-slate-400" />
                      Recoge
                    </>
                  )}
                </span>
                {totalIngredientRows > 0 && (
                  <span className="font-semibold text-indigo-600 tabular-nums">
                    Mise en place: {checkedCount}/{totalIngredientRows}
                  </span>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-900 active:scale-90 shrink-0 transition-all duration-150"
            aria-label="Cerrar comanda"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Kitchen Sheet Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 bg-slate-50/50">
          {/* Dietary & Order Notes Alert */}
          {hasAlerts && (
            <div className="rounded-xl bg-amber-50 border border-amber-200/90 px-4 py-3 flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5 text-xs">
                {client?.dietaryNotes && (
                  <p className="font-semibold text-amber-950">
                    Alergias / Preferencias: {client.dietaryNotes}
                  </p>
                )}
                {renderedOrder.notes && (
                  <p className="text-amber-900">
                    Nota del pedido: {renderedOrder.notes}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Recipe Blocks */}
          {blocks.map((block) => {
            const totalMins = block.prepMinutes + block.cookMinutes;
            return (
              <section
                key={block.key}
                className="rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden"
              >
                {/* Dish Header */}
                <div className="px-4 py-3 bg-slate-50/90 border-b border-slate-100 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    {block.packageBadge && (
                      <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-indigo-600 mb-0.5">
                        {block.packageBadge}
                      </span>
                    )}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center justify-center min-w-[2rem] h-6 px-2 rounded-lg bg-slate-900 text-white text-xs font-bold tabular-nums">
                        {formatKitchenQty(block.multiplier)}×
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {block.title}
                      </h3>
                    </div>
                    {block.itemNotes && (
                      <p className="text-xs text-amber-700 font-medium mt-1">
                        Nota: {block.itemNotes}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0 text-[11px]">
                    {block.yieldLabel && (
                      <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700 tabular-nums">
                        Rinde {block.yieldLabel}
                      </span>
                    )}
                    {totalMins > 0 && (
                      <span className="inline-flex items-center gap-1 text-slate-500 font-medium tabular-nums">
                        <Clock className="h-3 w-3" />
                        {totalMins} min
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-4">
                  {/* Interactive Ingredients Checklist */}
                  {block.ingredients.length > 0 && (
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                        <UtensilsCrossed className="h-3 w-3 text-indigo-500" />
                        Ingredientes escalados (toca para palomear)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {block.ingredients.map((ing) => {
                          const fullKey = `${renderedOrder.id}:${ing.key}`;
                          const isChecked = checkedKeys.has(fullKey);
                          return (
                            <button
                              key={ing.key}
                              type="button"
                              onClick={() => onToggleIngredient(fullKey)}
                              className={`cursor-pointer w-full flex items-start gap-2.5 p-2.5 rounded-xl border text-left active:scale-[0.98] transition-all duration-150 ${
                                isChecked
                                  ? "bg-emerald-50/70 border-emerald-200/90"
                                  : ing.isSubrecipe
                                  ? "bg-indigo-50/40 border-indigo-200/70 hover:bg-indigo-50/80"
                                  : "bg-slate-50/70 border-slate-200/70 hover:bg-white hover:border-slate-300"
                              }`}
                            >
                              {isChecked ? (
                                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                              ) : (
                                <Circle className="h-4 w-4 text-slate-300 shrink-0 mt-0.5" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span
                                    className={`text-xs font-semibold leading-snug ${
                                      isChecked
                                        ? "line-through text-slate-400"
                                        : "text-slate-900"
                                    }`}
                                  >
                                    {ing.isSubrecipe && (
                                      <Layers className="inline h-3 w-3 text-indigo-600 mr-1 -mt-0.5" />
                                    )}
                                    {ing.name}
                                  </span>
                                  <span
                                    className={`text-xs font-bold tabular-nums shrink-0 ${
                                      isChecked
                                        ? "text-emerald-600"
                                        : "text-indigo-700"
                                    }`}
                                  >
                                    {formatKitchenQty(ing.quantity)} {ing.unit}
                                  </span>
                                </div>
                                {ing.notes && (
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {ing.notes}
                                  </p>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Step-by-step Instructions */}
                  {block.instructions && (
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                        Preparación
                      </p>
                      <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-3.5 text-[13px] leading-relaxed text-slate-700 whitespace-pre-line">
                        {block.instructions}
                      </div>
                    </div>
                  )}

                  {/* Chef Tips */}
                  {block.chefTips && (
                    <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/70 px-3.5 py-2.5 flex items-start gap-2">
                      <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0 mt-0.5" />
                      <p className="text-xs text-indigo-950 leading-relaxed">
                        <strong className="font-semibold">Tip del chef:</strong>{" "}
                        {block.chefTips}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            );
          })}

          {blocks.length === 0 && (
            <div className="rounded-xl bg-white border border-slate-200 p-8 text-center text-xs text-slate-400">
              Este pedido no tiene platillos con receta vinculada.
            </div>
          )}
        </div>

        {/* Pinned Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-white flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 pb-safe">
          {stage ? (
            <>
              {/* Quick 3-Stage Color Pills */}
              <div className="flex items-center gap-1.5">
                {KITCHEN_STAGES.map((st) => {
                  const meta = KITCHEN_STAGE_META[st];
                  const active = stage === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onMoveStage(renderedOrder.id, st)}
                      className={`cursor-pointer flex-1 sm:flex-none h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                        active
                          ? meta.activePillClass
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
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
                  className="cursor-pointer h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-500 hover:text-slate-900 hover:bg-slate-50 active:scale-95 inline-flex items-center gap-1.5 transition-all duration-150"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Devolver</span>
                </button>
                {stage === "ready" && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeliver(renderedOrder.id);
                      onClose();
                    }}
                    className="cursor-pointer flex-1 sm:flex-none h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all duration-150"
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
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
