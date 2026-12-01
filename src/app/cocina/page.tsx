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
  Layers,
  X,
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
  { value: "all", label: "Todas las etapas", dotClass: "bg-slate-400" },
  { value: "queued", label: "Solo En cola", dotClass: "bg-indigo-500" },
  { value: "cooking", label: "Solo En fuego", dotClass: "bg-amber-500" },
  { value: "ready", label: "Solo Listos", dotClass: "bg-emerald-500" },
];

const PEDIDOS_FILTER_OPTIONS = [
  { value: "all", label: "Todos por mandar", dotClass: "bg-slate-400" },
  { value: "confirmed", label: "Solo confirmados", dotClass: "bg-blue-500" },
  { value: "quoted", label: "Solo cotizados", dotClass: "bg-slate-500" },
];

// Display priority on spacious horizontal lanes: En fuego first -> En cola -> Listo
const LANE_DISPLAY_ORDER: KitchenStage[] = ["cooking", "queued", "ready"];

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

  // Pointer drag-and-drop (Mouse + iPad Touch + iPhone Touch)
  const [dragState, setDragState] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);

  // Register contextual white Filter FAB
  useEffect(() => {
    if (view === "cocina") {
      setFilterConfig({
        title: "Filtrar etapas de cocina",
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
  // Pointer-based Drag & Drop (Drop on Stage Pills OR Reorder inside Lane Grid)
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

      let matchedStage: KitchenStage = cur.overStage;
      let hitTopDropPill = false;

      // 1. Check top Stage Bar drop zones first (works even for empty stages!)
      const dropPills = Array.from(
        document.querySelectorAll<HTMLElement>("[data-stage-drop-pill]")
      );
      for (const pill of dropPills) {
        const r = pill.getBoundingClientRect();
        if (
          e.clientX >= r.left - 6 &&
          e.clientX <= r.right + 6 &&
          e.clientY >= r.top - 10 &&
          e.clientY <= r.bottom + 10
        ) {
          matchedStage = pill.dataset.stageDropPill as KitchenStage;
          hitTopDropPill = true;
          break;
        }
      }

      // 2. Otherwise hit-test lane sections
      if (!hitTopDropPill) {
        const laneEls = Array.from(
          document.querySelectorAll<HTMLElement>("[data-kanban-col]")
        );
        let bestDist = Infinity;
        for (const lane of laneEls) {
          const r = lane.getBoundingClientRect();
          const st = lane.dataset.kanbanCol as KitchenStage;
          if (e.clientY >= r.top - 16 && e.clientY <= r.bottom + 16) {
            matchedStage = st;
            bestDist = 0;
            break;
          }
          const dist = Math.min(
            Math.abs(e.clientY - r.top),
            Math.abs(e.clientY - r.bottom)
          );
          if (dist < bestDist) {
            bestDist = dist;
            matchedStage = st;
          }
        }
      }

      // 3. Compute insertion index inside matched stage (2D-aware for 2-col grids!)
      const targetLane = document.querySelector<HTMLElement>(
        `[data-kanban-col="${matchedStage}"]`
      );
      let overIndex = kitchenByStage[matchedStage].filter(
        (o) => o.id !== cur.orderId
      ).length;

      if (targetLane && !hitTopDropPill) {
        const cardEls = Array.from(
          targetLane.querySelectorAll<HTMLElement>("[data-kanban-card-id]")
        ).filter((el) => el.dataset.kanbanCardId !== cur.orderId);

        overIndex = cardEls.length;
        for (let i = 0; i < cardEls.length; i++) {
          const cr = cardEls[i].getBoundingClientRect();
          const sameRow = e.clientY >= cr.top - 12 && e.clientY <= cr.bottom + 12;
          if (e.clientY < cr.top) {
            overIndex = i;
            break;
          }
          if (sameRow && e.clientX < cr.left + cr.width / 2) {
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
  }, [dragState !== null, kitchenByStage, moveKitchenOrder]); // eslint-disable-line react-hooks/exhaustive-deps

  const draggedOrder = useMemo(
    () =>
      dragState
        ? seasonOrders.find((o) => o.id === dragState.orderId) ?? null
        : null,
    [dragState, seasonOrders]
  );

  // Visible lanes in Cocina view:
  // - When filtering a specific stage: show just that stage
  // - When viewing "all": show stages that have orders (plus all 3 cleanly while dragging so you can see where to drop!)
  const visibleLanes = useMemo(() => {
    if (stageFilter !== "all") {
      return [stageFilter as KitchenStage];
    }
    if (dragState) {
      return LANE_DISPLAY_ORDER;
    }
    return LANE_DISPLAY_ORDER.filter((st) => kitchenByStage[st].length > 0);
  }, [stageFilter, dragState, kitchenByStage]);

  // ============================================================================
  // Spacious, Breathable Comanda Card (ONLY 4 Calm Elements — Tap for Focus Mode)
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

    return (
      <article
        key={ord.id}
        data-kanban-card-id={ord.id}
        onClick={() => setSelectedOrderId(ord.id)}
        className={`cursor-pointer group rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 ${
          isDraggingThis
            ? "opacity-25 scale-[0.98] ring-2 ring-dashed ring-slate-300"
            : isExiting
            ? "comanda-exit pointer-events-none"
            : isLanded
            ? "comanda-land"
            : "comanda-enter"
        }`}
      >
        <div>
          {/* Slim Stage Accent Bar */}
          <div className={`h-1 w-full ${meta.barClass}`} />

          <div className="p-5 space-y-3.5">
            {/* Row 1: Drag Priority Handle + Client Name + Delivery Time */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  type="button"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => startCardDrag(e, ord, stage, idx)}
                  title="Arrastra para mover o cambiar prioridad"
                  aria-label="Arrastrar comanda"
                  className="touch-none select-none cursor-grab active:cursor-grabbing h-8 px-2 rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200/80 hover:text-slate-900 active:scale-95 flex items-center gap-0.5 shrink-0 transition-all"
                >
                  <GripVertical className="h-3.5 w-3.5" />
                  <span className="text-xs font-bold text-slate-700 tabular-nums">
                    {idx + 1}
                  </span>
                </button>
                <h3 className="text-base font-bold text-slate-900 truncate">
                  {cli?.name ?? "Cliente"}
                </h3>
              </div>

              <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 tabular-nums shrink-0 pt-1">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {formatDayMonth(ord.deliveryDate)}
                {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
              </span>
            </div>

            {/* Row 2: Clean Dish Lines (Generous Typography, Zero Clutter) */}
            <div className="space-y-1.5 pl-0.5">
              {blocks.slice(0, 3).map((b) => (
                <p
                  key={b.key}
                  className="text-sm text-slate-700 leading-snug flex items-baseline gap-2"
                >
                  <span className="font-bold text-slate-900 tabular-nums shrink-0">
                    {formatKitchenQty(b.multiplier)}×
                  </span>
                  <span className="font-medium truncate">{b.title}</span>
                </p>
              ))}
              {blocks.length > 3 && (
                <p className="text-xs font-semibold text-indigo-600">
                  +{blocks.length - 3} platillos más
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Calm Footer (Modality/Alert Left · ONE Clear Action Right) */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-xs text-slate-400 min-w-0">
            <span className="inline-flex items-center gap-1 shrink-0">
              {ord.deliveryType === "delivery" ? (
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
            {hasAlert && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-800 shrink-0">
                <AlertTriangle className="h-3 w-3 text-amber-600" />
                {alerts.dietary ? "Alergia" : "Nota"}
              </span>
            )}
          </div>

          {stage === "queued" && (
            <button
              type="button"
              onClick={() => handleQuickMoveStage(ord.id, "cooking")}
              className="cursor-pointer h-9 px-4 rounded-xl bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 hover:shadow-sm active:scale-95 inline-flex items-center gap-1.5 shrink-0 transition-all"
            >
              <Flame className="h-3.5 w-3.5" />
              Iniciar fuego
            </button>
          )}
          {stage === "cooking" && (
            <button
              type="button"
              onClick={() => handleQuickMoveStage(ord.id, "ready")}
              className="cursor-pointer h-9 px-4 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 hover:shadow-sm active:scale-95 inline-flex items-center gap-1.5 shrink-0 transition-all"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Marcar listo
            </button>
          )}
          {stage === "ready" && (
            <button
              type="button"
              onClick={() => handleDeliverOrder(ord)}
              className="cursor-pointer h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 hover:shadow-sm active:scale-95 inline-flex items-center gap-1.5 shrink-0 transition-all"
            >
              <PackageCheck className="h-3.5 w-3.5 text-emerald-400" />
              Entregar
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Floating Confirmation Toast */}
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-50 kitchen-toast-in pointer-events-auto">
          <div className="flex items-center gap-2.5 pl-4 pr-2.5 py-2 rounded-full bg-slate-900 text-white shadow-2xl border border-slate-700/80 text-xs font-medium">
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
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Cocina
        </h1>
        <button
          type="button"
          onClick={() => {
            setBatchesClosing(false);
            setBatchesOpen(true);
          }}
          className="cursor-pointer h-9 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 active:scale-95 inline-flex items-center gap-1.5 transition-all"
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
          className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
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
          className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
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
      <div key={view} className="animate-tab-enter space-y-5">
        {view === "cocina" ? (
          /* ================= VIEW 1: SPACIOUS STAGE LANES + DROP-BAR ================= */
          <>
            {/* Interactive 3-Stage Bar (Tap to filter · Drop a dragged card onto any stage!) */}
            <div className="grid grid-cols-3 gap-2.5">
              {KITCHEN_STAGES.map((st) => {
                const meta = KITCHEN_STAGE_META[st];
                const count = kitchenByStage[st].length;
                const isSelected = stageFilter === st;
                const isDragHover =
                  dragState !== null && dragState.overStage === st;

                return (
                  <button
                    key={st}
                    type="button"
                    data-stage-drop-pill={st}
                    onClick={() =>
                      setStageFilter((prev) => (prev === st ? "all" : st))
                    }
                    className={`cursor-pointer h-12 px-3.5 rounded-2xl border flex items-center justify-between gap-2 active:scale-[0.98] transition-all duration-200 ${
                      isDragHover
                        ? `${meta.dropRingClass} scale-[1.02] shadow-md`
                        : isSelected
                        ? `${meta.activePillClass}`
                        : dragState
                        ? "bg-white border-dashed border-slate-300 text-slate-700"
                        : "bg-white border-slate-200/90 text-slate-700 hover:border-slate-300 hover:shadow-2xs"
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold truncate">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                          isSelected && !isDragHover
                            ? "bg-white"
                            : meta.dotClass
                        } ${
                          st === "cooking" && count > 0 ? "animate-pulse" : ""
                        }`}
                      />
                      <span className="truncate">{meta.shortLabel}</span>
                    </span>
                    <span
                      className={`text-sm font-bold tabular-nums shrink-0 ${
                        isSelected && !isDragHover
                          ? "text-white"
                          : "text-slate-900"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {totalInKitchen === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-3">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <ChefHat className="h-6 w-6" />
                </div>
                <p className="text-base font-semibold text-slate-900">
                  Cocina despejada
                </p>
                {allPendingOrders.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setView("pedidos")}
                    className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 active:scale-95 inline-flex items-center gap-2 transition-all"
                  >
                    Ver {allPendingOrders.length} en Pedidos
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-6">
                {visibleLanes.map((stage) => {
                  const meta = KITCHEN_STAGE_META[stage];
                  const stageOrders = kitchenByStage[stage];
                  const isDropTarget =
                    dragState !== null && dragState.overStage === stage;

                  return (
                    <section
                      key={stage}
                      data-kanban-col={stage}
                      className={`space-y-3 rounded-3xl transition-all duration-200 ${
                        isDropTarget
                          ? `p-4 border ${meta.dropRingClass}`
                          : dragState
                          ? "p-4 border border-dashed border-slate-300/80 bg-slate-100/40"
                          : ""
                      }`}
                    >
                      {/* Calm Section Heading */}
                      <div className="flex items-center gap-2.5 px-1">
                        <span
                          className={`h-2.5 w-2.5 rounded-full shrink-0 ${meta.dotClass} ${
                            stage === "cooking" && stageOrders.length > 0
                              ? "animate-pulse"
                              : ""
                          }`}
                        />
                        <h2 className="text-sm font-bold text-slate-900">
                          {meta.label}
                        </h2>
                        <span className="text-xs font-semibold text-slate-400 tabular-nums">
                          {stageOrders.length}
                        </span>
                      </div>

                      {stageOrders.length === 0 ? (
                        <div className="h-24 rounded-2xl border border-dashed border-slate-300/90 bg-white/60 flex items-center justify-center text-xs font-medium text-slate-400">
                          {dragState
                            ? `Suelta aquí para mover a ${meta.shortLabel}`
                            : `Sin comandas en ${meta.shortLabel.toLowerCase()}`}
                        </div>
                      ) : (
                        /* Spacious 2-Column Grid of Large Breathable Cards */
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {stageOrders.map((ord, idx) =>
                            renderComandaCard(ord, stage, idx)
                          )}
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          /* ================= VIEW 2: PEDIDOS POR MANDAR A COCINA ================= */
          <div className="space-y-4">
            {allPendingOrders.filter((o) => o.status === "confirmed").length >
              1 && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSendAllConfirmed}
                  className="cursor-pointer h-9 px-4 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                >
                  <Flame className="h-3.5 w-3.5 text-amber-400" />
                  Mandar todos los confirmados
                </button>
              </div>
            )}

            {filteredPendingOrders.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                <p className="text-base font-semibold text-slate-900">
                  Sin pedidos pendientes
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                      className={`cursor-pointer group rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 ${
                        isExiting
                          ? "comanda-exit pointer-events-none"
                          : "comanda-enter"
                      }`}
                    >
                      <div>
                        <div
                          className={`h-1 w-full ${
                            ord.status === "confirmed"
                              ? "bg-blue-500"
                              : "bg-slate-400"
                          }`}
                        />
                        <div className="p-5 space-y-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1 min-w-0">
                              <span
                                className={`inline-block text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${statusMeta.colorClass}`}
                              >
                                {statusMeta.label}
                              </span>
                              <h3 className="text-base font-bold text-slate-900 truncate">
                                {cli?.name ?? "Cliente"}
                              </h3>
                            </div>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 tabular-nums shrink-0 pt-0.5">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {formatDayMonth(ord.deliveryDate)}
                              {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {blocks.slice(0, 3).map((b) => (
                              <p
                                key={b.key}
                                className="text-sm text-slate-700 leading-snug flex items-baseline gap-2"
                              >
                                <span className="font-bold text-slate-900 tabular-nums shrink-0">
                                  {formatKitchenQty(b.multiplier)}×
                                </span>
                                <span className="font-medium truncate">
                                  {b.title}
                                </span>
                              </p>
                            ))}
                            {blocks.length > 3 && (
                              <p className="text-xs font-semibold text-indigo-600">
                                +{blocks.length - 3} platillos más
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            {ord.deliveryType === "delivery" ? (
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
                          {hasAlert && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-800">
                              <AlertTriangle className="h-3 w-3 text-amber-600" />
                              {alerts.dietary ? "Alergia" : "Nota"}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => handleSendToKitchen(ord)}
                          className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-indigo-600 hover:-translate-y-0.5 hover:shadow-md active:scale-95 inline-flex items-center gap-2 shrink-0 transition-all duration-200"
                        >
                          <Flame className="h-4 w-4 text-amber-400" />
                          Mandar a Cocina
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
            width: Math.min(dragState.width, 360),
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
            <div className="p-4 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-indigo-600 inline-flex items-center gap-1">
                  <GripVertical className="h-3.5 w-3.5" />
                  {KITCHEN_STAGE_META[dragState.overStage].label} #
                  {dragState.overIndex + 1}
                </span>
                <span className="text-slate-500 font-semibold tabular-nums">
                  {formatDayMonth(draggedOrder.deliveryDate)}
                </span>
              </div>
              <p className="text-base font-bold text-slate-900 truncate">
                {clients.find((c) => c.id === draggedOrder.clientId)?.name ??
                  "Cliente"}
              </p>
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

      {/* ================= SEPARATE DEDICATED BATCHES MODAL ================= */}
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
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-9 w-9 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Totales a cocinar ({batches.length})
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    Suma acumulada de tus pedidos activos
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
