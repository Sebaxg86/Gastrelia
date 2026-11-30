"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  MessageCircle,
  Copy,
  Check,
  Edit3,
  Trash2,
  X,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  ORDER_STATUS_META,
  buildOrderWhatsAppSummary,
  buildWhatsAppUrl,
  formatMXN,
  formatShortDate,
  getOrderPaidAmount,
  type Order,
  type OrderStatus,
  type PaymentMethod,
} from "@/types/gastrelia";
import { OrderFormModal } from "@/components/OrderFormModal";
import { ClientsTab } from "@/components/ClientsTab";

const STATUS_FLOW: OrderStatus[] = [
  "quoted",
  "confirmed",
  "preparing",
  "ready",
  "delivered",
];

const STATUS_DOT_MAP: Record<OrderStatus, string> = {
  quoted: "bg-stone-400",
  confirmed: "bg-blue-500",
  preparing: "bg-amber-500",
  ready: "bg-purple-500",
  delivered: "bg-emerald-500",
  cancelled: "bg-rose-500",
};

const STATUS_FILTER_OPTIONS = [
  { value: "all", label: "Todos los pedidos", dotClass: "bg-slate-400" },
  ...(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => ({
    value: st,
    label: ORDER_STATUS_META[st].label,
    dotClass: STATUS_DOT_MAP[st],
  })),
];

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

  const { setFilterConfig, setHideDock } = useFloatingFilter();

  const [tab, setTab] = useState<"orders" | "clients">("orders");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Animated Blur Detail Modal state (keeps last order mounted briefly for smooth exit!)
  const [activeOrderId, setActiveOrderId] = useState<string | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);

  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);

  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("transferencia");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Register contextual white Filter FAB on Pedidos tab
  useEffect(() => {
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
    return () => setFilterConfig(null);
  }, [tab, statusFilter, setFilterConfig]);

  // Hide floating dock whenever detail or edit modal is open
  useEffect(() => {
    setHideDock(detailOpen || editModalOpen);
    return () => setHideDock(false);
  }, [detailOpen, editModalOpen, setHideDock]);

  // Close detail modal on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const seasonOrders = useMemo(() => {
    return orders
      .filter((o) => !activeSeason || o.seasonId === activeSeason.id)
      .filter((o) => statusFilter === "all" || o.status === statusFilter)
      .sort((a, b) =>
        (a.deliveryDate ?? "9999").localeCompare(b.deliveryDate ?? "9999")
      );
  }, [orders, activeSeason, statusFilter]);

  const activeOrder = useMemo(
    () => orders.find((o) => o.id === activeOrderId) ?? null,
    [orders, activeOrderId]
  );

  const seasonTotals = useMemo(() => {
    const valid = orders.filter(
      (o) =>
        (!activeSeason || o.seasonId === activeSeason.id) &&
        o.status !== "cancelled"
    );
    const totalSold = valid.reduce((s, o) => s + o.totalAmount, 0);
    const totalPaid = valid.reduce((s, o) => s + getOrderPaidAmount(o), 0);
    return {
      count: valid.length,
      totalSold,
      totalPaid,
      pendingBalance: Math.max(0, totalSold - totalPaid),
    };
  }, [orders, activeSeason]);

  const openOrderDetail = (ord: Order) => {
    setActiveOrderId(ord.id);
    setPayAmount("");
    requestAnimationFrame(() => setDetailOpen(true));
  };

  const closeOrderDetail = () => {
    setDetailOpen(false);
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
    if (!activeOrder) return;
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) return;

    addOrderPayment(activeOrder.id, {
      amount: amt,
      method: payMethod,
      paidAt: new Date().toISOString().slice(0, 10),
      notes: "",
    });
    if (activeOrder.status === "quoted") {
      updateOrder(activeOrder.id, { status: "confirmed" });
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
    <div className="space-y-4">
      {/* Clean Title */}
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Pedidos y Clientes
        </h1>
        {tab === "orders" && activeFilterLabel && (
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className="h-7 px-2.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-medium inline-flex items-center gap-1 hover:bg-indigo-100 transition"
          >
            {activeFilterLabel}
            <X className="h-3 w-3" />
          </button>
        )}
      </div>

      {/* Full-Width Animated Segmented Control (aligned with KPI cards) */}
      <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
        <div
          aria-hidden="true"
          className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
            tab === "clients" ? "translate-x-full" : "translate-x-0"
          }`}
        />
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
            tab === "orders"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Pedidos ({seasonTotals.count})
        </button>
        <button
          type="button"
          onClick={() => setTab("clients")}
          className={`relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
            tab === "clients"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Clientes ({clients.length})
        </button>
      </div>

      {/* Compact KPI Bar */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Vendido</p>
          <p className="text-lg font-semibold text-slate-900 tabular-nums">
            {formatMXN(seasonTotals.totalSold)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Cobrado</p>
          <p className="text-lg font-semibold text-emerald-600 tabular-nums">
            {formatMXN(seasonTotals.totalPaid)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3">
          <p className="text-[11px] font-medium text-slate-500">Por cobrar</p>
          <p className="text-lg font-semibold text-rose-600 tabular-nums">
            {formatMXN(seasonTotals.pendingBalance)}
          </p>
        </div>
      </div>

      {/* Animated Tab Content */}
      <div key={tab} className="animate-tab-enter">
        {tab === "clients" ? (
          <ClientsTab />
        ) : (
          /* Full-Width Clean Orders Table — fits 100% inside iPad Landscape safe area */
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 pl-4 pr-2 font-semibold">Cliente</th>
                    <th className="py-3 px-2 font-semibold hidden md:table-cell">
                      Platillos
                    </th>
                    <th className="py-3 px-2 font-semibold">Entrega</th>
                    <th className="py-3 px-2 font-semibold">Estado</th>
                    <th className="py-3 px-2 font-semibold text-right">Total</th>
                    <th className="py-3 pl-2 pr-4 font-semibold text-right">
                      Saldo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {seasonOrders.map((ord) => {
                    const cli = clients.find((c) => c.id === ord.clientId);
                    const paid = getOrderPaidAmount(ord);
                    const balance = Math.max(0, ord.totalAmount - paid);
                    const meta = ORDER_STATUS_META[ord.status];

                    return (
                      <tr
                        key={ord.id}
                        onClick={() => openOrderDetail(ord)}
                        className="cursor-pointer hover:bg-slate-50 active:bg-indigo-50/50 transition align-top"
                      >
                        <td className="py-3 pl-4 pr-2 font-medium text-slate-900 leading-snug max-w-[150px]">
                          {cli?.name ?? "Cliente"}
                        </td>
                        <td className="py-3 px-2 text-slate-500 hidden md:table-cell leading-snug whitespace-normal break-words max-w-[210px]">
                          {ord.items
                            .map((it) => `${it.quantity}× ${getItemLabel(it)}`)
                            .join(", ")}
                        </td>
                        <td className="py-3 px-2 text-slate-600 whitespace-nowrap leading-snug">
                          <p>
                            {ord.deliveryDate
                              ? formatShortDate(ord.deliveryDate)
                              : "—"}
                          </p>
                          {ord.deliveryTime && (
                            <p className="text-[11px] text-slate-400">
                              {ord.deliveryTime}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-2 whitespace-nowrap">
                          <span
                            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${meta.colorClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-2 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                          {formatMXN(ord.totalAmount)}
                        </td>
                        <td
                          className={`py-3 pl-2 pr-4 text-right font-semibold tabular-nums whitespace-nowrap ${
                            balance === 0 ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {balance === 0 ? "Pagado" : formatMXN(balance)}
                        </td>
                      </tr>
                    );
                  })}
                  {seasonOrders.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-slate-400"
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
        )}
      </div>

      {/* Animated Full-Screen Frosted Blur Order Detail Modal (constant blur + opacity = zero flicker) */}
      <div
        onClick={closeOrderDetail}
        aria-hidden={!detailOpen}
        className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/35 transition-opacity duration-250 ease-out ${
          detailOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      >
        {activeOrder &&
          (() => {
            const cli = clients.find((c) => c.id === activeOrder.clientId);
            const paid = getOrderPaidAmount(activeOrder);
            const balance = Math.max(
              0,
              Number((activeOrder.totalAmount - paid).toFixed(2))
            );
            const summaryText = getSummaryText(activeOrder);

            return (
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col transition-all duration-300 ease-out ${
                  detailOpen
                    ? "opacity-100 translate-y-0 scale-100"
                    : "opacity-0 translate-y-6 scale-95"
                }`}
              >
                {/* Modal Header */}
                <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {cli?.name ?? "Cliente"}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {activeOrder.deliveryDate
                        ? formatShortDate(activeOrder.deliveryDate)
                        : "Sin fecha"}
                      {activeOrder.deliveryTime
                        ? ` · ${activeOrder.deliveryTime}`
                        : ""}{" "}
                      ·{" "}
                      {activeOrder.deliveryType === "delivery"
                        ? activeOrder.deliveryAddress || "Domicilio"
                        : "Recoge en casa"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setDetailOpen(false);
                        setEditingOrder(activeOrder);
                        setEditModalOpen(true);
                      }}
                      className="cursor-pointer h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 active:scale-95 inline-flex items-center gap-1 transition-all duration-150"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("¿Eliminar este pedido?")) {
                          deleteOrder(activeOrder.id);
                          closeOrderDetail();
                        }
                      }}
                      className="cursor-pointer h-8 w-8 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all duration-150"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={closeOrderDetail}
                      className="cursor-pointer h-8 w-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all duration-150"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="overflow-y-auto pb-safe">
                  {/* Status Pills + WhatsApp Actions */}
                  <div className="p-5 border-b border-slate-200 space-y-3 bg-slate-50/60">
                    <div className="flex flex-wrap gap-1.5">
                      {STATUS_FLOW.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            updateOrder(activeOrder.id, { status: st })
                          }
                          className={`cursor-pointer h-7 px-2.5 rounded-md text-[11px] font-medium border active:scale-95 transition-all duration-150 ${
                            activeOrder.status === st
                              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900"
                          }`}
                        >
                          {ORDER_STATUS_META[st].label}
                        </button>
                      ))}
                    </div>

                    <div className="flex gap-2">
                      {cli?.phone && (
                        <a
                          href={buildWhatsAppUrl(
                            cli.whatsapp || cli.phone,
                            summaryText
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cursor-pointer flex-1 h-9 rounded-lg bg-emerald-600 text-white text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-emerald-700 hover:shadow-sm active:scale-[0.97] transition-all duration-150"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCopySummary(activeOrder)}
                        className="cursor-pointer flex-1 h-9 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.97] transition-all duration-150"
                      >
                        {copiedId === activeOrder.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copiar resumen
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Items Table */}
                  <table className="w-full text-left text-xs border-b border-slate-200">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-2 px-5 font-semibold">Concepto</th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Cant.
                        </th>
                        <th className="py-2 px-5 font-semibold text-right">
                          Subtotal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeOrder.items.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2.5 px-5 font-medium text-slate-800">
                            {getItemLabel(it)}
                            {it.notes && (
                              <p className="text-[11px] font-normal text-slate-400">
                                {it.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums">
                            {it.quantity}
                          </td>
                          <td className="py-2.5 px-5 text-right font-semibold text-slate-900 tabular-nums">
                            {formatMXN(it.quantity * it.unitPrice)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {activeOrder.notes && (
                    <div className="px-5 py-3 bg-amber-50/70 border-b border-amber-200/70 text-xs text-amber-900">
                      <strong>Nota:</strong> {activeOrder.notes}
                    </div>
                  )}

                  {/* Payments Section */}
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        Pagos ({formatMXN(paid)})
                      </span>
                      <span
                        className={`font-semibold ${
                          balance === 0 ? "text-emerald-600" : "text-rose-600"
                        }`}
                      >
                        {balance === 0
                          ? "Liquidado"
                          : `Resta ${formatMXN(balance)}`}
                      </span>
                    </div>

                    {activeOrder.payments.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-slate-900">
                            {formatMXN(p.amount)}
                          </span>{" "}
                          <span className="text-slate-500 capitalize">
                            · {p.method} · {formatShortDate(p.paidAt)}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            deleteOrderPayment(activeOrder.id, p.id)
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    {balance > 0 && (
                      <form
                        onSubmit={handleAddPayment}
                        className="grid grid-cols-12 gap-2 pt-1"
                      >
                        <input
                          type="number"
                          step="1"
                          min="1"
                          required
                          placeholder={String(balance)}
                          value={payAmount}
                          onChange={(e) => setPayAmount(e.target.value)}
                          className="col-span-4 h-9 rounded-lg border border-slate-200 px-2.5 text-xs"
                        />
                        <select
                          value={payMethod}
                          onChange={(e) =>
                            setPayMethod(e.target.value as PaymentMethod)
                          }
                          className="col-span-4 h-9 rounded-lg border border-slate-200 px-2 text-xs"
                        >
                          <option value="transferencia">Transf.</option>
                          <option value="efectivo">Efectivo</option>
                          <option value="tarjeta">Tarjeta</option>
                        </select>
                        <button
                          type="submit"
                          className="cursor-pointer col-span-4 h-9 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 hover:shadow-sm active:scale-[0.97] transition-all duration-150"
                        >
                          Abonar
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}
      </div>

      <OrderFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editing={editingOrder}
        onSaved={(ord) => openOrderDetail(ord)}
      />
    </div>
  );
}
