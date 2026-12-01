"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  X,
  ArrowLeft,
  TrendingUp,
  Package,
  ChevronRight,
  Receipt,
  FileText,
  History,
  SlidersHorizontal,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import { useConfirm } from "@/lib/confirm-dialog";
import {
  BASE_UNITS,
  INGREDIENT_CATEGORIES,
  calculateNormalizedUnitPrice,
  formatMXN,
  formatShortDate,
  getIngredientCategoryLabel,
  type BaseUnit,
  type Ingredient,
  type IngredientCategory,
  type PriceEntryType,
} from "@/types/gastrelia";

const CATEGORY_DOT_MAP: Record<IngredientCategory, string> = {
  proteinas: "bg-rose-500",
  lacteos: "bg-amber-400",
  frutas_verduras: "bg-emerald-500",
  especias_secos: "bg-orange-500",
  abarrotes: "bg-indigo-500",
  empaques: "bg-slate-500",
  bebidas_licores: "bg-violet-500",
  consumibles: "bg-sky-500",
};

const PRICE_FILTER_OPTIONS = [
  { value: "all", label: "Todas las categorías", dotClass: "bg-slate-400" },
  ...INGREDIENT_CATEGORIES.map((c) => ({
    value: c.value,
    label: c.label,
    dotClass: CATEGORY_DOT_MAP[c.value],
  })),
];

