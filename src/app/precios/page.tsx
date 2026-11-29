"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  TrendingUp,
  TrendingDown,
  Minus,
  Store,
  History,
  Trash2,
  X,
  Tag,
  Calendar,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  BASE_UNITS,
  INGREDIENT_CATEGORIES,
  calculateNormalizedUnitPrice,
  formatMXN,
  formatShortDate,
  getIngredientCategoryLabel,
  type BaseUnit,
  type IngredientCategory,
  type PriceEntryType,
} from "@/types/gastrelia";

export default function PreciosPage() {
  const {
    ingredients,
    suppliers,
    seasons,
    activeSeason,
    addIngredient,
    deleteIngredient,
    addPriceEntry,
    deletePriceEntry,
    getIngredientPriceSummary,
    getIngredientPriceHistory,
  } = useGastrelia();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string>(
    ingredients[0]?.id ?? ""
  );

  // New Ingredient Modal
  const [showNewIngModal, setShowNewIngModal] = useState(false);
  const [newIngName, setNewIngName] = useState("");
  const [newIngCat, setNewIngCat] = useState<IngredientCategory>("proteinas");
  const [newIngUnit, setNewIngUnit] = useState<BaseUnit>("kg");
  const [newIngSupplier, setNewIngSupplier] = useState("");
  const [newIngNotes, setNewIngNotes] = useState("");

  // New Price Entry Form (inline in detail panel)
  const [showPriceForm, setShowPriceForm] = useState(false);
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

  const filteredIngredients = useMemo(() => {
    return ingredients.filter((ing) => {
      const matchesCat =
        categoryFilter === "all" || ing.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        ing.name.toLowerCase().includes(q) ||
        ing.notes.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [ingredients, categoryFilter, search]);

  const selectedIngredient = useMemo(() => {
    return (
      ingredients.find((i) => i.id === selectedId) ??
      filteredIngredients[0] ??
      null
    );
  }, [ingredients, selectedId, filteredIngredients]);

  const selectedHistory = useMemo(
    () =>
      selectedIngredient
        ? getIngredientPriceHistory(selectedIngredient.id)
        : [],
    [selectedIngredient, getIngredientPriceHistory]
  );

  const selectedSummary = useMemo(
    () =>
      selectedIngredient
        ? getIngredientPriceSummary(selectedIngredient.id)
        : null,
    [selectedIngredient, getIngredientPriceSummary]
  );

  const maxHistoryUnitPrice = useMemo(() => {
    if (!selectedHistory.length) return 1;
    return Math.max(...selectedHistory.map((h) => h.unitPrice), 1);
  }, [selectedHistory]);

  const openPriceFormForSelected = () => {
    if (!selectedIngredient) return;
    setPkgUnit(selectedIngredient.baseUnit);
    setPkgQty("1");
    setPriceSupplierId(selectedIngredient.preferredSupplierId ?? "");
    setPriceSeasonId(activeSeason?.id ?? "");
    setPriceDate(new Date().toISOString().slice(0, 10));
    setPriceVal("");
    setPriceNotes("");
    setShowPriceForm(true);
  };

  const handleCreateIngredient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIngName.trim()) return;
    const created = addIngredient({
      name: newIngName.trim(),
      category: newIngCat,
      baseUnit: newIngUnit,
      preferredSupplierId: newIngSupplier || undefined,
      notes: newIngNotes.trim(),
    });
    setSelectedId(created.id);
    setNewIngName("");
    setNewIngNotes("");
    setShowNewIngModal(false);
  };

  const handleAddPrice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedIngredient) return;
    const numPrice = parseFloat(priceVal);
    const numQty = parseFloat(pkgQty) || 1;
    if (isNaN(numPrice) || numPrice <= 0) return;

    addPriceEntry({
      ingredientId: selectedIngredient.id,
      supplierId: priceSupplierId || undefined,
      seasonId: priceSeasonId || activeSeason?.id,
      price: numPrice,
      packageQuantity: numQty,
      packageUnit: pkgUnit,
      entryType: priceType,
      recordedAt: priceDate,
      notes: priceNotes.trim(),
    });
    setShowPriceForm(false);
    setPriceVal("");
    setPriceNotes("");
  };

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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Insumos y Versionamiento de Precios
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Controla cuánto cuesta cada ingrediente hoy, cuánto costaba en años
            anteriores y dónde conviene comprarlo.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewIngModal(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] active:scale-[0.98] transition shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Nuevo insumo
        </button>
      </div>

      {/* Search & Category Chips */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#8A8077] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar lomo, mantequilla, charolas..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E7DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
          />
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E7DDD0] text-sm text-[#231F1D] focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
        >
          <option value="all">Todas las categorías</option>
          {INGREDIENT_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {/* Master-Detail Layout (optimized for iPad Landscape!) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List: Ingredients */}
        <div className="lg:col-span-5 space-y-2.5">
          {filteredIngredients.length === 0 ? (
            <div className="rounded-2xl bg-white border border-[#E7DDD0] p-8 text-center">
              <p className="text-sm text-[#6E655D]">
                No se encontraron insumos con ese filtro.
              </p>
            </div>
          ) : (
            filteredIngredients.map((ing) => {
              const summary = getIngredientPriceSummary(ing.id);
              const isSelected = selectedIngredient?.id === ing.id;
              const prefSupplier = suppliers.find(
                (s) => s.id === ing.preferredSupplierId
              );

              return (
                <button
                  key={ing.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(ing.id);
                    setShowPriceForm(false);
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition active:scale-[0.99] ${
                    isSelected
                      ? "bg-[#1E3A2F] text-white border-[#1E3A2F] shadow-md"
                      : "bg-white text-[#231F1D] border-[#E7DDD0] hover:border-[#C6924A]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-base leading-snug truncate">
                        {ing.name}
                      </p>
                      <p
                        className={`text-xs mt-0.5 ${
                          isSelected ? "text-[#C8D5CE]" : "text-[#6E655D]"
                        }`}
                      >
                        {getIngredientCategoryLabel(ing.category)}
                        {prefSupplier ? ` · ${prefSupplier.name}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      {summary.latest ? (
                        <>
                          <p className="font-bold text-base tabular-nums">
                            {formatMXN(summary.latest.unitPrice)}
                          </p>
                          <p
                            className={`text-[11px] ${
                              isSelected ? "text-[#D4A373]" : "text-[#6E655D]"
                            }`}
                          >
                            por {ing.baseUnit}
                          </p>
                        </>
                      ) : (
                        <span
                          className={`text-xs italic ${
                            isSelected ? "text-[#C8D5CE]" : "text-[#8A8077]"
                          }`}
                        >
                          Sin precio
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        isSelected ? "text-[#C8D5CE]" : "text-[#6E655D]"
                      }`}
                    >
                      <History className="h-3.5 w-3.5" />
                      {summary.historyCount}{" "}
                      {summary.historyCount === 1 ? "versión" : "versiones"}
                    </span>

                    {summary.changePct !== null && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold px-2 py-0.5 rounded-full ${
                          summary.changePct > 0
                            ? isSelected
                              ? "bg-[#B85D3B]/30 text-[#FFD4C4]"
                              : "bg-[#B85D3B]/10 text-[#B85D3B]"
                            : summary.changePct < 0
                            ? isSelected
                              ? "bg-emerald-400/20 text-emerald-200"
                              : "bg-emerald-50 text-emerald-700"
                            : isSelected
                            ? "bg-white/10 text-white"
                            : "bg-stone-100 text-stone-600"
                        }`}
                      >
                        {summary.changePct > 0 ? (
                          <TrendingUp className="h-3 w-3" />
                        ) : summary.changePct < 0 ? (
                          <TrendingDown className="h-3 w-3" />
                        ) : (
                          <Minus className="h-3 w-3" />
                        )}
                        {summary.changePct > 0 ? "+" : ""}
                        {summary.changePct}%
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right Detail: Selected Ingredient Price History & Chart */}
        <div className="lg:col-span-7">
          {selectedIngredient ? (
            <div className="rounded-3xl bg-white border border-[#E7DDD0] shadow-xs overflow-hidden">
              {/* Detail Header */}
              <div className="p-5 sm:p-6 border-b border-[#E7DDD0] bg-[#FAF6F0]/60">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B85D3B] bg-[#B85D3B]/10 px-2.5 py-1 rounded-full">
                      <Tag className="h-3 w-3" />
                      {getIngredientCategoryLabel(selectedIngredient.category)}
                    </span>
                    <h2 className="font-display text-2xl font-semibold text-[#231F1D] mt-2">
                      {selectedIngredient.name}
                    </h2>
                    {selectedIngredient.notes && (
                      <p className="text-sm text-[#6E655D] mt-1">
                        {selectedIngredient.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={openPriceFormForSelected}
                      className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center gap-1.5 hover:bg-[#2C5243] active:scale-[0.98] transition"
                    >
                      <Plus className="h-4 w-4" />
                      Registrar precio
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Eliminar "${selectedIngredient.name}" y todo su historial de precios?`
                          )
                        ) {
                          deleteIngredient(selectedIngredient.id);
                        }
                      }}
                      className="h-11 w-11 rounded-xl border border-[#E7DDD0] text-[#8A8077] hover:text-red-600 hover:border-red-200 flex items-center justify-center transition"
                      aria-label="Eliminar insumo"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* KPI Strip */}
                <div className="grid grid-cols-3 gap-3 mt-5">
                  <div className="rounded-2xl bg-white border border-[#E7DDD0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
                      Precio actual
                    </p>
                    <p className="text-lg sm:text-xl font-bold text-[#1E3A2F] mt-1 tabular-nums">
                      {selectedSummary?.latest
                        ? formatMXN(selectedSummary.latest.unitPrice)
                        : "—"}
                    </p>
                    <p className="text-[11px] text-[#8A8077]">
                      por {selectedIngredient.baseUnit}
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-[#E7DDD0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
                      Variación reciente
                    </p>
                    <p
                      className={`text-lg sm:text-xl font-bold mt-1 tabular-nums ${
                        selectedSummary?.changePct &&
                        selectedSummary.changePct > 0
                          ? "text-[#B85D3B]"
                          : selectedSummary?.changePct &&
                            selectedSummary.changePct < 0
                          ? "text-emerald-700"
                          : "text-[#231F1D]"
                      }`}
                    >
                      {selectedSummary?.changePct !== null &&
                      selectedSummary?.changePct !== undefined
                        ? `${selectedSummary.changePct > 0 ? "+" : ""}${
                            selectedSummary.changePct
                          }%`
                        : "—"}
                    </p>
                    <p className="text-[11px] text-[#8A8077]">
                      vs. registro previo
                    </p>
                  </div>

                  <div className="rounded-2xl bg-white border border-[#E7DDD0] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E655D]">
                      Mínimo histórico
                    </p>
                    <p className="text-lg sm:text-xl font-bold text-[#231F1D] mt-1 tabular-nums">
                      {selectedSummary?.lowestUnitPrice !== null &&
                      selectedSummary?.lowestUnitPrice !== undefined
                        ? formatMXN(selectedSummary.lowestUnitPrice)
                        : "—"}
                    </p>
                    <p className="text-[11px] text-[#8A8077]">
                      mejor precio visto
                    </p>
                  </div>
                </div>
              </div>

              {/* Inline Add Price Form */}
              {showPriceForm && (
                <form
                  onSubmit={handleAddPrice}
                  className="p-5 sm:p-6 bg-[#F4EDE3]/60 border-b border-[#E7DDD0] space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-sm text-[#1E3A2F]">
                      Nueva versión de precio para {selectedIngredient.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setShowPriceForm(false)}
                      className="text-xs text-[#6E655D] hover:text-[#231F1D]"
                    >
                      Cancelar
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Precio pagado/cotizado (MXN)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="Ej. 475.00"
                        value={priceVal}
                        onChange={(e) => setPriceVal(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Cantidad
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={pkgQty}
                        onChange={(e) => setPkgQty(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Unidad
                      </label>
                      <select
                        value={pkgUnit}
                        onChange={(e) => setPkgUnit(e.target.value as BaseUnit)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      >
                        {BASE_UNITS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {previewUnitPrice !== null && (
                    <div className="text-xs text-[#1E3A2F] bg-[#1E3A2F]/10 px-3.5 py-2 rounded-xl font-medium">
                      Costo normalizado:{" "}
                      <strong>
                        {formatMXN(previewUnitPrice)} /{" "}
                        {selectedIngredient.baseUnit}
                      </strong>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Proveedor
                      </label>
                      <select
                        value={priceSupplierId}
                        onChange={(e) => setPriceSupplierId(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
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
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Fecha
                      </label>
                      <input
                        type="date"
                        value={priceDate}
                        onChange={(e) => setPriceDate(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Tipo
                      </label>
                      <select
                        value={priceType}
                        onChange={(e) =>
                          setPriceType(e.target.value as PriceEntryType)
                        }
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      >
                        <option value="purchase">Compra real</option>
                        <option value="quote">Cotización</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Temporada
                      </label>
                      <select
                        value={priceSeasonId}
                        onChange={(e) => setPriceSeasonId(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      >
                        {seasons.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                        Nota (opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Precio mayoreo, promoción..."
                        value={priceNotes}
                        onChange={(e) => setPriceNotes(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
                  >
                    Guardar nueva versión de precio
                  </button>
                </form>
              )}

              {/* Visual Price Evolution Bars */}
              {selectedHistory.length > 0 && (
                <div className="p-5 sm:p-6 border-b border-[#E7DDD0]">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E655D] mb-4">
                    Evolución histórica ({selectedIngredient.baseUnit})
                  </h3>
                  <div className="space-y-3">
                    {[...selectedHistory].reverse().map((entry) => {
                      const pct = Math.max(
                        12,
                        Math.round(
                          (entry.unitPrice / maxHistoryUnitPrice) * 100
                        )
                      );
                      const season = seasons.find(
                        (s) => s.id === entry.seasonId
                      );
                      return (
                        <div key={entry.id} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-medium text-[#231F1D]">
                              {formatShortDate(entry.recordedAt)}
                              {season ? ` · ${season.name}` : ""}
                            </span>
                            <span className="font-bold text-[#1E3A2F] tabular-nums">
                              {formatMXN(entry.unitPrice)} /{" "}
                              {selectedIngredient.baseUnit}
                            </span>
                          </div>
                          <div className="h-3 w-full rounded-full bg-[#F4EDE3] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#1E3A2F] to-[#C6924A] transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Full Timeline */}
              <div className="p-5 sm:p-6">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E655D] mb-4">
                  Historial detallado ({selectedHistory.length})
                </h3>
                {selectedHistory.length === 0 ? (
                  <p className="text-sm text-[#6E655D] py-6 text-center">
                    Aún no hay precios registrados para este insumo. Toca
                    &ldquo;Registrar precio&rdquo; para empezar su historial.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {selectedHistory.map((entry) => {
                      const sup = suppliers.find(
                        (s) => s.id === entry.supplierId
                      );
                      const season = seasons.find(
                        (s) => s.id === entry.seasonId
                      );
                      return (
                        <div
                          key={entry.id}
                          className="p-4 rounded-2xl bg-[#FAF6F0]/70 border border-[#E7DDD0] flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-base text-[#1E3A2F] tabular-nums">
                                {formatMXN(entry.unitPrice)} /{" "}
                                {selectedIngredient.baseUnit}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                                  entry.entryType === "purchase"
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-amber-50 text-amber-800"
                                }`}
                              >
                                {entry.entryType === "purchase"
                                  ? "Compra"
                                  : "Cotización"}
                              </span>
                              {season && (
                                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#E7DDD0]/70 text-[#231F1D]">
                                  {season.name}
                                </span>
                              )}
                            </div>

                            <p className="text-xs text-[#6E655D] flex flex-wrap items-center gap-x-3 gap-y-1">
                              <span className="inline-flex items-center gap-1">
                                <Calendar className="h-3.5 w-3.5" />
                                {formatShortDate(entry.recordedAt)}
                              </span>
                              {sup && (
                                <span className="inline-flex items-center gap-1">
                                  <Store className="h-3.5 w-3.5" />
                                  {sup.name}
                                </span>
                              )}
                              {entry.packageQuantity !== 1 && (
                                <span>
                                  ({formatMXN(entry.price)} por{" "}
                                  {entry.packageQuantity} {entry.packageUnit})
                                </span>
                              )}
                            </p>

                            {entry.notes && (
                              <p className="text-xs text-[#231F1D]/80 pt-0.5">
                                {entry.notes}
                              </p>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => deletePriceEntry(entry.id)}
                            className="h-9 w-9 rounded-lg text-[#8A8077] hover:text-red-600 hover:bg-red-50 flex items-center justify-center shrink-0 transition"
                            aria-label="Eliminar registro"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center">
              <p className="text-sm text-[#6E655D]">
                Selecciona un insumo para ver su historial de precios.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Modal: Nuevo Insumo */}
      {showNewIngModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowNewIngModal(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                Nuevo insumo o empaque
              </h2>
              <button
                type="button"
                onClick={() => setShowNewIngModal(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleCreateIngredient}
              className="p-5 space-y-4 pb-safe"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Nombre del insumo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Pierna de cerdo sin hueso"
                  value={newIngName}
                  onChange={(e) => setNewIngName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Categoría
                  </label>
                  <select
                    value={newIngCat}
                    onChange={(e) =>
                      setNewIngCat(e.target.value as IngredientCategory)
                    }
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  >
                    {INGREDIENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Unidad base
                  </label>
                  <select
                    value={newIngUnit}
                    onChange={(e) => setNewIngUnit(e.target.value as BaseUnit)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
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
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Proveedor preferido (opcional)
                </label>
                <select
                  value={newIngSupplier}
                  onChange={(e) => setNewIngSupplier(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                >
                  <option value="">Sin asignar</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Notas de compra / calidad
                </label>
                <input
                  type="text"
                  placeholder="Ej. Pedir limpia y en piezas de 3 kg..."
                  value={newIngNotes}
                  onChange={(e) => setNewIngNotes(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                Guardar insumo
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
