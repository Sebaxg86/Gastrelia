"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  ArrowLeft,
  TrendingUp,
  PackageCheck,
  Wallet,
  CreditCard,
  Users,
  Store,
  BookOpen,
  Banknote,
  ArrowLeftRight,
  CheckCircle2,
  Receipt,
  FileText,
  Plus,
  Minus,
  MapPin,
  Phone,
  Sparkles,
  Tag,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  BASE_UNITS,
  INGREDIENT_CATEGORIES,
  SUPPLIER_CATEGORIES,
  TRANSACTION_CATEGORIES,
  calculateNormalizedUnitPrice,
  formatMXN,
  getOrderPaidAmount,
  type BaseUnit,
  type IngredientCategory,
  type PaymentMethod,
  type PriceEntryType,
  type SupplierCategory,
  type TransactionCategory,
  type TransactionType,
} from "@/types/gastrelia";

export type QuickModalKind =
  | "price"
  | "stock"
  | "expense"
  | "payment"
  | "client"
  | "supplier"
  | "note";

interface QuickActionModalsProps {
  activeModal: QuickModalKind | null;
  onClose: () => void;
}

const MODAL_META: Record<
  QuickModalKind,
  {
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeClass: string;
  }
> = {
  price: {
    title: "Registrar precio",
    subtitle: "Actualiza tu historial y calcula el costo unitario",
    icon: TrendingUp,
    badgeClass: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  stock: {
    title: "Actualizar inventario",
    subtitle: "Ajusta lo que ya tienes en cocina o despensa",
    icon: PackageCheck,
    badgeClass: "bg-amber-50 text-amber-600 border-amber-100",
  },
  expense: {
    title: "Registrar movimiento",
    subtitle: "Anota un gasto o ingreso extra de la temporada",
    icon: Wallet,
    badgeClass: "bg-rose-50 text-rose-600 border-rose-100",
  },
  payment: {
    title: "Registrar pago",
    subtitle: "Abona anticipo o liquidación a un pedido",
    icon: CreditCard,
    badgeClass: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  client: {
    title: "Nuevo cliente",
    subtitle: "Guarda contacto y preferencias de cocina",
    icon: Users,
    badgeClass: "bg-blue-50 text-blue-600 border-blue-100",
  },
  supplier: {
    title: "Nuevo proveedor",
    subtitle: "Registra puesto, ubicación y WhatsApp",
    icon: Store,
    badgeClass: "bg-violet-50 text-violet-600 border-violet-100",
  },
  note: {
    title: "Nota rápida",
    subtitle: "Apunte libre directo a tu cuaderno digital",
    icon: BookOpen,
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

const PAYMENT_METHOD_PILLS: {
  value: PaymentMethod;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { value: "transferencia", label: "Transf.", icon: ArrowLeftRight },
  { value: "efectivo", label: "Efectivo", icon: Banknote },
  { value: "tarjeta", label: "Tarjeta", icon: CreditCard },
];

export function QuickActionModals({
  activeModal,
  onClose,
}: QuickActionModalsProps) {
  const {
    ingredients,
    suppliers,
    orders,
    clients,
    activeSeason,
    addIngredient,
    addPriceEntry,
    setIngredientStock,
    adjustIngredientStock,
    addTransaction,
    addOrderPayment,
    addClient,
    addSupplier,
    addNote,
  } = useGastrelia();

  // Deterministic keyframe phase (zero rAF glitches or re-open flicker)
  const [renderedModal, setRenderedModal] = useState<QuickModalKind | null>(
    activeModal
  );
  const [isClosing, setIsClosing] = useState(false);
  const prevModalRef = useRef<QuickModalKind | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Nested sub-modal inside "price" to create Supplier or Ingredient on the fly!
  const [nestedStep, setNestedStep] = useState<
    null | "new_supplier" | "new_ingredient"
  >(null);

  // Price form
  const [ingId, setIngId] = useState("");
  const [supId, setSupId] = useState("");
  const [priceVal, setPriceVal] = useState("");
  const [pkgQty, setPkgQty] = useState("1");
  const [pkgUnit, setPkgUnit] = useState<BaseUnit>("kg");
  const [entryType, setEntryType] = useState<PriceEntryType>("purchase");
  const [priceNote, setPriceNote] = useState("");

  // Nested new ingredient
  const [nestIngName, setNestIngName] = useState("");
  const [nestIngCat, setNestIngCat] = useState<IngredientCategory>("proteinas");
  const [nestIngUnit, setNestIngUnit] = useState<BaseUnit>("kg");

  // Stock form
  const [stockMode, setStockMode] = useState<"add" | "set">("add");
  const [stockQty, setStockQty] = useState("");

  // Expense / Income form
  const [txType, setTxType] = useState<TransactionType>("expense");
  const [txCategory, setTxCategory] = useState<TransactionCategory>("insumos");
  const [txAmount, setTxAmount] = useState("");
  const [txMethod, setTxMethod] = useState<PaymentMethod>("efectivo");
  const [txDesc, setTxDesc] = useState("");

  // Payment form
  const [payOrderId, setPayOrderId] = useState("");
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<PaymentMethod>("transferencia");

  // Client form
  const [cliName, setCliName] = useState("");
  const [cliPhone, setCliPhone] = useState("");
  const [cliDietary, setCliDietary] = useState("");

  // Supplier form (shared by standalone & nested!)
  const [supName, setSupName] = useState("");
  const [supCat, setSupCat] = useState<SupplierCategory>("mercado");
  const [supPhone, setSupPhone] = useState("");
  const [supLoc, setSupLoc] = useState("");

  // Note form
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");

  const pendingOrders = useMemo(() => {
    return orders.filter((o) => {
      if (o.status === "cancelled") return false;
      return o.totalAmount - getOrderPaidAmount(o) > 0;
    });
  }, [orders]);

  // Initialize ONLY when activeModal changes to a new modal (not on store edits!)
  useEffect(() => {
    if (activeModal && activeModal !== prevModalRef.current) {
      prevModalRef.current = activeModal;
      setRenderedModal(activeModal);
      setIsClosing(false);
      setSavedMsg(null);
      setNestedStep(null);

      if (activeModal === "price" || activeModal === "stock") {
        const first = ingredients[0];
        setIngId(first?.id ?? "");
        setPkgUnit(first?.baseUnit ?? "kg");
        setSupId(first?.preferredSupplierId ?? "");
        setPriceVal("");
        setPkgQty("1");
        setPriceNote("");
        setStockQty("");
        setStockMode("add");
      } else if (activeModal === "payment") {
        const firstOrd = pendingOrders[0];
        setPayOrderId(firstOrd?.id ?? "");
        if (firstOrd) {
          setPayAmount(
            String(
              Math.max(0, firstOrd.totalAmount - getOrderPaidAmount(firstOrd))
            )
          );
        } else {
          setPayAmount("");
        }
      } else if (activeModal === "expense") {
        setTxType("expense");
        setTxCategory("insumos");
        setTxAmount("");
        setTxDesc("");
      } else if (activeModal === "supplier") {
        setSupName("");
        setSupPhone("");
        setSupLoc("");
      } else if (activeModal === "client") {
        setCliName("");
        setCliPhone("");
        setCliDietary("");
      } else if (activeModal === "note") {
        setNoteTitle("");
        setNoteContent("");
        setNoteTags("");
      }
    } else if (!activeModal && prevModalRef.current) {
      prevModalRef.current = null;
      setIsClosing(true);
      const timer = setTimeout(() => {
        setRenderedModal(null);
        setNestedStep(null);
        setIsClosing(false);
      }, 190);
      return () => clearTimeout(timer);
    }
  }, [activeModal, ingredients, pendingOrders]);

  const selectedIngredient = useMemo(
    () => ingredients.find((i) => i.id === ingId),
    [ingredients, ingId]
  );

  const previewUnitPrice = useMemo(() => {
    if (!selectedIngredient) return null;
    const p = parseFloat(priceVal);
    const q = parseFloat(pkgQty);
    if (isNaN(p) || p <= 0 || isNaN(q) || q <= 0) return null;
    return calculateNormalizedUnitPrice(
      p,
      q,
      pkgUnit,
      selectedIngredient.baseUnit
    );
  }, [priceVal, pkgQty, pkgUnit, selectedIngredient]);

  const previewNextStock = useMemo(() => {
    if (!selectedIngredient) return null;
    const cur = selectedIngredient.stockQuantity ?? 0;
    const val = parseFloat(stockQty);
    if (isNaN(val)) return cur;
    return stockMode === "add" ? Math.max(0, Number((cur + val).toFixed(3))) : Math.max(0, val);
  }, [selectedIngredient, stockQty, stockMode]);

  if (!renderedModal) return null;

  const meta = MODAL_META[renderedModal];
  const HeaderIcon =
    nestedStep === "new_supplier"
      ? Store
      : nestedStep === "new_ingredient"
      ? Tag
      : meta.icon;

  const finishQuickSave = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => {
      onClose();
    }, 700);
  };

  const inputClass =
    "w-full h-10 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5";
  const primaryBtnClass =
    "cursor-pointer w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150";

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/35 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Polished Icon Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {nestedStep ? (
              <button
                type="button"
                onClick={() => setNestedStep(null)}
                className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 hover:border-slate-300 active:scale-90 flex items-center justify-center shrink-0 transition-all duration-150"
                aria-label="Volver"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <div
                className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
              >
                <HeaderIcon className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                {nestedStep === "new_supplier"
                  ? "Nuevo proveedor rápido"
                  : nestedStep === "new_ingredient"
                  ? "Nuevo insumo rápido"
                  : meta.title}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {nestedStep
                  ? "Al guardar regresarás automáticamente a tu precio"
                  : meta.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-900 active:scale-90 shrink-0 transition-all duration-150"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto pb-safe">
          {savedMsg ? (
            <div className="py-10 flex flex-col items-center justify-center gap-2.5 animate-tab-enter">
              <div className="h-14 w-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <p className="text-sm font-semibold text-slate-900">{savedMsg}</p>
            </div>
          ) : nestedStep === "new_supplier" ? (
            /* ================= NESTED: CREATE SUPPLIER & RETURN TO PRICE ================= */
            <form
              key="nested-supplier"
              onSubmit={(e) => {
                e.preventDefault();
                if (!supName.trim()) return;
                const created = addSupplier({
                  name: supName.trim(),
                  category: supCat,
                  contactName: "",
                  phone: supPhone.trim(),
                  whatsapp: supPhone.replace(/\D/g, ""),
                  location: supLoc.trim(),
                  hours: "",
                  paymentMethods: "",
                  notes: "",
                  isFavorite: false,
                });
                setSupId(created.id);
                setSupName("");
                setSupPhone("");
                setSupLoc("");
                setNestedStep(null);
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div>
                <label className={labelClass}>Nombre del proveedor</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. Carnicería La Central"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Categoría</label>
                  <select
                    value={supCat}
                    onChange={(e) =>
                      setSupCat(e.target.value as SupplierCategory)
                    }
                    className={inputClass}
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>WhatsApp</label>
                  <div className="relative">
                    <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      placeholder="55 1234 5678"
                      value={supPhone}
                      onChange={(e) => setSupPhone(e.target.value)}
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className={labelClass}>Ubicación / Puesto</label>
                <div className="relative">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Mercado, nave o dirección"
                    value={supLoc}
                    onChange={(e) => setSupLoc(e.target.value)}
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNestedStep(null)}
                  className="cursor-pointer h-11 px-4 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition-all duration-150"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  className="cursor-pointer flex-1 h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150"
                >
                  Guardar y usar proveedor
                </button>
              </div>
            </form>
          ) : nestedStep === "new_ingredient" ? (
            /* ================= NESTED: CREATE INGREDIENT & RETURN TO PRICE ================= */
            <form
              key="nested-ingredient"
              onSubmit={(e) => {
                e.preventDefault();
                if (!nestIngName.trim()) return;
                const created = addIngredient({
                  name: nestIngName.trim(),
                  category: nestIngCat,
                  baseUnit: nestIngUnit,
                  preferredSupplierId: supId || undefined,
                  notes: "",
                });
                setIngId(created.id);
                setPkgUnit(created.baseUnit);
                setNestIngName("");
                setNestedStep(null);
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div>
                <label className={labelClass}>Nombre del insumo</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. Crema ácida profesional"
                  value={nestIngName}
                  onChange={(e) => setNestIngName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Categoría</label>
                  <select
                    value={nestIngCat}
                    onChange={(e) =>
                      setNestIngCat(e.target.value as IngredientCategory)
                    }
                    className={inputClass}
                  >
                    {INGREDIENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Unidad base</label>
                  <select
                    value={nestIngUnit}
                    onChange={(e) =>
                      setNestIngUnit(e.target.value as BaseUnit)
                    }
                    className={inputClass}
                  >
                    {BASE_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setNestedStep(null)}
                  className="cursor-pointer h-11 px-4 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition-all duration-150"
                >
                  Volver
                </button>
                <button
                  type="submit"
                  className="cursor-pointer flex-1 h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150"
                >
                  Guardar y usar insumo
                </button>
              </div>
            </form>
          ) : renderedModal === "price" ? (
            /* ================= MODAL 1: REGISTRAR PRECIO ================= */
            <form
              key="main-price"
              onSubmit={(e) => {
                e.preventDefault();
                const p = parseFloat(priceVal);
                const q = parseFloat(pkgQty) || 1;
                if (!ingId || isNaN(p) || p <= 0) return;
                addPriceEntry({
                  ingredientId: ingId,
                  supplierId: supId || undefined,
                  seasonId: activeSeason?.id,
                  price: p,
                  packageQuantity: q,
                  packageUnit: pkgUnit,
                  entryType,
                  recordedAt: new Date().toISOString().slice(0, 10),
                  notes: priceNote.trim(),
                });
                finishQuickSave("Precio guardado en el historial");
              }}
              className="space-y-4 animate-tab-enter"
            >
              {/* Big Focused Price Input */}
              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Precio total (MXN)
                </p>
                <div className="mt-1 flex items-center justify-center gap-1">
                  <span className="text-2xl font-semibold text-slate-400">
                    $
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    placeholder="0.00"
                    value={priceVal}
                    onChange={(e) => setPriceVal(e.target.value)}
                    className="w-36 bg-transparent text-3xl font-bold text-slate-900 text-center tabular-nums focus:outline-none placeholder:text-slate-300"
                  />
                </div>
                {previewUnitPrice !== null && selectedIngredient && (
                  <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-semibold">
                    <Sparkles className="h-3 w-3" />
                    {formatMXN(previewUnitPrice)} / {selectedIngredient.baseUnit}
                  </div>
                )}
              </div>

              {/* Type Visual Pills */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setEntryType("purchase")}
                  className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                    entryType === "purchase"
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Compra real
                </button>
                <button
                  type="button"
                  onClick={() => setEntryType("quote")}
                  className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                    entryType === "quote"
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Cotización
                </button>
              </div>

              {/* Insumo + Quick Create */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Insumo
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNestIngName("");
                      setNestedStep("new_ingredient");
                    }}
                    className="cursor-pointer px-2 py-0.5 -mr-1 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                  >
                    <Plus className="h-3 w-3" />
                    Nuevo insumo
                  </button>
                </div>
                <select
                  value={ingId}
                  onChange={(e) => {
                    setIngId(e.target.value);
                    const i = ingredients.find((x) => x.id === e.target.value);
                    if (i) {
                      setPkgUnit(i.baseUnit);
                      if (i.preferredSupplierId) setSupId(i.preferredSupplierId);
                    }
                  }}
                  className={inputClass}
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} ({i.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              {/* Quantity & Unit */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Cantidad</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={pkgQty}
                    onChange={(e) => setPkgQty(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Unidad</label>
                  <select
                    value={pkgUnit}
                    onChange={(e) => setPkgUnit(e.target.value as BaseUnit)}
                    className={inputClass}
                  >
                    {BASE_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Supplier + Quick Create Nested Modal! */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Proveedor
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSupName("");
                      setSupPhone("");
                      setSupLoc("");
                      setNestedStep("new_supplier");
                    }}
                    className="cursor-pointer px-2 py-0.5 -mr-1 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                  >
                    <Plus className="h-3 w-3" />
                    Nuevo proveedor
                  </button>
                </div>
                <select
                  value={supId}
                  onChange={(e) => setSupId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Sin proveedor</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Nota rápida (opcional)</label>
                <input
                  type="text"
                  placeholder="Ej. Precio mayoreo, buena calidad..."
                  value={priceNote}
                  onChange={(e) => setPriceNote(e.target.value)}
                  className={inputClass}
                />
              </div>

              <button type="submit" className={primaryBtnClass}>
                Guardar precio
              </button>
            </form>
          ) : renderedModal === "stock" ? (
            /* ================= MODAL 2: ACTUALIZAR INVENTARIO ================= */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const q = parseFloat(stockQty);
                if (!ingId || isNaN(q)) return;
                if (stockMode === "add") adjustIngredientStock(ingId, q);
                else setIngredientStock(ingId, q);
                finishQuickSave("Inventario actualizado");
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div>
                <label className={labelClass}>Insumo</label>
                <select
                  value={ingId}
                  onChange={(e) => setIngId(e.target.value)}
                  className={inputClass}
                >
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name} · Actual: {i.stockQuantity ?? 0} {i.baseUnit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStockMode("add")}
                  className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                    stockMode === "add"
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Sumar / Restar
                </button>
                <button
                  type="button"
                  onClick={() => setStockMode("set")}
                  className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                    stockMode === "set"
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <PackageCheck className="h-3.5 w-3.5" />
                  Fijar exacto
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 text-center space-y-2.5">
                <input
                  type="number"
                  step="0.5"
                  required
                  autoFocus
                  placeholder="0"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-32 bg-transparent text-3xl font-bold text-slate-900 text-center tabular-nums focus:outline-none placeholder:text-slate-300"
                />
                <div className="flex items-center justify-center gap-1.5">
                  {[-1, 1, 5, 10].map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() =>
                        setStockQty(String((parseFloat(stockQty) || 0) + step))
                      }
                      className="cursor-pointer h-7 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:border-slate-300 active:scale-90 transition-all duration-150"
                    >
                      {step > 0 ? `+${step}` : step}
                    </button>
                  ))}
                </div>
                {selectedIngredient && previewNextStock !== null && (
                  <p className="text-xs font-medium text-emerald-700">
                    Quedará en:{" "}
                    <strong>
                      {previewNextStock} {selectedIngredient.baseUnit}
                    </strong>
                  </p>
                )}
              </div>

              <button type="submit" className={primaryBtnClass}>
                Actualizar inventario
              </button>
            </form>
          ) : renderedModal === "expense" ? (
            /* ================= MODAL 3: GASTO / INGRESO ================= */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amt = parseFloat(txAmount);
                if (!activeSeason || isNaN(amt) || amt <= 0) return;
                addTransaction({
                  seasonId: activeSeason.id,
                  type: txType,
                  category: txCategory,
                  amount: amt,
                  paymentMethod: txMethod,
                  occurredAt: new Date().toISOString().slice(0, 10),
                  description: txDesc.trim(),
                });
                finishQuickSave("Movimiento registrado");
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTxType("expense");
                    setTxCategory("insumos");
                  }}
                  className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                    txType === "expense"
                      ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <Minus className="h-3.5 w-3.5" />
                  Gasto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTxType("income");
                    setTxCategory("venta_extra");
                  }}
                  className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                    txType === "income"
                      ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ingreso
                </button>
              </div>

              <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-3.5 text-center">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Monto (MXN)
                </p>
                <div className="mt-1 flex items-center justify-center gap-1">
                  <span className="text-2xl font-semibold text-slate-400">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    autoFocus
                    placeholder="0.00"
                    value={txAmount}
                    onChange={(e) => setTxAmount(e.target.value)}
                    className="w-36 bg-transparent text-3xl font-bold text-slate-900 text-center tabular-nums focus:outline-none placeholder:text-slate-300"
                  />
                </div>
              </div>

              <div>
                <label className={labelClass}>Método de pago</label>
                <div className="grid grid-cols-3 gap-2">
                  {PAYMENT_METHOD_PILLS.map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => setTxMethod(m.value)}
                        className={`cursor-pointer h-10 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                          txMethod === m.value
                            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900"
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className={labelClass}>Categoría</label>
                <select
                  value={txCategory}
                  onChange={(e) =>
                    setTxCategory(e.target.value as TransactionCategory)
                  }
                  className={inputClass}
                >
                  {TRANSACTION_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Concepto</label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Gas, charolas, ayudante..."
                  value={txDesc}
                  onChange={(e) => setTxDesc(e.target.value)}
                  className={inputClass}
                />
              </div>

              <button type="submit" className={primaryBtnClass}>
                Guardar movimiento
              </button>
            </form>
          ) : renderedModal === "payment" ? (
            /* ================= MODAL 4: REGISTRAR PAGO ================= */
            pendingOrders.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-500 mx-auto" />
                <p className="text-sm font-medium text-slate-700">
                  Todos los pedidos están liquidados
                </p>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const amt = parseFloat(payAmount);
                  if (!payOrderId || isNaN(amt) || amt <= 0) return;
                  addOrderPayment(payOrderId, {
                    amount: amt,
                    method: payMethod,
                    paidAt: new Date().toISOString().slice(0, 10),
                    notes: "Pago rápido",
                  });
                  finishQuickSave("Pago registrado");
                }}
                className="space-y-4 animate-tab-enter"
              >
                <div>
                  <label className={labelClass}>Pedido con saldo</label>
                  <select
                    value={payOrderId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setPayOrderId(id);
                      const o = pendingOrders.find((x) => x.id === id);
                      if (o) {
                        setPayAmount(
                          String(
                            Math.max(0, o.totalAmount - getOrderPaidAmount(o))
                          )
                        );
                      }
                    }}
                    className={inputClass}
                  >
                    {pendingOrders.map((o) => {
                      const cli = clients.find((c) => c.id === o.clientId);
                      const rem = Math.max(
                        0,
                        o.totalAmount - getOrderPaidAmount(o)
                      );
                      return (
                        <option key={o.id} value={o.id}>
                          {cli?.name ?? "Cliente"} — Resta {formatMXN(rem)}
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="rounded-2xl bg-emerald-50/60 border border-emerald-200/70 p-3.5 text-center">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                    Monto recibido (MXN)
                  </p>
                  <div className="mt-1 flex items-center justify-center gap-1">
                    <span className="text-2xl font-semibold text-emerald-600/70">
                      $
                    </span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      required
                      autoFocus
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className="w-36 bg-transparent text-3xl font-bold text-emerald-900 text-center tabular-nums focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Método</label>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_METHOD_PILLS.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setPayMethod(m.value)}
                          className={`cursor-pointer h-10 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                            payMethod === m.value
                              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {m.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button type="submit" className={primaryBtnClass}>
                  Registrar pago
                </button>
              </form>
            )
          ) : renderedModal === "client" ? (
            /* ================= MODAL 5: NUEVO CLIENTE ================= */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!cliName.trim()) return;
                addClient({
                  name: cliName.trim(),
                  phone: cliPhone.trim(),
                  whatsapp: cliPhone.replace(/\D/g, ""),
                  address: "",
                  dietaryNotes: cliDietary.trim(),
                  notes: "",
                });
                finishQuickSave("Cliente guardado");
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div>
                <label className={labelClass}>Nombre o Familia</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. Familia Gómez"
                  value={cliName}
                  onChange={(e) => setCliName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>WhatsApp</label>
                <div className="relative">
                  <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    placeholder="55 1234 5678"
                    value={cliPhone}
                    onChange={(e) => setCliPhone(e.target.value)}
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Preferencias / Alergias</label>
                <input
                  type="text"
                  placeholder="Ej. Sin pasas, salsa aparte..."
                  value={cliDietary}
                  onChange={(e) => setCliDietary(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button type="submit" className={primaryBtnClass}>
                Guardar cliente
              </button>
            </form>
          ) : renderedModal === "supplier" ? (
            /* ================= MODAL 6: NUEVO PROVEEDOR ================= */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!supName.trim()) return;
                addSupplier({
                  name: supName.trim(),
                  category: supCat,
                  contactName: "",
                  phone: supPhone.trim(),
                  whatsapp: supPhone.replace(/\D/g, ""),
                  location: supLoc.trim(),
                  hours: "",
                  paymentMethods: "",
                  notes: "",
                  isFavorite: false,
                });
                finishQuickSave("Proveedor guardado");
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div>
                <label className={labelClass}>Nombre del local</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. Cremería San Miguel"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Categoría</label>
                  <select
                    value={supCat}
                    onChange={(e) =>
                      setSupCat(e.target.value as SupplierCategory)
                    }
                    className={inputClass}
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>WhatsApp</label>
                  <div className="relative">
                    <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      placeholder="55 1234 5678"
                      value={supPhone}
                      onChange={(e) => setSupPhone(e.target.value)}
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>
              </div>
              <div>
                <label className={labelClass}>Ubicación</label>
                <div className="relative">
                  <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Mercado, nave o dirección"
                    value={supLoc}
                    onChange={(e) => setSupLoc(e.target.value)}
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>
              <button type="submit" className={primaryBtnClass}>
                Guardar proveedor
              </button>
            </form>
          ) : (
            /* ================= MODAL 7: NOTA RÁPIDA ================= */
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!noteTitle.trim()) return;
                addNote({
                  title: noteTitle.trim(),
                  content: noteContent.trim(),
                  tags: noteTags
                    .split(",")
                    .map((t) => t.trim().toLowerCase())
                    .filter(Boolean),
                  seasonId: activeSeason?.id,
                  isPinned: false,
                });
                finishQuickSave("Nota guardada en cuaderno");
              }}
              className="space-y-4 animate-tab-enter"
            >
              <div>
                <label className={labelClass}>Título</label>
                <input
                  type="text"
                  required
                  autoFocus
                  placeholder="Ej. Confirmar pedido con Don Ernesto"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Detalle</label>
                <textarea
                  rows={4}
                  placeholder="Escribe libremente..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition"
                />
              </div>
              <div>
                <label className={labelClass}>Etiquetas (opcional)</label>
                <input
                  type="text"
                  placeholder="compras, recetas, urgente"
                  value={noteTags}
                  onChange={(e) => setNoteTags(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button type="submit" className={primaryBtnClass}>
                Guardar nota
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
