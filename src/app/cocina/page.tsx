"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Flame,
  ClipboardList,
  GripVertical,
  Clock,
  AlertTriangle,
  ChefHat,
  CheckCircle2,
  PackageCheck,
  Truck,
  Store,
  ArrowRight,
  ChevronUp,
  ChevronDown,
  BookOpen,
  Layers,
  X,
  Sparkles,
  Undo2,
  Check,
  UtensilsCrossed,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  formatElapsedTime,
  formatKitchenQty,
  resolveOrderKitchenBlocks,
  type ResolvedKitchenRecipeBlock,
} from "@/lib/kitchen-helpers";
import { KitchenComandaModal } from "@/components/KitchenComandaModal";
import {
  KITCHEN_STAGES,
  KITCHEN_STAGE_META,
  ORDER_STATUS_META,
  formatShortDate,
  type KitchenStage,
  type Order,
} from "@/types/gastrelia";

const COCINA_FILTER_OPTIONS = [
  { value: "all", label: "Todas las columnas", dotClass: "bg-slate-400" },
  { value: "queued", label: "Solo En cola", dotClass: "bg-indigo-500" },
  { value: "cooking", label: "Solo En fuego", dotClass: "bg-amber-500" },
  { value: "ready", label: "Solo Listos", dotClass: "bg-emerald-500" },
];

const PEDIDOS_FILTER_OPTIONS = [
  { value: "all", label: "Todos por mandar", dotClass: "bg-slate-400" },
  { value: "confirmed", label: "Solo confirmados", dotClass: "bg-blue-500" },
  { value: "quoted", label: "Solo cotizados", dotClass: "bg-slate-500" },
];

interface DragState {
  orderId: string;
  sourceStage: KitchenStage;
  x: number;
  y: number;
  offsetX: number;
  offsetY: number;
  width: number;
  overStage: KitchenStage;
  overIndex: number;
}

