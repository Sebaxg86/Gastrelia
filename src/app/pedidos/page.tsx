"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ShoppingBag,
  Users,
  Plus,
  MessageCircle,
  Copy,
  Check,
  Calendar,
  Clock,
  MapPin,
  Wallet,
  Edit3,
  Trash2,
  ShoppingCart,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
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

  const [tab, setTab] = useState<"orders" | "clients">("orders");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string>("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);

  // Inline payment form
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("transferencia");
  const [payNotes, setPayNotes] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const seasonOrders = useMemo(() => {
    return orders
      .filter((o) => !activeSeason || o.seasonId === activeSeason.id)
      .filter((o) => statusFilter === "all" || o.status === statusFilter)
      .sort((a, b) =>
        (a.deliveryDate ?? "9999").localeCompare(b.deliveryDate ?? "9999")
      );
  }, [orders, activeSeason, statusFilter]);

  const selectedOrder = useMemo(() => {
    return (
      seasonOrders.find((o) => o.id === selectedId) ?? seasonOrders[0] ?? null
    );
  }, [seasonOrders, selectedId]);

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
    if (!selectedOrder) return;
    const amt = parseFloat(payAmount);
    if (isNaN(amt) || amt <= 0) return;

    addOrderPayment(selectedOrder.id, {
      amount: amt,
      method: payMethod,
      paidAt: new Date().toISOString().slice(0, 10),
      notes: payNotes.trim(),
    });
    if (selectedOrder.status === "quoted") {
      updateOrder(selectedOrder.id, { status: "confirmed" });
    }
    setPayAmount("");
    setPayNotes("");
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
    const text = getSummaryText(order);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Pedidos y Clientes
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Control de cenas apartadas, anticipos, entregas y comprobantes
            listos para WhatsApp ({activeSeason?.name ?? "Temporada"}).
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/compras"
            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E7DDD0] text-[#1E3A2F] text-sm font-semibold flex items-center gap-2 hover:bg-[#F4EDE3] transition"
          >
            <ShoppingCart className="h-4 w-4 text-[#B85D3B]" />
            Lista de compras
          </Link>
          {tab === "orders" && (
            <button
              type="button"
              onClick={() => {
                setEditingOrder(null);
                setModalOpen(true);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#2C5243] transition shadow-xs"
            >
              <Plus className="h-4 w-4" />
              Nuevo pedido
            </button>
          )}
        </div>
      </div>

      {/* Season Revenue Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
            Pedidos activos
          </p>
          <p className="text-2xl font-bold text-[#231F1D] mt-1 tabular-nums">
            {seasonTotals.count}
          </p>
        </div>
        <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
            Total vendido
          </p>
          <p className="text-2xl font-bold text-[#1E3A2F] mt-1 tabular-nums">
            {formatMXN(seasonTotals.totalSold)}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
            Cobrado / Anticipos
          </p>
          <p className="text-2xl font-bold text-emerald-800 mt-1 tabular-nums">
            {formatMXN(seasonTotals.totalPaid)}
          </p>
        </div>
        <div className="rounded-2xl bg-amber-50 border border-amber-200/70 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-900">
            Por cobrar
          </p>
          <p className="text-2xl font-bold text-amber-900 mt-1 tabular-nums">
            {formatMXN(seasonTotals.pendingBalance)}
          </p>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex p-1.5 rounded-2xl bg-[#F4EDE3] border border-[#E7DDD0]">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold flex items-center gap-2 transition ${
            tab === "orders"
              ? "bg-[#1E3A2F] text-white shadow-xs"
              : "text-[#6E655D] hover:text-[#231F1D]"
          }`}
        >
          <ShoppingBag className="h-4 w-4" />
          Pedidos ({seasonTotals.count})
        </button>
        <button
          type="button"
          onClick={() => setTab("clients")}
          className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold flex items-center gap-2 transition ${
            tab === "clients"
              ? "bg-[#1E3A2F] text-white shadow-xs"
              : "text-[#6E655D] hover:text-[#231F1D]"
          }`}
        >
          <Users className="h-4 w-4" />
          Clientes ({clients.length})
        </button>
      </div>

      {tab === "clients" ? (
        <ClientsTab />
      ) : (
        <>
          {/* Status Filter Chips */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                statusFilter === "all"
                  ? "bg-[#1E3A2F] text-white"
                  : "bg-white border border-[#E7DDD0] text-[#6E655D]"
              }`}
            >
              Todos
            </button>
            {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                  statusFilter === st
                    ? "bg-[#B85D3B] text-white"
                    : "bg-white border border-[#E7DDD0] text-[#6E655D]"
                }`}
              >
                {ORDER_STATUS_META[st].label}
              </button>
            ))}
          </div>

          {/* Master-Detail Orders Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left List */}
            <div className="lg:col-span-5 space-y-2.5">
              {seasonOrders.length === 0 ? (
                <div className="rounded-3xl bg-white border border-[#E7DDD0] p-8 text-center space-y-3">
                  <p className="text-sm text-[#6E655D]">
                    No hay pedidos en esta vista todavía.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingOrder(null);
                      setModalOpen(true);
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold"
                  >
                    + Crear primer pedido
                  </button>
                </div>
              ) : (
                seasonOrders.map((ord) => {
                  const cli = clients.find((c) => c.id === ord.clientId);
                  const paid = getOrderPaidAmount(ord);
                  const balance = Math.max(0, ord.totalAmount - paid);
                  const isSelected = selectedOrder?.id === ord.id;
                  const meta = ORDER_STATUS_META[ord.status];

                  return (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => setSelectedId(ord.id)}
                      className={`w-full text-left p-4 rounded-2xl border transition active:scale-[0.99] ${
                        isSelected
                          ? "bg-[#1E3A2F] text-white border-[#1E3A2F] shadow-md"
                          : "bg-white text-[#231F1D] border-[#E7DDD0] hover:border-[#C6924A]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-base truncate">
                            {cli?.name ?? "Cliente"}
                          </p>
                          <p
                            className={`text-xs mt-0.5 flex items-center gap-2 ${
                              isSelected ? "text-[#C8D5CE]" : "text-[#6E655D]"
                            }`}
                          >
                            <span>
                              {ord.deliveryDate
                                ? formatShortDate(ord.deliveryDate)
                                : "Sin fecha"}
                              {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                            </span>
                            <span>
                              ·{" "}
                              {ord.deliveryType === "delivery"
                                ? "Envío"
                                : "Recoge"}
                            </span>
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border shrink-0 ${
                            isSelected
                              ? "bg-white/15 text-[#F3E5D0] border-white/20"
                              : meta.colorClass
                          }`}
                        >
                          {meta.label}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between text-xs">
                        <span className="font-bold text-sm tabular-nums">
                          {formatMXN(ord.totalAmount)}
                        </span>
                        <span
                          className={`font-semibold ${
                            balance === 0
                              ? isSelected
                                ? "text-emerald-300"
                                : "text-emerald-700"
                              : isSelected
                              ? "text-[#D4A373]"
                              : "text-[#B85D3B]"
                          }`}
                        >
                          {balance === 0
                            ? "Liquidado ✓"
                            : `Resta ${formatMXN(balance)}`}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Right Detail */}
            <div className="lg:col-span-7">
              {selectedOrder ? (
                (() => {
                  const cli = clients.find(
                    (c) => c.id === selectedOrder.clientId
                  );
                  const paid = getOrderPaidAmount(selectedOrder);
                  const balance = Math.max(
                    0,
                    Number((selectedOrder.totalAmount - paid).toFixed(2))
                  );
                  const summaryText = getSummaryText(selectedOrder);

                  return (
                    <div className="rounded-3xl bg-white border border-[#E7DDD0] shadow-xs overflow-hidden">
                      {/* Order Header */}
                      <div className="p-5 sm:p-6 bg-[#FAF6F0]/70 border-b border-[#E7DDD0]">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                          <div>
                            <h2 className="font-display text-2xl font-semibold text-[#231F1D]">
                              {cli?.name ?? "Cliente"}
                            </h2>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E655D]">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5 text-[#B85D3B]" />
                                {selectedOrder.deliveryDate
                                  ? formatShortDate(selectedOrder.deliveryDate)
                                  : "Fecha por definir"}
                              </span>
                              {selectedOrder.deliveryTime && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  {selectedOrder.deliveryTime}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="h-3.5 w-3.5" />
                                {selectedOrder.deliveryType === "delivery"
                                  ? selectedOrder.deliveryAddress ||
                                    "Envío a domicilio"
                                  : "Recoge en casa"}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingOrder(selectedOrder);
                                setModalOpen(true);
                              }}
                              className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#E7DDD0] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#F4EDE3]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm("¿Eliminar este pedido?")) {
                                  deleteOrder(selectedOrder.id);
                                }
                              }}
                              className="h-[42px] w-[42px] rounded-xl bg-white border border-[#E7DDD0] text-[#8A8077] hover:text-red-600 flex items-center justify-center"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* 1-Tap Status Workflow */}
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {STATUS_FLOW.map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                updateOrder(selectedOrder.id, { status: st })
                              }
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border transition ${
                                selectedOrder.status === st
                                  ? "bg-[#1E3A2F] text-white border-[#1E3A2F]"
                                  : "bg-white text-[#6E655D] border-[#E7DDD0] hover:border-[#C6924A]"
                              }`}
                            >
                              {ORDER_STATUS_META[st].label}
                            </button>
                          ))}
                        </div>

                        {/* WhatsApp & Copy Summary Bar */}
                        <div className="mt-4 flex flex-wrap gap-2">
                          {cli?.phone && (
                            <a
                              href={buildWhatsAppUrl(
                                cli.whatsapp || cli.phone,
                                summaryText
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold flex items-center gap-2 hover:bg-[#2C5243] transition"
                            >
                              <MessageCircle className="h-4 w-4" />
                              Enviar resumen por WhatsApp
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopySummary(selectedOrder)}
                            className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E7DDD0] text-[#231F1D] text-xs font-semibold flex items-center gap-2 hover:bg-[#F4EDE3] transition"
                          >
                            {copiedId === selectedOrder.id ? (
                              <>
                                <Check className="h-4 w-4 text-emerald-600" />
                                ¡Resumen copiado!
                              </>
                            ) : (
                              <>
                                <Copy className="h-4 w-4" />
                                Copiar comprobante
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Order Items */}
                      <div className="p-5 sm:p-6 border-b border-[#E7DDD0]">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E655D] mb-3">
                          Platillos y paquetes
                        </h3>
                        <div className="space-y-2">
                          {selectedOrder.items.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF6F0]/75 border border-[#E7DDD0]/80"
                            >
                              <div>
                                <p className="font-semibold text-sm text-[#231F1D]">
                                  {it.quantity}× {getItemLabel(it)}
                                </p>
                                <p className="text-xs text-[#6E655D]">
                                  {formatMXN(it.unitPrice)} c/u
                                  {it.notes ? ` · ${it.notes}` : ""}
                                </p>
                              </div>
                              <span className="font-bold text-sm text-[#1E3A2F] tabular-nums">
                                {formatMXN(it.quantity * it.unitPrice)}
                              </span>
                            </div>
                          ))}
                        </div>
                        {selectedOrder.notes && (
                          <p className="mt-3 p-3 rounded-xl bg-amber-50/70 border border-amber-200/70 text-xs text-amber-950">
                            <strong>Nota del pedido:</strong>{" "}
                            {selectedOrder.notes}
                          </p>
                        )}
                      </div>

                      {/* Anticipos y Pagos */}
                      <div className="p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E655D] flex items-center gap-1.5">
                            <Wallet className="h-4 w-4 text-[#1E3A2F]" />
                            Anticipos y pagos
                          </h3>
                          <div className="text-xs font-semibold">
                            Pagado{" "}
                            <span className="text-emerald-700">
                              {formatMXN(paid)}
                            </span>{" "}
                            / Saldo{" "}
                            <span className="text-[#B85D3B]">
                              {formatMXN(balance)}
                            </span>
                          </div>
                        </div>

                        {selectedOrder.payments.length > 0 && (
                          <div className="space-y-2">
                            {selectedOrder.payments.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/60 border border-emerald-200/60 text-xs"
                              >
                                <div>
                                  <span className="font-bold text-emerald-900">
                                    {formatMXN(p.amount)}
                                  </span>{" "}
                                  <span className="text-emerald-800 capitalize">
                                    ({p.method})
                                  </span>
                                  <p className="text-[11px] text-emerald-700">
                                    {formatShortDate(p.paidAt)}
                                    {p.notes ? ` · ${p.notes}` : ""}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    deleteOrderPayment(selectedOrder.id, p.id)
                                  }
                                  className="h-8 w-8 rounded-lg text-emerald-700 hover:text-red-600 flex items-center justify-center"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {balance > 0 && (
                          <form
                            onSubmit={handleAddPayment}
                            className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#E7DDD0] grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end"
                          >
                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-semibold text-[#6E655D] mb-1">
                                Monto (MXN)
                              </label>
                              <input
                                type="number"
                                step="1"
                                min="1"
                                required
                                placeholder={String(balance)}
                                value={payAmount}
                                onChange={(e) => setPayAmount(e.target.value)}
                                className="w-full min-h-[42px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-[11px] font-semibold text-[#6E655D] mb-1">
                                Método
                              </label>
                              <select
                                value={payMethod}
                                onChange={(e) =>
                                  setPayMethod(e.target.value as PaymentMethod)
                                }
                                className="w-full min-h-[42px] rounded-xl bg-white border border-[#E7DDD0] px-2.5 text-sm"
                              >
                                <option value="transferencia">
                                  Transferencia
                                </option>
                                <option value="efectivo">Efectivo</option>
                                <option value="tarjeta">Tarjeta</option>
                              </select>
                            </div>
                            <div className="sm:col-span-4">
                              <label className="block text-[11px] font-semibold text-[#6E655D] mb-1">
                                Nota (opcional)
                              </label>
                              <input
                                type="text"
                                placeholder="Ej. Anticipo 50%"
                                value={payNotes}
                                onChange={(e) => setPayNotes(e.target.value)}
                                className="w-full min-h-[42px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <button
                                type="submit"
                                className="w-full min-h-[42px] rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold hover:bg-[#2C5243] transition"
                              >
                                Abonar
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center text-sm text-[#6E655D]">
                  Selecciona un pedido para ver el desglose, pagos y resumen de
                  WhatsApp.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <OrderFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editingOrder}
        onSaved={(ord) => setSelectedId(ord.id)}
      />
    </div>
  );
}
