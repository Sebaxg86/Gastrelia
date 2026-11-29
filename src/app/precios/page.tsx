"use client";

import React, { useMemo, useState } from "react";
import { Search, Plus, Trash2, X } from "lucide-react";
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
    adjustIngredientStock,
    setIngredientStock,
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

  const [showNewIngModal, setShowNewIngModal] = useState(false);
  const [newIngName, setNewIngName] = useState("");
  const [newIngCat, setNewIngCat] = useState<IngredientCategory>("proteinas");
  const [newIngUnit, setNewIngUnit] = useState<BaseUnit>("kg");
  const [newIngSupplier, setNewIngSupplier] = useState("");
  const [newIngNotes, setNewIngNotes] = useState("");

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

  const inputClass =
    "w-full h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500";

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Insumos y Precios
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo..."
              className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-44 sm:w-56 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
            />
          </div>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/25"
          >
            <option value="all">Todas las categorías</option>
            {INGREDIENT_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowNewIngModal(true)}
            className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 transition"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo insumo
          </button>
        </div>
      </div>

      {/* Main Table + Side Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Crisp Ingredients Table */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">Insumo</th>
                  <th className="py-2.5 px-3 font-semibold hidden sm:table-cell">
                    Proveedor
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    Stock
                  </th>
                  <th className="py-2.5 px-3 font-semibold text-right">
                    Actual
                  </th>
                  <th className="py-2.5 px-4 font-semibold text-right">
                    Cambio
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredIngredients.map((ing) => {
                  const summary = getIngredientPriceSummary(ing.id);
                  const isSelected = selectedIngredient?.id === ing.id;
                  const sup = suppliers.find(
                    (s) => s.id === ing.preferredSupplierId
                  );
                  return (
                    <tr
                      key={ing.id}
                      onClick={() => {
                        setSelectedId(ing.id);
                        setShowPriceForm(false);
                      }}
                      className={`cursor-pointer transition ${
                        isSelected
                          ? "bg-indigo-50/70"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <p
                          className={`font-medium ${
                            isSelected ? "text-indigo-950" : "text-slate-900"
                          }`}
                        >
                          {ing.name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {getIngredientCategoryLabel(ing.category)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-slate-600 hidden sm:table-cell">
                        {sup?.name ?? "—"}
                      </td>
                      <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded font-medium ${
                            (ing.stockQuantity ?? 0) > 0
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {ing.stockQuantity ?? 0} {ing.baseUnit}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                        {summary.latest
                          ? formatMXN(summary.latest.unitPrice)
                          : "—"}
                        <span className="text-slate-400 font-normal">
                          /{ing.baseUnit}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {summary.changePct !== null ? (
                          <span
                            className={`inline-block text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                              summary.changePct > 0
                                ? "bg-rose-50 text-rose-700"
                                : summary.changePct < 0
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {summary.changePct > 0 ? "+" : ""}
                            {summary.changePct}%
                          </span>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredIngredients.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-slate-400"
                    >
                      Sin resultados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: History Inspector */}
        <div className="xl:col-span-5">
          {selectedIngredient ? (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Top Bar */}
              <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {selectedIngredient.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Unidad base: {selectedIngredient.baseUnit}
                    {selectedSummary?.lowestUnitPrice !== null &&
                    selectedSummary?.lowestUnitPrice !== undefined
                      ? ` · Mínimo histórico: ${formatMXN(
                          selectedSummary.lowestUnitPrice
                        )}`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={openPriceFormForSelected}
                    className="h-8 px-3 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1 hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Precio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        window.confirm(
                          `¿Eliminar "${selectedIngredient.name}"?`
                        )
                      ) {
                        deleteIngredient(selectedIngredient.id);
                      }
                    }}
                    className="h-8 w-8 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 flex items-center justify-center"
                    aria-label="Eliminar insumo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Quick Inventory Control Strip */}
              <div className="px-4 py-2.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Inventario actual
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      adjustIngredientStock(selectedIngredient.id, -1)
                    }
                    className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    value={selectedIngredient.stockQuantity ?? 0}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!isNaN(v) && v >= 0) {
                        setIngredientStock(selectedIngredient.id, v);
                      }
                    }}
                    className="w-16 h-7 rounded-md border border-slate-200 bg-white text-center text-xs font-semibold text-slate-900 tabular-nums"
                  />
                  <span className="text-xs text-slate-500">
                    {selectedIngredient.baseUnit}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      adjustIngredientStock(selectedIngredient.id, 1)
                    }
                    className="h-7 w-7 rounded-md border border-slate-200 bg-white text-slate-700 font-semibold hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Inline Add Price Form */}
              {showPriceForm && (
                <form
                  onSubmit={handleAddPrice}
                  className="p-4 bg-slate-50 border-b border-slate-200 space-y-3"
                >
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                        Precio (MXN)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        placeholder="185.00"
                        value={priceVal}
                        onChange={(e) => setPriceVal(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                        Cant.
                      </label>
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
                      <label className="block text-[10px] font-semibold uppercase text-slate-500 mb-1">
                        Unidad
                      </label>
                      <select
                        value={pkgUnit}
                        onChange={(e) => setPkgUnit(e.target.value as BaseUnit)}
                        className={inputClass}
                      >
                        {BASE_UNITS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.value}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {previewUnitPrice !== null && (
                    <p className="text-xs font-medium text-indigo-700">
                      Unitario: {formatMXN(previewUnitPrice)} /{" "}
                      {selectedIngredient.baseUnit}
                    </p>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={priceSupplierId}
                      onChange={(e) => setPriceSupplierId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="">Sin proveedor</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={priceDate}
                      onChange={(e) => setPriceDate(e.target.value)}
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={priceType}
                      onChange={(e) =>
                        setPriceType(e.target.value as PriceEntryType)
                      }
                      className={inputClass}
                    >
                      <option value="purchase">Compra</option>
                      <option value="quote">Cotización</option>
                    </select>
                    <select
                      value={priceSeasonId}
                      onChange={(e) => setPriceSeasonId(e.target.value)}
                      className={inputClass}
                    >
                      {seasons.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    placeholder="Nota opcional"
                    value={priceNotes}
                    onChange={(e) => setPriceNotes(e.target.value)}
                    className={inputClass}
                  />

                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowPriceForm(false)}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-600"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      className="h-8 px-3.5 rounded-lg bg-indigo-600 text-white text-xs font-medium hover:bg-indigo-700"
                    >
                      Guardar
                    </button>
                  </div>
                </form>
              )}

              {/* Price History Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-2 px-4 font-semibold">Fecha</th>
                      <th className="py-2 px-3 font-semibold">Proveedor</th>
                      <th className="py-2 px-3 font-semibold text-right">
                        Unitario
                      </th>
                      <th className="py-2 px-3 font-semibold text-right"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedHistory.map((entry) => {
                      const sup = suppliers.find(
                        (s) => s.id === entry.supplierId
                      );
                      return (
                        <tr key={entry.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <p className="font-medium text-slate-800">
                              {formatShortDate(entry.recordedAt)}
                            </p>
                            <span
                              className={`text-[10px] font-medium ${
                                entry.entryType === "purchase"
                                  ? "text-emerald-600"
                                  : "text-amber-600"
                              }`}
                            >
                              {entry.entryType === "purchase"
                                ? "Compra"
                                : "Cotización"}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            <p className="truncate max-w-[140px]">
                              {sup?.name ?? "—"}
                            </p>
                            {entry.notes && (
                              <p className="text-[11px] text-slate-400 truncate max-w-[150px]">
                                {entry.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                            {formatMXN(entry.unitPrice)}
                            {entry.packageQuantity !== 1 && (
                              <p className="text-[10px] font-normal text-slate-400">
                                {formatMXN(entry.price)} /{" "}
                                {entry.packageQuantity} {entry.packageUnit}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => deletePriceEntry(entry.id)}
                              className="h-7 w-7 rounded text-slate-300 hover:text-rose-600 inline-flex items-center justify-center"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {selectedHistory.length === 0 && (
                      <tr>
                        <td
                          colSpan={4}
                          className="py-8 text-center text-slate-400"
                        >
                          Sin historial todavía.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
              Selecciona un insumo.
            </div>
          )}
        </div>
      </div>

      {/* Modal: Nuevo Insumo */}
      {showNewIngModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setShowNewIngModal(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Nuevo insumo
              </h2>
              <button
                type="button"
                onClick={() => setShowNewIngModal(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleCreateIngredient}
              className="p-5 space-y-3.5 pb-safe"
            >
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Pierna de cerdo"
                  value={newIngName}
                  onChange={(e) => setNewIngName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Categoría
                  </label>
                  <select
                    value={newIngCat}
                    onChange={(e) =>
                      setNewIngCat(e.target.value as IngredientCategory)
                    }
                    className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
                  >
                    {INGREDIENT_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Unidad base
                  </label>
                  <select
                    value={newIngUnit}
                    onChange={(e) => setNewIngUnit(e.target.value as BaseUnit)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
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
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Proveedor preferido
                </label>
                <select
                  value={newIngSupplier}
                  onChange={(e) => setNewIngSupplier(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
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
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Notas
                </label>
                <input
                  type="text"
                  value={newIngNotes}
                  onChange={(e) => setNewIngNotes(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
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
