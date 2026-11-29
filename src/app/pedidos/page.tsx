"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  MessageCircle,
  Copy,
  Check,
  Edit3,
  Trash2,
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
    try {
      await navigator.clipboard.writeText(getSummaryText(order));
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Pedidos y Clientes
          </h1>
          <div className="inline-flex p-0.5 rounded-lg bg-slate-100 border border-slate-200">
            <button
              type="button"
              onClick={() => setTab("orders")}
              className={`px-3 h-7 rounded-md text-xs font-medium transition ${
                tab === "orders"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Pedidos ({seasonTotals.count})
            </button>
            <button
              type="button"
              onClick={() => setTab("clients")}
              className={`px-3 h-7 rounded-md text-xs font-medium transition ${
                tab === "clients"
                  ? "bg-white text-slate-900 shadow-2xs"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Clientes ({clients.length})
            </button>
          </div>
        </div>

        {tab === "orders" && (
          <div className="flex items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
            >
              <option value="all">Todos los estados</option>
              {(Object.keys(ORDER_STATUS_META) as OrderStatus[]).map((st) => (
                <option key={st} value={st}>
                  {ORDER_STATUS_META[st].label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setEditingOrder(null);
                setModalOpen(true);
              }}
              className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Nuevo pedido
            </button>
          </div>
        )}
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

      {tab === "clients" ? (
        <ClientsTab />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Orders Table */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Cliente</th>
                    <th className="py-2.5 px-3 font-semibold">Entrega</th>
                    <th className="py-2.5 px-3 font-semibold">Estado</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Total
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      Saldo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {seasonOrders.map((ord) => {
                    const cli = clients.find((c) => c.id === ord.clientId);
                    const paid = getOrderPaidAmount(ord);
                    const balance = Math.max(0, ord.totalAmount - paid);
                    const isSelected = selectedOrder?.id === ord.id;
                    const meta = ORDER_STATUS_META[ord.status];

                    return (
                      <tr
                        key={ord.id}
                        onClick={() => setSelectedId(ord.id)}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-indigo-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-3 px-4 font-medium text-slate-900">
                          {cli?.name ?? "Cliente"}
                        </td>
                        <td className="py-3 px-3 text-slate-600 whitespace-nowrap">
                          {ord.deliveryDate
                            ? formatShortDate(ord.deliveryDate)
                            : "—"}
                          {ord.deliveryTime ? ` · ${ord.deliveryTime}` : ""}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded border ${meta.colorClass}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                          {formatMXN(ord.totalAmount)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-semibold tabular-nums ${
                            balance === 0
                              ? "text-emerald-600"
                              : "text-rose-600"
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
                        colSpan={5}
                        className="py-10 text-center text-slate-400"
                      >
                        Sin pedidos en esta temporada.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Order Inspector */}
          <div className="xl:col-span-5">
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
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="p-4 border-b border-slate-200 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h2 className="text-base font-semibold text-slate-900">
                            {cli?.name ?? "Cliente"}
                          </h2>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {selectedOrder.deliveryDate
                              ? formatShortDate(selectedOrder.deliveryDate)
                              : "Sin fecha"}
                            {selectedOrder.deliveryTime
                              ? ` · ${selectedOrder.deliveryTime}`
                              : ""}{" "}
                            ·{" "}
                            {selectedOrder.deliveryType === "delivery"
                              ? selectedOrder.deliveryAddress || "Domicilio"
                              : "Recoge en casa"}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingOrder(selectedOrder);
                              setModalOpen(true);
                            }}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1"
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
                            className="h-8 w-8 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Status Selector */}
                      <div className="flex flex-wrap gap-1">
                        {STATUS_FLOW.map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              updateOrder(selectedOrder.id, { status: st })
                            }
                            className={`h-7 px-2.5 rounded-md text-[11px] font-medium border transition ${
                              selectedOrder.status === st
                                ? "bg-slate-900 text-white border-slate-900"
                                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            {ORDER_STATUS_META[st].label}
                          </button>
                        ))}
                      </div>

                      {/* WhatsApp + Copy */}
                      <div className="flex gap-2">
                        {cli?.phone && (
                          <a
                            href={buildWhatsAppUrl(
                              cli.whatsapp || cli.phone,
                              summaryText
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 h-9 rounded-lg bg-emerald-600 text-white text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WhatsApp
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopySummary(selectedOrder)}
                          className="flex-1 h-9 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 hover:bg-slate-50"
                        >
                          {copiedId === selectedOrder.id ? (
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
                          <th className="py-2 px-4 font-semibold">Concepto</th>
                          <th className="py-2 px-3 font-semibold text-right">
                            Cant.
                          </th>
                          <th className="py-2 px-4 font-semibold text-right">
                            Subtotal
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedOrder.items.map((it) => (
                          <tr key={it.id}>
                            <td className="py-2.5 px-4 font-medium text-slate-800">
                              {getItemLabel(it)}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums">
                              {it.quantity}
                            </td>
                            <td className="py-2.5 px-4 text-right font-semibold text-slate-900 tabular-nums">
                              {formatMXN(it.quantity * it.unitPrice)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    {/* Payments */}
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-700">
                          Pagos ({formatMXN(paid)})
                        </span>
                        <span
                          className={`font-semibold ${
                            balance === 0
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {balance === 0
                            ? "Liquidado"
                            : `Resta ${formatMXN(balance)}`}
                        </span>
                      </div>

                      {selectedOrder.payments.map((p) => (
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
                              deleteOrderPayment(selectedOrder.id, p.id)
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
                            className="col-span-4 h-9 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800"
                          >
                            Abonar
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
                Selecciona un pedido.
              </div>
            )}
          </div>
        </div>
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
