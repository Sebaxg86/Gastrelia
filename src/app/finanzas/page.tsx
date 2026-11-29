"use client";

import React, { useMemo, useState } from "react";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  Plus,
  Camera,
  Trash2,
  X,
  BarChart3,
  Receipt,
  Calendar,
  Store,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  TRANSACTION_CATEGORIES,
  formatMXN,
  formatShortDate,
  getTransactionCategoryLabel,
  type PaymentMethod,
  type TransactionCategory,
  type TransactionType,
} from "@/types/gastrelia";

export default function FinanzasPage() {
  const {
    seasons,
    activeSeason,
    suppliers,
    orders,
    clients,
    transactions,
    addTransaction,
    deleteTransaction,
    getSeasonFinancialSummary,
  } = useGastrelia();

  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">(
    "all"
  );
  const [modalOpen, setModalOpen] = useState(false);

  // New transaction form
  const [txType, setTxType] = useState<TransactionType>("expense");
  const [category, setCategory] = useState<TransactionCategory>("insumos");
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("efectivo");
  const [occurredAt, setOccurredAt] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [supplierId, setSupplierId] = useState("");
  const [description, setDescription] = useState("");
  const [receiptDataUrl, setReceiptDataUrl] = useState<string | undefined>(
    undefined
  );

  const summary = useMemo(() => {
    if (!activeSeason) return null;
    return getSeasonFinancialSummary(activeSeason.id);
  }, [activeSeason, getSeasonFinancialSummary]);

  // Unified ledger: order payments (auto-income) + manual transactions
  const ledger = useMemo(() => {
    if (!activeSeason) return [];

    type LedgerRow = {
      id: string;
      source: "order_payment" | "transaction";
      type: "income" | "expense";
      date: string;
      title: string;
      subtitle: string;
      amount: number;
      method: string;
      receiptDataUrl?: string;
    };

    const rows: LedgerRow[] = [];

    // 1. Order payments in active season
    orders
      .filter((o) => o.seasonId === activeSeason.id && o.status !== "cancelled")
      .forEach((o) => {
        const cli = clients.find((c) => c.id === o.clientId);
        o.payments.forEach((p) => {
          rows.push({
            id: `op-${p.id}`,
            source: "order_payment",
            type: "income",
            date: p.paidAt,
            title: `Pago de pedido · ${cli?.name ?? "Cliente"}`,
            subtitle: p.notes || "Anticipo / Liquidación de pedido",
            amount: p.amount,
            method: p.method,
          });
        });
      });

    // 2. Manual transactions in active season
    transactions
      .filter((t) => t.seasonId === activeSeason.id)
      .forEach((t) => {
        const sup = suppliers.find((s) => s.id === t.supplierId);
        rows.push({
          id: t.id,
          source: "transaction",
          type: t.type,
          date: t.occurredAt,
          title: t.description || getTransactionCategoryLabel(t.category),
          subtitle: `${getTransactionCategoryLabel(t.category)}${
            sup ? ` · ${sup.name}` : ""
          }`,
          amount: t.amount,
          method: t.paymentMethod,
          receiptDataUrl: t.receiptDataUrl,
        });
      });

    return rows
      .filter((r) => typeFilter === "all" || r.type === typeFilter)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [activeSeason, orders, clients, transactions, suppliers, typeFilter]);

  const maxCatExpense = useMemo(() => {
    if (!summary?.expensesByCategory.length) return 1;
    return Math.max(...summary.expensesByCategory.map((e) => e.amount), 1);
  }, [summary]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setReceiptDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeason) return;
    const num = parseFloat(amount);
    if (isNaN(num) || num <= 0) return;

    addTransaction({
      seasonId: activeSeason.id,
      type: txType,
      category,
      amount: num,
      paymentMethod,
      occurredAt,
      supplierId: supplierId || undefined,
      description: description.trim(),
      receiptDataUrl,
    });
    setAmount("");
    setDescription("");
    setSupplierId("");
    setReceiptDataUrl(undefined);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Contabilidad y Rentabilidad
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Ingresos automáticos de pedidos, registro de egresos con tickets y
            comparativa de utilidades por temporada (
            <strong>{activeSeason?.name}</strong>).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] transition shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Registrar gasto / ingreso
        </button>
      </div>

      {/* KPI Strip */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
                Ingresos cobrados
              </p>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-emerald-700 mt-2 tabular-nums">
              {formatMXN(summary.totalIncome)}
            </p>
            <p className="text-[11px] text-[#8A8077] mt-0.5">
              Por cobrar: {formatMXN(summary.pendingReceivable)}
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
                Egresos totales
              </p>
              <TrendingDown className="h-4 w-4 text-[#B85D3B]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#B85D3B] mt-2 tabular-nums">
              {formatMXN(summary.totalExpenses)}
            </p>
            <p className="text-[11px] text-[#8A8077] mt-0.5">
              {summary.expensesByCategory.length} categorías de gasto
            </p>
          </div>

          <div className="rounded-3xl bg-[#1E3A2F] text-white p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#C8D5CE]">
                Utilidad neta
              </p>
              <Wallet className="h-4 w-4 text-[#D4A373]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold mt-2 tabular-nums">
              {formatMXN(summary.netProfit)}
            </p>
            <p className="text-[11px] text-[#D4A373] mt-0.5">
              {summary.marginPct !== null
                ? `Margen real ${summary.marginPct}%`
                : "Sin ingresos aún"}
            </p>
          </div>

          <div className="rounded-3xl bg-white border border-[#E7DDD0] p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
                Total vendido (pedidos)
              </p>
              <BarChart3 className="h-4 w-4 text-[#1E3A2F]" />
            </div>
            <p className="text-xl sm:text-2xl font-bold text-[#231F1D] mt-2 tabular-nums">
              {formatMXN(summary.totalSoldOrders)}
            </p>
            <p className="text-[11px] text-[#8A8077] mt-0.5">
              {summary.ordersCount} pedidos activos
            </p>
          </div>
        </div>
      )}

      {/* 2-Column Analytics: Expenses by Category + Year-over-Year Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Expenses by Category */}
        <section className="lg:col-span-5 rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs">
          <h2 className="font-display text-lg font-semibold text-[#231F1D] mb-4">
            Egresos por categoría
          </h2>
          {!summary || summary.expensesByCategory.length === 0 ? (
            <p className="text-xs text-[#6E655D] py-6 text-center">
              Aún no hay egresos registrados en esta temporada.
            </p>
          ) : (
            <div className="space-y-3.5">
              {summary.expensesByCategory.map((item) => {
                const widthPct = Math.max(
                  10,
                  Math.round((item.amount / maxCatExpense) * 100)
                );
                return (
                  <div key={item.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#231F1D]">
                        {getTransactionCategoryLabel(item.category)}
                      </span>
                      <span className="font-bold text-[#B85D3B] tabular-nums">
                        {formatMXN(item.amount)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[#F4EDE3] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#B85D3B] to-[#D4A373]"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Year-over-Year Comparison */}
        <section className="lg:col-span-7 rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs overflow-x-auto">
          <h2 className="font-display text-lg font-semibold text-[#231F1D] mb-4">
            Comparativa anual de temporadas
          </h2>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#E7DDD0] text-[11px] uppercase tracking-wider text-[#6E655D]">
                <th className="pb-2.5 font-semibold">Temporada</th>
                <th className="pb-2.5 font-semibold text-right">Ingresos</th>
                <th className="pb-2.5 font-semibold text-right">Egresos</th>
                <th className="pb-2.5 font-semibold text-right">Utilidad</th>
                <th className="pb-2.5 font-semibold text-right">Margen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7DDD0]/60">
              {seasons.map((s) => {
                const fin = getSeasonFinancialSummary(s.id);
                const isCurrent = s.id === activeSeason?.id;
                return (
                  <tr
                    key={s.id}
                    className={isCurrent ? "bg-[#FAF6F0]/80 font-semibold" : ""}
                  >
                    <td className="py-3 pr-2 text-[#231F1D]">
                      {s.name}
                      {isCurrent && (
                        <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-[#1E3A2F] text-white">
                          Actual
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-right text-emerald-700 tabular-nums">
                      {formatMXN(fin.totalIncome)}
                    </td>
                    <td className="py-3 px-2 text-right text-[#B85D3B] tabular-nums">
                      {formatMXN(fin.totalExpenses)}
                    </td>
                    <td className="py-3 px-2 text-right text-[#1E3A2F] font-bold tabular-nums">
                      {formatMXN(fin.netProfit)}
                    </td>
                    <td className="py-3 pl-2 text-right text-[#6E655D] tabular-nums">
                      {fin.marginPct !== null ? `${fin.marginPct}%` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      {/* Ledger */}
      <section className="rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display text-xl font-semibold text-[#231F1D] flex items-center gap-2">
            <Receipt className="h-5 w-5 text-[#1E3A2F]" />
            Movimientos de {activeSeason?.name}
          </h2>
          <div className="inline-flex p-1 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0]">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "income", label: "Ingresos" },
                { id: "expense", label: "Egresos" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  typeFilter === f.id
                    ? "bg-[#1E3A2F] text-white"
                    : "text-[#6E655D]"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {ledger.length === 0 ? (
          <p className="text-sm text-[#6E655D] py-8 text-center">
            No hay movimientos registrados todavía en esta vista.
          </p>
        ) : (
          <div className="space-y-2.5">
            {ledger.map((row) => (
              <div
                key={row.id}
                className="p-4 rounded-2xl bg-[#FAF6F0]/75 border border-[#E7DDD0]/80 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                        row.type === "income"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-[#B85D3B]/12 text-[#B85D3B]"
                      }`}
                    >
                      {row.type === "income" ? "Ingreso" : "Egreso"}
                    </span>
                    <p className="font-semibold text-sm text-[#231F1D]">
                      {row.title}
                    </p>
                  </div>
                  <p className="text-xs text-[#6E655D] flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      {formatShortDate(row.date)}
                    </span>
                    <span>{row.subtitle}</span>
                    <span className="capitalize">· {row.method}</span>
                  </p>
                  {row.receiptDataUrl && (
                    <div className="pt-2">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={row.receiptDataUrl}
                        alt="Ticket"
                        className="h-24 rounded-xl border border-[#E7DDD0] object-cover"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-bold text-base tabular-nums ${
                      row.type === "income"
                        ? "text-emerald-700"
                        : "text-[#B85D3B]"
                    }`}
                  >
                    {row.type === "income" ? "+" : "-"}
                    {formatMXN(row.amount)}
                  </span>
                  {row.source === "transaction" && (
                    <button
                      type="button"
                      onClick={() => deleteTransaction(row.id)}
                      className="h-8 w-8 rounded-lg text-[#8A8077] hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                      aria-label="Eliminar movimiento"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* New Transaction Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                Registrar movimiento
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleCreate}
              className="p-5 space-y-4 overflow-y-auto pb-safe"
            >
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#F4EDE3]">
                <button
                  type="button"
                  onClick={() => {
                    setTxType("expense");
                    setCategory("insumos");
                  }}
                  className={`min-h-[42px] rounded-lg text-sm font-semibold transition ${
                    txType === "expense"
                      ? "bg-[#B85D3B] text-white"
                      : "text-[#6E655D]"
                  }`}
                >
                  Egreso / Gasto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType("income");
                    setCategory("venta_extra");
                  }}
                  className={`min-h-[42px] rounded-lg text-sm font-semibold transition ${
                    txType === "income"
                      ? "bg-[#1E3A2F] text-white"
                      : "text-[#6E655D]"
                  }`}
                >
                  Ingreso manual
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Monto (MXN)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="Ej. 650.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={occurredAt}
                    onChange={(e) => setOccurredAt(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as TransactionCategory)
                    }
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  >
                    {TRANSACTION_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Método de pago
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="tarjeta">Tarjeta</option>
                  </select>
                </div>
              </div>

              {txType === "expense" && (
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1 flex items-center gap-1">
                    <Store className="h-3.5 w-3.5" />
                    Proveedor (opcional)
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  >
                    <option value="">Sin proveedor específico</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                  Concepto / Descripción
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Compra de charolas y papel aluminio"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6E655D] mb-1.5">
                  Foto del ticket o comprobante (opcional)
                </label>
                <label className="flex items-center justify-center gap-2 min-h-[46px] rounded-xl border border-dashed border-[#C6924A] bg-white text-sm font-medium text-[#1E3A2F] cursor-pointer hover:bg-[#FAF6F0]">
                  <Camera className="h-4 w-4 text-[#B85D3B]" />
                  <span>
                    {receiptDataUrl ? "Cambiar foto" : "Tomar o subir foto"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {receiptDataUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={receiptDataUrl}
                    alt="Ticket"
                    className="mt-2 h-28 w-full object-cover rounded-xl border border-[#E7DDD0]"
                  />
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                Guardar movimiento
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
