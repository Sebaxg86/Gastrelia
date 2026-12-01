"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Plus,
  Trash2,
  X,
  ArrowLeft,
  TrendingUp,
  Package,
  PackageCheck,
  Receipt,
  FileText,
  History,
  SlidersHorizontal,
  Scale,
  Check,
  Store,
  Phone,
  MapPin,
  ArrowRight,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import { useConfirm } from "@/lib/confirm-dialog";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  BASE_UNITS,
  INGREDIENT_CATEGORIES,
  SUPPLIER_CATEGORIES,
  calculateNormalizedUnitPrice,
  formatMXN,
  formatShortDate,
  getIngredientCategoryLabel,
  type BaseUnit,
  type Ingredient,
  type IngredientCategory,
  type PriceEntryType,
  type SupplierCategory,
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
    prices,
    seasons,
    activeSeason,
    addSupplier,
    updateIngredient,
    deleteIngredient,
    addPriceEntry,
    deletePriceEntry,
    getIngredientPriceSummary,
    getIngredientPriceHistory,
  } = useGastrelia();

  const { setFilterConfig, setHideDock, setFabContext, requestQuickModal } =
    useFloatingFilter();
  const confirm = useConfirm();

  const [tab, setTab] = useState<"insumos" | "comparativa">("insumos");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");

  // Ingredient Detail Modal
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedIng, setRenderedIng] = useState<Ingredient | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevDetailIdRef = useRef<string | null>(null);
  const [detailTab, setDetailTab] = useState<"summary" | "history">("summary");
  const [modalView, setModalView] = useState<
    "main" | "add_price" | "new_supplier_for_price" | "new_supplier_for_pref"
  >("main");

  // Nested New Supplier Form State
  const [newSupName, setNewSupName] = useState("");
  const [newSupCat, setNewSupCat] = useState<SupplierCategory>("mercado");
  const [newSupPhone, setNewSupPhone] = useState("");
  const [newSupLoc, setNewSupLoc] = useState("");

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

  // Adapt (+) FAB contextual actions to the active tab!
  useEffect(() => {
    setFabContext(
      tab === "insumos" ? "precios:insumos" : "precios:comparativa"
    );
    return () => setFabContext(null);
  }, [tab, setFabContext]);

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

  // Hide dock while detail modal is open or animating out
  useEffect(() => {
    setHideDock(renderedIng !== null);
    return () => setHideDock(false);
  }, [renderedIng, setHideDock]);

  const liveSelectedIng = useMemo(
    () =>
      selectedId ? ingredients.find((i) => i.id === selectedId) ?? null : null,
    [ingredients, selectedId]
  );

  useEffect(() => {
    if (liveSelectedIng) {
      if (liveSelectedIng.id !== prevDetailIdRef.current) {
        setModalView("main");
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
      setModalView("main");
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  useEffect(() => {
    if (!renderedIng) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedIng]);

  const filteredIngredients = useMemo(() => {
    return ingredients.filter((ing) => {
      const matchesCat =
        categoryFilter === "all" || ing.category === categoryFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch = !q || ing.name.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [ingredients, categoryFilter, search]);

  // Build Comparativa Matrix: latest normalized unitPrice per (ingredientId, supplierId)
  const comparisonData = useMemo(() => {
    // Map: ingredientId -> Map<supplierId, { unitPrice, recordedAt }>
    const matrix = new Map<
      string,
      Map<string, { unitPrice: number; recordedAt: string }>
    >();
    const activeSupplierIds = new Set<string>();

    // Sort newest first so first entry per (ingredient, supplier) is latest
    const sorted = [...prices].sort((a, b) =>
      b.recordedAt.localeCompare(a.recordedAt)
    );

    for (const p of sorted) {
      if (!p.supplierId) continue;
      let supMap = matrix.get(p.ingredientId);
      if (!supMap) {
        supMap = new Map();
        matrix.set(p.ingredientId, supMap);
      }
      if (!supMap.has(p.supplierId)) {
        supMap.set(p.supplierId, {
          unitPrice: p.unitPrice,
          recordedAt: p.recordedAt,
        });
        activeSupplierIds.add(p.supplierId);
      }
    }

    const activeSuppliers = suppliers.filter((s) =>
      activeSupplierIds.has(s.id)
    );

    const rows = filteredIngredients
      .map((ing) => {
        const supMap = matrix.get(ing.id);
        if (!supMap || supMap.size === 0) return null;
        let minPrice = Infinity;
        let bestSupplierId = "";
        let maxPrice = -Infinity;
        for (const [sId, entry] of supMap.entries()) {
          if (entry.unitPrice < minPrice) {
            minPrice = entry.unitPrice;
            bestSupplierId = sId;
          }
          if (entry.unitPrice > maxPrice) {
            maxPrice = entry.unitPrice;
          }
        }
        const bestSupplierName =
          suppliers.find((s) => s.id === bestSupplierId)?.name ?? "";
        const savings =
          supMap.size > 1 ? Number((maxPrice - minPrice).toFixed(2)) : 0;
        return {
          ingredient: ing,
          supMap,
          minPrice,
          bestSupplierName,
          savings,
          supplierCount: supMap.size,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null)
      .sort((a, b) => b.supplierCount - a.supplierCount);

    return { activeSuppliers, rows };
  }, [prices, suppliers, filteredIngredients]);

  const selectedHistory = useMemo(
    () => (renderedIng ? getIngredientPriceHistory(renderedIng.id) : []),
    [renderedIng, getIngredientPriceHistory]
  );

  const selectedSummary = useMemo(
    () => (renderedIng ? getIngredientPriceSummary(renderedIng.id) : null),
    [renderedIng, getIngredientPriceSummary]
  );

  const openIngredientDetail = (
    ingId: string,
    initialTab: "summary" | "history" = "summary"
  ) => {
    setDetailTab(initialTab);
    setSelectedId(ingId);
  };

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
    setModalView("add_price");
  };

  const openNestedNewSupplier = (target: "price" | "pref") => {
    setNewSupName("");
    setNewSupCat("mercado");
    setNewSupPhone("");
    setNewSupLoc("");
    setModalView(
      target === "price" ? "new_supplier_for_price" : "new_supplier_for_pref"
    );
  };

  const handleSaveNestedSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupName.trim()) return;
    const created = addSupplier({
      name: newSupName.trim(),
      category: newSupCat,
      contactName: "",
      phone: newSupPhone.trim(),
      whatsapp: newSupPhone.replace(/\D/g, ""),
      location: newSupLoc.trim(),
      hours: "",
      paymentMethods: "",
      notes: "",
      isFavorite: false,
    });
    if (modalView === "new_supplier_for_price") {
      setPriceSupplierId(created.id);
      setModalView("add_price");
    } else {
      if (renderedIng) {
        updateIngredient(renderedIng.id, { preferredSupplierId: created.id });
      }
      setModalView("main");
    }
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
    setModalView("main");
    setDetailTab("history");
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
  const labelClass = "block text-xs font-semibold text-slate-600 mb-1.5";

  const activeCategoryLabel =
    categoryFilter === "all"
      ? null
      : getIngredientCategoryLabel(categoryFilter as IngredientCategory);

  return (
    <div className="space-y-4 min-w-0">
      <StickyPageHeader>
        {/* Clean Header (No + button up top — handled by contextual + FAB!) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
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

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar insumo..."
              className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {/* Standardized Full-Width Animated Segmented Control: Insumos | Comparativa */}
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
              tab === "comparativa" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => {
              if (tab !== "insumos") {
                setTabAnimated(true);
                setTab("insumos");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              tab === "insumos"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Package
              className={`h-4 w-4 ${
                tab === "insumos" ? "text-indigo-600" : "text-slate-400"
              }`}
            />
            <span>Insumos ({filteredIngredients.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (tab !== "comparativa") {
                setTabAnimated(true);
                setTab("comparativa");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              tab === "comparativa"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Scale
              className={`h-4 w-4 ${
                tab === "comparativa" ? "text-emerald-600" : "text-slate-400"
              }`}
            />
            <span>Comparativa ({comparisonData.rows.length})</span>
          </button>
        </div>
      </StickyPageHeader>

      {/* ================= TAB CONTENT ================= */}
      <div key={tab} className={tabAnimated ? "animate-tab-enter" : ""}>
        {tab === "insumos" ? (
          /* ================= TAB 1: CLEAN INSUMOS + STOCK + PRECIO TABLE ================= */
          filteredIngredients.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2">
              <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Package className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-slate-900">
                Sin insumos encontrados
              </p>
              <p className="text-sm text-slate-400">
                Usa el botón <strong>+</strong> abajo para agregar uno nuevo.
              </p>
            </div>
          ) : (
            <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="py-3 pl-3.5 sm:pl-5 pr-2 sm:pr-3 font-semibold">
                        Insumo
                      </th>
                      <th className="py-3 px-2 sm:px-3 font-semibold text-right">
                        Stock
                      </th>
                      <th className="py-3 pl-2 sm:pl-3 pr-3.5 sm:pr-5 font-semibold text-right">
                        Precio
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredIngredients.map((ing) => {
                      const summary = getIngredientPriceSummary(ing.id);
                      const stock = ing.stockQuantity ?? 0;

                      return (
                        <tr
                          key={ing.id}
                          onClick={() => openIngredientDetail(ing.id, "summary")}
                          className="cursor-pointer hover:bg-slate-50/90 active:bg-indigo-50/40 transition-colors"
                        >
                          <td className="py-3.5 sm:py-4 pl-3.5 sm:pl-5 pr-2 sm:pr-3">
                            <p className="font-semibold text-slate-900 leading-snug text-sm">
                              {ing.name}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              {getIngredientCategoryLabel(ing.category)}
                            </p>
                          </td>
                          <td className="py-3.5 sm:py-4 px-2 sm:px-3 text-right whitespace-nowrap tabular-nums">
                            <span
                              className={`inline-flex items-center px-2 sm:px-2.5 py-1 rounded-lg text-xs sm:text-sm font-semibold ${
                                stock > 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              {stock} {ing.baseUnit}
                            </span>
                          </td>
                          <td className="py-3.5 sm:py-4 pl-2 sm:pl-3 pr-3.5 sm:pr-5 text-right whitespace-nowrap tabular-nums">
                            <p className="font-bold text-slate-900 leading-tight text-sm">
                              {summary.latest
                                ? formatMXN(summary.latest.unitPrice)
                                : "—"}
                              <span className="text-[11px] sm:text-xs font-normal text-slate-400 ml-0.5">
                                /{ing.baseUnit}
                              </span>
                            </p>
                            {summary.changePct !== null &&
                              summary.changePct !== 0 && (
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
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : (
          /* ================= TAB 2: COMPARATIVA POR PROVEEDORES ================= */
          comparisonData.rows.length === 0 ? (
            <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
              <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                <Scale className="h-6 w-6" />
              </div>
              <p className="text-base font-semibold text-slate-900">
                Sin comparativas todavía
              </p>
              <p className="text-sm text-slate-400 max-w-sm mx-auto">
                Usa el botón <strong>+</strong> abajo y elige{" "}
                <strong>Agregar comparativa</strong> para cotizar insumos entre
                tus proveedores.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile / iPhone 14 Scannable Supplier Comparison Cards */}
              <div className="md:hidden space-y-3">
                {comparisonData.rows.map((row) => {
                  const quotedSuppliers = comparisonData.activeSuppliers
                    .map((sup) => ({
                      sup,
                      entry: row.supMap.get(sup.id),
                    }))
                    .filter(
                      (
                        x
                      ): x is {
                        sup: (typeof comparisonData.activeSuppliers)[number];
                        entry: { unitPrice: number; recordedAt: string };
                      } => Boolean(x.entry)
                    )
                    .sort((a, b) => a.entry.unitPrice - b.entry.unitPrice);

                  return (
                    <article
                      key={row.ingredient.id}
                      onClick={() =>
                        openIngredientDetail(row.ingredient.id, "history")
                      }
                      className="cursor-pointer rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden active:scale-[0.99] transition-all"
                    >
                      <div className="px-4 py-3 bg-slate-50/75 border-b border-slate-100 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">
                            {row.ingredient.name}
                          </h3>
                          <p className="text-[11px] text-slate-400">
                            por {row.ingredient.baseUnit} · {row.supplierCount}{" "}
                            {row.supplierCount === 1
                              ? "proveedor"
                              : "proveedores"}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-bold tabular-nums shrink-0">
                          <Check className="h-3 w-3" />
                          {formatMXN(row.minPrice)}
                        </span>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {quotedSuppliers.map(({ sup, entry }) => {
                          const isBest =
                            entry.unitPrice === row.minPrice &&
                            row.supplierCount > 1;
                          const diffPct =
                            row.minPrice > 0 && entry.unitPrice > row.minPrice
                              ? Math.round(
                                  ((entry.unitPrice - row.minPrice) /
                                    row.minPrice) *
                                    100
                                )
                              : 0;

                          return (
                            <div
                              key={sup.id}
                              className={`px-4 py-2.5 flex items-center justify-between gap-3 ${
                                isBest ? "bg-emerald-50/35" : ""
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                {isBest && (
                                  <span className="h-2 w-2 rounded-full bg-emerald-500 shrink-0" />
                                )}
                                <span
                                  className={`text-sm truncate ${
                                    isBest
                                      ? "font-semibold text-emerald-900"
                                      : "font-medium text-slate-700"
                                  }`}
                                >
                                  {sup.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                {diffPct > 0 && (
                                  <span className="text-[11px] font-semibold text-rose-500">
                                    +{diffPct}%
                                  </span>
                                )}
                                <span
                                  className={`text-sm font-bold ${
                                    isBest
                                      ? "text-emerald-700"
                                      : "text-slate-900"
                                  }`}
                                >
                                  {formatMXN(entry.unitPrice)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* iPad / Desktop Sticky Comparison Matrix Table */}
              <div className="hidden md:block bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-3 pl-5 pr-4 font-semibold sticky left-0 bg-slate-50 z-10 min-w-[165px] border-r border-slate-200/70">
                          Insumo
                        </th>
                        <th className="py-3 px-4 font-semibold text-right whitespace-nowrap bg-emerald-50/70 text-emerald-700 border-r border-emerald-200/60">
                          Mejor precio
                        </th>
                        {comparisonData.activeSuppliers.map((sup) => (
                          <th
                            key={sup.id}
                            className="py-3 px-4 font-semibold text-right whitespace-nowrap"
                          >
                            {sup.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {comparisonData.rows.map((row) => (
                        <tr
                          key={row.ingredient.id}
                          onClick={() =>
                            openIngredientDetail(row.ingredient.id, "history")
                          }
                          className="cursor-pointer group hover:bg-slate-50/90 active:bg-indigo-50/40 transition-colors"
                        >
                          <td className="py-4 pl-5 pr-4 sticky left-0 bg-white group-hover:bg-slate-50/90 z-10 border-r border-slate-100 transition-colors">
                            <p className="font-semibold text-slate-900 leading-snug">
                              {row.ingredient.name}
                            </p>
                            <p className="text-xs text-slate-400 mt-0.5">
                              por {row.ingredient.baseUnit}
                            </p>
                          </td>

                          {/* FIRST DATA COLUMN: Mejor Precio */}
                          <td className="py-4 px-4 text-right tabular-nums whitespace-nowrap bg-emerald-50/45 border-r border-emerald-100/80">
                            <p className="font-bold text-emerald-700 inline-flex items-center justify-end gap-1">
                              <Check className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                              {formatMXN(row.minPrice)}
                            </p>
                            <p className="text-[11px] font-medium text-emerald-700/75 truncate max-w-[140px] ml-auto mt-0.5">
                              {row.bestSupplierName}
                            </p>
                          </td>

                          {comparisonData.activeSuppliers.map((sup) => {
                            const entry = row.supMap.get(sup.id);
                            if (!entry) {
                              return (
                                <td
                                  key={sup.id}
                                  className="py-4 px-4 text-right text-slate-300 tabular-nums whitespace-nowrap"
                                >
                                  —
                                </td>
                              );
                            }
                            const isBest =
                              entry.unitPrice === row.minPrice &&
                              row.supplierCount > 1;
                            const diffPct =
                              row.minPrice > 0 && entry.unitPrice > row.minPrice
                                ? Math.round(
                                    ((entry.unitPrice - row.minPrice) /
                                      row.minPrice) *
                                      100
                                  )
                                : 0;

                            return (
                              <td
                                key={sup.id}
                                className="py-4 px-4 text-right tabular-nums whitespace-nowrap"
                              >
                                <span
                                  className={
                                    isBest
                                      ? "font-bold text-emerald-700"
                                      : "font-semibold text-slate-700"
                                  }
                                >
                                  {formatMXN(entry.unitPrice)}
                                </span>
                                {diffPct > 0 && (
                                  <p className="text-[11px] font-medium text-rose-500 mt-0.5">
                                    +{diffPct}%
                                  </p>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )
        )}
      </div>

      {/* ================= INGREDIENT DETAIL & HISTORY MODAL ================= */}
      {renderedIng &&
        typeof document !== "undefined" &&
        createPortal(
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
              className={`w-full sm:max-w-lg max-h-[92dvh] sm:max-h-[84dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                detailClosing ? "modal-card-out" : "modal-card-in"
              }`}
            >
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0 bg-white">
                <div className="h-1 w-10 rounded-full bg-slate-300/80" />
              </div>
              {/* Pinned Modal Header */}
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
              <div className="flex items-center gap-3 min-w-0">
                {modalView !== "main" ? (
                  <button
                    type="button"
                    onClick={() =>
                      setModalView(
                        modalView === "new_supplier_for_price"
                          ? "add_price"
                          : "main"
                      )
                    }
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
                    {modalView === "add_price"
                      ? "Registrar precio"
                      : modalView === "new_supplier_for_price" ||
                        modalView === "new_supplier_for_pref"
                      ? "Nuevo proveedor rápido"
                      : renderedIng.name}
                  </h2>
                  <p className="text-xs text-slate-500 truncate">
                    {modalView === "add_price"
                      ? renderedIng.name
                      : modalView === "new_supplier_for_price"
                      ? "Al guardar regresarás a tu precio"
                      : modalView === "new_supplier_for_pref"
                      ? "Al guardar quedará como proveedor preferido"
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

            {modalView === "new_supplier_for_price" ||
            modalView === "new_supplier_for_pref" ? (
              /* ---------- NESTED SUBVIEW: CREATE SUPPLIER ON THE FLY ---------- */
              <form
                onSubmit={handleSaveNestedSupplier}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 animate-tab-enter">
                  <div>
                    <label className={labelClass}>Nombre del proveedor</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Ej. Carnicería La Central"
                      value={newSupName}
                      onChange={(e) => setNewSupName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelClass}>Categoría</label>
                      <select
                        value={newSupCat}
                        onChange={(e) =>
                          setNewSupCat(e.target.value as SupplierCategory)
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
                          value={newSupPhone}
                          onChange={(e) => setNewSupPhone(e.target.value)}
                          className={`${inputClass} pl-9`}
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
                        value={newSupLoc}
                        onChange={(e) => setNewSupLoc(e.target.value)}
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                </div>

                <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                  <button
                    type="button"
                    onClick={() =>
                      setModalView(
                        modalView === "new_supplier_for_price"
                          ? "add_price"
                          : "main"
                      )
                    }
                    className="cursor-pointer h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-100 active:scale-95 transition-all"
                  >
                    ← Volver
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer flex-1 sm:flex-none h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all shadow-sm"
                  >
                    Guardar y usar
                  </button>
                </div>
              </form>
            ) : modalView === "add_price" ? (
              /* ---------- NESTED VIEW: ADD NEW PRICE ENTRY (WITH + NUEVO PROVEEDOR) ---------- */
              <form
                onSubmit={handleAddPrice}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 animate-tab-enter">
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

                  {/* Proveedor with + Nuevo proveedor on the fly! */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5">
                        <Store className="h-3.5 w-3.5 text-indigo-600" />
                        Proveedor
                      </span>
                      <button
                        type="button"
                        onClick={() => openNestedNewSupplier("price")}
                        className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-xs font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Nuevo proveedor
                      </button>
                    </div>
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

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelClass}>Fecha</label>
                      <input
                        type="date"
                        value={priceDate}
                        onChange={(e) => setPriceDate(e.target.value)}
                        className={inputClass}
                      />
                    </div>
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
                  </div>

                  <div>
                    <label className={labelClass}>Nota (opcional)</label>
                    <input
                      type="text"
                      placeholder="Ej. caja de 5 kg, mayoreo"
                      value={priceNotes}
                      onChange={(e) => setPriceNotes(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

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
              /* ---------- MAIN VIEW: RESUMEN | HISTORIAL ---------- */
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

                      {/* Inventario Actual -> Button to open Actualizar Inventario modal */}
                      <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            Inventario actual
                          </p>
                          <p className="text-xl font-bold text-slate-900 tabular-nums mt-0.5">
                            {renderedIng.stockQuantity ?? 0}{" "}
                            <span className="text-sm font-medium text-slate-500">
                              {renderedIng.baseUnit}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const targetId = renderedIng.id;
                            setSelectedId(null);
                            setTimeout(() => {
                              requestQuickModal({
                                kind: "stock",
                                ingredientId: targetId,
                              });
                            }, 240);
                          }}
                          className="cursor-pointer h-10 px-4 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-800 hover:bg-slate-900 hover:text-white hover:border-slate-900 active:scale-95 inline-flex items-center gap-1.5 shadow-2xs transition-all"
                        >
                          <PackageCheck className="h-4 w-4 text-amber-500" />
                          Actualizar
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Editable Proveedor Preferido + Nuevo al vuelo */}
                      <div className="rounded-2xl bg-slate-50/90 border border-slate-200/80 p-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-600 inline-flex items-center gap-1.5">
                            <Store className="h-3.5 w-3.5 text-indigo-600" />
                            Proveedor preferido
                          </span>
                          <button
                            type="button"
                            onClick={() => openNestedNewSupplier("pref")}
                            className="cursor-pointer px-2 py-0.5 -mr-1.5 rounded-md text-xs font-semibold text-indigo-600 hover:bg-indigo-50 active:scale-95 inline-flex items-center gap-0.5 transition-all"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Nuevo
                          </button>
                        </div>
                        <select
                          value={renderedIng.preferredSupplierId ?? ""}
                          onChange={(e) =>
                            updateIngredient(renderedIng.id, {
                              preferredSupplierId: e.target.value || undefined,
                            })
                          }
                          className="w-full h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-900 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
                        >
                          <option value="">Sin proveedor preferido</option>
                          {suppliers.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  ) : (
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
        </div>,
          document.body
        )}
    </div>
  );
}
