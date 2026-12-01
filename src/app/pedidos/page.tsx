"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  MessageCircle,
  Copy,
  Check,
  Edit3,
  Trash2,
  X,
  ShoppingBag,
  Clock,
  Truck,
  Store,
  CreditCard,
  Banknote,
  ArrowLeftRight,
  StickyNote,
  FileText,
  Wallet,
  Plus,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import { useConfirm } from "@/lib/confirm-dialog";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  ORDER_STATUS_META,
  buildOrderWhatsAppSummary,
  buildWhatsAppUrl,
  formatMXN,
  formatShortDate,
  getOrderPaidAmount,
  getOrderPaymentStatus,
  type Order,
  type OrderStatus,
  type PaymentMethod,
} from "@/types/gastrelia";
import { OrderFormModal } from "@/components/OrderFormModal";
import { ClientsTab } from "@/components/ClientsTab";

const STATUS_FLOW: {
  value: OrderStatus;
  shortLabel: string;
  dotClass: string;
}[] = [
  { value: "quoted", shortLabel: "Cotizado", dotClass: "bg-slate-400" },
  { value: "confirmed", shortLabel: "Confirmado", dotClass: "bg-blue-500" },
  { value: "preparing", shortLabel: "Preparando", dotClass: "bg-amber-500" },
  { value: "ready", shortLabel: "Listo", dotClass: "bg-indigo-500" },
  { value: "delivered", shortLabel: "Entregado", dotClass: "bg-emerald-500" },
];

const STATUS_DOT_MAP: Record<OrderStatus, string> = {
  quoted: "bg-slate-400",
  confirmed: "bg-blue-500",
  preparing: "bg-amber-500",
  ready: "bg-indigo-500",
  delivered: "bg-emerald-500",
  cancelled: "bg-rose-500",
};

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "Todos los pedidos", dotClass: "bg-slate-400" },
  { value: "delivered_unpaid", label: "Entregados sin liquidar", dotClass: "bg-amber-500" },
  { value: "unpaid", label: "Con saldo pendiente", dotClass: "bg-rose-500" },
  { value: "paid", label: "Liquidados", dotClass: "bg-emerald-500" },
  ...(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => ({
    value: st,
    label: ORDER_STATUS_META[st].label,
    dotClass: STATUS_DOT_MAP[st],
  })),
];

const PAYMENT_METHOD_META: Record<
  PaymentMethod,
  {
    label: string;
    short: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  transferencia: {
    label: "Transferencia",
    short: "Transf.",
    icon: ArrowLeftRight,
  },
  efectivo: {
    label: "Efectivo",
    short: "Efectivo",
    icon: Banknote,
  },
  tarjeta: {
    label: "Tarjeta",
    short: "Tarjeta",
    icon: CreditCard,
  },
};

