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
  Tag,
  StickyNote,
  Package,
  AlertCircle,
  Clock,
  ShoppingCart,
  Scale,
  Trash2,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  BASE_UNITS,
  INGREDIENT_CATEGORIES,
  SUPPLIER_CATEGORIES,
  TRANSACTION_CATEGORIES,
  calculateNormalizedUnitPrice,
  convertQuantityToBaseUnit,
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
  | "shopping"
  | "ingredient"
  | "comparison"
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
  shopping: {
    title: "Agregar a compras",
    subtitle: "Anota un insumo por comprar y con qué proveedor",
    icon: ShoppingCart,
    badgeClass: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  ingredient: {
    title: "Agregar insumo",
    subtitle: "Da de alta un ingrediente, unidad y stock inicial",
    icon: Package,
    badgeClass: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  comparison: {
    title: "Agregar comparativa",
    subtitle: "Compara el precio de un insumo entre proveedores",
    icon: Scale,
    badgeClass: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  price: {
    title: "Registrar precio",
    subtitle: "Actualiza historial y costo unitario automático",
    icon: TrendingUp,
    badgeClass: "bg-indigo-50 text-indigo-600 border-indigo-100",
  },
  stock: {
    title: "Actualizar inventario",
    subtitle: "Controla tus existencias en cocina y despensa",
    icon: PackageCheck,
    badgeClass: "bg-amber-50 text-amber-600 border-amber-100",
  },
  expense: {
    title: "Registrar movimiento",
    subtitle: "Gasto o ingreso extra de la temporada",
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
    subtitle: "Contacto, dirección y preferencias de cocina",
    icon: Users,
    badgeClass: "bg-blue-50 text-blue-600 border-blue-100",
  },
  supplier: {
    title: "Nuevo proveedor",
    subtitle: "Local, categoría, ubicación y WhatsApp",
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
    addShoppingItem,
    getIngredientPriceSummary,
  } = useGastrelia();

  const [renderedModal, setRenderedModal] = useState<QuickModalKind | null>(
    activeModal
  );
  const [isClosing, setIsClosing] = useState(false);
  const prevModalRef = useRef<QuickModalKind | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Nested sub-modal inside "price"
  const [nestedStep, setNestedStep] = useState<
    null | "new_supplier" | "new_ingredient"
  >(null);

  // Shopping item form
  const [shopQty, setShopQty] = useState("1");
  const [shopUnit, setShopUnit] = useState<BaseUnit>("kg");
  const [shopNote, setShopNote] = useState("");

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

  // Standalone new ingredient form ("ingredient")
  const [newIngName, setNewIngName] = useState("");
  const [newIngCat, setNewIngCat] = useState<IngredientCategory>("proteinas");
  const [newIngUnit, setNewIngUnit] = useState<BaseUnit>("kg");
  const [newIngStock, setNewIngStock] = useState("0");

  // Comparison form ("comparison"): compare multiple suppliers for 1 ingredient
  interface CompDraftRow {
    id: string;
    supplierId: string;
    price: string;
    qty: string;
    unit: BaseUnit;
  }
  const [compRows, setCompRows] = useState<CompDraftRow[]>([]);
  const [compTargetRowId, setCompTargetRowId] = useState<string | null>(null);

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
  const [cliAddress, setCliAddress] = useState("");
  const [cliDietary, setCliDietary] = useState("");

  // Supplier form
  const [supName, setSupName] = useState("");
  const [supCat, setSupCat] = useState<SupplierCategory>("mercado");
  const [supPhone, setSupPhone] = useState("");
  const [supLoc, setSupLoc] = useState("");
  const [supHours, setSupHours] = useState("");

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

  // Initialize ONLY when activeModal changes from closed/other -> new modal
  useEffect(() => {
    if (activeModal && activeModal !== prevModalRef.current) {
      prevModalRef.current = activeModal;
      setRenderedModal(activeModal);
      setIsClosing(false);
      setSavedMsg(null);
      setNestedStep(null);

      if (
        activeModal === "price" ||
        activeModal === "stock" ||
        activeModal === "shopping" ||
        activeModal === "comparison"
      ) {
        const first = ingredients[0];
        setIngId(first?.id ?? "");
        setPkgUnit(first?.baseUnit ?? "kg");
        setShopUnit(first?.baseUnit ?? "kg");
        setSupId(first?.preferredSupplierId ?? "");
        setPriceVal("");
        setPkgQty("1");
        setPriceNote("");
        setStockQty("");
        setStockMode("add");
        setShopQty("1");
        setShopNote("");
        if (activeModal === "comparison") {
          const u = first?.baseUnit ?? "kg";
          setCompRows([
            {
              id: "c1",
              supplierId: suppliers[0]?.id ?? "",
              price: "",
              qty: "1",
              unit: u,
            },
            {
              id: "c2",
              supplierId: suppliers[1]?.id ?? "",
              price: "",
              qty: "1",
              unit: u,
            },
          ]);
          setCompTargetRowId(null);
        }
      } else if (activeModal === "ingredient") {
        setNewIngName("");
        setNewIngCat("proteinas");
        setNewIngUnit("kg");
        setNewIngStock("0");
        setSupId("");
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
        setSupHours("");
      } else if (activeModal === "client") {
        setCliName("");
        setCliPhone("");
        setCliAddress("");
        setCliDietary("");
      } else if (activeModal === "note") {
        setNoteTitle("");
        setNoteContent("");
        setNoteTags("");
      }
    } else if (!activeModal && prevModalRef.current) {
      prevModalRef.current = null;
      setIsClosing(true);
    }
  }, [activeModal, ingredients, pendingOrders, suppliers]);

  useEffect(() => {
    if (!isClosing) return;
    const timer = setTimeout(() => {
      setRenderedModal(null);
      setNestedStep(null);
      setIsClosing(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [isClosing]);

  const selectedIngredient = useMemo(
    () => ingredients.find((i) => i.id === ingId),
    [ingredients, ingId]
  );

  const parsedShopQty = useMemo(() => {
    const v = parseFloat(shopQty);
    return isNaN(v) || v <= 0 ? 0 : v;
  }, [shopQty]);

  const previewShoppingCost = useMemo(() => {
    if (!selectedIngredient || parsedShopQty <= 0) return 0;
    const sum = getIngredientPriceSummary(selectedIngredient.id);
    const unitPrice = sum.latest?.unitPrice ?? 0;
    const qtyBase = convertQuantityToBaseUnit(
      parsedShopQty,
      shopUnit,
      selectedIngredient.baseUnit
    );
    return Number((qtyBase * unitPrice).toFixed(2));
  }, [selectedIngredient, parsedShopQty, shopUnit, getIngredientPriceSummary]);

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
    return stockMode === "add"
      ? Math.max(0, Number((cur + val).toFixed(3)))
      : Math.max(0, val);
  }, [selectedIngredient, stockQty, stockMode]);

  const selectedPayOrder = useMemo(
    () => pendingOrders.find((o) => o.id === payOrderId),
    [pendingOrders, payOrderId]
  );

  const payRemainingAfter = useMemo(() => {
    if (!selectedPayOrder) return null;
    const curRem = Math.max(
      0,
      selectedPayOrder.totalAmount - getOrderPaidAmount(selectedPayOrder)
    );
    const amt = parseFloat(payAmount) || 0;
    return Math.max(0, Number((curRem - amt).toFixed(2)));
  }, [selectedPayOrder, payAmount]);

  if (!renderedModal) return null;

  const meta = MODAL_META[renderedModal];
  const HeaderIcon =
    nestedStep === "new_supplier"
      ? Store
      : nestedStep === "new_ingredient"
      ? Package
      : meta.icon;

  const finishQuickSave = (msg: string) => {
    setSavedMsg(msg);
    setTimeout(() => {
      onClose();
    }, 650);
  };

  // Exact same design tokens as OrderFormModal
  const inputClass =
    "w-full h-9 rounded-lg border border-slate-200 bg-slate-50/80 px-3 text-xs text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1";
  const cardClass =
    "rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3";
  const footerClass =
    "px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe";
  const ctaClass =
    "cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150 shadow-sm shrink-0";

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
        className={`w-full sm:max-w-lg max-h-[86vh] sm:max-h-[84vh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* ================= Pinned Header (identical to OrderFormModal) ================= */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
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
                className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${meta.badgeClass}`}
              >
                <HeaderIcon className="h-4 w-4" />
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
                  ? renderedModal === "shopping"
                    ? "Al guardar regresarás a tu lista de compras"
                    : renderedModal === "ingredient"
                    ? "Al guardar regresarás a tu nuevo insumo"
                    : renderedModal === "comparison"
                    ? "Al guardar regresarás a tu comparativa"
                    : "Al guardar regresarás automáticamente a tu precio"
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

        {/* ================= Body + Pinned Footer ================= */}
        {savedMsg ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2.5 animate-tab-enter">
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
                hours: supHours.trim(),
                paymentMethods: "",
                notes: "",
                isFavorite: false,
              });
              setSupId(created.id);
              if (renderedModal === "comparison") {
                setCompRows((prev) => {
                  const targetId =
                    compTargetRowId ??
                    prev.find((r) => !r.supplierId)?.id ??
                    prev[prev.length - 1]?.id;
                  if (!targetId) return prev;
                  return prev.map((r) =>
                    r.id === targetId ? { ...r, supplierId: created.id } : r
                  );
                });
                setCompTargetRowId(null);
              }
              setSupName("");
              setSupPhone("");
              setSupLoc("");
              setSupHours("");
              setNestedStep(null);
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 animate-tab-enter">
              <div className={cardClass}>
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
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={supCat}
                      onChange={(e) =>
                        setSupCat(e.target.value as SupplierCategory)
                      }
                      className={`${inputClass} cursor-pointer`}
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
              </div>
            </div>
            <div className={footerClass}>
              <button
                type="button"
                onClick={() => setNestedStep(null)}
                className="cursor-pointer h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition-all duration-150"
              >
                ← Volver
              </button>
              <button type="submit" className={ctaClass}>
                Guardar y usar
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
              setShopUnit(created.baseUnit);
              if (renderedModal === "comparison") {
                setCompRows((prev) =>
                  prev.map((r) => ({ ...r, unit: created.baseUnit }))
                );
              }
              setNestIngName("");
              setNestedStep(null);
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5 animate-tab-enter">
              <div className={cardClass}>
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
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={nestIngCat}
                      onChange={(e) =>
                        setNestIngCat(e.target.value as IngredientCategory)
                      }
                      className={`${inputClass} cursor-pointer`}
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
                      className={`${inputClass} cursor-pointer`}
                    >
                      {BASE_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
            <div className={footerClass}>
              <button
                type="button"
                onClick={() => setNestedStep(null)}
                className="cursor-pointer h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 active:scale-95 transition-all duration-150"
              >
                ← Volver
              </button>
              <button type="submit" className={ctaClass}>
                Guardar y usar
              </button>
            </div>
          </form>
        ) : renderedModal === "shopping" ? (
          /* ================= MODAL 0: AGREGAR A LISTA DE COMPRAS ================= */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!activeSeason || !ingId || parsedShopQty <= 0) return;
              addShoppingItem({
                seasonId: activeSeason.id,
                ingredientId: ingId,
                supplierId: supId || undefined,
                quantity: parsedShopQty,
                unit: shopUnit,
                notes: shopNote.trim(),
              });
              finishQuickSave("Agregado a tu lista de compras");
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              {/* Card 1: Insumo + Nested Nuevo Insumo */}
              <div className={cardClass}>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                      <Package className="h-3 w-3 text-indigo-600" />
                      Insumo del inventario
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNestIngName("");
                        setNestedStep("new_ingredient");
                      }}
                      className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                    >
                      <Plus className="h-3 w-3" />
                      Nuevo insumo
                    </button>
                  </div>
                  <select
                    value={ingId}
                    required
                    onChange={(e) => {
                      const id = e.target.value;
                      setIngId(id);
                      const ing = ingredients.find((x) => x.id === id);
                      if (ing) {
                        setShopUnit(ing.baseUnit);
                        setSupId(ing.preferredSupplierId ?? "");
                      }
                    }}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {ingredients.length === 0 && (
                      <option value="">
                        Crea un insumo con &quot;+ Nuevo insumo&quot;
                      </option>
                    )}
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} · En stock: {i.stockQuantity ?? 0} {i.baseUnit}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quantity Stepper & Unit */}
                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-7">
                    <label className={labelClass}>Cantidad por comprar</label>
                    <div className="inline-flex items-center w-full rounded-lg border border-slate-200 bg-slate-50/80 h-9 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(shopQty) || 0;
                          const next = Math.max(0.5, Number((cur - 0.5).toFixed(2)));
                          setShopQty(String(next));
                        }}
                        className="cursor-pointer h-9 w-9 flex items-center justify-center text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 active:scale-90 transition-all duration-150 shrink-0"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        step="any"
                        min="0.01"
                        required
                        value={shopQty}
                        onChange={(e) => setShopQty(e.target.value)}
                        className="w-full h-9 bg-transparent text-center text-sm font-semibold text-slate-900 tabular-nums focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cur = parseFloat(shopQty) || 0;
                          const next = Number((cur + 0.5).toFixed(2));
                          setShopQty(String(next));
                        }}
                        className="cursor-pointer h-9 w-9 flex items-center justify-center text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 active:scale-90 transition-all duration-150 shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="col-span-5">
                    <label className={labelClass}>Unidad</label>
                    <select
                      value={shopUnit}
                      onChange={(e) => setShopUnit(e.target.value as BaseUnit)}
                      className={`${inputClass} cursor-pointer`}
                    >
                      {BASE_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Card 2: Proveedor + Nested Nuevo Proveedor */}
              <div className={cardClass}>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                      <Store className="h-3 w-3 text-indigo-600" />
                      ¿Con qué proveedor comprarlo?
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSupName("");
                        setSupPhone("");
                        setSupLoc("");
                        setSupHours("");
                        setNestedStep("new_supplier");
                      }}
                      className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                    >
                      <Plus className="h-3 w-3" />
                      Nuevo proveedor
                    </button>
                  </div>
                  <select
                    value={supId}
                    onChange={(e) => setSupId(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="">Cualquier proveedor / Sin asignar</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Nota rápida */}
              <div className="relative">
                <StickyNote className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Nota (ej. pedir limpio, marca preferida)..."
                  value={shopNote}
                  onChange={(e) => setShopNote(e.target.value)}
                  className={`${inputClass} pl-8`}
                />
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Costo estimado
                </p>
                <p className="text-xl font-bold text-slate-900 tabular-nums leading-tight">
                  {previewShoppingCost > 0
                    ? formatMXN(previewShoppingCost)
                    : "Sin precio base"}
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Agregar a lista
              </button>
            </div>
          </form>
        ) : renderedModal === "ingredient" ? (
          /* ================= MODAL: AGREGAR INSUMO ================= */
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newIngName.trim()) return;
              const stockNum = parseFloat(newIngStock);
              addIngredient({
                name: newIngName.trim(),
                category: newIngCat,
                baseUnit: newIngUnit,
                stockQuantity: !isNaN(stockNum) && stockNum > 0 ? stockNum : 0,
                preferredSupplierId: supId || undefined,
                notes: "",
              });
              finishQuickSave("Insumo agregado");
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              <div className={cardClass}>
                <div>
                  <label className={labelClass}>Nombre del insumo</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Lomo de cerdo limpio"
                    value={newIngName}
                    onChange={(e) => setNewIngName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={newIngCat}
                      onChange={(e) =>
                        setNewIngCat(e.target.value as IngredientCategory)
                      }
                      className={`${inputClass} cursor-pointer`}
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
                      value={newIngUnit}
                      onChange={(e) => setNewIngUnit(e.target.value as BaseUnit)}
                      className={`${inputClass} cursor-pointer`}
                    >
                      {BASE_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>
                    Stock inicial ({newIngUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={newIngStock}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) => setNewIngStock(e.target.value)}
                    className={`${inputClass} tabular-nums font-semibold`}
                  />
                </div>
              </div>

              <div className={cardClass}>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                      <Store className="h-3 w-3 text-indigo-600" />
                      Proveedor preferido (opcional)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSupName("");
                        setSupPhone("");
                        setSupLoc("");
                        setSupHours("");
                        setNestedStep("new_supplier");
                      }}
                      className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                    >
                      <Plus className="h-3 w-3" />
                      Nuevo proveedor
                    </button>
                  </div>
                  <select
                    value={supId}
                    onChange={(e) => setSupId(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    <option value="">Sin asignar</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Stock inicial
                </p>
                <p className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                  {parseFloat(newIngStock) || 0} {newIngUnit}
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Guardar insumo
              </button>
            </div>
          </form>
        ) : renderedModal === "comparison" ? (
          /* ================= MODAL: AGREGAR COMPARATIVA POR PROVEEDORES ================= */
          (() => {
            const baseUnit = selectedIngredient?.baseUnit ?? "kg";
            const computedRows = compRows.map((row) => {
              const p = parseFloat(row.price);
              const q = parseFloat(row.qty);
              const unitPrice =
                !isNaN(p) && p > 0 && !isNaN(q) && q > 0
                  ? calculateNormalizedUnitPrice(p, q, row.unit, baseUnit)
                  : null;
              return { ...row, unitPrice };
            });
            const validPrices = computedRows
              .map((r) => r.unitPrice)
              .filter((v): v is number => v !== null);
            const bestUnitPrice =
              validPrices.length > 0 ? Math.min(...validPrices) : null;
            const validCount = computedRows.filter(
              (r) => r.supplierId && r.unitPrice !== null
            ).length;

            return (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ingId) return;
                  const toSave = computedRows.filter(
                    (r) => r.supplierId && r.unitPrice !== null
                  );
                  if (toSave.length === 0) return;
                  const today = new Date().toISOString().slice(0, 10);
                  for (const row of toSave) {
                    addPriceEntry({
                      ingredientId: ingId,
                      supplierId: row.supplierId,
                      seasonId: activeSeason?.id,
                      price: parseFloat(row.price),
                      packageQuantity: parseFloat(row.qty) || 1,
                      packageUnit: row.unit,
                      entryType: "quote",
                      recordedAt: today,
                      notes: "Comparativa de proveedores",
                    });
                  }
                  finishQuickSave(
                    toSave.length > 1
                      ? `${toSave.length} precios comparados guardados`
                      : "Comparativa guardada"
                  );
                }}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                  {/* Card 1: Insumo a comparar */}
                  <div className={cardClass}>
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                          <Package className="h-3 w-3 text-indigo-600" />
                          Insumo a comparar
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setNestIngName("");
                            setNestedStep("new_ingredient");
                          }}
                          className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                        >
                          <Plus className="h-3 w-3" />
                          Nuevo insumo
                        </button>
                      </div>
                      <select
                        value={ingId}
                        required
                        onChange={(e) => {
                          const id = e.target.value;
                          setIngId(id);
                          const ing = ingredients.find((x) => x.id === id);
                          if (ing) {
                            setCompRows((prev) =>
                              prev.map((r) => ({ ...r, unit: ing.baseUnit }))
                            );
                          }
                        }}
                        className={`${inputClass} cursor-pointer`}
                      >
                        {ingredients.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.name} ({i.baseUnit})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Card 2: Precios por proveedor */}
                  <div className={cardClass}>
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                        <Store className="h-3 w-3 text-indigo-600" />
                        Cotizaciones por proveedor
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCompTargetRowId(null);
                          setSupName("");
                          setSupPhone("");
                          setSupLoc("");
                          setSupHours("");
                          setNestedStep("new_supplier");
                        }}
                        className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                      >
                        <Plus className="h-3 w-3" />
                        Nuevo proveedor
                      </button>
                    </div>

                    <div className="space-y-2.5">
                      {computedRows.map((row, idx) => {
                        const isBest =
                          row.unitPrice !== null &&
                          bestUnitPrice !== null &&
                          row.unitPrice === bestUnitPrice &&
                          validPrices.length > 1;
                        return (
                          <div
                            key={row.id}
                            className={`rounded-xl border p-3 space-y-2 transition-colors ${
                              isBest
                                ? "bg-emerald-50/50 border-emerald-200"
                                : "bg-slate-50/70 border-slate-200/80"
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <select
                                value={row.supplierId}
                                onChange={(e) =>
                                  setCompRows((prev) =>
                                    prev.map((r) =>
                                      r.id === row.id
                                        ? { ...r, supplierId: e.target.value }
                                        : r
                                    )
                                  )
                                }
                                className={`${inputClass} bg-white cursor-pointer flex-1`}
                              >
                                <option value="">
                                  Seleccionar proveedor {idx + 1}...
                                </option>
                                {suppliers.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                              {compRows.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCompRows((prev) =>
                                      prev.filter((r) => r.id !== row.id)
                                    )
                                  }
                                  aria-label="Quitar fila"
                                  className="cursor-pointer h-9 w-9 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center shrink-0 transition-all"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-12 gap-2">
                              <div className="col-span-5 relative">
                                <span className="text-xs font-semibold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
                                  $
                                </span>
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  placeholder="Precio"
                                  value={row.price}
                                  onChange={(e) =>
                                    setCompRows((prev) =>
                                      prev.map((r) =>
                                        r.id === row.id
                                          ? { ...r, price: e.target.value }
                                          : r
                                      )
                                    )
                                  }
                                  className={`${inputClass} bg-white pl-7 font-semibold tabular-nums`}
                                />
                              </div>
                              <div className="col-span-3">
                                <input
                                  type="number"
                                  step="any"
                                  min="0.01"
                                  placeholder="Cant."
                                  value={row.qty}
                                  onChange={(e) =>
                                    setCompRows((prev) =>
                                      prev.map((r) =>
                                        r.id === row.id
                                          ? { ...r, qty: e.target.value }
                                          : r
                                      )
                                    )
                                  }
                                  className={`${inputClass} bg-white tabular-nums`}
                                />
                              </div>
                              <div className="col-span-4">
                                <select
                                  value={row.unit}
                                  onChange={(e) =>
                                    setCompRows((prev) =>
                                      prev.map((r) =>
                                        r.id === row.id
                                          ? {
                                              ...r,
                                              unit: e.target.value as BaseUnit,
                                            }
                                          : r
                                      )
                                    )
                                  }
                                  className={`${inputClass} bg-white cursor-pointer`}
                                >
                                  {BASE_UNITS.map((u) => (
                                    <option key={u.value} value={u.value}>
                                      {u.value}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            {row.unitPrice !== null && (
                              <div className="flex items-center justify-between text-[11px] pt-0.5">
                                <span className="text-slate-500">
                                  Normalizado:{" "}
                                  <strong className="text-slate-900 tabular-nums">
                                    {formatMXN(row.unitPrice)} / {baseUnit}
                                  </strong>
                                </span>
                                {isBest && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-semibold">
                                    Mejor precio
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setCompRows((prev) => [
                          ...prev,
                          {
                            id: `c-${Date.now()}`,
                            supplierId: "",
                            price: "",
                            qty: "1",
                            unit: baseUnit,
                          },
                        ])
                      }
                      className="cursor-pointer w-full h-9 rounded-xl border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:border-slate-400 hover:text-slate-900 active:scale-[0.98] inline-flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Añadir otro proveedor
                    </button>
                  </div>
                </div>

                <div className={footerClass}>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Mejor precio
                    </p>
                    <p className="text-lg font-bold text-emerald-600 tabular-nums leading-tight">
                      {bestUnitPrice !== null
                        ? `${formatMXN(bestUnitPrice)} / ${baseUnit}`
                        : "—"}
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={validCount === 0}
                    className={`${ctaClass} disabled:opacity-40 disabled:cursor-not-allowed`}
                  >
                    Guardar ({validCount})
                  </button>
                </div>
              </form>
            );
          })()
        ) : renderedModal === "price" ? (
          /* ================= MODAL 1: REGISTRAR PRECIO ================= */
          <form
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
              finishQuickSave("Precio guardado");
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              {/* Card 1: Monto y Tipo */}
              <div className={cardClass}>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEntryType("purchase")}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      entryType === "purchase"
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Compra real
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryType("quote")}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      entryType === "quote"
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Cotización
                  </button>
                </div>

                <div className="grid grid-cols-12 gap-2.5">
                  <div className="col-span-5">
                    <label className={labelClass}>Precio total</label>
                    <div className="relative">
                      <span className="text-xs font-semibold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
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
                        className={`${inputClass} pl-7 font-semibold tabular-nums`}
                      />
                    </div>
                  </div>
                  <div className="col-span-3">
                    <label className={labelClass}>Cant.</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={pkgQty}
                      onChange={(e) => setPkgQty(e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                  <div className="col-span-4">
                    <label className={labelClass}>Unidad</label>
                    <select
                      value={pkgUnit}
                      onChange={(e) => setPkgUnit(e.target.value as BaseUnit)}
                      className={`${inputClass} cursor-pointer`}
                    >
                      {BASE_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.value}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Card 2: Insumo y Proveedor (with nested + Nuevo!) */}
              <div className={cardClass}>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                      <Package className="h-3 w-3 text-indigo-600" />
                      Insumo
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setNestIngName("");
                        setNestedStep("new_ingredient");
                      }}
                      className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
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
                        if (i.preferredSupplierId)
                          setSupId(i.preferredSupplierId);
                      }
                    }}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.baseUnit})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1">
                      <Store className="h-3 w-3 text-indigo-600" />
                      Proveedor
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSupName("");
                        setSupPhone("");
                        setSupLoc("");
                        setNestedStep("new_supplier");
                      }}
                      className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                    >
                      <Plus className="h-3 w-3" />
                      Nuevo proveedor
                    </button>
                  </div>
                  <select
                    value={supId}
                    onChange={(e) => setSupId(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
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

              {/* Nota */}
              <div className="relative">
                <StickyNote className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Nota opcional (ej. precio mayoreo, promoción)..."
                  value={priceNote}
                  onChange={(e) => setPriceNote(e.target.value)}
                  className={`${inputClass} pl-8`}
                />
              </div>
            </div>

            {/* Pinned Footer with Live Normalized Unit Price */}
            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Costo unitario
                </p>
                <p className="text-xl font-bold text-slate-900 tabular-nums leading-tight">
                  {previewUnitPrice !== null && selectedIngredient ? (
                    <>
                      {formatMXN(previewUnitPrice)}
                      <span className="text-xs font-medium text-slate-400">
                        {" "}
                        /{selectedIngredient.baseUnit}
                      </span>
                    </>
                  ) : (
                    "—"
                  )}
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Guardar precio
              </button>
            </div>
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
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              <div className={cardClass}>
                <div>
                  <label className={labelClass}>Insumo</label>
                  <select
                    value={ingId}
                    onChange={(e) => setIngId(e.target.value)}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name} · En stock: {i.stockQuantity ?? 0} {i.baseUnit}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setStockMode("add")}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      stockMode === "add"
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Sumar / Restar
                  </button>
                  <button
                    type="button"
                    onClick={() => setStockMode("set")}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      stockMode === "set"
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    Fijar exacto
                  </button>
                </div>
              </div>

              <div className={`${cardClass} text-center`}>
                <label className={labelClass}>
                  Cantidad ({selectedIngredient?.baseUnit ?? "unid."})
                </label>
                <input
                  type="number"
                  step="0.5"
                  required
                  autoFocus
                  placeholder="0"
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  className="w-36 mx-auto bg-slate-50 border border-slate-200 rounded-xl h-12 text-2xl font-bold text-slate-900 text-center tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                />
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  {[-1, 1, 5, 10].map((step) => (
                    <button
                      key={step}
                      type="button"
                      onClick={() =>
                        setStockQty(String((parseFloat(stockQty) || 0) + step))
                      }
                      className="cursor-pointer h-8 px-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:border-slate-300 active:scale-90 transition-all duration-150"
                    >
                      {step > 0 ? `+${step}` : step}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Quedará en stock
                </p>
                <p className="text-xl font-bold text-emerald-600 tabular-nums leading-tight">
                  {previewNextStock !== null && selectedIngredient
                    ? `${previewNextStock} ${selectedIngredient.baseUnit}`
                    : "—"}
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Actualizar
              </button>
            </div>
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
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              <div className={cardClass}>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTxType("expense");
                      setTxCategory("insumos");
                    }}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      txType === "expense"
                        ? "bg-rose-600 text-white border-rose-600 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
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
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      txType === "income"
                        ? "bg-emerald-600 text-white border-emerald-600 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Ingreso
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Monto (MXN)</label>
                    <div className="relative">
                      <span className="text-xs font-semibold text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
                        $
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        autoFocus
                        placeholder="0.00"
                        value={txAmount}
                        onChange={(e) => setTxAmount(e.target.value)}
                        className={`${inputClass} pl-7 font-semibold tabular-nums`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={txCategory}
                      onChange={(e) =>
                        setTxCategory(e.target.value as TransactionCategory)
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
                </div>
              </div>

              <div className={cardClass}>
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
                          className={`cursor-pointer h-9 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                            txMethod === m.value
                              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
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
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {txType === "expense" ? "Egreso" : "Ingreso"} ·{" "}
                  {activeSeason?.name}
                </p>
                <p
                  className={`text-xl font-bold tabular-nums leading-tight ${
                    txType === "expense" ? "text-rose-600" : "text-emerald-600"
                  }`}
                >
                  {txType === "expense" ? "-" : "+"}
                  {formatMXN(parseFloat(txAmount) || 0)}
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Guardar
              </button>
            </div>
          </form>
        ) : renderedModal === "payment" ? (
          /* ================= MODAL 4: REGISTRAR PAGO ================= */
          pendingOrders.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <CheckCircle2 className="h-9 w-9 text-emerald-500 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">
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
              className="flex-1 min-h-0 flex flex-col overflow-hidden"
            >
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                <div className={cardClass}>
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
                              Math.max(
                                0,
                                o.totalAmount - getOrderPaidAmount(o)
                              )
                            )
                          );
                        }
                      }}
                      className={`${inputClass} cursor-pointer`}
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

                  <div>
                    <label className={labelClass}>Monto recibido (MXN)</label>
                    <div className="relative">
                      <span className="text-xs font-semibold text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2">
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
                        className={`${inputClass} pl-7 font-semibold tabular-nums`}
                      />
                    </div>
                  </div>
                </div>

                <div className={cardClass}>
                  <label className={labelClass}>Método</label>
                  <div className="grid grid-cols-3 gap-2">
                    {PAYMENT_METHOD_PILLS.map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setPayMethod(m.value)}
                          className={`cursor-pointer h-9 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                            payMethod === m.value
                              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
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

              <div className={footerClass}>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Saldo tras abono
                  </p>
                  <p
                    className={`text-xl font-bold tabular-nums leading-tight ${
                      payRemainingAfter === 0
                        ? "text-emerald-600"
                        : "text-slate-900"
                    }`}
                  >
                    {payRemainingAfter === 0
                      ? "Liquidado ✓"
                      : formatMXN(payRemainingAfter ?? 0)}
                  </p>
                </div>
                <button type="submit" className={ctaClass}>
                  Registrar pago
                </button>
              </div>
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
                address: cliAddress.trim(),
                dietaryNotes: cliDietary.trim(),
                notes: "",
              });
              finishQuickSave("Cliente guardado");
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              <div className={cardClass}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                </div>

                <div>
                  <label className={labelClass}>Dirección habitual</label>
                  <div className="relative">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Calle, número, colonia..."
                      value={cliAddress}
                      onChange={(e) => setCliAddress(e.target.value)}
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>
              </div>

              <div className={cardClass}>
                <label className={`${labelClass} inline-flex items-center gap-1`}>
                  <AlertCircle className="h-3 w-3 text-amber-500" />
                  Preferencias o alergias
                </label>
                <input
                  type="text"
                  placeholder="Ej. Sin pasas, salsa aparte, poca sal..."
                  value={cliDietary}
                  onChange={(e) => setCliDietary(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Directorio CRM
                </p>
                <p className="text-sm font-semibold text-slate-800">
                  {clients.length} clientes actuales
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Guardar cliente
              </button>
            </div>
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
                hours: supHours.trim(),
                paymentMethods: "",
                notes: "",
                isFavorite: false,
              });
              finishQuickSave("Proveedor guardado");
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              <div className={cardClass}>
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
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={supCat}
                      onChange={(e) =>
                        setSupCat(e.target.value as SupplierCategory)
                      }
                      className={`${inputClass} cursor-pointer`}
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
              </div>

              <div className={cardClass}>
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
                <div>
                  <label className={labelClass}>Horarios (opcional)</label>
                  <div className="relative">
                    <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Ej. Lun–Dom 7:00 a 16:00"
                      value={supHours}
                      onChange={(e) => setSupHours(e.target.value)}
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Catálogo
                </p>
                <p className="text-sm font-semibold text-slate-800">
                  {suppliers.length} proveedores
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Guardar proveedor
              </button>
            </div>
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
              finishQuickSave("Nota guardada");
            }}
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
              <div className={cardClass}>
                <div>
                  <label className={labelClass}>Título</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Confirmar lomos con Don Ernesto"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Detalle</label>
                  <textarea
                    rows={4}
                    placeholder="Escribe libremente como en tu libreta..."
                    value={noteContent}
                    onChange={(e) => setNoteContent(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150"
                  />
                </div>
                <div>
                  <label className={labelClass}>Etiquetas (opcional)</label>
                  <div className="relative">
                    <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="compras, recetas, urgente"
                      value={noteTags}
                      onChange={(e) => setNoteTags(e.target.value)}
                      className={`${inputClass} pl-8`}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={footerClass}>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Cuaderno digital
                </p>
                <p className="text-sm font-semibold text-slate-800">
                  {activeSeason?.name ?? "General"}
                </p>
              </div>
              <button type="submit" className={ctaClass}>
                Guardar nota
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
