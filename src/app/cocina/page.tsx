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
  ArrowLeft,
  Layers,
  X,
  Undo2,
  Maximize2,
  UtensilsCrossed,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  formatDayMonth,
  formatKitchenQty,
  getKitchenAlerts,
  resolveOrderKitchenBlocks,
  type ResolvedKitchenRecipeBlock,
} from "@/lib/kitchen-helpers";
import { KitchenComandaModal } from "@/components/KitchenComandaModal";
import {
  KITCHEN_STAGES,
  KITCHEN_STAGE_META,
  ORDER_STATUS_META,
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
  const [mobileStage, setMobileStage] = useState<KitchenStage>("queued");
  const [pendingFilter, setPendingFilter] = useState<string>("all");

  // Focus Mode & Batches Modal
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [batchesOpen, setBatchesOpen] = useState(false);
  const [batchesClosing, setBatchesClosing] = useState(false);

  // Mise-en-place ingredients & steps checked during session
  const [checkedIngKeys, setCheckedIngKeys] = useState<Set<string>>(
    () => new Set()
  );
  const [checkedStepKeys, setCheckedStepKeys] = useState<Set<string>>(
    () => new Set()
  );

  // Smooth exit & landing micro-animations
  const [exitingIds, setExitingIds] = useState<Set<string>>(() => new Set());
  const [landedId, setLandedId] = useState<string | null>(null);

  // Floating confirmation toast
  const [toast, setToast] = useState<{
    message: string;
    showGoToKitchen?: boolean;
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Pointer drag-and-drop (Mouse + iPad Touch)
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  // Register contextual white Filter FAB
  useEffect(() => {
    if (view === "cocina") {
      setFilterConfig({
        title: "Filtrar tablero de cocina",
        value: stageFilter,
        options: COCINA_FILTER_OPTIONS,
        onChange: (val) => {
          setStageFilter(val);
          if (val !== "all") setMobileStage(val as KitchenStage);
        },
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

  // Hide floating dock whenever Focus Mode or Batches modal is open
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
    toastTimerRef.current = setTimeout(() => setToast(null), 3200);
  };

  const toggleIngredientCheck = (key: string) => {
    setCheckedIngKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleStepCheck = (key: string) => {
    setCheckedStepKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Partition active season orders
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

  const triggerLand = (id: string) => {
    setLandedId(id);
    setTimeout(() => {
      setLandedId((cur) => (cur === id ? null : cur));
    }, 340);
  };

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
      showToast(`${cliName} enviado a Cocina`, true);
    }, 220);
  };

  const handleSendAllConfirmed = () => {
    const confirmedList = allPendingOrders.filter(
      (o) => o.status === "confirmed"
    );
    if (confirmedList.length === 0) return;
    confirmedList.forEach((o) => sendOrderToKitchen(o.id));
    showToast(`${confirmedList.length} comandas enviadas a Cocina`);
    setView("cocina");
  };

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
      showToast(`${cliName} entregado`);
    }, 220);
  };

  const handleQuickMoveStage = (orderId: string, targetStage: KitchenStage) => {
    moveKitchenOrder(orderId, targetStage);
    triggerLand(orderId);
  };

  // ============================================================================
  // Pointer-based Drag & Drop (Mouse + iPad Touch)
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

      const colEls = Array.from(
        document.querySelectorAll<HTMLElement>("[data-kanban-col]")
      ).filter((el) => el.offsetParent !== null);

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
          if (e.clientY < cr.top + cr.height / 2) {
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

  const visibleDesktopStages: KitchenStage[] = useMemo(() => {
    if (stageFilter === "all") return KITCHEN_STAGES;
    return KITCHEN_STAGES.filter((st) => st === stageFilter);
  }, [stageFilter]);

  const isSingleStageFocus = visibleDesktopStages.length === 1;

  // ============================================================================
  // Clean, Zero-Clutter Comanda Card (Tap anywhere to open Full-Screen Focus Mode)
  // ============================================================================
  const renderComandaCard = (ord: Order, stage: KitchenStage, idx: number) => {
    const cli = clients.find((c) => c.id === ord.clientId);
    const meta = KITCHEN_STAGE_META[stage];
    const blocks = blocksByOrderId.get(ord.id) ?? [];
    const alerts = getKitchenAlerts(cli?.dietaryNotes, ord.notes);
    const hasAlert = Boolean(alerts.dietary || alerts.orderNote);

    const isDraggingThis = dragState?.orderId === ord.id;
    const isExiting = exitingIds.has(ord.id);
    const isLanded = landedId === ord.id;

    const totalIngs = blocks.reduce((s, b) => s + b.ingredients.length, 0);
    const checkedIngs = blocks.reduce(
      (s, b) =>
        s +
        b.ingredients.filter((ing) =>
          checkedIngKeys.has(`${ord.id}:${ing.key}`)
        ).length,
      0
    );
    const ingPct =
      totalIngs > 0 ? Math.round((checkedIngs / totalIngs) * 100) : 0;

    const visibleDishes = blocks.slice(0, 3);
    const hiddenDishCount = Math.max(0, blocks.length - visibleDishes.length);

    return (
      <article
        key={ord.id}
        data-kanban-card-id={ord.id}
        onClick={() => setSelectedOrderId(ord.id)}
        className={`cursor-pointer group relative rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300/80 ${
          isDraggingThis
            ? "opacity-25 scale-[0.98] ring-2 ring-dashed ring-slate-300"
            : isExiting
            ? "comanda-exit pointer-events-none"
            : isLanded
            ? "comanda-land"
            : "comanda-enter"
        }`}
      >
        {/* Top Stage Color Strip */}
        <div className={`h-1.5 w-full ${meta.barClass}`} />

        <div className="p-3.5 space-y-2.5">
          {/* Row 1: Drag Grip #N + Compact Date/Time + Focus Hint */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => startCardDrag(e, ord, stage, idx)}
              title="Arrastra para mover o priorizar"
              aria-label="Arrastrar comanda"
              className="touch-none select-none cursor-grab active:cursor-grabbing h-7 px-1.5 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200/80 hover:text-slate-900 active:scale-95 flex items-center gap-0.5 transition-all shrink-0"
            >
              <GripVertical className="h-3.5 w-3.5" />
              <span className="text-[11px] font-bold text-slate-700 tabular-nums pr-0.5">
                #{idx + 1}
              </span>
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 tabular-nums truncate">
                <Clock className="h-3 w-3 text-slate-400 shrink-0" />
                {formatDayMonth(ord.deliveryDate)}
                {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
              </span>
              <Maximize2 className="h-3.5 w-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors shrink-0" />
            </div>
          </div>

          {/* Row 2: Client Name + Compact Meta */}
          <div className="space-y-0.5">
            <h3 className="text-sm font-bold text-slate-900 leading-snug truncate">
              {cli?.name ?? "Cliente"}
            </h3>
            <div className="flex items-center gap-2 text-[11px] text-slate-400">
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
              {hasAlert && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/90 text-[10px] font-semibold text-amber-800">
                  <AlertTriangle className="h-2.5 w-2.5 text-amber-600" />
                  {alerts.dietary ? "Alergia" : "Nota"}
                </span>
              )}
            </div>
          </div>

          {/* Row 3: Clean Dishes List ONLY (Zero Ingredient Clutter) */}
          <div className="pt-2 border-t border-slate-100 space-y-1.5">
            {visibleDishes.map((b) => (
              <div key={b.key} className="flex items-baseline gap-2 min-w-0">
                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-white tabular-nums shrink-0">
                  {formatKitchenQty(b.multiplier)}×
                </span>
                <span className="text-xs font-semibold text-slate-800 leading-snug line-clamp-1">
                  {b.title}
                </span>
              </div>
            ))}
            {hiddenDishCount > 0 && (
              <p className="text-[11px] font-semibold text-indigo-600 pl-7">
                +{hiddenDishCount} platillo{hiddenDishCount > 1 ? "s" : ""} más
              </p>
            )}
          </div>

          {/* Slim Mise-en-Place Progress Bar (only appears once chef starts checking items) */}
          {checkedIngs > 0 && totalIngs > 0 && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-700 tabular-nums">
                <span>Mise en place</span>
                <span>
                  {checkedIngs}/{totalIngs}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  style={{ width: `${ingPct}%` }}
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                />
              </div>
            </div>
          )}

          {/* Row 4: Clean 1-Tap Action Footer */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="pt-1 flex items-center gap-1.5"
          >
            {stage === "queued" ? (
              <button
                type="button"
                onClick={() => {
                  removeOrderFromKitchen(ord.id);
                  showToast(`${cli?.name ?? "Pedido"} regresado a Pedidos`);
                }}
                title="Regresar a Pedidos"
                aria-label="Regresar a Pedidos"
                className="cursor-pointer h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-400 hover:text-slate-800 hover:bg-slate-100 active:scale-90 flex items-center justify-center shrink-0 transition-all"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  handleQuickMoveStage(
                    ord.id,
                    stage === "ready" ? "cooking" : "queued"
                  )
                }
                title="Etapa anterior"
                aria-label="Etapa anterior"
                className="cursor-pointer h-8 w-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:text-slate-900 hover:bg-slate-100 active:scale-90 flex items-center justify-center shrink-0 transition-all"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>
            )}

            {stage === "queued" && (
              <button
                type="button"
                onClick={() => handleQuickMoveStage(ord.id, "cooking")}
                className="cursor-pointer flex-1 h-8 px-2.5 rounded-lg bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all"
              >
                <Flame className="h-3.5 w-3.5" />
                A fuego
              </button>
            )}
            {stage === "cooking" && (
              <button
                type="button"
                onClick={() => handleQuickMoveStage(ord.id, "ready")}
                className="cursor-pointer flex-1 h-8 px-2.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Listo
              </button>
            )}
            {stage === "ready" && (
              <button
                type="button"
                onClick={() => handleDeliverOrder(ord)}
                className="cursor-pointer flex-1 h-8 px-2.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all"
              >
                <PackageCheck className="h-3.5 w-3.5 text-emerald-400" />
                Entregar
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4 min-w-0">
      {/* Floating Confirmation Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-50 kitchen-toast-in pointer-events-auto">
          <div className="flex items-center gap-2.5 pl-3.5 pr-2.5 py-2 rounded-full bg-slate-900 text-white shadow-2xl border border-slate-700/80 text-xs font-medium">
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
                Cocina
                <ArrowRight className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Cocina
        </h1>
        <button
          type="button"
          onClick={() => {
            setBatchesClosing(false);
            setBatchesOpen(true);
          }}
          className="cursor-pointer h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 active:scale-95 inline-flex items-center gap-1.5 transition-all"
        >
          <Layers className="h-3.5 w-3.5 text-indigo-600" />
          Lotes ({batches.length})
        </button>
      </div>

      {/* Full-Width Animated Segmented Selector: Cocina | Pedidos */}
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
          className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-200 ${
            view === "cocina"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <Flame
            className={`h-4 w-4 ${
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
          className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-200 ${
            view === "pedidos"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          <ClipboardList
            className={`h-4 w-4 ${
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
      <div key={view} className="animate-tab-enter space-y-3.5">
        {view === "cocina" ? (
          /* ================= VIEW 1: CLEAN 3-COLUMN KANBAN ================= */
          totalInKitchen === 0 ? (
            <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <ChefHat className="h-6 w-6" />
              </div>
              <p className="text-sm font-semibold text-slate-900">
                Sin comandas en cocina
              </p>
              {allPendingOrders.length > 0 && (
                <button
                  type="button"
                  onClick={() => setView("pedidos")}
                  className="cursor-pointer h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                >
                  Ver {allPendingOrders.length} en Pedidos
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Mobile Stage Switcher (iPhone vertical: 1 full-width column at a time) */}
              <div className="grid grid-cols-3 gap-1.5 md:hidden">
                {KITCHEN_STAGES.map((st) => {
                  const meta = KITCHEN_STAGE_META[st];
                  const active = mobileStage === st;
                  const count = kitchenByStage[st].length;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setMobileStage(st)}
                      className={`cursor-pointer h-9 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                        active
                          ? meta.activePillClass
                          : "bg-white text-slate-600 border-slate-200"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          active ? "bg-white" : meta.dotClass
                        }`}
                      />
                      <span>{meta.shortLabel}</span>
                      <span className="tabular-nums opacity-80">{count}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mobile Single Active Column */}
              <div className="md:hidden">
                {(() => {
                  const stage = mobileStage;
                  const meta = KITCHEN_STAGE_META[stage];
                  const stageOrders = kitchenByStage[stage];
                  const isDropTarget =
                    dragState !== null && dragState.overStage === stage;
                  const nonDraggedOrders = dragState
                    ? stageOrders.filter((o) => o.id !== dragState.orderId)
                    : stageOrders;

                  return (
                    <section
                      key={stage}
                      data-kanban-col={stage}
                      className={`rounded-2xl border p-3 space-y-2.5 animate-tab-enter transition-all ${
                        isDropTarget
                          ? meta.dropRingClass
                          : "bg-slate-100/80 border-slate-200/80"
                      }`}
                    >
                      {stageOrders.length === 0 ? (
                        <div className="min-h-[120px] rounded-xl border border-dashed border-slate-300 bg-white/50 flex items-center justify-center text-xs text-slate-400">
                          Vacío
                        </div>
                      ) : (
                        stageOrders.map((ord, idx) => {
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
                                <div className="flex items-center gap-1.5 py-1">
                                  <span
                                    className={`h-2 w-2 rounded-full ${meta.barClass}`}
                                  />
                                  <div
                                    className={`h-1 flex-1 rounded-full ${meta.barClass}`}
                                  />
                                </div>
                              )}
                              {renderComandaCard(ord, stage, idx)}
                            </React.Fragment>
                          );
                        })
                      )}
                      {isDropTarget &&
                        dragState !== null &&
                        dragState.overIndex >= nonDraggedOrders.length && (
                          <div className="flex items-center gap-1.5 py-1">
                            <span
                              className={`h-2 w-2 rounded-full ${meta.barClass}`}
                            />
                            <div
                              className={`h-1 flex-1 rounded-full ${meta.barClass}`}
                            />
                          </div>
                        )}
                    </section>
                  );
                })()}
              </div>

              {/* iPad Landscape & Desktop: ALL 3 COLUMNS FIT 100% SIDE-BY-SIDE (ZERO OVERFLOW!) */}
              <div
                className={`hidden md:grid gap-3 lg:gap-3.5 items-start ${
                  isSingleStageFocus ? "grid-cols-1" : "grid-cols-3"
                }`}
              >
                {visibleDesktopStages.map((stage) => {
                  const meta = KITCHEN_STAGE_META[stage];
                  const stageOrders = kitchenByStage[stage];
                  const isDropTarget =
                    dragState !== null && dragState.overStage === stage;
                  const nonDraggedOrders = dragState
                    ? stageOrders.filter((o) => o.id !== dragState.orderId)
                    : stageOrders;

                  return (
                    <section
                      key={stage}
                      data-kanban-col={stage}
                      className={`min-w-0 rounded-2xl border p-3 flex flex-col gap-2.5 transition-all duration-200 ${
                        isDropTarget
                          ? meta.dropRingClass
                          : "bg-slate-100/80 border-slate-200/80"
                      }`}
                    >
                      {/* Crisp Minimal Column Header */}
                      <div className="flex items-center justify-between gap-2 px-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotClass} ${
                              stage === "cooking" && stageOrders.length > 0
                                ? "animate-pulse"
                                : ""
                            }`}
                          />
                          <h2 className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                            {meta.shortLabel}
                          </h2>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-full border tabular-nums shrink-0 ${meta.badgeClass}`}
                        >
                          {stageOrders.length}
                        </span>
                      </div>

                      {/* Column Cards */}
                      <div
                        className={
                          isSingleStageFocus
                            ? "grid grid-cols-2 lg:grid-cols-3 gap-3"
                            : "flex flex-col gap-2.5 min-h-[140px]"
                        }
                      >
                        {stageOrders.length === 0 && !isDropTarget && (
                          <div className="flex-1 min-h-[120px] rounded-xl border border-dashed border-slate-300/80 bg-white/50 flex items-center justify-center text-xs text-slate-400">
                            Vacío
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
                                <div className="flex items-center gap-1 py-0.5">
                                  <span
                                    className={`h-2 w-2 rounded-full shrink-0 ${meta.barClass}`}
                                  />
                                  <div
                                    className={`h-1 flex-1 rounded-full ${meta.barClass}`}
                                  />
                                  <span
                                    className={`h-2 w-2 rounded-full shrink-0 ${meta.barClass}`}
                                  />
                                </div>
                              )}
                              {renderComandaCard(ord, stage, idx)}
                            </React.Fragment>
                          );
                        })}

                        {isDropTarget &&
                          dragState !== null &&
                          dragState.overIndex >= nonDraggedOrders.length && (
                            <div className="flex items-center gap-1 py-1">
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${meta.barClass}`}
                              />
                              <div
                                className={`h-1 flex-1 rounded-full ${meta.barClass}`}
                              />
                              <span
                                className={`h-2 w-2 rounded-full shrink-0 ${meta.barClass}`}
                              />
                            </div>
                          )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </>
          )
        ) : (
          /* ================= VIEW 2: PEDIDOS POR MANDAR A COCINA ================= */
          <div className="space-y-3.5">
            {allPendingOrders.filter((o) => o.status === "confirmed").length >
              1 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSendAllConfirmed}
                  className="cursor-pointer h-8 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                >
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  Mandar todos los confirmados
                </button>
              </div>
            )}

            {filteredPendingOrders.length === 0 ? (
              <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center space-y-1.5">
                <CheckCircle2 className="h-7 w-7 text-emerald-500 mx-auto" />
                <p className="text-sm font-semibold text-slate-900">
                  Sin pedidos por mandar a cocina
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {filteredPendingOrders.map((ord) => {
                  const cli = clients.find((c) => c.id === ord.clientId);
                  const statusMeta = ORDER_STATUS_META[ord.status];
                  const blocks = blocksByOrderId.get(ord.id) ?? [];
                  const alerts = getKitchenAlerts(cli?.dietaryNotes, ord.notes);
                  const hasAlert = Boolean(alerts.dietary || alerts.orderNote);
                  const isExiting = exitingIds.has(ord.id);

                  return (
                    <article
                      key={ord.id}
                      onClick={() => setSelectedOrderId(ord.id)}
                      className={`cursor-pointer group rounded-2xl bg-white border border-slate-200/90 shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-indigo-300/80 ${
                        isExiting
                          ? "comanda-exit pointer-events-none"
                          : "comanda-enter"
                      }`}
                    >
                      <div>
                        <div
                          className={`h-1.5 w-full ${
                            ord.status === "confirmed"
                              ? "bg-blue-500"
                              : "bg-slate-400"
                          }`}
                        />
                        <div className="p-3.5 space-y-2.5">
                          {/* Row 1: Status + Date */}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${statusMeta.colorClass}`}
                            >
                              {statusMeta.label}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 tabular-nums">
                              <Clock className="h-3 w-3 text-slate-400" />
                              {formatDayMonth(ord.deliveryDate)}
                              {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                            </span>
                          </div>

                          {/* Row 2: Client */}
                          <div className="space-y-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-sm font-bold text-slate-900 truncate">
                                {cli?.name ?? "Cliente"}
                              </h3>
                              <Maximize2 className="h-3.5 w-3.5 text-slate-300 group-hover:text-indigo-500 transition-colors shrink-0" />
                            </div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-400">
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
                              {hasAlert && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 border border-amber-200/90 text-[10px] font-semibold text-amber-800">
                                  <AlertTriangle className="h-2.5 w-2.5 text-amber-600" />
                                  {alerts.dietary ? "Alergia" : "Nota"}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Row 3: Clean Dishes */}
                          <div className="pt-2 border-t border-slate-100 space-y-1.5">
                            {blocks.slice(0, 3).map((b) => (
                              <div
                                key={b.key}
                                className="flex items-baseline gap-2 min-w-0"
                              >
                                <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-900 text-white tabular-nums shrink-0">
                                  {formatKitchenQty(b.multiplier)}×
                                </span>
                                <span className="text-xs font-semibold text-slate-800 leading-snug line-clamp-1">
                                  {b.title}
                                </span>
                              </div>
                            ))}
                            {blocks.length > 3 && (
                              <p className="text-[11px] font-semibold text-indigo-600 pl-7">
                                +{blocks.length - 3} más
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Prominent "Mandar a Cocina" Button */}
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="px-3.5 pb-3.5 pt-1"
                      >
                        <button
                          type="button"
                          onClick={() => handleSendToKitchen(ord)}
                          className="cursor-pointer w-full h-10 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-2 transition-all duration-200"
                        >
                          <Flame className="h-4 w-4 text-amber-400" />
                          Mandar a Cocina
                          <ArrowRight className="h-3.5 w-3.5" />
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

      {/* ================= FLOATING DRAG GHOST ================= */}
      {dragState && draggedOrder && (
        <div
          style={{
            width: dragState.width,
            transform: `translate3d(${dragState.x - dragState.offsetX}px, ${
              dragState.y - dragState.offsetY
            }px, 0) rotate(1.5deg) scale(1.03)`,
          }}
          className="fixed top-0 left-0 z-50 pointer-events-none select-none will-change-transform"
        >
          <div className="rounded-2xl bg-white border-2 border-indigo-400 shadow-2xl overflow-hidden">
            <div
              className={`h-1.5 w-full ${
                KITCHEN_STAGE_META[dragState.overStage].barClass
              }`}
            />
            <div className="p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-indigo-600 inline-flex items-center gap-1">
                  <GripVertical className="h-3.5 w-3.5" />
                  {KITCHEN_STAGE_META[dragState.overStage].shortLabel} #
                  {dragState.overIndex + 1}
                </span>
                <span className="text-slate-500 font-semibold tabular-nums">
                  {formatDayMonth(draggedOrder.deliveryDate)}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900 truncate">
                {clients.find((c) => c.id === draggedOrder.clientId)?.name ??
                  "Cliente"}
              </p>
              {(blocksByOrderId.get(draggedOrder.id) ?? [])
                .slice(0, 2)
                .map((b) => (
                  <p
                    key={b.key}
                    className="text-xs text-slate-600 truncate"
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
      )}

      {/* ================= FULL-SCREEN MODO ENFOQUE MODAL ================= */}
      <KitchenComandaModal
        order={selectedOrder}
        checkedKeys={checkedIngKeys}
        checkedStepKeys={checkedStepKeys}
        onToggleIngredient={toggleIngredientCheck}
        onToggleStep={toggleStepCheck}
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
