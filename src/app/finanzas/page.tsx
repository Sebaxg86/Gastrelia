"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  TrendingUp,
  Wallet,
  Receipt,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShoppingBag,
  ShoppingCart,
  Banknote,
  ArrowLeftRight,
  CreditCard,
  Search,
  X,
  Trash2,
  Edit3,
  Camera,
  ChevronRight,
  Calendar,
  Store,
  Sparkles,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { useFloatingFilter } from "@/lib/floating-filter";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import { TransactionFormModal } from "@/components/TransactionFormModal";
import {
  ORDER_STATUS_META,
  formatMXN,
  formatShortDate,
  getOrderPaymentStatus,
  getTransactionCategoryLabel,
  type Order,
  type PaymentMethod,
  type Transaction,
} from "@/types/gastrelia";

type FinTab = "summary" | "receivables" | "ledger";

interface LedgerRow {
  id: string;
  source: "order_payment" | "shopping_expense" | "transaction";
  orderId?: string;
  paymentId?: string;
  transaction?: Transaction;
  type: "income" | "expense";
  date: string;
  title: string;
  subtitle: string;
  amount: number;
  method: PaymentMethod;
  receiptDataUrl?: string;
}

const LEDGER_FILTER_OPTIONS = [
  { value: "all", label: "Todos los movimientos", dotClass: "bg-slate-400" },
  { value: "income", label: "Solo ingresos", dotClass: "bg-emerald-500" },
  { value: "expense", label: "Solo egresos", dotClass: "bg-rose-500" },
  { value: "shopping", label: "Compras de lista", dotClass: "bg-indigo-500" },
  { value: "orders", label: "Cobros de pedidos", dotClass: "bg-sky-500" },
  { value: "receipts", label: "Con foto de ticket", dotClass: "bg-amber-500" },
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

export default function FinanzasPage() {
  const {
    activeSeason,
    suppliers,
    orders,
    clients,
    transactions,
    shoppingItems,
    addOrderPayment,
    deleteOrderPayment,
    deleteTransaction,
    getSeasonFinancialSummary,
  } = useGastrelia();
  const confirm = useConfirm();
  const { setFilterConfig, setHideDock, setFabContext } = useFloatingFilter();

  const [tab, setTab] = useState<FinTab>("summary");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<string>("all");
  const [search, setSearch] = useState("");

  // Quick collect modal for a specific order in "Por cobrar"
  const [collectOrderId, setCollectOrderId] = useState<string | null>(null);
  const [renderedCollectOrder, setRenderedCollectOrder] =
    useState<Order | null>(null);
  const [collectClosing, setCollectClosing] = useState(false);
  const prevCollectIdRef = useRef<string | null>(null);
  const [collectAmount, setCollectAmount] = useState("");
  const [collectMethod, setCollectMethod] =
    useState<PaymentMethod>("transferencia");

  // Movement detail modal (including full receipt viewer)
  const [selectedLedgerId, setSelectedLedgerId] = useState<string | null>(null);
  const [renderedLedger, setRenderedLedger] = useState<LedgerRow | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevLedgerIdRef = useRef<string | null>(null);

  // Edit manual transaction modal
  const [editTxOpen, setEditTxOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);

  // Support deep-link ?tab=receivables or ?tab=ledger without opting out of static build
  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("tab");
    if (param === "receivables" || param === "ledger") {
      setTab(param);
    }
  }, []);

  // Tab-aware FAB context & floating Filter button
  useEffect(() => {
    setFabContext(
      tab === "receivables" ? "finanzas:receivables" : "finanzas:ledger"
    );
    if (tab === "ledger") {
      setFilterConfig({
        title: "Filtrar movimientos",
        value: ledgerFilter,
        options: LEDGER_FILTER_OPTIONS,
        onChange: setLedgerFilter,
      });
    } else {
      setFilterConfig(null);
    }
    return () => {
      setFilterConfig(null);
      setFabContext(null);
    };
  }, [tab, ledgerFilter, setFilterConfig, setFabContext]);

  // Hide floating dock whenever any modal is open
  useEffect(() => {
    setHideDock(
      renderedCollectOrder !== null || renderedLedger !== null || editTxOpen
    );
    return () => setHideDock(false);
  }, [renderedCollectOrder, renderedLedger, editTxOpen, setHideDock]);

  const summary = useMemo(() => {
    if (!activeSeason) return null;
    return getSeasonFinancialSummary(activeSeason.id);
  }, [activeSeason, getSeasonFinancialSummary]);

  // Receivables partitioned cleanly: Delivered Unpaid -> Active Unpaid -> Unconfirmed Quotes
  const receivables = useMemo(() => {
    if (!activeSeason) {
      return { deliveredUnpaid: [], activeUnpaid: [], unconfirmedQuotes: [] };
    }
    const seasonOrders = orders.filter(
      (o) => o.seasonId === activeSeason.id && o.status !== "cancelled"
    );

    const deliveredUnpaid: Order[] = [];
    const activeUnpaid: Order[] = [];
    const unconfirmedQuotes: Order[] = [];

    for (const o of seasonOrders) {
      const pay = getOrderPaymentStatus(o);
      if (o.status === "quoted" && pay.paid === 0) {
        unconfirmedQuotes.push(o);
      } else if (pay.balance > 0) {
        if (o.status === "delivered") deliveredUnpaid.push(o);
        else activeUnpaid.push(o);
      }
    }

    const byDate = (a: Order, b: Order) =>
      (a.deliveryDate ?? "9999").localeCompare(b.deliveryDate ?? "9999");

    deliveredUnpaid.sort(byDate);
    activeUnpaid.sort(byDate);
    unconfirmedQuotes.sort(byDate);

    return { deliveredUnpaid, activeUnpaid, unconfirmedQuotes };
  }, [orders, activeSeason]);

  const totalReceivableCount =
    receivables.deliveredUnpaid.length + receivables.activeUnpaid.length;

  // Linked shopping transaction IDs for distinct visual badge
  const shoppingTxIds = useMemo(() => {
    return new Set(
      shoppingItems.map((s) => s.transactionId).filter(Boolean) as string[]
    );
  }, [shoppingItems]);

  // Unified chronological ledger
  const allLedgerRows = useMemo<LedgerRow[]>(() => {
    if (!activeSeason) return [];
    const rows: LedgerRow[] = [];

    orders
      .filter((o) => o.seasonId === activeSeason.id && o.status !== "cancelled")
      .forEach((o) => {
        const cli = clients.find((c) => c.id === o.clientId);
        o.payments.forEach((p) => {
          rows.push({
            id: `op-${p.id}`,
            source: "order_payment",
            orderId: o.id,
            paymentId: p.id,
            type: "income",
            date: p.paidAt,
            title: cli?.name ?? "Cliente",
            subtitle: `Cobro de pedido${p.notes ? ` · ${p.notes}` : ""}`,
            amount: p.amount,
            method: p.method,
          });
        });
      });

    transactions
      .filter((t) => t.seasonId === activeSeason.id)
      .forEach((t) => {
        const sup = suppliers.find((s) => s.id === t.supplierId);
        const isFromShopping =
          shoppingTxIds.has(t.id) || t.description.startsWith("Compra: ");
        rows.push({
          id: t.id,
          source: isFromShopping ? "shopping_expense" : "transaction",
          transaction: t,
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

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [activeSeason, orders, clients, transactions, suppliers, shoppingTxIds]);

  const filteredLedger = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allLedgerRows.filter((row) => {
      if (ledgerFilter === "income" && row.type !== "income") return false;
      if (ledgerFilter === "expense" && row.type !== "expense") return false;
      if (ledgerFilter === "shopping" && row.source !== "shopping_expense")
        return false;
      if (ledgerFilter === "orders" && row.source !== "order_payment")
        return false;
      if (ledgerFilter === "receipts" && !row.receiptDataUrl) return false;
      if (!q) return true;
      return (
        row.title.toLowerCase().includes(q) ||
        row.subtitle.toLowerCase().includes(q) ||
        row.method.toLowerCase().includes(q)
      );
    });
  }, [allLedgerRows, ledgerFilter, search]);

  // Quick collect modal lifecycle
  const liveCollectOrder = useMemo(
    () =>
      collectOrderId
        ? orders.find((o) => o.id === collectOrderId) ?? null
        : null,
    [orders, collectOrderId]
  );

  useEffect(() => {
    if (liveCollectOrder) {
      if (liveCollectOrder.id !== prevCollectIdRef.current) {
        const pay = getOrderPaymentStatus(liveCollectOrder);
        setCollectAmount(pay.balance > 0 ? String(pay.balance) : "");
        setCollectMethod("transferencia");
      }
      prevCollectIdRef.current = liveCollectOrder.id;
      setRenderedCollectOrder(liveCollectOrder);
      setCollectClosing(false);
    } else if (prevCollectIdRef.current) {
      prevCollectIdRef.current = null;
      setCollectClosing(true);
    }
  }, [liveCollectOrder]);

  useEffect(() => {
    if (!collectClosing) return;
    const t = setTimeout(() => {
      setRenderedCollectOrder(null);
      setCollectClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [collectClosing]);

  // Movement detail modal lifecycle
  const liveLedgerRow = useMemo(
    () =>
      selectedLedgerId
        ? allLedgerRows.find((r) => r.id === selectedLedgerId) ?? null
        : null,
    [allLedgerRows, selectedLedgerId]
  );

  useEffect(() => {
    if (liveLedgerRow) {
      prevLedgerIdRef.current = liveLedgerRow.id;
      setRenderedLedger(liveLedgerRow);
      setDetailClosing(false);
    } else if (prevLedgerIdRef.current) {
      prevLedgerIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveLedgerRow]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedLedger(null);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  useEffect(() => {
    if (!renderedCollectOrder && !renderedLedger) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCollectOrderId(null);
        setSelectedLedgerId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedCollectOrder, renderedLedger]);

  const switchTab = (next: FinTab) => {
    if (next === tab) return;
    setTabAnimated(true);
    setTab(next);
  };

  const handleConfirmCollect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renderedCollectOrder) return;
    const amt = parseFloat(collectAmount);
    if (isNaN(amt) || amt <= 0) return;

    addOrderPayment(renderedCollectOrder.id, {
      amount: Number(amt.toFixed(2)),
      method: collectMethod,
      paidAt: new Date().toISOString().slice(0, 10),
      notes: "Cobrado desde Finanzas",
    });
    setCollectOrderId(null);
  };

  const activeLedgerFilterMeta =
    tab === "ledger" && ledgerFilter !== "all"
      ? LEDGER_FILTER_OPTIONS.find((o) => o.value === ledgerFilter) ?? null
      : null;

  const tabIndex = tab === "summary" ? 0 : tab === "receivables" ? 1 : 2;
  const isLoss = (summary?.netProfit ?? 0) < 0;
  const expenseRatioPct =
    summary && summary.totalIncome > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round((summary.totalExpenses / summary.totalIncome) * 100)
          )
        )
      : summary && summary.totalExpenses > 0
      ? 100
      : 0;

  // Render a clean Receivable Card row
  const renderReceivableRow = (ord: Order, urgent = false) => {
    const cli = clients.find((c) => c.id === ord.clientId);
    const pay = getOrderPaymentStatus(ord);
    const meta = ORDER_STATUS_META[ord.status];

    return (
      <div
        key={ord.id}
        className="px-4 sm:px-5 py-3.5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
      >
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
              {cli?.name ?? "Cliente"}
            </p>
            <span
              className={`inline-flex items-center text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.colorClass}`}
            >
              {meta.label}
            </span>
            {ord.deliveryDate && (
              <span className="text-xs text-slate-400 tabular-nums">
                {formatShortDate(ord.deliveryDate)}
              </span>
            )}
          </div>

          {/* Payment Progress Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 max-w-md">
            <div className="w-full sm:flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                style={{ width: `${pay.pct}%` }}
                className={`h-full rounded-full transition-all duration-300 ${
                  urgent ? "bg-amber-500" : "bg-emerald-500"
                }`}
              />
            </div>
            <span className="text-xs font-medium text-slate-500 tabular-nums shrink-0">
              Pagado {formatMXN(pay.paid)} / {formatMXN(ord.totalAmount)}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="sm:text-right">
            <p className="text-[11px] font-medium text-slate-400">
              Saldo pendiente
            </p>
            <p
              className={`text-base font-bold tabular-nums ${
                urgent ? "text-amber-700" : "text-rose-600"
              }`}
            >
              {formatMXN(pay.balance)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCollectOrderId(ord.id)}
            className={`cursor-pointer h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold active:scale-95 transition-all shrink-0 ${
              urgent
                ? "bg-amber-600 text-white hover:bg-amber-700 shadow-xs"
                : "bg-slate-900 text-white hover:bg-indigo-600 shadow-xs"
            }`}
          >
            Cobrar
          </button>
        </div>
      </div>
    );
  };

  // ================= QUICK COLLECT MODAL =================
  const collectModalPortal =
    renderedCollectOrder && typeof document !== "undefined"
      ? (() => {
          const cli = clients.find(
            (c) => c.id === renderedCollectOrder.clientId
          );
          const pay = getOrderPaymentStatus(renderedCollectOrder);
          const meta = ORDER_STATUS_META[renderedCollectOrder.status];

          return createPortal(
            <div
              onClick={() => setCollectOrderId(null)}
              className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
                collectClosing
                  ? "modal-backdrop-out pointer-events-none"
                  : "modal-backdrop-in pointer-events-auto"
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden ${
                  collectClosing ? "modal-card-out" : "modal-card-in"
                }`}
              >
                <div className="h-1.5 w-full bg-emerald-500" />
                <div className="sm:hidden flex justify-center pt-2 pb-0 bg-white">
                  <div className="h-1 w-10 rounded-full bg-slate-300/80" />
                </div>
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 truncate">
                      Cobrar a {cli?.name ?? "Cliente"}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Entrega: <strong>{meta.label}</strong> · Resta{" "}
                      <strong className="text-rose-600 tabular-nums">
                        {formatMXN(pay.balance)}
                      </strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCollectOrderId(null)}
                    aria-label="Cerrar"
                    className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center shrink-0 transition-all"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <form onSubmit={handleConfirmCollect}>
                  <div className="p-5 space-y-4">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Monto recibido (MXN)
                        </label>
                        <button
                          type="button"
                          onClick={() => setCollectAmount(String(pay.balance))}
                          className="cursor-pointer text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                        >
                          Liquidar ({formatMXN(pay.balance)})
                        </button>
                      </div>
                      <div className="relative">
                        <span className="text-sm font-semibold text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2">
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          autoFocus
                          value={collectAmount}
                          onChange={(e) => setCollectAmount(e.target.value)}
                          className="w-full h-11 rounded-xl border border-slate-200 bg-slate-50/80 pl-8 pr-3 text-base font-bold text-slate-900 tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                        Método de pago
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            "transferencia",
                            "efectivo",
                            "tarjeta",
                          ] as PaymentMethod[]
                        ).map((m) => {
                          const mMeta = PAYMENT_METHOD_META[m];
                          const Icon = mMeta.icon;
                          const active = collectMethod === m;
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setCollectMethod(m)}
                              className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                                active
                                  ? "bg-slate-900 text-white border-slate-900"
                                  : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                              {mMeta.short}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <p className="text-xs text-slate-400">
                      Este pago se suma a tus ingresos sin cambiar el estado de
                      entrega del pedido.
                    </p>
                  </div>

                  <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-end gap-2.5 pb-safe">
                    <button
                      type="button"
                      onClick={() => setCollectOrderId(null)}
                      className="cursor-pointer h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-100"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-emerald-600 active:scale-[0.97] transition-all"
                    >
                      Registrar cobro
                    </button>
                  </div>
                </form>
              </div>
            </div>,
            document.body
          );
        })()
      : null;

  // ================= MOVEMENT DETAIL & RECEIPT MODAL =================
  const ledgerDetailPortal =
    renderedLedger && typeof document !== "undefined"
      ? (() => {
          const mMeta =
            PAYMENT_METHOD_META[renderedLedger.method] ??
            PAYMENT_METHOD_META.efectivo;
          const MethodIcon = mMeta.icon;
          const linkedSup = renderedLedger.transaction?.supplierId
            ? suppliers.find(
                (s) => s.id === renderedLedger.transaction?.supplierId
              )
            : null;

          return createPortal(
            <div
              onClick={() => setSelectedLedgerId(null)}
              className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
                detailClosing
                  ? "modal-backdrop-out pointer-events-none"
                  : "modal-backdrop-in pointer-events-auto"
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full sm:max-w-lg max-h-[88dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                  detailClosing ? "modal-card-out" : "modal-card-in"
                }`}
              >
                <div
                  className={`h-1.5 w-full shrink-0 ${
                    renderedLedger.type === "income"
                      ? "bg-emerald-500"
                      : "bg-rose-500"
                  }`}
                />
                <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
                  <div className="h-1 w-10 rounded-full bg-slate-300/80" />
                </div>

                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 truncate">
                      {renderedLedger.title}
                    </h2>
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {renderedLedger.subtitle}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: "¿Eliminar este movimiento?",
                          description:
                            renderedLedger.source === "order_payment"
                              ? `Se eliminará este cobro de ${formatMXN(
                                  renderedLedger.amount
                                )} y el pedido volverá a reflejar ese saldo pendiente.`
                              : `Se eliminará este registro de ${formatMXN(
                                  renderedLedger.amount
                                )}.`,
                          confirmLabel: "Eliminar",
                        });
                        if (ok) {
                          if (
                            renderedLedger.source === "order_payment" &&
                            renderedLedger.orderId &&
                            renderedLedger.paymentId
                          ) {
                            deleteOrderPayment(
                              renderedLedger.orderId,
                              renderedLedger.paymentId
                            );
                          } else if (renderedLedger.transaction) {
                            deleteTransaction(renderedLedger.transaction.id);
                          }
                          setSelectedLedgerId(null);
                        }
                      }}
                      aria-label="Eliminar movimiento"
                      className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedLedgerId(null)}
                      aria-label="Cerrar"
                      className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-4">
                  {/* Amount Highlight */}
                  <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {renderedLedger.type === "income"
                          ? "Ingreso registrado"
                          : "Egreso registrado"}
                      </p>
                      <p
                        className={`text-2xl font-bold tabular-nums mt-0.5 ${
                          renderedLedger.type === "income"
                            ? "text-emerald-600"
                            : "text-rose-600"
                        }`}
                      >
                        {renderedLedger.type === "income" ? "+" : "-"}
                        {formatMXN(renderedLedger.amount)}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                      <MethodIcon className="h-3.5 w-3.5 text-slate-500" />
                      {mMeta.label}
                    </span>
                  </div>

                  {/* Metadata Rows */}
                  <div className="rounded-2xl border border-slate-200/85 bg-white divide-y divide-slate-100">
                    <div className="px-4 py-3 flex items-center justify-between text-sm">
                      <span className="text-slate-500 inline-flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-slate-400" />
                        Fecha
                      </span>
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatShortDate(renderedLedger.date)}
                      </span>
                    </div>
                    <div className="px-4 py-3 flex items-center justify-between text-sm">
                      <span className="text-slate-500 inline-flex items-center gap-2">
                        <Receipt className="h-4 w-4 text-slate-400" />
                        Origen
                      </span>
                      <span className="font-semibold text-slate-900">
                        {renderedLedger.source === "order_payment"
                          ? "Pago de pedido"
                          : renderedLedger.source === "shopping_expense"
                          ? "Lista de Compras"
                          : "Registro manual"}
                      </span>
                    </div>
                    {linkedSup && (
                      <div className="px-4 py-3 flex items-center justify-between text-sm">
                        <span className="text-slate-500 inline-flex items-center gap-2">
                          <Store className="h-4 w-4 text-slate-400" />
                          Proveedor
                        </span>
                        <span className="font-semibold text-slate-900">
                          {linkedSup.name}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Full Receipt Photo */}
                  {renderedLedger.receiptDataUrl && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Comprobante adjunto
                      </p>
                      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={renderedLedger.receiptDataUrl}
                          alt="Ticket"
                          className="w-full max-h-80 object-contain bg-slate-100"
                        />
                      </div>
                    </div>
                  )}
                </div>

                {renderedLedger.transaction && (
                  <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-end shrink-0 pb-safe">
                    <button
                      type="button"
                      onClick={() => {
                        const target = renderedLedger.transaction!;
                        setSelectedLedgerId(null);
                        setTimeout(() => {
                          setEditingTx(target);
                          setEditTxOpen(true);
                        }, 220);
                      }}
                      className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
                    >
                      <Edit3 className="h-4 w-4" />
                      Editar movimiento
                    </button>
                  </div>
                )}
              </div>
            </div>,
            document.body
          );
        })()
      : null;

  return (
    <div className="space-y-4 min-w-0">
      <StickyPageHeader>
        {/* Clean Header (No top + button — handled by contextual + FAB!) */}
        <div className="flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Finanzas
            </h1>
            {activeSeason && (
              <span className="hidden sm:inline-flex px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                {activeSeason.name}
              </span>
            )}
            {activeLedgerFilterMeta && (
              <button
                type="button"
                onClick={() => setLedgerFilter("all")}
                className="cursor-pointer inline-flex items-center gap-1.5 h-7 pl-2.5 pr-2 rounded-full bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 active:scale-95 transition-all"
              >
                <span
                  className={`h-2 w-2 rounded-full ${activeLedgerFilterMeta.dotClass}`}
                />
                {activeLedgerFilterMeta.label}
                <X className="h-3.5 w-3.5 text-slate-400" />
              </button>
            )}
          </div>
        </div>

        {/* Standardized 3-Tab Animated Segmented Switcher: Resumen | Por cobrar | Movimientos */}
        <div className="relative grid grid-cols-3 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            style={{ transform: `translateX(${tabIndex * 100}%)` }}
            className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out"
          />
          <button
            type="button"
            onClick={() => switchTab("summary")}
            className={`cursor-pointer relative z-10 h-10 px-1.5 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-200 ${
              tab === "summary"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <TrendingUp
              className={`hidden sm:block h-4 w-4 shrink-0 ${
                tab === "summary" ? "text-indigo-600" : "text-slate-400"
              }`}
            />
            <span>Resumen</span>
          </button>
          <button
            type="button"
            onClick={() => switchTab("receivables")}
            className={`cursor-pointer relative z-10 h-10 px-1.5 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors duration-200 ${
              tab === "receivables"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Clock
              className={`hidden sm:block h-4 w-4 shrink-0 ${
                tab === "receivables"
                  ? "text-amber-500"
                  : totalReceivableCount > 0
                  ? "text-amber-500/80"
                  : "text-slate-400"
              }`}
            />
            <span className="truncate">Por cobrar</span>
            {totalReceivableCount > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                  (summary?.deliveredUnpaidCount ?? 0) > 0
                    ? "bg-amber-100 text-amber-800"
                    : tab === "receivables"
                    ? "bg-indigo-50 text-indigo-700"
                    : "bg-slate-300/70 text-slate-700"
                }`}
              >
                {totalReceivableCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => switchTab("ledger")}
            className={`cursor-pointer relative z-10 h-10 px-1.5 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors duration-200 ${
              tab === "ledger"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Receipt
              className={`hidden sm:block h-4 w-4 shrink-0 ${
                tab === "ledger" ? "text-emerald-600" : "text-slate-400"
              }`}
            />
            <span className="truncate">Movimientos</span>
          </button>
        </div>
      </StickyPageHeader>

      {/* ================= TAB CONTENT ================= */}
      <div
        key={tab}
        className={`space-y-5 ${tabAnimated ? "animate-tab-enter" : ""}`}
      >
        {tab === "summary" && summary ? (
          /* ================= TAB 1: RESUMEN FINANCIERO ================= */
          <>
            {/* Executive Balance Hero Card */}
            <section className="rounded-2xl bg-slate-900 text-white p-5 sm:p-6 shadow-md space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Utilidad neta en caja
                    </p>
                    {summary.marginPct !== null && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                          isLoss
                            ? "bg-rose-500/20 text-rose-300"
                            : "bg-emerald-500/20 text-emerald-300"
                        }`}
                      >
                        {summary.marginPct}% margen
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-3xl sm:text-4xl font-bold tracking-tight tabular-nums mt-1 ${
                      isLoss ? "text-rose-300" : "text-white"
                    }`}
                  >
                    {isLoss ? "" : "+"}
                    {formatMXN(summary.netProfit)}
                  </p>
                </div>

                {summary.pendingReceivable > 0 && (
                  <div className="rounded-xl bg-white/8 border border-white/10 px-4 py-2.5 sm:text-right">
                    <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1">
                      <Sparkles className="h-3 w-3 text-indigo-300" />
                      Proyección al cobrar todo
                    </p>
                    <p className="text-lg font-bold text-indigo-200 tabular-nums mt-0.5">
                      {summary.projectedProfit < 0 ? "" : "+"}
                      {formatMXN(summary.projectedProfit)}
                    </p>
                  </div>
                )}
              </div>

              {/* Visual Cashflow Ratio Bar */}
              {(summary.totalIncome > 0 || summary.totalExpenses > 0) && (
                <div className="space-y-2">
                  <div
                    className={`h-2.5 w-full rounded-full overflow-hidden flex ${
                      isLoss ? "bg-rose-500" : "bg-emerald-400"
                    }`}
                  >
                    <div
                      style={{ width: `${expenseRatioPct}%` }}
                      className="h-full bg-slate-600 transition-all duration-500 ease-out"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs font-medium text-slate-400 tabular-nums">
                    <span>
                      Egresos {expenseRatioPct}% ({formatMXN(summary.totalExpenses)})
                    </span>
                    <span className="text-emerald-300">
                      Ingresos {formatMXN(summary.totalIncome)}
                    </span>
                  </div>
                </div>
              )}
            </section>

            {/* Alert Banner when Delivered Orders still owe money */}
            {summary.deliveredUnpaidCount > 0 && (
              <button
                type="button"
                onClick={() => switchTab("receivables")}
                className="cursor-pointer w-full rounded-2xl bg-amber-50 border border-amber-200/90 px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-amber-100/70 active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-amber-950">
                      {summary.deliveredUnpaidCount}{" "}
                      {summary.deliveredUnpaidCount === 1
                        ? "pedido entregado"
                        : "pedidos entregados"}{" "}
                      sin liquidar
                    </p>
                    <p className="text-xs text-amber-800 tabular-nums">
                      Tienes {formatMXN(summary.deliveredUnpaidAmount)} pendientes
                      de cobro en entregas ya hechas.
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-amber-600 shrink-0" />
              </button>
            )}

            {/* 3 Clean Financial Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-3.5">
              <button
                type="button"
                onClick={() => {
                  setLedgerFilter("income");
                  switchTab("ledger");
                }}
                className="cursor-pointer text-left rounded-2xl bg-white border border-slate-200/85 p-4 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 transition-all"
              >
                <p className="text-xs font-semibold text-slate-400">
                  Ingresos cobrados
                </p>
                <p className="text-lg sm:text-2xl font-bold text-emerald-600 tabular-nums mt-1 truncate">
                  {formatMXN(summary.totalIncome)}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1.5 tabular-nums truncate">
                  Pedidos {formatMXN(summary.orderPaymentsIncome)}
                  {summary.manualIncome > 0
                    ? ` · Extras ${formatMXN(summary.manualIncome)}`
                    : ""}
                </p>
              </button>

              <button
                type="button"
                onClick={() => switchTab("receivables")}
                className="cursor-pointer text-left rounded-2xl bg-white border border-slate-200/85 p-4 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 transition-all"
              >
                <p className="text-xs font-semibold text-slate-400">
                  Por cobrar ({totalReceivableCount})
                </p>
                <p className="text-lg sm:text-2xl font-bold text-indigo-600 tabular-nums mt-1 truncate">
                  {formatMXN(summary.pendingReceivable)}
                </p>
                <p className="text-[11px] sm:text-xs text-slate-500 mt-1.5 tabular-nums truncate">
                  De {formatMXN(summary.totalSoldOrders)}
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLedgerFilter("expense");
                  switchTab("ledger");
                }}
                className="col-span-2 sm:col-span-1 cursor-pointer text-left rounded-2xl bg-white border border-slate-200/85 p-4 sm:p-5 shadow-xs hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300 transition-all"
              >
                <p className="text-xs font-semibold text-slate-400">
                  Egresos totales
                </p>
                <p className="text-xl sm:text-2xl font-bold text-rose-600 tabular-nums mt-1">
                  {formatMXN(summary.totalExpenses)}
                </p>
                <p className="text-xs text-slate-500 mt-1.5">
                  Incluye compras tachadas y gastos
                </p>
              </button>
            </div>

            {/* 2-Column Visual Breakdown: Expenses by Category + Cashflow by Payment Method */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Expenses by Category */}
              <section className="rounded-2xl bg-white border border-slate-200/85 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-900">
                    Egresos por categoría
                  </h2>
                  <span className="text-xs font-semibold text-slate-400 tabular-nums">
                    {formatMXN(summary.totalExpenses)}
                  </span>
                </div>

                {summary.expensesByCategory.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">
                    Sin egresos registrados en esta temporada.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {summary.expensesByCategory.map((row) => {
                      const share =
                        summary.totalExpenses > 0
                          ? Math.round(
                              (row.amount / summary.totalExpenses) * 100
                            )
                          : 0;
                      return (
                        <div key={row.category} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs sm:text-sm">
                            <span className="font-semibold text-slate-700">
                              {getTransactionCategoryLabel(row.category)}
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums">
                              {formatMXN(row.amount)}{" "}
                              <span className="text-xs font-medium text-slate-400">
                                ({share}%)
                              </span>
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                            <div
                              style={{ width: `${Math.max(4, share)}%` }}
                              className="h-full rounded-full bg-slate-800 transition-all duration-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Income by Payment Method + Commercial Status Snapshot */}
              <section className="rounded-2xl bg-white border border-slate-200/85 p-5 shadow-xs space-y-4 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-slate-900">
                      Ingresos por método
                    </h2>
                    <span className="text-xs font-semibold text-slate-400 tabular-nums">
                      {formatMXN(summary.totalIncome)}
                    </span>
                  </div>

                  {summary.incomeByMethod.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-400">
                      Sin ingresos cobrados aún.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {summary.incomeByMethod.map((row) => {
                        const mMeta =
                          PAYMENT_METHOD_META[row.method] ??
                          PAYMENT_METHOD_META.efectivo;
                        const Icon = mMeta.icon;
                        const share =
                          summary.totalIncome > 0
                            ? Math.round(
                                (row.amount / summary.totalIncome) * 100
                              )
                            : 0;
                        return (
                          <div
                            key={row.method}
                            className="p-3 rounded-xl bg-slate-50/90 border border-slate-200/70 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="h-8 w-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center">
                                <Icon className="h-4 w-4" />
                              </div>
                              <div>
                                <p className="text-sm font-semibold text-slate-900">
                                  {mMeta.label}
                                </p>
                                <p className="text-[11px] text-slate-400 tabular-nums">
                                  {share}% del cobrado
                                </p>
                              </div>
                            </div>
                            <span className="text-sm font-bold text-emerald-600 tabular-nums">
                              {formatMXN(row.amount)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Delivery vs Payment Clarity Strip */}
                {(summary.paidUndeliveredCount > 0 ||
                  summary.quotedOrdersCount > 0) && (
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
                    {summary.paidUndeliveredCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-indigo-50 border border-indigo-200/70 text-indigo-800 text-xs font-semibold tabular-nums">
                        <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                        {summary.paidUndeliveredCount} liquidados por entregar (
                        {formatMXN(summary.paidUndeliveredAmount)})
                      </span>
                    )}
                    {summary.quotedOrdersCount > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums">
                        {summary.quotedOrdersCount} cotizados sin confirmar (
                        {formatMXN(summary.quotedAmount)})
                      </span>
                    )}
                  </div>
                )}
              </section>
            </div>
          </>
        ) : tab === "receivables" ? (
          /* ================= TAB 2: CUENTAS POR COBRAR ================= */
          totalReceivableCount === 0 &&
          receivables.unconfirmedQuotes.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
              <div className="h-12 w-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-slate-900">
                Todo liquidado
              </p>
              <p className="text-sm text-slate-400">
                No tienes pedidos con saldo pendiente en esta temporada.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Group 1: Delivered & STILL Unpaid (Highest Priority!) */}
              {receivables.deliveredUnpaid.length > 0 && (
                <section className="rounded-2xl bg-white border border-amber-200/90 overflow-hidden shadow-xs">
                  <div className="px-5 py-3.5 bg-amber-50/90 border-b border-amber-200/80 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-amber-600" />
                      <h2 className="text-sm font-bold text-amber-950">
                        Entregados sin liquidar (
                        {receivables.deliveredUnpaid.length})
                      </h2>
                    </div>
                    <span className="text-sm font-bold text-amber-800 tabular-nums">
                      {formatMXN(summary?.deliveredUnpaidAmount ?? 0)}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {receivables.deliveredUnpaid.map((ord) =>
                      renderReceivableRow(ord, true)
                    )}
                  </div>
                </section>
              )}

              {/* Group 2: In-progress Confirmed Orders with Pending Balance */}
              {receivables.activeUnpaid.length > 0 && (
                <section className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
                  <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900">
                      Pedidos en curso con saldo (
                      {receivables.activeUnpaid.length})
                    </h2>
                    <span className="text-sm font-bold text-slate-700 tabular-nums">
                      {formatMXN(
                        Math.max(
                          0,
                          (summary?.pendingReceivable ?? 0) -
                            (summary?.deliveredUnpaidAmount ?? 0)
                        )
                      )}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {receivables.activeUnpaid.map((ord) =>
                      renderReceivableRow(ord, false)
                    )}
                  </div>
                </section>
              )}

              {/* Group 3: Unconfirmed Pure Quotes (Clearly separated so they never inflate real receivables!) */}
              {receivables.unconfirmedQuotes.length > 0 && (
                <section className="rounded-2xl bg-white/80 border border-dashed border-slate-300 overflow-hidden">
                  <div className="px-5 py-3 bg-slate-50/70 border-b border-slate-200/70 flex items-center justify-between gap-2">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Cotizados sin confirmar (
                      {receivables.unconfirmedQuotes.length})
                    </h2>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {formatMXN(summary?.quotedAmount ?? 0)} potenciales
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {receivables.unconfirmedQuotes.map((ord) => {
                      const cli = clients.find((c) => c.id === ord.clientId);
                      return (
                        <div
                          key={ord.id}
                          className="px-5 py-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-slate-700 truncate">
                              {cli?.name ?? "Cliente"}
                            </p>
                            <p className="text-xs text-slate-400">
                              Aún sin confirmar ni anticipo
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="text-sm font-bold text-slate-600 tabular-nums">
                              {formatMXN(ord.totalAmount)}
                            </span>
                            <button
                              type="button"
                              onClick={() => setCollectOrderId(ord.id)}
                              className="cursor-pointer h-8 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-900 hover:text-white hover:border-slate-900 active:scale-95 transition-all"
                            >
                              Anticipo
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )
        ) : (
          /* ================= TAB 3: MOVIMIENTOS (UNIFIED LEDGER) ================= */
          <div className="space-y-4">
            {/* Search bar */}
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar movimiento, cliente o proveedor..."
                className="w-full h-10 pl-10 pr-9 rounded-xl bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpiar búsqueda"
                  className="cursor-pointer h-6 w-6 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {filteredLedger.length === 0 ? (
              <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
                <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <Receipt className="h-6 w-6" />
                </div>
                <p className="text-base font-semibold text-slate-900">
                  Sin movimientos
                </p>
                <p className="text-sm text-slate-400">
                  Usa el botón <strong>+</strong> abajo para registrar un gasto,
                  ingreso o cobro de pedido.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs divide-y divide-slate-100">
                {filteredLedger.map((row) => {
                  const mMeta =
                    PAYMENT_METHOD_META[row.method] ??
                    PAYMENT_METHOD_META.efectivo;
                  return (
                    <div
                      key={row.id}
                      onClick={() => setSelectedLedgerId(row.id)}
                      className="cursor-pointer px-4 sm:px-5 py-3.5 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-3 hover:bg-slate-50/90 active:bg-indigo-50/35 transition-colors"
                    >
                      <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                        <div
                          className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                            row.source === "order_payment"
                              ? "bg-emerald-50 border-emerald-200/80 text-emerald-600"
                              : row.source === "shopping_expense"
                              ? "bg-indigo-50 border-indigo-200/80 text-indigo-600"
                              : row.type === "income"
                              ? "bg-emerald-50 border-emerald-200/80 text-emerald-600"
                              : "bg-rose-50 border-rose-200/80 text-rose-600"
                          }`}
                        >
                          {row.source === "order_payment" ? (
                            <ShoppingBag className="h-4 w-4" />
                          ) : row.source === "shopping_expense" ? (
                            <ShoppingCart className="h-4 w-4" />
                          ) : (
                            <Wallet className="h-4 w-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm sm:text-[15px] font-semibold text-slate-900 truncate">
                              {row.title}
                            </p>
                            {row.receiptDataUrl && (
                              <Camera className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-slate-400 truncate mt-0.5">
                            {formatShortDate(row.date)} · {row.subtitle} ·{" "}
                            {mMeta.short}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-sm sm:text-base font-bold tabular-nums ${
                            row.type === "income"
                              ? "text-emerald-600"
                              : "text-rose-600"
                          }`}
                        >
                          {row.type === "income" ? "+" : "-"}
                          {formatMXN(row.amount)}
                        </span>
                        <ChevronRight className="h-4 w-4 text-slate-300 hidden sm:block" />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {collectModalPortal}
      {ledgerDetailPortal}

      <TransactionFormModal
        isOpen={editTxOpen}
        onClose={() => setEditTxOpen(false)}
        editing={editingTx}
      />
    </div>
  );
}