export default function PedidosPage() {
  const {
    activeSeason,
    orders,
    clients,
    packages,
    recipes,
    updateOrder,
    deleteOrder,
    addOrderPayment,
    deleteOrderPayment,
  } = useGastrelia();

  const { setFilterConfig, setHideDock, setFabContext } = useFloatingFilter();
  const confirm = useConfirm();

  const [tab, setTab] = useState<"orders" | "clients">("orders");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Order Detail Modal with deterministic enter/exit animations
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [renderedOrder, setRenderedOrder] = useState<Order | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevOrderIdRef = useRef<string | null>(null);
  const [modalTab, setModalTab] = useState<"summary" | "payments">("summary");
  const [modalTabAnimated, setModalTabAnimated] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("transferencia");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Register contextual white Filter FAB & (+) FAB context per tab
  useEffect(() => {
    setFabContext(tab === "orders" ? "pedidos:orders" : "pedidos:clients");
    if (tab === "orders") {
      setFilterConfig({
        title: "Filtrar pedidos por estado",
        value: statusFilter,
        options: STATUS_FILTER_OPTIONS,
        onChange: setStatusFilter,
      });
    } else {
      setFilterConfig(null);
    }
    return () => {
      setFilterConfig(null);
      setFabContext(null);
    };
  }, [tab, statusFilter, setFilterConfig, setFabContext]);

  // Hide floating dock whenever detail or edit modal is open
  useEffect(() => {
    setHideDock(activeOrderId !== null || editModalOpen);
    return () => setHideDock(false);
  }, [activeOrderId, editModalOpen, setHideDock]);

  const liveActiveOrder = useMemo(
    () =>
      activeOrderId ? orders.find((o) => o.id === activeOrderId) ?? null : null,
    [orders, activeOrderId]
  );

  useEffect(() => {
    if (liveActiveOrder) {
      if (liveActiveOrder.id !== prevOrderIdRef.current) {
        setModalTab("summary");
        setModalTabAnimated(false);
        setPayAmount("");
      }
      prevOrderIdRef.current = liveActiveOrder.id;
      setRenderedOrder(liveActiveOrder);
      setDetailClosing(false);
    } else if (prevOrderIdRef.current) {
      prevOrderIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveActiveOrder]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedOrder(null);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  // Close detail modal on Escape
  useEffect(() => {
    if (!renderedOrder) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveOrderId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedOrder]);

  const seasonOrders = useMemo(() => {
    return orders
      .filter((o) => !activeSeason || o.seasonId === activeSeason.id)
      .filter((o) => {
        if (statusFilter === "all") return true;
        const pay = getOrderPaymentStatus(o);
        if (statusFilter === "unpaid") {
          return o.status !== "cancelled" && pay.balance > 0;
        }
        if (statusFilter === "delivered_unpaid") {
          return o.status === "delivered" && pay.balance > 0;
        }
        if (statusFilter === "paid") {
          return o.status !== "cancelled" && pay.state === "paid";
        }
        return o.status === statusFilter;
      })
      .sort((a, b) =>
        (a.deliveryDate ?? "9999").localeCompare(b.deliveryDate ?? "9999")
      );
  }, [orders, activeSeason, statusFilter]);

  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          (!activeSeason || o.seasonId === activeSeason.id) &&
          o.status !== "cancelled"
      ).length,
    [orders, activeSeason]
  );

  const openOrderDetail = (ord: Order) => {
    setActiveOrderId(ord.id);
  };

  const closeOrderDetail = () => {
    setActiveOrderId(null);
  };

  const getItemLabel = (it: Order["items"][number]) => {
    if (it.packageId) {
      return packages.find((p) => p.id === it.packageId)?.name ?? "Paquete";
    }
    if (it.recipeId) {
      return recipes.find((r) => r.id === it.recipeId)?.name ?? "Platillo";
    }
    return it.customName || "Extra";
  };

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renderedOrder) return;
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) return;

    addOrderPayment(renderedOrder.id, {
      amount: amt,
      method: payMethod,
      paidAt: new Date().toISOString().slice(0, 10),
      notes: "",
    });
    if (renderedOrder.status === "quoted") {
      updateOrder(renderedOrder.id, { status: "confirmed" });
    }
    setPayAmount("");
  };

  const getSummaryText = (order: Order) => {
    const cli = clients.find((c) => c.id === order.clientId);
    return buildOrderWhatsAppSummary({
      clientName: cli?.name ?? "Cliente",
      seasonName: activeSeason?.name ?? "Navidad",
      order,
      itemLabels: order.items.map((it) => ({
        label: getItemLabel(it),
        quantity: it.quantity,
        subtotal: Number((it.quantity * it.unitPrice).toFixed(2)),
        notes: it.notes,
      })),
    });
  };

  const handleCopySummary = async (order: Order) => {
    try {
      await navigator.clipboard.writeText(getSummaryText(order));
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  const activeFilterLabel =
    statusFilter !== "all"
      ? STATUS_FILTER_OPTIONS.find((o) => o.value === statusFilter)?.label
      : null;

  return (
    <div className="space-y-4 min-w-0">
      <StickyPageHeader>
        {/* Clean Title */}
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Pedidos y Clientes
          </h1>
          {tab === "orders" && activeFilterLabel && (
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className="cursor-pointer h-8 px-3 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-xs font-semibold inline-flex items-center gap-1 hover:bg-indigo-100 active:scale-95 transition-all max-w-[190px]"
            >
              <span className="truncate">{activeFilterLabel}</span>
              <X className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}
        </div>

        {/* Full-Width Animated Segmented Control */}
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
              tab === "clients" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => {
              if (tab !== "orders") {
                setTabAnimated(true);
                setTab("orders");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
              tab === "orders"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Pedidos ({activeOrdersCount})
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab !== "clients") {
                setTabAnimated(true);
                setTab("clients");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
              tab === "clients"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Clientes ({clients.length})
          </button>
        </div>
      </StickyPageHeader>

      {/* Animated Tab Content (animates only on intra-page tab switch, never doubles with page-enter) */}
      <div key={tab} className={tabAnimated ? "animate-tab-enter" : ""}>
        {tab === "clients" ? (
          <ClientsTab />
        ) : (
          <>
            {/* Mobile / iPhone 14 Tactile Order Cards (Zero Horizontal Scroll) */}
            <div className="md:hidden space-y-2.5">
              {seasonOrders.length === 0 ? (
                <div className="rounded-3xl bg-white border border-slate-200/90 p-10 text-center space-y-2">
                  <div className="h-11 w-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                    <ShoppingBag className="h-5 w-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Sin pedidos con este filtro
                  </p>
                  <p className="text-xs text-slate-400">
                    Usa el botón <strong>+</strong> abajo para crear uno.
                  </p>
                </div>
              ) : (
                seasonOrders.map((ord) => {
                  const cli = clients.find((c) => c.id === ord.clientId);
                  const pay = getOrderPaymentStatus(ord);
                  const meta = ORDER_STATUS_META[ord.status];
                  const isDeliveredUnpaid =
                    ord.status === "delivered" && pay.balance > 0;
                  const dishSummary = ord.items
                    .map((it) => `${it.quantity}× ${getItemLabel(it)}`)
                    .join(", ");

                  return (
                    <article
                      key={ord.id}
                      onClick={() => openOrderDetail(ord)}
                      className={`cursor-pointer rounded-2xl bg-white border shadow-xs p-4 space-y-2.5 active:scale-[0.99] transition-all ${
                        isDeliveredUnpaid
                          ? "border-amber-200/90"
                          : "border-slate-200/85"
                      }`}
                    >
                      {/* Row 1: Client Name + Delivery Status */}
                      <div className="flex items-start justify-between gap-2.5">
                        <h3 className="text-[15px] font-bold text-slate-900 leading-snug truncate">
                          {cli?.name ?? "Cliente"}
                        </h3>
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 ${meta.colorClass}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_MAP[ord.status]}`}
                          />
                          {meta.label}
                        </span>
                      </div>

                      {/* Row 2: Dishes Summary */}
                      {dishSummary && (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {dishSummary}
                        </p>
                      )}

                      {/* Row 3: Schedule + Decoupled Total / Payment Status */}
                      <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 text-xs text-slate-500 min-w-0">
                          <span className="inline-flex items-center gap-1 font-medium tabular-nums shrink-0">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            {ord.deliveryDate
                              ? formatShortDate(ord.deliveryDate)
                              : "Sin fecha"}
                            {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1 text-slate-400 shrink-0">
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
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-sm font-bold text-slate-900 tabular-nums">
                            {formatMXN(ord.totalAmount)}
                          </span>
                          {ord.status === "cancelled" ? (
                            <span className="text-[11px] font-medium text-slate-400">
                              Cancelado
                            </span>
                          ) : pay.state === "paid" ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                              Liquidado
                            </span>
                          ) : isDeliveredUnpaid ? (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold tabular-nums">
                              Cobrar {formatMXN(pay.balance)}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200/70 text-rose-700 text-[11px] font-bold tabular-nums">
                              Debe {formatMXN(pay.balance)}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </div>

            {/* iPad / Desktop Full-Width Clean, Legible Orders Table */}
            <div className="hidden md:block bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 pl-5 pr-2 font-semibold">Cliente</th>
                      <th className="py-3 px-2 font-semibold">Platillos</th>
                      <th className="py-3 px-2 font-semibold">Entrega</th>
                      <th className="py-3 px-2 font-semibold">Estado</th>
                      <th className="py-3 px-2 font-semibold text-right">
                        Total
                      </th>
                      <th className="py-3 pl-2 pr-5 font-semibold text-right">
                        Saldo
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {seasonOrders.map((ord) => {
                      const cli = clients.find((c) => c.id === ord.clientId);
                      const pay = getOrderPaymentStatus(ord);
                      const meta = ORDER_STATUS_META[ord.status];
                      const isDeliveredUnpaid =
                        ord.status === "delivered" && pay.balance > 0;

                      return (
                        <tr
                          key={ord.id}
                          onClick={() => openOrderDetail(ord)}
                          className="cursor-pointer hover:bg-slate-50/90 active:bg-indigo-50/40 transition-colors align-middle"
                        >
                          <td className="py-4 pl-5 pr-2 font-semibold text-slate-900 leading-snug max-w-[180px]">
                            {cli?.name ?? "Cliente"}
                          </td>
                          <td className="py-4 px-2 text-xs text-slate-500 leading-snug whitespace-normal break-words max-w-[240px]">
                            {ord.items
                              .map((it) => `${it.quantity}× ${getItemLabel(it)}`)
                              .join(", ")}
                          </td>
                          <td className="py-4 px-2 text-slate-600 whitespace-nowrap leading-snug text-xs sm:text-sm">
                            <p className="font-medium">
                              {ord.deliveryDate
                                ? formatShortDate(ord.deliveryDate)
                                : "—"}
                            </p>
                            {ord.deliveryTime && (
                              <p className="text-xs text-slate-400">
                                {ord.deliveryTime}
                              </p>
                            )}
                          </td>
                          <td className="py-4 px-2 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.colorClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT_MAP[ord.status]}`}
                              />
                              {meta.label}
                            </span>
                          </td>
                          <td className="py-4 px-2 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatMXN(ord.totalAmount)}
                          </td>
                          <td className="py-4 pl-2 pr-5 text-right whitespace-nowrap">
                            {ord.status === "cancelled" ? (
                              <span className="text-xs font-medium text-slate-400">
                                Cancelado
                              </span>
                            ) : pay.state === "paid" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                                Liquidado
                              </span>
                            ) : isDeliveredUnpaid ? (
                              <div className="inline-flex flex-col items-end">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold tabular-nums">
                                  Cobrar {formatMXN(pay.balance)}
                                </span>
                              </div>
                            ) : (
                              <div className="inline-flex flex-col items-end">
                                <span className="font-semibold text-rose-600 tabular-nums">
                                  {formatMXN(pay.balance)}
                                </span>
                                {pay.state === "partial" && (
                                  <span className="text-[10px] font-medium text-slate-400 tabular-nums">
                                    Abonado {pay.pct}%
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {seasonOrders.length === 0 && (
                      <tr>
                        <td
                          colSpan={6}
                          className="py-12 text-center text-sm text-slate-400"
                        >
                          Sin pedidos con este filtro. Usa el botón + abajo para
                          crear uno.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* ================= REDESIGNED ORDER DETAIL MODAL ================= */}
      {renderedOrder &&
        typeof document !== "undefined" &&
        (() => {
          const cli = clients.find((c) => c.id === renderedOrder.clientId);
          const paid = getOrderPaidAmount(renderedOrder);
          const balance = Math.max(
            0,
            Number((renderedOrder.totalAmount - paid).toFixed(2))
          );
          const paidPct =
            renderedOrder.totalAmount > 0
              ? Math.min(
                  100,
                  Math.round((paid / renderedOrder.totalAmount) * 100)
                )
              : 100;
          const summaryText = getSummaryText(renderedOrder);

          return createPortal(
            <div
              onClick={closeOrderDetail}
              className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
                detailClosing
                  ? "modal-backdrop-out pointer-events-none"
                  : "modal-backdrop-in pointer-events-auto"
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full sm:max-w-xl max-h-[92dvh] sm:max-h-[85dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                  detailClosing ? "modal-card-out" : "modal-card-in"
                }`}
              >
                <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0 bg-white">
                  <div className="h-1 w-10 rounded-full bg-slate-300/80" />
                </div>
                {/* Pinned Header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                      <ShoppingBag className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                        {cli?.name ?? "Cliente"}
                      </h2>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5 flex-wrap">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-600 tabular-nums">
                          <Clock className="h-3.5 w-3.5 text-slate-400" />
                          {renderedOrder.deliveryDate
                            ? formatShortDate(renderedOrder.deliveryDate)
                            : "Sin fecha"}
                          {renderedOrder.deliveryTime
                            ? ` · ${renderedOrder.deliveryTime}`
                            : ""}
                        </span>
                        <span className="inline-flex items-center gap-1 text-slate-400">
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
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveOrderId(null);
                        setEditingOrder(renderedOrder);
                        setEditModalOpen(true);
                      }}
                      aria-label="Editar pedido"
                      className="cursor-pointer h-9 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar pedido de ${cli?.name ?? "Cliente"}?`,
                          description:
                            "Se borrarán el pedido y todos sus pagos registrados.",
                          confirmLabel: "Eliminar pedido",
                        });
                        if (ok) {
                          deleteOrder(renderedOrder.id);
                          closeOrderDetail();
                        }
                      }}
                      aria-label="Eliminar pedido"
                      className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={closeOrderDetail}
                      aria-label="Cerrar"
                      className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Clean 2-Tab Segmented Control inside Modal */}
                <div className="px-5 pt-3.5 pb-1 shrink-0 bg-white">
                  <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                    <div
                      aria-hidden="true"
                      className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
                        modalTab === "payments"
                          ? "translate-x-full"
                          : "translate-x-0"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setModalTabAnimated(true);
                        setModalTab("summary");
                      }}
                      className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        modalTab === "summary"
                          ? "text-slate-900"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5 text-indigo-600" />
                      Detalle
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setModalTabAnimated(true);
                        setModalTab("payments");
                      }}
                      className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        modalTab === "payments"
                          ? "text-slate-900"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5 text-indigo-600" />
                      Pagos ({renderedOrder.payments.length})
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div
                  key={modalTab}
                  className={`flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4 ${
                    modalTabAnimated ? "animate-tab-enter" : ""
                  }`}
                >
                  {modalTab === "summary" ? (
                    <>
                      {/* Decoupled Payment Alert if Delivered with Pending Balance */}
                      {renderedOrder.status === "delivered" && balance > 0 && (
                        <div className="rounded-2xl bg-amber-50 border border-amber-200/90 px-4 py-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-amber-900">
                              Entregado con saldo pendiente
                            </p>
                            <p className="text-xs text-amber-800 mt-0.5 tabular-nums">
                              Falta cobrar {formatMXN(balance)} de este pedido.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setModalTabAnimated(true);
                              setModalTab("payments");
                              setPayAmount(String(balance));
                            }}
                            className="cursor-pointer h-8 px-3.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 active:scale-95 shrink-0 transition-all"
                          >
                            Cobrar
                          </button>
                        </div>
                      )}

                      {/* Crisp Aligned 5-Stage Operational Status Selector */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            Estado de entrega
                          </p>
                          {renderedOrder.status === "cancelled" ? (
                            <button
                              type="button"
                              onClick={() =>
                                updateOrder(renderedOrder.id, {
                                  status: "confirmed",
                                })
                              }
                              className="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
                            >
                              Reactivar pedido
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: "¿Cancelar este pedido?",
                                  description:
                                    paid > 0
                                      ? `Este pedido tiene ${formatMXN(
                                          paid
                                        )} en pagos registrados. Al cancelar dejará de contar en ventas; si devolviste el dinero, borra esos abonos en la pestaña Pagos.`
                                      : "El pedido dejará de contar en ventas, cocina y lista de compras.",
                                  confirmLabel: "Cancelar pedido",
                                  tone: "warning",
                                });
                                if (ok) {
                                  updateOrder(renderedOrder.id, {
                                    status: "cancelled",
                                  });
                                }
                              }}
                              className="cursor-pointer text-[11px] font-semibold text-slate-400 hover:text-rose-600 transition-colors"
                            >
                              Cancelar pedido
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                          {STATUS_FLOW.map((st) => {
                            const active = renderedOrder.status === st.value;
                            return (
                              <button
                                key={st.value}
                                type="button"
                                onClick={() =>
                                  updateOrder(renderedOrder.id, {
                                    status: st.value,
                                  })
                                }
                                className={`cursor-pointer h-9 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                                  active
                                    ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                                    : "bg-slate-50/80 text-slate-600 border-slate-200/80 hover:bg-white hover:border-slate-300 hover:text-slate-900"
                                }`}
                              >
                                <span
                                  className={`h-2 w-2 rounded-full shrink-0 ${st.dotClass}`}
                                />
                                <span className="truncate">{st.shortLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Clean Conceptos Card */}
                      <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden">
                        <div className="px-4 py-2.5 bg-slate-50/90 border-b border-slate-100 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          <span>Conceptos</span>
                          <span>Subtotal</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {renderedOrder.items.map((it) => (
                            <div
                              key={it.id}
                              className="px-4 py-3 flex items-start justify-between gap-3"
                            >
                              <div className="flex items-baseline gap-2.5 min-w-0">
                                <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-800 text-xs font-bold tabular-nums shrink-0">
                                  {it.quantity}×
                                </span>
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold text-slate-900 leading-snug">
                                    {getItemLabel(it)}
                                  </p>
                                  {it.notes && (
                                    <p className="text-xs text-slate-400 mt-0.5">
                                      {it.notes}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                                {formatMXN(it.quantity * it.unitPrice)}
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Total del pedido
                          </span>
                          <span className="text-base font-bold text-slate-900 tabular-nums">
                            {formatMXN(renderedOrder.totalAmount)}
                          </span>
                        </div>
                      </div>

                      {/* Clean Note Callout (cool slate/indigo — zero beige!) */}
                      {renderedOrder.notes && (
                        <div className="rounded-2xl bg-slate-50 border border-slate-200/90 px-4 py-3 flex items-start gap-2.5">
                          <StickyNote className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />
                          <p className="text-sm text-slate-700 leading-snug">
                            <span className="font-semibold text-slate-900">
                              Nota:{" "}
                            </span>
                            {renderedOrder.notes}
                          </p>
                        </div>
                      )}

                      {/* Share Actions */}
                      <div className="grid grid-cols-2 gap-2.5">
                        {cli?.phone && (
                          <a
                            href={buildWhatsAppUrl(
                              cli.whatsapp || cli.phone,
                              summaryText
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cursor-pointer h-10 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-emerald-700 hover:shadow-sm active:scale-[0.97] transition-all"
                          >
                            <MessageCircle className="h-4 w-4" />
                            WhatsApp
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopySummary(renderedOrder)}
                          className={`cursor-pointer h-10 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.97] transition-all ${
                            !cli?.phone ? "col-span-2" : ""
                          }`}
                        >
                          {copiedId === renderedOrder.id ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-600" />
                              ¡Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              Copiar resumen
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  ) : (
                    /* ================= TAB 2: CLEAN, ALIGNED PAYMENTS ================= */
                    <>
                      {/* Payment Progress Card */}
                      <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-3">
                        <div className="grid grid-cols-3 gap-2">
                          <div>
                            <p className="text-[11px] font-medium text-slate-400">
                              Total
                            </p>
                            <p className="text-sm sm:text-base font-bold text-slate-900 tabular-nums mt-0.5">
                              {formatMXN(renderedOrder.totalAmount)}
                            </p>
                          </div>
                          <div>
                            <p className="text-[11px] font-medium text-slate-400">
                              Pagado
                            </p>
                            <p className="text-sm sm:text-base font-bold text-emerald-600 tabular-nums mt-0.5">
                              {formatMXN(paid)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-[11px] font-medium text-slate-400">
                              Saldo
                            </p>
                            <p
                              className={`text-sm sm:text-base font-bold tabular-nums mt-0.5 ${
                                balance === 0
                                  ? "text-emerald-600"
                                  : "text-rose-600"
                              }`}
                            >
                              {balance === 0 ? "Liquidado" : formatMXN(balance)}
                            </p>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-200/80 overflow-hidden">
                          <div
                            style={{ width: `${paidPct}%` }}
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300 ease-out"
                          />
                        </div>
                      </div>

                      {/* Perfectly Aligned Payments List */}
                      {renderedOrder.payments.length > 0 ? (
                        <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden divide-y divide-slate-100">
                          {renderedOrder.payments.map((p) => {
                            const mMeta =
                              PAYMENT_METHOD_META[p.method] ??
                              PAYMENT_METHOD_META.transferencia;
                            const MethodIcon = mMeta.icon;
                            return (
                              <div
                                key={p.id}
                                className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="h-9 w-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                                    <MethodIcon className="h-4 w-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                      {mMeta.label}
                                    </p>
                                    <p className="text-xs text-slate-400 tabular-nums">
                                      {formatShortDate(p.paidAt)}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="text-sm sm:text-base font-bold text-slate-900 tabular-nums text-right">
                                    {formatMXN(p.amount)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const ok = await confirm({
                                        title: "¿Eliminar este pago?",
                                        description: `Se eliminará el abono de ${formatMXN(p.amount)} (${mMeta.label}).`,
                                        confirmLabel: "Eliminar pago",
                                      });
                                      if (ok) {
                                        deleteOrderPayment(
                                          renderedOrder.id,
                                          p.id
                                        );
                                      }
                                    }}
                                    aria-label="Eliminar pago"
                                    className="cursor-pointer h-8 w-8 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center transition-all"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="py-6 text-center text-sm text-slate-400">
                          Aún no hay abonos registrados.
                        </p>
                      )}

                      {/* Clean Register Payment Form */}
                      {balance > 0 && (
                        <form
                          onSubmit={handleAddPayment}
                          className="rounded-2xl border border-slate-200/90 bg-slate-50/60 p-4 space-y-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-700">
                              Nuevo abono
                            </span>
                            <button
                              type="button"
                              onClick={() => setPayAmount(String(balance))}
                              className="cursor-pointer text-xs font-semibold text-indigo-600 hover:text-indigo-700 active:scale-95 transition-all"
                            >
                              Liquidar ({formatMXN(balance)})
                            </button>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5">
                            {(
                              [
                                "transferencia",
                                "efectivo",
                                "tarjeta",
                              ] as PaymentMethod[]
                            ).map((m) => {
                              const mMeta = PAYMENT_METHOD_META[m];
                              const MIcon = mMeta.icon;
                              const active = payMethod === m;
                              return (
                                <button
                                  key={m}
                                  type="button"
                                  onClick={() => setPayMethod(m)}
                                  className={`cursor-pointer h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                                    active
                                      ? "bg-slate-900 text-white border-slate-900"
                                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                                  }`}
                                >
                                  <MIcon className="h-3.5 w-3.5" />
                                  {mMeta.short}
                                </button>
                              );
                            })}
                          </div>

                          <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                              <span className="text-sm font-semibold text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                                $
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                required
                                placeholder={String(balance)}
                                value={payAmount}
                                onChange={(e) => setPayAmount(e.target.value)}
                                className="w-full h-10 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-sm font-semibold text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                              />
                            </div>
                            <button
                              type="submit"
                              className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-600 active:scale-[0.97] inline-flex items-center gap-1.5 shrink-0 transition-all"
                            >
                              <Plus className="h-4 w-4" />
                              Abonar
                            </button>
                          </div>
                        </form>
                      )}
                    </>
                  )}
                </div>

                {/* Pinned Footer */}
                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      {balance === 0 ? "Estado de pago" : "Saldo pendiente"}
                    </p>
                    <p
                      className={`text-lg font-bold tabular-nums leading-tight ${
                        balance === 0 ? "text-emerald-600" : "text-slate-900"
                      }`}
                    >
                      {balance === 0 ? "Liquidado" : formatMXN(balance)}
                    </p>
                  </div>

                  {balance > 0 && modalTab === "summary" ? (
                    <button
                      type="button"
                      onClick={() => setModalTab("payments")}
                      className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
                    >
                      <Wallet className="h-4 w-4" />
                      Registrar pago
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={closeOrderDetail}
                      className="cursor-pointer h-10 px-5 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 active:scale-[0.97] transition-all"
                    >
                      Cerrar
                    </button>
                  )}
                </div>
              </div>
            </div>,
            document.body
          );
        })()}

      <OrderFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editing={editingOrder}
        onSaved={(ord) => openOrderDetail(ord)}
      />
    </div>
  );
}
