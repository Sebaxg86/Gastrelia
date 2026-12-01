"use client";

import React, { useMemo, useState } from "react";
import { Plus, Camera, Trash2, X } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { StickyPageHeader } from "@/components/StickyPageHeader";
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
  const confirm = useConfirm();

  const [typeFilter, setTypeFilter] = useState<"all" | "income" | "expense">(
    "all"
  );
  const [modalOpen, setModalOpen] = useState(false);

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

  const ledger = useMemo(() => {
    if (!activeSeason) return [];

    type LedgerRow = {
      id: string;
      source: "order_payment" | "transaction";
      type: "income" | "expense";
      date: string;
      title: string;
      category: string;
      amount: number;
      method: string;
      receiptDataUrl?: string;
    };

    const rows: LedgerRow[] = [];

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
            title: `Pedido · ${cli?.name ?? "Cliente"}`,
            category: "Cobro pedido",
            amount: p.amount,
            method: p.method,
          });
        });
      });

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
          category: `${getTransactionCategoryLabel(t.category)}${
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
    <div className="space-y-4">
      <StickyPageHeader>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Finanzas
          </h1>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            Registrar movimiento
          </button>
        </div>
      </StickyPageHeader>

      {/* KPI Bar */}
      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500">Ingresos</p>
            <p className="text-xl font-semibold text-emerald-600 mt-1 tabular-nums">
              {formatMXN(summary.totalIncome)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500">Por cobrar</p>
            <p className="text-xl font-semibold text-indigo-600 mt-1 tabular-nums">
              {formatMXN(summary.pendingReceivable)}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-500">Egresos</p>
            <p className="text-xl font-semibold text-rose-600 mt-1 tabular-nums">
              {formatMXN(summary.totalExpenses)}
            </p>
          </div>
          <div className="bg-slate-900 text-white rounded-xl p-4">
            <p className="text-[11px] font-medium text-slate-400">
              Utilidad neta ({summary.marginPct ?? 0}%)
            </p>
            <p className="text-xl font-semibold mt-1 tabular-nums">
              {formatMXN(summary.netProfit)}
            </p>
          </div>
        </div>
      )}

      {/* Movimientos Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Movimientos · {activeSeason?.name}
          </h2>
          <div className="inline-flex p-0.5 rounded-lg bg-slate-200/70">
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
                className={`px-2.5 h-6 rounded-md text-[11px] font-medium transition ${
                  typeFilter === f.id
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Fecha</th>
                <th className="py-2.5 px-3 font-semibold">Concepto</th>
                <th className="py-2.5 px-3 font-semibold hidden sm:table-cell">
                  Categoría
                </th>
                <th className="py-2.5 px-3 font-semibold hidden md:table-cell">
                  Método
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">Monto</th>
                <th className="py-2.5 px-4 font-semibold text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledger.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                    {formatShortDate(row.date)}
                  </td>
                  <td className="py-3 px-3 font-medium text-slate-900">
                    {row.title}
                  </td>
                  <td className="py-3 px-3 text-slate-500 hidden sm:table-cell">
                    {row.category}
                  </td>
                  <td className="py-3 px-3 text-slate-500 capitalize hidden md:table-cell">
                    {row.method}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-semibold tabular-nums whitespace-nowrap ${
                      row.type === "income"
                        ? "text-emerald-600"
                        : "text-rose-600"
                    }`}
                  >
                    {row.type === "income" ? "+" : "-"}
                    {formatMXN(row.amount)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {row.source === "transaction" && (
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: "¿Eliminar movimiento?",
                            description: `Se eliminará este registro de ${formatMXN(row.amount)}.`,
                            confirmLabel: "Eliminar",
                          });
                          if (ok) deleteTransaction(row.id);
                        }}
                        className="cursor-pointer h-7 w-7 rounded text-slate-300 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {ledger.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Sin movimientos registrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Annual Comparison Table */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            Comparativa por temporada
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Temporada</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Ingresos
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Egresos
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Utilidad
                </th>
                <th className="py-2.5 px-4 font-semibold text-right">Margen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {seasons.map((s) => {
                const fin = getSeasonFinancialSummary(s.id);
                const isCurrent = s.id === activeSeason?.id;
                return (
                  <tr
                    key={s.id}
                    className={isCurrent ? "bg-indigo-50/50" : "hover:bg-slate-50"}
                  >
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {s.name}
                    </td>
                    <td className="py-3 px-3 text-right text-emerald-600 tabular-nums">
                      {formatMXN(fin.totalIncome)}
                    </td>
                    <td className="py-3 px-3 text-right text-rose-600 tabular-nums">
                      {formatMXN(fin.totalExpenses)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatMXN(fin.netProfit)}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-500 tabular-nums">
                      {fin.marginPct !== null ? `${fin.marginPct}%` : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Registrar movimiento
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleCreate}
              className="p-5 space-y-3.5 overflow-y-auto pb-safe"
            >
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setTxType("expense");
                    setCategory("insumos");
                  }}
                  className={`h-8 rounded-md text-xs font-medium ${
                    txType === "expense"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600"
                  }`}
                >
                  Egreso
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType("income");
                    setCategory("venta_extra");
                  }}
                  className={`h-8 rounded-md text-xs font-medium ${
                    txType === "income"
                      ? "bg-slate-900 text-white"
                      : "text-slate-600"
                  }`}
                >
                  Ingreso
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Monto (MXN)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Fecha
                  </label>
                  <input
                    type="date"
                    value={occurredAt}
                    onChange={(e) => setOccurredAt(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as TransactionCategory)
                    }
                    className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
                  >
                    {TRANSACTION_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Método
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) =>
                      setPaymentMethod(e.target.value as PaymentMethod)
                    }
                    className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
                  >
                    <option value="efectivo">Efectivo</option>
                    <option value="transferencia">Transferencia</option>
                    <option value="tarjeta">Tarjeta</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Concepto
                </label>
                <input
                  type="text"
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>

              <label className="flex items-center justify-center gap-2 h-10 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 cursor-pointer hover:bg-slate-50">
                <Camera className="h-4 w-4" />
                {receiptDataUrl ? "Cambiar foto ticket" : "Adjuntar foto ticket"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>

              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800"
              >
                Guardar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
