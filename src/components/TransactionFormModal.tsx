"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Wallet,
  Minus,
  Plus,
  Calendar,
  Store,
  Banknote,
  ArrowLeftRight,
  CreditCard,
  Camera,
  Trash2,
  CheckCircle2,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  TRANSACTION_CATEGORIES,
  formatMXN,
  type PaymentMethod,
  type Transaction,
  type TransactionCategory,
  type TransactionType,
} from "@/types/gastrelia";

interface TransactionFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Transaction | null;
  defaultType?: TransactionType;
  onSaved?: (tx: Transaction) => void;
}

const PAYMENT_METHODS: {
  value: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "efectivo", label: "Efectivo", icon: Banknote },
  { value: "transferencia", label: "Transf.", icon: ArrowLeftRight },
  { value: "tarjeta", label: "Tarjeta", icon: CreditCard },
];

export function TransactionFormModal({
  isOpen,
  onClose,
  editing,
  defaultType = "expense",
  onSaved,
}: TransactionFormModalProps) {
  const { activeSeason, suppliers, addTransaction, updateTransaction } =
    useGastrelia();

  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [txType, setTxType] = useState<TransactionType>(defaultType);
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

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setTxType(editing.type);
        setCategory(editing.category);
        setAmount(String(editing.amount));
        setPaymentMethod(editing.paymentMethod);
        setOccurredAt(editing.occurredAt);
        setSupplierId(editing.supplierId ?? "");
        setDescription(editing.description);
        setReceiptDataUrl(editing.receiptDataUrl);
      } else {
        setTxType(defaultType);
        setCategory(defaultType === "income" ? "venta_extra" : "insumos");
        setAmount("");
        setPaymentMethod("efectivo");
        setOccurredAt(new Date().toISOString().slice(0, 10));
        setSupplierId("");
        setDescription("");
        setReceiptDataUrl(undefined);
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPhase("closing");
    }
  }, [isOpen, editing, defaultType]);

  useEffect(() => {
    if (phase !== "closing") return;
    const t = setTimeout(() => setPhase("closed"), 250);
    return () => clearTimeout(t);
  }, [phase]);

  useEffect(() => {
    if (phase !== "open") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onClose]);

  if (phase === "closed" || typeof document === "undefined") return null;

  const isClosing = phase === "closing";
  const parsedAmount = parseFloat(amount) || 0;

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setReceiptDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeason || parsedAmount <= 0) return;

    const payload = {
      seasonId: editing?.seasonId ?? activeSeason.id,
      type: txType,
      category,
      amount: Number(parsedAmount.toFixed(2)),
      paymentMethod,
      occurredAt,
      supplierId: supplierId || undefined,
      description: description.trim(),
      receiptDataUrl,
    };

    if (editing) {
      updateTransaction(editing.id, payload);
      setSavedToast("Movimiento actualizado");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 600);
    } else {
      const created = addTransaction(payload);
      setSavedToast(
        txType === "expense" ? "Egreso registrado" : "Ingreso registrado"
      );
      setTimeout(() => {
        onSaved?.(created);
        onClose();
      }, 600);
    }
  };

  const inputClass =
    "w-full h-10 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5";

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-lg max-h-[89dvh] sm:max-h-[86dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${
            txType === "expense" ? "bg-rose-500" : "bg-emerald-500"
          }`}
        />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-300 ${
                txType === "expense"
                  ? "bg-rose-50 border-rose-200/80 text-rose-600"
                  : "bg-emerald-50 border-emerald-200/80 text-emerald-600"
              }`}
            >
              <Wallet className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {editing ? "Editar movimiento" : "Nuevo movimiento"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {activeSeason?.name ?? "Temporada activa"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 transition-all"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {savedToast ? (
          <div className="flex-1 py-16 flex flex-col items-center justify-center gap-2.5 animate-tab-enter">
            <div className="h-14 w-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold text-slate-900">{savedToast}</p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* Card 1: Type, Amount, Date */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTxType("expense");
                      if (category === "venta_extra") setCategory("insumos");
                    }}
                    className={`cursor-pointer h-10 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all ${
                      txType === "expense"
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Minus className="h-4 w-4" />
                    Egreso
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxType("income");
                      setCategory("venta_extra");
                    }}
                    className={`cursor-pointer h-10 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all ${
                      txType === "income"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Plus className="h-4 w-4" />
                    Ingreso extra
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Monto (MXN)</label>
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
                        placeholder="0.00"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className={`${inputClass} pl-8 font-bold tabular-nums`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Fecha</label>
                    <div className="relative">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        value={occurredAt}
                        onChange={(e) => setOccurredAt(e.target.value)}
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Concepto</label>
                  <input
                    type="text"
                    required
                    placeholder={
                      txType === "expense"
                        ? "Ej. Tanque de gas, charolas, ayudante..."
                        : "Ej. Venta de porciones extra, propina..."
                    }
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* Card 2: Category, Supplier & Payment Method */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as TransactionCategory)
                      }
                      className={`${inputClass} cursor-pointer`}
                    >
                      {TRANSACTION_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Proveedor (opcional)</label>
                    <div className="relative">
                      <Store className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={supplierId}
                        onChange={(e) => setSupplierId(e.target.value)}
                        className={`${inputClass} pl-9 cursor-pointer`}
                      >
                        <option value="">Sin proveedor</option>
                        {suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Método de pago</label>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_METHODS.map((m) => {
                      const Icon = m.icon;
                      const active = paymentMethod === m.value;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setPaymentMethod(m.value)}
                          className={`cursor-pointer h-9 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                            active
                              ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Card 3: Receipt Photo */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                {receiptDataUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={receiptDataUrl}
                      alt="Comprobante"
                      className="w-full max-h-48 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setReceiptDataUrl(undefined)}
                      aria-label="Quitar comprobante"
                      className="cursor-pointer absolute top-2 right-2 h-8 w-8 rounded-full bg-slate-900/75 text-white hover:bg-rose-600 flex items-center justify-center backdrop-blur-xs active:scale-90 transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <label className="flex items-center justify-center gap-2 h-11 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-xs sm:text-sm font-semibold text-slate-600 cursor-pointer hover:bg-indigo-50/40 hover:border-indigo-300 hover:text-indigo-700 transition-all">
                  <Camera className="h-4 w-4" />
                  {receiptDataUrl
                    ? "Cambiar foto de ticket"
                    : "Adjuntar ticket / comprobante (opcional)"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {txType === "expense" ? "Egreso" : "Ingreso"}
                </p>
                <p
                  className={`text-lg font-bold tabular-nums leading-tight ${
                    txType === "expense" ? "text-rose-600" : "text-emerald-600"
                  }`}
                >
                  {txType === "expense" ? "-" : "+"}
                  {formatMXN(parsedAmount)}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] transition-all shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Guardar"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