export default function PreciosPage() {
  const {
    ingredients,
    suppliers,
    seasons,
    activeSeason,
    addIngredient,
    deleteIngredient,
    adjustIngredientStock,
    setIngredientStock,
    addPriceEntry,
    deletePriceEntry,
    getIngredientPriceSummary,
    getIngredientPriceHistory,
  } = useGastrelia();

  const { setFilterConfig, setHideDock } = useFloatingFilter();
  const confirm = useConfirm();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Ingredient Detail Modal (delegated cleanly with blur!)
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedIng, setRenderedIng] = useState<Ingredient | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevDetailIdRef = useRef<string | null>(null);
  const [detailTab, setDetailTab] = useState<"summary" | "history">("summary");
  const [addingPrice, setAddingPrice] = useState(false);

  // Nested Price Form State
  const [priceVal, setPriceVal] = useState("");
  const [pkgQty, setPkgQty] = useState("1");
  const [pkgUnit, setPkgUnit] = useState<BaseUnit>("kg");
  const [priceSupplierId, setPriceSupplierId] = useState("");
  const [priceSeasonId, setPriceSeasonId] = useState(activeSeason?.id ?? "");
  const [priceType, setPriceType] = useState<PriceEntryType>("purchase");
  const [priceDate, setPriceDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [priceNotes, setPriceNotes] = useState("");

  // New Ingredient Modal
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [newModalClosing, setNewModalClosing] = useState(false);
  const [newIngName, setNewIngName] = useState("");
  const [newIngCat, setNewIngCat] = useState<IngredientCategory>("proteinas");
  const [newIngUnit, setNewIngUnit] = useState<BaseUnit>("kg");
  const [newIngSupplier, setNewIngSupplier] = useState("");

  // Register contextual white Filter FAB
  useEffect(() => {
    setFilterConfig({
      title: "Filtrar insumos por categoría",
      value: categoryFilter,
      options: PRICE_FILTER_OPTIONS,
      onChange: setCategoryFilter,
    });
    return () => setFilterConfig(null);
  }, [categoryFilter, setFilterConfig]);

  // Hide dock when any modal is open
  useEffect(() => {
    setHideDock(selectedId !== null || newModalOpen);
    return () => setHideDock(false);
  }, [selectedId, newModalOpen, setHideDock]);

  // Keep renderedIng synced with live store updates
  const liveSelectedIng = useMemo(
    () => (selectedId ? ingredients.find((i) => i.id === selectedId) ?? null : null),
    [ingredients, selectedId]
  );

  useEffect(() => {
    if (liveSelectedIng) {
      if (liveSelectedIng.id !== prevDetailIdRef.current) {
        setDetailTab("summary");
        setAddingPrice(false);
      }
      prevDetailIdRef.current = liveSelectedIng.id;
      setRenderedIng(liveSelectedIng);
      setDetailClosing(false);
    } else if (prevDetailIdRef.current) {
      prevDetailIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveSelectedIng]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedIng(null);
      setAddingPrice(false);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  const closeNewModal = () => {
    if (!newModalOpen || newModalClosing) return;
    setNewModalClosing(true);
  };

  useEffect(() => {
    if (!newModalClosing) return;
    const t = setTimeout(() => {
      setNewModalOpen(false);
      setNewModalClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [newModalClosing]);

  useEffect(() => {
    if (!renderedIng && !newModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (newModalOpen) setNewModalClosing(true);
        else setSelectedId(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedIng, newModalOpen]);

  const filteredIngredients = useMemo(() => {
    return ingredients.filter((ing) => {
      const matchesCat =
        categoryFilter === "all" || ing.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || ing.name.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [ingredients, categoryFilter, search]);

  const selectedHistory = useMemo(
    () => (renderedIng ? getIngredientPriceHistory(renderedIng.id) : []),
    [renderedIng, getIngredientPriceHistory]
  );

  const selectedSummary = useMemo(
    () => (renderedIng ? getIngredientPriceSummary(renderedIng.id) : null),
    [renderedIng, getIngredientPriceSummary]
  );

  const openNestedPriceForm = () => {
    if (!renderedIng) return;
    setPkgUnit(renderedIng.baseUnit);
    setPkgQty("1");
    setPriceSupplierId(renderedIng.preferredSupplierId ?? "");
    setPriceSeasonId(activeSeason?.id ?? "");
    setPriceType("purchase");
    setPriceDate(new Date().toISOString().slice(0, 10));
    setPriceVal("");
    setPriceNotes("");
    setAddingPrice(true);
  };

  const handleAddPrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renderedIng) return;
    const numPrice = parseFloat(priceVal);
    const numQty = parseFloat(pkgQty) || 1;
    if (isNaN(numPrice) || numPrice <= 0) return;

    addPriceEntry({
      ingredientId: renderedIng.id,
      supplierId: priceSupplierId || undefined,
      seasonId: priceSeasonId || activeSeason?.id,
      price: numPrice,
      packageQuantity: numQty,
      packageUnit: pkgUnit,
      entryType: priceType,
      recordedAt: priceDate,
      notes: priceNotes.trim(),
    });
    setAddingPrice(false);
    setDetailTab("history");
  };

  const handleCreateIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngName.trim()) return;
    const created = addIngredient({
      name: newIngName.trim(),
      category: newIngCat,
      baseUnit: newIngUnit,
      preferredSupplierId: newIngSupplier || undefined,
      notes: "",
    });
    setNewIngName("");
    setNewIngSupplier("");
    closeNewModal();
    setTimeout(() => setSelectedId(created.id), 250);
  };

  const previewUnitPrice = useMemo(() => {
    if (!renderedIng) return null;
    const p = parseFloat(priceVal);
    const q = parseFloat(pkgQty);
    if (isNaN(p) || p <= 0 || isNaN(q) || q <= 0) return null;
    return calculateNormalizedUnitPrice(p, q, pkgUnit, renderedIng.baseUnit);
  }, [priceVal, pkgQty, pkgUnit, renderedIng]);

  const inputClass =
    "w-full h-10 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all";
  const labelClass =
    "block text-xs font-semibold text-slate-600 mb-1.5";

  const activeCategoryLabel =
    categoryFilter === "all"
      ? null
      : getIngredientCategoryLabel(categoryFilter as IngredientCategory);

  return (
    <div className="space-y-5 min-w-0">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
            Insumos y Precios
          </h1>
          {activeCategoryLabel && (
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className="cursor-pointer h-7 px-2.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 active:scale-95 inline-flex items-center gap-1 transition-all"
            >
              {activeCategoryLabel}
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo..."
              className="h-10 pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 w-full sm:w-60 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setNewModalClosing(false);
              setNewModalOpen(true);
            }}
            className="cursor-pointer h-10 px-4 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-semibold hover:bg-slate-800 active:scale-95 inline-flex items-center gap-1.5 shrink-0 transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>Insumo</span>
          </button>
        </div>
      </div>

      {/* ================= CLEAN, LEGIBLE FULL-WIDTH LIST ================= */}
      {filteredIngredients.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Package className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            Sin resultados
          </p>
          <p className="text-sm text-slate-400">
            Prueba otra búsqueda o cambia el filtro.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs divide-y divide-slate-100">
          {filteredIngredients.map((ing) => {
            const summary = getIngredientPriceSummary(ing.id);
            const stock = ing.stockQuantity ?? 0;

            return (
              <button
                key={ing.id}
                type="button"
                onClick={() => setSelectedId(ing.id)}
                className="cursor-pointer w-full px-5 py-4 flex items-center justify-between gap-4 text-left hover:bg-slate-50/90 active:bg-slate-100/70 transition-colors group"
              >
                {/* Left: Clear Ingredient Name + Category */}
                <div className="min-w-0 flex-1">
                  <p className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                    {ing.name}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5 truncate">
                    {getIngredientCategoryLabel(ing.category)}
                  </p>
                </div>

                {/* Right: Stock Pill + Clean Unit Price + Chevron */}
                <div className="flex items-center gap-3 sm:gap-5 shrink-0">
                  <span
                    className={`hidden sm:inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold tabular-nums ${
                      stock > 0
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-400"
                    }`}
                  >
                    {stock} {ing.baseUnit}
                  </span>

                  <div className="text-right tabular-nums">
                    <p className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                      {summary.latest ? formatMXN(summary.latest.unitPrice) : "—"}
                      <span className="text-xs font-normal text-slate-400 ml-0.5">
                        /{ing.baseUnit}
                      </span>
                    </p>
                    {summary.changePct !== null && summary.changePct !== 0 && (
                      <p
                        className={`text-[11px] font-semibold mt-0.5 ${
                          summary.changePct > 0
                            ? "text-rose-600"
                            : "text-emerald-600"
                        }`}
                      >
                        {summary.changePct > 0 ? "+" : ""}
                        {summary.changePct}%
                      </p>
                    )}
                  </div>

                  <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-slate-500 transition-colors" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* ================= INGREDIENT DETAIL & HISTORY MODAL ================= */}
      {renderedIng && (
        <div
          onClick={() => setSelectedId(null)}
          className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
            detailClosing
              ? "modal-backdrop-out pointer-events-none"
              : "modal-backdrop-in pointer-events-auto"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-lg max-h-[88dvh] sm:max-h-[84dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
              detailClosing ? "modal-card-out" : "modal-card-in"
            }`}
          >
            {/* Pinned Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                {addingPrice ? (
                  <button
                    type="button"
                    onClick={() => setAddingPrice(false)}
                    className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 active:scale-90 flex items-center justify-center shrink-0 transition-all"
                    aria-label="Volver"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                    <TrendingUp className="h-5 w-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                    {addingPrice ? "Registrar precio" : renderedIng.name}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {addingPrice
                      ? renderedIng.name
                      : `${getIngredientCategoryLabel(renderedIng.category)} · Unidad: ${renderedIng.baseUnit}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center shrink-0 transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {addingPrice ? (
              /* ---------- NESTED VIEW: ADD NEW PRICE ENTRY ---------- */
              <form
                onSubmit={handleAddPrice}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 animate-tab-enter">
                  {/* Type Toggle */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPriceType("purchase")}
                      className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                        priceType === "purchase"
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      Compra real
                    </button>
                    <button
                      type="button"
                      onClick={() => setPriceType("quote")}
                      className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                        priceType === "quote"
                          ? "bg-slate-900 text-white border-slate-900"
                          : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                      }`}
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Cotización
                    </button>
                  </div>

                  {/* Price + Qty + Unit */}
                  <div className="grid grid-cols-12 gap-2.5">
                    <div className="col-span-5">
                      <label className={labelClass}>Precio (MXN)</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        autoFocus
                        placeholder="0.00"
                        value={priceVal}
                        onChange={(e) => setPriceVal(e.target.value)}
                        className={`${inputClass} font-semibold tabular-nums`}
                      />
                    </div>
                    <div className="col-span-3">
                      <label className={labelClass}>Cant.</label>
                      <input
                        type="number"
                        step="any"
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

                  {/* Supplier & Date */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelClass}>Proveedor</label>
                      <select
                        value={priceSupplierId}
                        onChange={(e) => setPriceSupplierId(e.target.value)}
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
                    <div>
                      <label className={labelClass}>Fecha</label>
                      <input
                        type="date"
                        value={priceDate}
                        onChange={(e) => setPriceDate(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* Season & Optional Note */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelClass}>Temporada</label>
                      <select
                        value={priceSeasonId}
                        onChange={(e) => setPriceSeasonId(e.target.value)}
                        className={`${inputClass} cursor-pointer`}
                      >
                        {seasons.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Nota</label>
                      <input
                        type="text"
                        placeholder="Opcional"
                        value={priceNotes}
                        onChange={(e) => setPriceNotes(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>

                {/* Pinned Footer with Live Unit Price Preview */}
                <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-4 shrink-0 pb-safe">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Costo unitario
                    </p>
                    <p className="text-lg font-bold text-slate-900 tabular-nums">
                      {previewUnitPrice !== null
                        ? `${formatMXN(previewUnitPrice)} / ${renderedIng.baseUnit}`
                        : "—"}
                    </p>
                  </div>
                  <button
                    type="submit"
                    className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all shadow-sm"
                  >
                    Guardar
                  </button>
                </div>
              </form>
            ) : (
              /* ---------- MAIN VIEW: SEPARATED TABS (RESUMEN | HISTORIAL) ---------- */
              <>
                <div className="px-5 pt-3.5 pb-1 shrink-0">
                  <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                    <div
                      aria-hidden="true"
                      className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
                        detailTab === "history"
                          ? "translate-x-full"
                          : "translate-x-0"
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setDetailTab("summary")}
                      className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        detailTab === "summary"
                          ? "text-slate-900"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600" />
                      Resumen
                    </button>
                    <button
                      type="button"
                      onClick={() => setDetailTab("history")}
                      className={`cursor-pointer relative z-10 h-9 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                        detailTab === "history"
                          ? "text-slate-900"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <History className="h-3.5 w-3.5 text-indigo-600" />
                      Historial ({selectedHistory.length})
                    </button>
                  </div>
                </div>

                <div
                  key={detailTab}
                  className="flex-1 min-h-0 overflow-y-auto px-5 py-4 animate-tab-enter"
                >
                  {detailTab === "summary" ? (
                    <div className="space-y-4">
                      {/* Price Metrics */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4">
                          <p className="text-xs font-medium text-slate-500">
                            Precio actual
                          </p>
                          <p className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                            {selectedSummary?.latest
                              ? formatMXN(selectedSummary.latest.unitPrice)
                              : "—"}
                            <span className="text-xs font-normal text-slate-400 ml-1">
                              /{renderedIng.baseUnit}
                            </span>
                          </p>
                        </div>
                        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4">
                          <p className="text-xs font-medium text-slate-500">
                            Mínimo histórico
                          </p>
                          <p className="text-xl font-bold text-emerald-600 tabular-nums mt-1">
                            {selectedSummary?.lowestUnitPrice !== null &&
                            selectedSummary?.lowestUnitPrice !== undefined
                              ? formatMXN(selectedSummary.lowestUnitPrice)
                              : "—"}
                          </p>
                        </div>
                      </div>

                      {/* Tactile Inventory Stepper */}
                      <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            Inventario actual
                          </p>
                          <p className="text-xs text-slate-500">
                            Existencias en {renderedIng.baseUnit}
                          </p>
                        </div>
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              adjustIngredientStock(renderedIng.id, -1)
                            }
                            className="cursor-pointer h-10 w-10 flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-90 transition-all"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <input
                            type="number"
                            step="any"
                            min="0"
                            value={renderedIng.stockQuantity ?? 0}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => {
                              const v = parseFloat(e.target.value);
                              if (!isNaN(v) && v >= 0) {
                                setIngredientStock(renderedIng.id, v);
                              }
                            }}
                            className="w-16 h-10 bg-transparent text-center text-sm font-bold text-slate-900 tabular-nums focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              adjustIngredientStock(renderedIng.id, 1)
                            }
                            className="cursor-pointer h-10 w-10 flex items-center justify-center text-slate-600 hover:bg-slate-100 active:scale-90 transition-all"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Preferred Supplier Info */}
                      {renderedIng.preferredSupplierId && (
                        <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 px-4 py-3 flex items-center justify-between text-sm">
                          <span className="text-slate-500">
                            Proveedor preferido
                          </span>
                          <span className="font-semibold text-slate-900">
                            {suppliers.find(
                              (s) => s.id === renderedIng.preferredSupplierId
                            )?.name ?? "—"}
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    /* Price History List */
                    <div className="space-y-2">
                      {selectedHistory.map((entry) => {
                        const sup = suppliers.find(
                          (s) => s.id === entry.supplierId
                        );
                        return (
                          <div
                            key={entry.id}
                            className="rounded-2xl bg-slate-50/80 border border-slate-200/70 px-4 py-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-sm font-semibold text-slate-900">
                                  {formatShortDate(entry.recordedAt)}
                                </span>
                                <span
                                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                    entry.entryType === "purchase"
                                      ? "bg-emerald-50 text-emerald-700"
                                      : "bg-amber-50 text-amber-700"
                                  }`}
                                >
                                  {entry.entryType === "purchase"
                                    ? "Compra"
                                    : "Cotización"}
                                </span>
                              </div>
                              <p className="text-xs text-slate-500 mt-0.5 truncate">
                                {sup?.name ?? "Sin proveedor"}
                                {entry.notes ? ` · ${entry.notes}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <div className="text-right tabular-nums">
                                <p className="text-sm font-bold text-slate-900">
                                  {formatMXN(entry.unitPrice)}
                                </p>
                                {entry.packageQuantity !== 1 && (
                                  <p className="text-[11px] text-slate-400">
                                    {formatMXN(entry.price)} /{" "}
                                    {entry.packageQuantity} {entry.packageUnit}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: "¿Eliminar este precio?",
                                    description: `Se eliminará el registro de ${formatMXN(entry.unitPrice)} del historial.`,
                                    confirmLabel: "Eliminar",
                                  });
                                  if (ok) deletePriceEntry(entry.id);
                                }}
                                aria-label="Eliminar registro"
                                className="cursor-pointer h-8 w-8 rounded-lg text-slate-300 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center transition-all"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {selectedHistory.length === 0 && (
                        <p className="py-10 text-center text-sm text-slate-400">
                          Sin precios registrados todavía.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Pinned Footer */}
                <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: `¿Eliminar "${renderedIng.name}"?`,
                        description:
                          "Se eliminará este insumo junto con todo su historial de precios.",
                        confirmLabel: "Eliminar insumo",
                      });
                      if (ok) {
                        deleteIngredient(renderedIng.id);
                        setSelectedId(null);
                      }
                    }}
                    className="cursor-pointer h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-95 inline-flex items-center gap-1.5 transition-all"
                  >
                    <Trash2 className="h-4 w-4" />
                    Eliminar
                  </button>
                  <button
                    type="button"
                    onClick={openNestedPriceForm}
                    className="cursor-pointer flex-1 sm:flex-none h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center justify-center gap-1.5 transition-all"
                  >
                    <Plus className="h-4 w-4" />
                    Registrar precio
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= NEW INGREDIENT MODAL ================= */}
      {newModalOpen && (
        <div
          onClick={closeNewModal}
          className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
            newModalClosing
              ? "modal-backdrop-out pointer-events-none"
              : "modal-backdrop-in pointer-events-auto"
          }`}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden ${
              newModalClosing ? "modal-card-out" : "modal-card-in"
            }`}
          >
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center shrink-0">
                  <Package className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Nuevo insumo
                </h2>
              </div>
              <button
                type="button"
                onClick={closeNewModal}
                className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateIngredient}>
              <div className="p-5 space-y-4">
                <div>
                  <label className={labelClass}>Nombre</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Pierna de cerdo"
                    value={newIngName}
                    onChange={(e) => setNewIngName(e.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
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
                  <label className={labelClass}>Proveedor preferido</label>
                  <select
                    value={newIngSupplier}
                    onChange={(e) => setNewIngSupplier(e.target.value)}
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
              <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 pb-safe">
                <button
                  type="submit"
                  className="cursor-pointer w-full h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all shadow-sm"
                >
                  Guardar insumo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