export default function CocinaPage() {
  const {
    activeSeason,
    orders,
    clients,
    packages,
    recipes,
    ingredients,
    getKitchenProductionForSeason,
    sendOrderToKitchen,
    removeOrderFromKitchen,
    moveKitchenOrder,
    deliverKitchenOrder,
  } = useGastrelia();

  const { setFilterConfig, setHideDock } = useFloatingFilter();

  const [view, setView] = useState<"cocina" | "pedidos">("cocina");
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [pendingFilter, setPendingFilter] = useState<string>("all");

  // Modal states
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [batchesOpen, setBatchesOpen] = useState(false);
  const [batchesClosing, setBatchesClosing] = useState(false);

  // Mise-en-place checked ingredients (session memory per order)
  const [checkedIngKeys, setCheckedIngKeys] = useState<Set<string>>(
    () => new Set()
  );

  // Smooth exit & landing micro-animation IDs
  const [exitingIds, setExitingIds] = useState<Set<string>>(() => new Set());
  const [landedId, setLandedId] = useState<string | null>(null);

  // Floating confirmation toast when sending to kitchen
  const [toast, setToast] = useState<{
    message: string;
    showGoToKitchen?: boolean;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pointer drag-and-drop state (works on Mouse + iPad/iPhone Touch!)
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const boardScrollRef = useRef<HTMLDivElement | null>(null);

  // Live tick every 60s to refresh elapsed kitchen minutes
  const [, setClockTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setClockTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  // Register contextual white Filter FAB
  useEffect(() => {
    if (view === "cocina") {
      setFilterConfig({
        title: "Filtrar tablero de cocina",
        value: stageFilter,
        options: COCINA_FILTER_OPTIONS,
        onChange: setStageFilter,
      });
    } else {
      setFilterConfig({
        title: "Filtrar pedidos por mandar",
        value: pendingFilter,
        options: PEDIDOS_FILTER_OPTIONS,
        onChange: setPendingFilter,
      });
    }
    return () => setFilterConfig(null);
  }, [view, stageFilter, pendingFilter, setFilterConfig]);

  // Hide floating dock whenever a modal is open
  useEffect(() => {
    setHideDock(selectedOrderId !== null || batchesOpen);
    return () => setHideDock(false);
  }, [selectedOrderId, batchesOpen, setHideDock]);

  // Batches modal close animation
  const closeBatchesModal = () => {
    if (!batchesOpen || batchesClosing) return;
    setBatchesClosing(true);
  };

  useEffect(() => {
    if (!batchesClosing) return;
    const t = setTimeout(() => {
      setBatchesOpen(false);
      setBatchesClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [batchesClosing]);

  useEffect(() => {
    if (!batchesOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBatchesClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [batchesOpen]);

  const showToast = (message: string, showGoToKitchen = false) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, showGoToKitchen });
    toastTimerRef.current = setTimeout(() => setToast(null), 3400);
  };

  const toggleIngredientCheck = (key: string) => {
    setCheckedIngKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Season orders partitioned into Kitchen Kanban vs Pre-production Pedidos
  const seasonOrders = useMemo(() => {
    if (!activeSeason) return [];
    return orders.filter(
      (o) =>
        o.seasonId === activeSeason.id &&
        o.status !== "cancelled" &&
        o.status !== "delivered"
    );
  }, [orders, activeSeason]);

  const kitchenByStage = useMemo(() => {
    const map: Record<KitchenStage, Order[]> = {
      queued: [],
      cooking: [],
      ready: [],
    };
    for (const o of seasonOrders) {
      if (o.kitchenStage) {
        map[o.kitchenStage].push(o);
      }
    }
    for (const st of KITCHEN_STAGES) {
      map[st].sort((a, b) => {
        const pa = a.kitchenPriority ?? 0;
        const pb = b.kitchenPriority ?? 0;
        if (pa !== pb) return pa - pb;
        const da = `${a.deliveryDate ?? "9999"} ${a.deliveryTime || "23:59"}`;
        const db = `${b.deliveryDate ?? "9999"} ${b.deliveryTime || "23:59"}`;
        return da.localeCompare(db);
      });
    }
    return map;
  }, [seasonOrders]);

  const totalInKitchen =
    kitchenByStage.queued.length +
    kitchenByStage.cooking.length +
    kitchenByStage.ready.length;

  const allPendingOrders = useMemo(() => {
    return seasonOrders
      .filter((o) => !o.kitchenStage)
      .sort((a, b) => {
        // Confirmed first, then earliest delivery
        if (a.status === "confirmed" && b.status !== "confirmed") return -1;
        if (b.status === "confirmed" && a.status !== "confirmed") return 1;
        const da = `${a.deliveryDate ?? "9999"} ${a.deliveryTime || "23:59"}`;
        const db = `${b.deliveryDate ?? "9999"} ${b.deliveryTime || "23:59"}`;
        return da.localeCompare(db);
      });
  }, [seasonOrders]);

  const filteredPendingOrders = useMemo(() => {
    if (pendingFilter === "confirmed") {
      return allPendingOrders.filter((o) => o.status === "confirmed");
    }
    if (pendingFilter === "quoted") {
      return allPendingOrders.filter((o) => o.status === "quoted");
    }
    return allPendingOrders;
  }, [allPendingOrders, pendingFilter]);

  const batches = useMemo(() => {
    if (!activeSeason) return [];
    return getKitchenProductionForSeason(activeSeason.id, false);
  }, [activeSeason, getKitchenProductionForSeason]);

  // Pre-resolve recipe + ingredient blocks for every active/pending order
  const blocksByOrderId = useMemo(() => {
    const map = new Map<string, ResolvedKitchenRecipeBlock[]>();
    for (const ord of seasonOrders) {
      map.set(
        ord.id,
        resolveOrderKitchenBlocks(ord, recipes, packages, ingredients)
      );
    }
    return map;
  }, [seasonOrders, recipes, packages, ingredients]);

  const selectedOrder = useMemo(
    () => orders.find((o) => o.id === selectedOrderId) ?? null,
    [orders, selectedOrderId]
  );

  // Trigger landing pop animation
  const triggerLand = (id: string) => {
    setLandedId(id);
    setTimeout(() => {
      setLandedId((cur) => (cur === id ? null : cur));
    }, 340);
  };

  // Animated send to kitchen
  const handleSendToKitchen = (ord: Order) => {
    const cliName =
      clients.find((c) => c.id === ord.clientId)?.name ?? "Cliente";
    setExitingIds((prev) => new Set(prev).add(ord.id));
    setTimeout(() => {
      sendOrderToKitchen(ord.id);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(ord.id);
        return next;
      });
      triggerLand(ord.id);
      showToast(`Comanda de ${cliName} enviada a Cocina`, true);
    }, 220);
  };

  const handleSendAllConfirmed = () => {
    const confirmedList = allPendingOrders.filter(
      (o) => o.status === "confirmed"
    );
    if (confirmedList.length === 0) return;
    confirmedList.forEach((o) => sendOrderToKitchen(o.id));
    showToast(
      `${confirmedList.length} comandas enviadas a Cocina`,
      true
    );
    setView("cocina");
  };

  // Animated deliver from Ready column
  const handleDeliverOrder = (ord: Order) => {
    const cliName =
      clients.find((c) => c.id === ord.clientId)?.name ?? "Cliente";
    setExitingIds((prev) => new Set(prev).add(ord.id));
    setTimeout(() => {
      deliverKitchenOrder(ord.id);
      setExitingIds((prev) => {
        const next = new Set(prev);
        next.delete(ord.id);
        return next;
      });
      showToast(`Pedido de ${cliName} marcado como entregado`);
    }, 220);
  };

  // Quick 1-tap stage transition
  const handleQuickMoveStage = (orderId: string, targetStage: KitchenStage) => {
    moveKitchenOrder(orderId, targetStage);
    triggerLand(orderId);
  };

  // Quick ↑ / ↓ priority nudge within same stage
  const handleNudgePriority = (
    ord: Order,
    stage: KitchenStage,
    delta: -1 | 1
  ) => {
    const list = kitchenByStage[stage];
    const idx = list.findIndex((x) => x.id === ord.id);
    if (idx === -1) return;
    const nextIdx = Math.max(0, Math.min(list.length - 1, idx + delta));
    if (nextIdx === idx) return;
    moveKitchenOrder(ord.id, stage, nextIdx);
    triggerLand(ord.id);
  };

  // ============================================================================
  // Pointer-based Drag & Drop (Works smoothly on Mouse, iPad Touch & iPhone)
  // ============================================================================
  const startCardDrag = (
    e: React.PointerEvent,
    ord: Order,
    stage: KitchenStage,
    index: number
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    e.stopPropagation();

    const cardEl = (e.currentTarget as HTMLElement).closest(
      "[data-kanban-card-id]"
    ) as HTMLElement | null;
    if (!cardEl) return;

    const rect = cardEl.getBoundingClientRect();
    const initial: DragState = {
      orderId: ord.id,
      sourceStage: stage,
      x: e.clientX,
      y: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
      width: rect.width,
      overStage: stage,
      overIndex: index,
    };
    dragRef.current = initial;
    setDragState(initial);
  };

  useEffect(() => {
    if (!dragState) return;

    const prevUserSelect = document.body.style.userSelect;
    document.body.style.userSelect = "none";

    const onPointerMove = (e: PointerEvent) => {
      const cur = dragRef.current;
      if (!cur) return;

      // Auto-scroll horizontal Kanban board on iPad when dragging near edges
      const scroller = boardScrollRef.current;
      if (scroller && scroller.scrollWidth > scroller.clientWidth) {
        const sRect = scroller.getBoundingClientRect();
        const edge = 64;
        if (e.clientX < sRect.left + edge) {
          scroller.scrollLeft -= 14;
        } else if (e.clientX > sRect.right - edge) {
          scroller.scrollLeft += 14;
        }
      }

      // Hit-test target Kanban column
      const colEls = Array.from(
        document.querySelectorAll<HTMLElement>("[data-kanban-col]")
      );
      let matchedStage: KitchenStage = cur.overStage;
      let bestDist = Infinity;

      for (const col of colEls) {
        const r = col.getBoundingClientRect();
        const stageName = col.dataset.kanbanCol as KitchenStage;
        if (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top - 40 &&
          e.clientY <= r.bottom + 80
        ) {
          matchedStage = stageName;
          bestDist = 0;
          break;
        }
        const centerX = r.left + r.width / 2;
        const dist = Math.abs(e.clientX - centerX);
        if (dist < bestDist) {
          bestDist = dist;
          matchedStage = stageName;
        }
      }

      // Compute exact insertion index inside matched column
      const targetColEl = colEls.find(
        (c) => c.dataset.kanbanCol === matchedStage
      );
      let overIndex = 0;
      if (targetColEl) {
        const cardEls = Array.from(
          targetColEl.querySelectorAll<HTMLElement>("[data-kanban-card-id]")
        ).filter((el) => el.dataset.kanbanCardId !== cur.orderId);

        overIndex = cardEls.length;
        for (let i = 0; i < cardEls.length; i++) {
          const cr = cardEls[i].getBoundingClientRect();
          const midY = cr.top + cr.height / 2;
          if (e.clientY < midY) {
            overIndex = i;
            break;
          }
        }
      }

      const next: DragState = {
        ...cur,
        x: e.clientX,
        y: e.clientY,
        overStage: matchedStage,
        overIndex,
      };
      dragRef.current = next;
      setDragState(next);
    };

    const finishDrag = () => {
      const cur = dragRef.current;
      dragRef.current = null;
      setDragState(null);
      if (cur) {
        moveKitchenOrder(cur.orderId, cur.overStage, cur.overIndex);
        triggerLand(cur.orderId);
      }
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
    return () => {
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", finishDrag);
      window.removeEventListener("pointercancel", finishDrag);
    };
  }, [dragState !== null, moveKitchenOrder]); // eslint-disable-line react-hooks/exhaustive-deps

  const draggedOrder = useMemo(
    () =>
      dragState
        ? seasonOrders.find((o) => o.id === dragState.orderId) ?? null
        : null,
    [dragState, seasonOrders]
  );

  const visibleStages: KitchenStage[] = useMemo(() => {
    if (stageFilter === "all") return KITCHEN_STAGES;
    return KITCHEN_STAGES.filter((st) => st === stageFilter);
  }, [stageFilter]);

  const isSingleStageFocus = visibleStages.length === 1;

  // ============================================================================
  // Reusable Big Kitchen Comanda Card Renderer
  // ============================================================================
  const renderComandaCard = (
    ord: Order,
    stage: KitchenStage,
    idx: number,
    stageLength: number
  ) => {
    const cli = clients.find((c) => c.id === ord.clientId);
    const meta = KITCHEN_STAGE_META[stage];
    const blocks = blocksByOrderId.get(ord.id) ?? [];
    const isDraggingThis = dragState?.orderId === ord.id;
    const isExiting = exitingIds.has(ord.id);
    const isLanded = landedId === ord.id;
    const hasAlert = Boolean(cli?.dietaryNotes || ord.notes);
    const elapsed = formatElapsedTime(ord.kitchenSentAt);

    const totalIngs = blocks.reduce((s, b) => s + b.ingredients.length, 0);
    const checkedIngs = blocks.reduce(
      (s, b) =>
        s +
        b.ingredients.filter((ing) =>
          checkedIngKeys.has(`${ord.id}:${ing.key}`)
        ).length,
      0
    );

    return (
      <article
        key={ord.id}
        data-kanban-card-id={ord.id}
        className={`group relative rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden transition-all duration-200 hover:shadow-md hover:border-slate-300 ${
          isDraggingThis
            ? "opacity-30 scale-[0.98] ring-2 ring-dashed ring-slate-300"
            : isExiting
            ? "comanda-exit pointer-events-none"
            : isLanded
            ? "comanda-land"
            : "comanda-enter"
        }`}
      >
        {/* Top Colored Stage Strip */}
        <div className={`h-1.5 w-full ${meta.barClass}`} />

        <div className="p-4 space-y-3">
          {/* Row 1: Drag Handle + Priority # + Delivery Time */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {/* Touch-Friendly Drag Handle */}
              <button
                type="button"
                onPointerDown={(e) => startCardDrag(e, ord, stage, idx)}
                title="Arrastra para mover o cambiar prioridad"
                aria-label="Arrastrar comanda"
                className="touch-none select-none cursor-grab active:cursor-grabbing h-8 px-1.5 rounded-lg bg-slate-100/90 border border-slate-200/80 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 active:scale-95 flex items-center gap-1 transition-all"
              >
                <GripVertical className="h-4 w-4" />
                <span className="text-[11px] font-bold text-slate-700 tabular-nums pr-0.5">
                  #{idx + 1}
                </span>
              </button>

              {/* Quick ↑/↓ Priority Arrows when column has multiple cards */}
              {stageLength > 1 && (
                <div className="inline-flex items-center rounded-lg border border-slate-200/80 bg-slate-50 overflow-hidden">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleNudgePriority(ord, stage, -1)}
                    aria-label="Subir prioridad"
                    className="cursor-pointer h-7 w-6 flex items-center justify-center text-slate-500 hover:bg-white hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed active:scale-90 transition-all"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === stageLength - 1}
                    onClick={() => handleNudgePriority(ord, stage, 1)}
                    aria-label="Bajar prioridad"
                    className="cursor-pointer h-7 w-6 flex items-center justify-center text-slate-500 hover:bg-white hover:text-slate-900 border-l border-slate-200/80 disabled:opacity-30 disabled:cursor-not-allowed active:scale-90 transition-all"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold tabular-nums">
                <Clock className="h-3 w-3 text-slate-400" />
                {ord.deliveryDate ? formatShortDate(ord.deliveryDate) : "—"}
                {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
              </span>
              {stage === "queued" && (
                <button
                  type="button"
                  onClick={() => {
                    removeOrderFromKitchen(ord.id);
                    showToast(
                      `Comanda de ${cli?.name ?? "Cliente"} regresada a Pedidos`
                    );
                  }}
                  title="Regresar a Pedidos"
                  aria-label="Regresar a Pedidos"
                  className="cursor-pointer h-7 w-7 rounded-lg text-slate-300 hover:text-slate-700 hover:bg-slate-100 active:scale-90 flex items-center justify-center transition-all"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Row 2: Client Name + Modality + Elapsed Timer */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 leading-tight truncate">
                {cli?.name ?? "Cliente"}
              </h3>
              <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                <span className="inline-flex items-center gap-1 font-medium">
                  {ord.deliveryType === "delivery" ? (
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
                {elapsed && (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    · {elapsed}
                  </span>
                )}
              </div>
            </div>
            {totalIngs > 0 && (
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border tabular-nums shrink-0 ${
                  checkedIngs === totalIngs
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-50 text-slate-600 border-slate-200"
                }`}
              >
                {checkedIngs}/{totalIngs} ing.
              </span>
            )}
          </div>

          {/* Row 3: Allergy / Special Kitchen Notes Banner */}
          {hasAlert && (
            <div className="rounded-xl bg-amber-50/90 border border-amber-200/90 px-3 py-2 flex items-start gap-2">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-[11px] font-medium text-amber-950 leading-snug">
                {[cli?.dietaryNotes, ord.notes].filter(Boolean).join(" · ")}
              </p>
            </div>
          )}

          {/* Row 4: Big Readable Dishes + Inline Scaled Ingredients */}
          <div className="space-y-2.5">
            {blocks.map((block) => {
              const totalMins = block.prepMinutes + block.cookMinutes;
              const previewIngs = block.ingredients.slice(0, 6);
              const extraIngCount = Math.max(
                0,
                block.ingredients.length - previewIngs.length
              );

              return (
                <div
                  key={block.key}
                  onClick={() => setSelectedOrderId(ord.id)}
                  className="cursor-pointer rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-2 hover:bg-indigo-50/35 hover:border-indigo-200/80 active:scale-[0.99] transition-all duration-150"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0">
                      <span className="inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                        {formatKitchenQty(block.multiplier)}×
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 leading-snug">
                          {block.title}
                        </p>
                        {block.packageBadge && (
                          <p className="text-[10px] font-semibold text-indigo-600">
                            {block.packageBadge}
                          </p>
                        )}
                      </div>
                    </div>
                    {totalMins > 0 && (
                      <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200/80 px-1.5 py-0.5 rounded-md tabular-nums shrink-0">
                        {totalMins}m
                      </span>
                    )}
                  </div>

                  {/* Inline Scaled Ingredients Preview */}
                  {previewIngs.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70 flex flex-wrap gap-1.5">
                      {previewIngs.map((ing) => {
                        const isDone = checkedIngKeys.has(
                          `${ord.id}:${ing.key}`
                        );
                        return (
                          <span
                            key={ing.key}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border ${
                              isDone
                                ? "bg-emerald-50 border-emerald-200 text-emerald-700 line-through"
                                : ing.isSubrecipe
                                ? "bg-indigo-50/80 border-indigo-200/80 text-indigo-800"
                                : "bg-white border-slate-200/80 text-slate-700"
                            }`}
                          >
                            {isDone && (
                              <Check className="h-2.5 w-2.5 text-emerald-600 shrink-0" />
                            )}
                            <strong className="font-bold tabular-nums">
                              {formatKitchenQty(ing.quantity)} {ing.unit}
                            </strong>
                            <span className="truncate max-w-[140px]">
                              {ing.name}
                            </span>
                          </span>
                        );
                      })}
                      {extraIngCount > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold text-indigo-600 bg-indigo-50/70 border border-indigo-200/60">
                          +{extraIngCount} más
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Open Full Recipe & Checklist Button */}
          <button
            type="button"
            onClick={() => setSelectedOrderId(ord.id)}
            className="cursor-pointer w-full h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-indigo-700 active:scale-[0.98] flex items-center justify-between transition-all duration-150"
          >
            <span className="inline-flex items-center gap-1.5">
              <BookOpen className="h-3.5 w-3.5 text-indigo-600" />
              Ver receta, pasos y checklist
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          </button>

          {/* Row 5: 1-Tap 3-Stage Color Pill Selector */}
          <div className="pt-2 border-t border-slate-100 space-y-2">
            <div className="grid grid-cols-3 gap-1.5">
              {KITCHEN_STAGES.map((st) => {
                const stMeta = KITCHEN_STAGE_META[st];
                const isCurrent = stage === st;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      if (!isCurrent) handleQuickMoveStage(ord.id, st);
                    }}
                    className={`cursor-pointer h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                      isCurrent
                        ? stMeta.activePillClass
                        : "bg-slate-50 text-slate-600 border-slate-200/80 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                        isCurrent ? "bg-white" : stMeta.dotClass
                      }`}
                    />
                    <span className="truncate">{stMeta.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Primary Big Next-Step CTA */}
            {stage === "queued" && (
              <button
                type="button"
                onClick={() => handleQuickMoveStage(ord.id, "cooking")}
                className="cursor-pointer w-full h-10 rounded-xl bg-amber-500 text-white text-xs font-bold hover:bg-amber-600 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 shadow-xs transition-all duration-150"
              >
                <Flame className="h-4 w-4" />
                Iniciar cocción
              </button>
            )}
            {stage === "cooking" && (
              <button
                type="button"
                onClick={() => handleQuickMoveStage(ord.id, "ready")}
                className="cursor-pointer w-full h-10 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 shadow-xs transition-all duration-150"
              >
                <CheckCircle2 className="h-4 w-4" />
                Marcar listo para entrega
              </button>
            )}
            {stage === "ready" && (
              <button
                type="button"
                onClick={() => handleDeliverOrder(ord)}
                className="cursor-pointer w-full h-10 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 shadow-xs transition-all duration-150"
              >
                <PackageCheck className="h-4 w-4 text-emerald-400" />
                Entregar y completar
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      {/* Floating Confirmation Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-50 kitchen-toast-in pointer-events-auto">
          <div className="flex items-center gap-3 pl-4 pr-2.5 py-2.5 rounded-full bg-slate-900 text-white shadow-2xl border border-slate-700/80 text-xs font-medium">
            <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="whitespace-nowrap">{toast.message}</span>
            {toast.showGoToKitchen && view === "pedidos" && (
              <button
                type="button"
                onClick={() => {
                  setView("cocina");
                  setToast(null);
                }}
                className="cursor-pointer px-2.5 py-1 rounded-full bg-indigo-600 hover:bg-indigo-500 active:scale-95 text-[11px] font-semibold text-white inline-flex items-center gap-1 transition-all"
              >
                Ver Cocina
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Cocina y Comandas
          </h1>
        </div>
        <button
          type="button"
          onClick={() => {
            setBatchesClosing(false);
            setBatchesOpen(true);
          }}
          className="cursor-pointer h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 active:scale-95 inline-flex items-center gap-1.5 shadow-2xs transition-all duration-150"
        >
          <Layers className="h-3.5 w-3.5 text-indigo-600" />
          Lotes totales ({batches.length})
        </button>
      </div>

      {/* Full-Width Animated Segmented Selector: Cocina vs Pedidos */}
      <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
        <div
          aria-hidden="true"
          className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
            view === "pedidos" ? "translate-x-full" : "translate-x-0"
          }`}
        />
        <button
          type="button"
          onClick={() => setView("cocina")}
          className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
            view === "cocina"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Flame
            className={`h-4 w-4 transition-colors ${
              view === "cocina" ? "text-amber-500" : "text-slate-400"
            }`}
          />
          <span>Cocina</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
              view === "cocina"
                ? "bg-slate-900 text-white"
                : "bg-slate-300/70 text-slate-600"
            }`}
          >
            {totalInKitchen}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setView("pedidos")}
          className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
            view === "pedidos"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <ClipboardList
            className={`h-4 w-4 transition-colors ${
              view === "pedidos" ? "text-indigo-600" : "text-slate-400"
            }`}
          />
          <span>Pedidos</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
              view === "pedidos"
                ? "bg-indigo-600 text-white"
                : allPendingOrders.length > 0
                ? "bg-indigo-100 text-indigo-700"
                : "bg-slate-300/70 text-slate-600"
            }`}
          >
            {allPendingOrders.length}
          </span>
        </button>
      </div>

      {/* ================= VIEW CONTENT ================= */}
      <div key={view} className="animate-tab-enter space-y-4">
        {view === "cocina" ? (
          /* ================= VIEW 1: KANBAN DE COCINA ================= */
          <>
            {/* Interactive Color-Coded Stage KPI Pills (Tap to focus/unfocus a stage) */}
            <div className="grid grid-cols-3 gap-2.5">
              {KITCHEN_STAGES.map((st) => {
                const meta = KITCHEN_STAGE_META[st];
                const count = kitchenByStage[st].length;
                const isFocused = stageFilter === st;

                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      setStageFilter((prev) => (prev === st ? "all" : st))
                    }
                    className={`cursor-pointer text-left rounded-xl px-3.5 py-2.5 border transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
                      isFocused
                        ? `${meta.colTintClass} ring-2 ${
                            st === "queued"
                              ? "ring-indigo-400/65"
                              : st === "cooking"
                              ? "ring-amber-400/65"
                              : "ring-emerald-400/65"
                          } shadow-xs`
                        : "bg-white border-slate-200/90 hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 truncate">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${meta.dotClass} ${
                            st === "cooking" && count > 0 ? "animate-pulse" : ""
                          }`}
                        />
                        {meta.shortLabel}
                      </span>
                      {isFocused && (
                        <span className="text-[10px] font-semibold text-slate-500">
                          Filtro
                        </span>
                      )}
                    </div>
                    <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5 leading-tight">
                      {count}
                    </p>
                  </button>
                );
              })}
            </div>

            {totalInKitchen === 0 ? (
              /* Empty Kitchen State */
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <ChefHat className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-900">
                    Tu cocina está libre por ahora
                  </p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Ve a la pestaña <strong>Pedidos</strong> para revisar las
                    comandas pendientes y mandarlas a producción con un toque.
                  </p>
                </div>
                {allPendingOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setView("pedidos")}
                    className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 hover:-translate-y-0.5 active:scale-95 inline-flex items-center gap-2 transition-all duration-150"
                  >
                    <ClipboardList className="h-4 w-4" />
                    Ver {allPendingOrders.length} pedidos por mandar
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              /* Kanban Board (Responsive: Swipeable Wide Columns on iPhone, Spacious Side-by-Side on iPad/Desktop, XL 2-Col Grid when Filtered to 1 Stage) */
              <div
                ref={boardScrollRef}
                className={
                  isSingleStageFocus
                    ? "space-y-3"
                    : "flex gap-4 overflow-x-auto pb-3 -mx-4 px-4 snap-x snap-mandatory md:mx-0 md:px-0 md:snap-none xl:grid xl:grid-cols-3 xl:overflow-visible"
                }
              >
                {visibleStages.map((stage) => {
                  const meta = KITCHEN_STAGE_META[stage];
                  const stageOrders = kitchenByStage[stage];
                  const isDropTarget =
                    dragState !== null && dragState.overStage === stage;

                  // Cards excluding dragged item for clean drop-slot calculation
                  const nonDraggedOrders = dragState
                    ? stageOrders.filter((o) => o.id !== dragState.orderId)
                    : stageOrders;

                  return (
                    <section
                      key={stage}
                      data-kanban-col={stage}
                      className={`rounded-2xl border p-3.5 flex flex-col gap-3 transition-all duration-200 ${
                        isSingleStageFocus
                          ? "w-full"
                          : "w-[88vw] max-w-[400px] sm:w-[360px] md:min-w-[330px] md:max-w-none xl:w-auto flex-1 shrink-0 snap-center"
                      } ${
                        isDropTarget
                          ? meta.dropRingClass
                          : "bg-slate-100/80 border-slate-200/80"
                      }`}
                    >
                      {/* Column Header */}
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotClass} ${
                              stage === "cooking" && stageOrders.length > 0
                                ? "animate-pulse"
                                : ""
                            }`}
                          />
                          <h2 className="text-sm font-bold text-slate-900 truncate">
                            {meta.label}
                          </h2>
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border tabular-nums ${meta.badgeClass}`}
                          >
                            {stageOrders.length}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 hidden sm:inline truncate">
                          {meta.description}
                        </span>
                      </div>

                      {/* Cards Container */}
                      <div
                        className={
                          isSingleStageFocus
                            ? "grid grid-cols-1 md:grid-cols-2 gap-4"
                            : "flex flex-col gap-3 min-h-[160px]"
                        }
                      >
                        {stageOrders.length === 0 && !isDropTarget && (
                          <div className="flex-1 min-h-[150px] rounded-xl border border-dashed border-slate-300/90 bg-white/50 flex flex-col items-center justify-center p-6 text-center gap-1.5">
                            <p className="text-xs font-medium text-slate-400">
                              Sin comandas en {meta.shortLabel.toLowerCase()}
                            </p>
                            <p className="text-[11px] text-slate-400/80">
                              Arrastra una tarjeta aquí
                            </p>
                          </div>
                        )}

                        {stageOrders.map((ord, idx) => {
                          const nonDragIdx = nonDraggedOrders.findIndex(
                            (x) => x.id === ord.id
                          );
                          const showSlotBefore =
                            isDropTarget &&
                            dragState !== null &&
                            ord.id !== dragState.orderId &&
                            nonDragIdx === dragState.overIndex;

                          return (
                            <React.Fragment key={ord.id}>
                              {showSlotBefore && (
                                <div className="flex items-center gap-1.5 py-1 transition-all">
                                  <span
                                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.barClass}`}
                                  />
                                  <div
                                    className={`h-1 flex-1 rounded-full ${meta.barClass}`}
                                  />
                                  <span
                                    className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.barClass}`}
                                  />
                                </div>
                              )}
                              {renderComandaCard(
                                ord,
                                stage,
                                idx,
                                stageOrders.length
                              )}
                            </React.Fragment>
                          );
                        })}

                        {/* Drop Slot at End of Column */}
                        {isDropTarget &&
                          dragState !== null &&
                          dragState.overIndex >= nonDraggedOrders.length && (
                            <div className="flex items-center gap-1.5 py-1.5 transition-all">
                              <span
                                className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.barClass}`}
                              />
                              <div
                                className={`h-1 flex-1 rounded-full ${meta.barClass}`}
                              />
                              <span
                                className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.barClass}`}
                              />
                            </div>
                          )}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* ================= VIEW 2: PEDIDOS POR MANDAR A COCINA ================= */
          <div className="space-y-4">
            {/* Quick Batch Action Bar */}
            {allPendingOrders.some((o) => o.status === "confirmed") && (
              <div className="rounded-xl bg-indigo-50/75 border border-indigo-200/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <p className="text-xs font-medium text-indigo-950 inline-flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
                  <span>
                    Estas comandas aún no entran en producción. Mándalas a
                    Cocina cuando estén listas para empezar.
                  </span>
                </p>
                {allPendingOrders.filter((o) => o.status === "confirmed")
                  .length > 1 && (
                  <button
                    type="button"
                    onClick={handleSendAllConfirmed}
                    className="cursor-pointer h-8 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 active:scale-95 inline-flex items-center justify-center gap-1.5 shrink-0 transition-all duration-150"
                  >
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    Mandar todos los confirmados
                  </button>
                )}
              </div>
            )}

            {filteredPendingOrders.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-2">
                <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <p className="text-sm font-semibold text-slate-900">
                  No hay pedidos pendientes por mandar a cocina
                </p>
                <p className="text-xs text-slate-500">
                  Todos los pedidos activos ya están en producción o entregados.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredPendingOrders.map((ord) => {
                  const cli = clients.find((c) => c.id === ord.clientId);
                  const statusMeta = ORDER_STATUS_META[ord.status];
                  const blocks = blocksByOrderId.get(ord.id) ?? [];
                  const isExiting = exitingIds.has(ord.id);
                  const hasAlert = Boolean(cli?.dietaryNotes || ord.notes);

                  return (
                    <article
                      key={ord.id}
                      className={`rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden flex flex-col justify-between transition-all duration-200 hover:shadow-md hover:border-slate-300 ${
                        isExiting
                          ? "comanda-exit pointer-events-none"
                          : "comanda-enter"
                      }`}
                    >
                      <div>
                        {/* Accent Bar */}
                        <div
                          className={`h-1.5 w-full ${
                            ord.status === "confirmed"
                              ? "bg-blue-500"
                              : "bg-slate-400"
                          }`}
                        />

                        <div className="p-4 space-y-3">
                          {/* Top Row: Status Badge & Delivery Date/Time */}
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span
                              className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${statusMeta.colorClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold tabular-nums">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {ord.deliveryDate
                                ? formatShortDate(ord.deliveryDate)
                                : "Por definir"}
                              {ord.deliveryTime
                                ? ` · ${ord.deliveryTime}`
                                : ""}
                            </span>
                          </div>

                          {/* Client Name & Modality */}
                          <div>
                            <h3 className="text-base font-bold text-slate-900 leading-tight">
                              {cli?.name ?? "Cliente"}
                            </h3>
                            <p className="text-xs text-slate-500 mt-0.5 inline-flex items-center gap-1.5">
                              {ord.deliveryType === "delivery" ? (
                                <>
                                  <Truck className="h-3.5 w-3.5 text-indigo-500" />
                                  Envío a domicilio
                                </>
                              ) : (
                                <>
                                  <Store className="h-3.5 w-3.5 text-slate-400" />
                                  Recoge en cocina
                                </>
                              )}
                            </p>
                          </div>

                          {/* Alerts */}
                          {hasAlert && (
                            <div className="rounded-xl bg-amber-50/90 border border-amber-200/90 px-3 py-2 flex items-start gap-2">
                              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <p className="text-[11px] font-medium text-amber-950 leading-snug">
                                {[cli?.dietaryNotes, ord.notes]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                          )}

                          {/* Dishes + Scaled Ingredients Preview */}
                          <div className="space-y-2">
                            {blocks.map((block) => {
                              const previewIngs = block.ingredients.slice(0, 5);
                              const extraCount = Math.max(
                                0,
                                block.ingredients.length - previewIngs.length
                              );

                              return (
                                <div
                                  key={block.key}
                                  onClick={() => setSelectedOrderId(ord.id)}
                                  className="cursor-pointer rounded-xl bg-slate-50/90 border border-slate-200/80 p-3 space-y-2 hover:bg-indigo-50/35 hover:border-indigo-200/80 active:scale-[0.99] transition-all duration-150"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex items-start gap-2 min-w-0">
                                      <span className="inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                                        {formatKitchenQty(block.multiplier)}×
                                      </span>
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-900 leading-snug">
                                          {block.title}
                                        </p>
                                        {block.packageBadge && (
                                          <p className="text-[10px] font-semibold text-indigo-600">
                                            {block.packageBadge}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                    {block.yieldLabel && (
                                      <span className="text-[10px] font-semibold text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded-md shrink-0">
                                        {block.yieldLabel}
                                      </span>
                                    )}
                                  </div>

                                  {previewIngs.length > 0 && (
                                    <div className="pt-2 border-t border-slate-200/70 flex flex-wrap gap-1.5">
                                      {previewIngs.map((ing) => (
                                        <span
                                          key={ing.key}
                                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200/80 text-[11px] text-slate-700"
                                        >
                                          <strong className="font-bold tabular-nums">
                                            {formatKitchenQty(ing.quantity)}{" "}
                                            {ing.unit}
                                          </strong>
                                          <span className="truncate max-w-[130px]">
                                            {ing.name}
                                          </span>
                                        </span>
                                      ))}
                                      {extraCount > 0 && (
                                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold text-indigo-600 bg-indigo-50/70 border border-indigo-200/60">
                                          +{extraCount} más
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* Card Footer: Inspect Recipe + Prominent "Mandar a Cocina" Button */}
                      <div className="px-4 py-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(ord.id)}
                          className="cursor-pointer h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:scale-95 inline-flex items-center gap-1.5 shrink-0 transition-all duration-150"
                        >
                          <BookOpen className="h-4 w-4 text-indigo-600" />
                          Receta
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendToKitchen(ord)}
                          className="cursor-pointer flex-1 h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.97] inline-flex items-center justify-center gap-2 shadow-sm transition-all duration-200"
                        >
                          <Flame className="h-4 w-4 text-amber-400" />
                          Mandar a Cocina
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ================= FLOATING DRAG GHOST OVERLAY ================= */}
      {dragState && draggedOrder && (
        <div
          style={{
            width: dragState.width,
            transform: `translate3d(${dragState.x - dragState.offsetX}px, ${
              dragState.y - dragState.offsetY
            }px, 0) rotate(1.4deg) scale(1.02)`,
          }}
          className="fixed top-0 left-0 z-50 pointer-events-none select-none will-change-transform"
        >
          <div className="rounded-2xl bg-white border-2 border-indigo-400 shadow-2xl overflow-hidden">
            <div
              className={`h-1.5 w-full ${
                KITCHEN_STAGE_META[dragState.overStage].barClass
              }`}
            />
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600">
                  <GripVertical className="h-4 w-4" />
                  Moviendo a {KITCHEN_STAGE_META[dragState.overStage].label} (#
                  {dragState.overIndex + 1})
                </span>
                <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                  {draggedOrder.deliveryDate
                    ? formatShortDate(draggedOrder.deliveryDate)
                    : ""}
                </span>
              </div>
              <p className="text-base font-bold text-slate-900 truncate">
                {clients.find((c) => c.id === draggedOrder.clientId)?.name ??
                  "Cliente"}
              </p>
              <div className="space-y-1">
                {(blocksByOrderId.get(draggedOrder.id) ?? [])
                  .slice(0, 3)
                  .map((b) => (
                    <p
                      key={b.key}
                      className="text-xs font-medium text-slate-600 truncate"
                    >
                      <strong className="text-slate-900">
                        {formatKitchenQty(b.multiplier)}×
                      </strong>{" "}
                      {b.title}
                    </p>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= FULL-FOCUS COMANDA RECIPE & CHECKLIST MODAL ================= */}
      <KitchenComandaModal
        order={selectedOrder}
        checkedKeys={checkedIngKeys}
        onToggleIngredient={toggleIngredientCheck}
        onSendToKitchen={(id) => {
          const ord = orders.find((o) => o.id === id);
          if (ord) handleSendToKitchen(ord);
        }}
        onMoveStage={(id, st) => handleQuickMoveStage(id, st)}
        onDeliver={(id) => {
          const ord = orders.find((o) => o.id === id);
          if (ord) handleDeliverOrder(ord);
        }}
        onRemoveFromKitchen={(id) => {
          removeOrderFromKitchen(id);
          showToast("Comanda regresada a Pedidos");
        }}
        onClose={() => setSelectedOrderId(null)}
      />

      {/* ================= AGGREGATED BATCHES MODAL ================= */}
      {batchesOpen && (
        <div
          onClick={closeBatchesModal}
          className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/35 ${
            batchesClosing
              ? "modal-backdrop-out pointer-events-none"
              : "modal-backdrop-in pointer-events-auto"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-lg max-h-[82vh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
              batchesClosing ? "modal-card-out" : "modal-card-in"
            }`}
          >
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Totales a cocinar ({batches.length})
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    Suma acumulada de todos los pedidos activos
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeBatchesModal}
                className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 sticky top-0">
                  <tr>
                    <th className="py-2.5 px-5 font-semibold">Receta</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Lotes
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Rendimiento
                    </th>
                    <th className="py-2.5 px-5 font-semibold text-right">
                      Tiempo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((b) => (
                    <tr key={b.recipe.id} className="hover:bg-slate-50">
                      <td className="py-3 px-5 font-medium text-slate-900">
                        <span className="inline-flex items-center gap-1.5">
                          {b.recipe.isSubrecipe && (
                            <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                          )}
                          {b.recipe.name}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-indigo-600 tabular-nums">
                        {b.totalBatches}×
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                        {b.totalYield} {b.recipe.yieldUnit}
                      </td>
                      <td className="py-3 px-5 text-right text-slate-500 tabular-nums">
                        {b.recipe.prepMinutes + b.recipe.cookMinutes} min
                      </td>
                    </tr>
                  ))}
                  {batches.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-10 text-center text-slate-400"
                      >
                        Sin platillos pendientes por cocinar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
