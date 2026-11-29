"use client";

import React, { useMemo, useState } from "react";
import {
  ChefHat,
  Gift,
  Plus,
  Search,
  Clock,
  Scale,
  Layers,
  Edit3,
  Trash2,
  Lightbulb,
  AlertTriangle,
  Sparkles,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  RECIPE_CATEGORIES,
  formatMXN,
  getRecipeCategoryLabel,
  type Recipe,
} from "@/types/gastrelia";
import { RecipeFormModal } from "@/components/RecipeFormModal";
import { PackagesTab } from "@/components/PackagesTab";

export default function RecetarioPage() {
  const { recipes, deleteRecipe, getRecipeCostSummary } = useGastrelia();

  const [activeTab, setActiveTab] = useState<"recipes" | "packages">("recipes");
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string>(
    recipes.find((r) => !r.isSubrecipe)?.id ?? recipes[0]?.id ?? ""
  );

  // Interactive Portion Scaler
  const [scaleFactor, setScaleFactor] = useState<number>(1);

  // Create / Edit Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (catFilter !== "all" && r.category !== catFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.instructions.toLowerCase().includes(q) ||
        r.chefTips.toLowerCase().includes(q)
      );
    });
  }, [recipes, catFilter, search]);

  const selectedRecipe = useMemo(() => {
    return (
      recipes.find((r) => r.id === selectedId) ?? filteredRecipes[0] ?? null
    );
  }, [recipes, selectedId, filteredRecipes]);

  const costSummary = useMemo(() => {
    if (!selectedRecipe) return null;
    return getRecipeCostSummary(selectedRecipe.id, scaleFactor);
  }, [selectedRecipe, scaleFactor, getRecipeCostSummary]);

  const scaledYield = selectedRecipe
    ? Number((selectedRecipe.yieldQuantity * scaleFactor).toFixed(2))
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Recetario y Costeo Inteligente
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Escandallos automáticos conectados a tus precios actuales, escalador
            de porciones para cocina y armado de paquetes navideños.
          </p>
        </div>

        {activeTab === "recipes" && (
          <button
            type="button"
            onClick={() => {
              setEditingRecipe(null);
              setModalOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] transition shrink-0 shadow-xs"
          >
            <Plus className="h-4 w-4" />
            Nueva receta
          </button>
        )}
      </div>

      {/* Mode Switcher: Recetas vs Paquetes Navideños */}
      <div className="inline-flex p-1.5 rounded-2xl bg-[#F4EDE3] border border-[#E7DDD0]">
        <button
          type="button"
          onClick={() => setActiveTab("recipes")}
          className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold flex items-center gap-2 transition ${
            activeTab === "recipes"
              ? "bg-[#1E3A2F] text-white shadow-xs"
              : "text-[#6E655D] hover:text-[#231F1D]"
          }`}
        >
          <ChefHat className="h-4 w-4" />
          Recetas y Sub-recetas ({recipes.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("packages")}
          className={`min-h-[42px] px-4 rounded-xl text-sm font-semibold flex items-center gap-2 transition ${
            activeTab === "packages"
              ? "bg-[#1E3A2F] text-white shadow-xs"
              : "text-[#6E655D] hover:text-[#231F1D]"
          }`}
        >
          <Gift className="h-4 w-4" />
          Paquetes Navideños
        </button>
      </div>

      {activeTab === "packages" ? (
        <PackagesTab />
      ) : (
        <>
          {/* Search & Category Filter */}
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#8A8077] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar lomo, pavo, ensalada, relleno..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E7DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E7DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
            >
              <option value="all">Todas las categorías</option>
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Master-Detail Split View (iPad Landscape) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left List */}
            <div className="lg:col-span-5 space-y-2.5">
              {filteredRecipes.map((rec) => {
                const baseCost = getRecipeCostSummary(rec.id, 1);
                const isSelected = selectedRecipe?.id === rec.id;

                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(rec.id);
                      setScaleFactor(1);
                    }}
                    className={`w-full text-left p-4 rounded-2xl border transition active:scale-[0.99] ${
                      isSelected
                        ? "bg-[#1E3A2F] text-white border-[#1E3A2F] shadow-md"
                        : "bg-white text-[#231F1D] border-[#E7DDD0] hover:border-[#C6924A]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {rec.isSubrecipe && (
                            <span
                              className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                                isSelected
                                  ? "bg-[#D4A373]/25 text-[#F3E5D0]"
                                  : "bg-[#B85D3B]/10 text-[#B85D3B]"
                              }`}
                            >
                              Sub-receta
                            </span>
                          )}
                          <span
                            className={`text-[11px] ${
                              isSelected ? "text-[#C8D5CE]" : "text-[#6E655D]"
                            }`}
                          >
                            {getRecipeCategoryLabel(rec.category)}
                          </span>
                        </div>
                        <p className="font-semibold text-base mt-1 leading-snug">
                          {rec.name}
                        </p>
                        <p
                          className={`text-xs mt-1 ${
                            isSelected ? "text-[#C8D5CE]" : "text-[#6E655D]"
                          }`}
                        >
                          Rinde {rec.yieldQuantity} {rec.yieldUnit} ·{" "}
                          {rec.items.length} ingredientes
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-bold text-base tabular-nums">
                          {formatMXN(baseCost.totalCost)}
                        </p>
                        <p
                          className={`text-[11px] ${
                            isSelected ? "text-[#D4A373]" : "text-[#6E655D]"
                          }`}
                        >
                          costo receta
                        </p>
                        {baseCost.realMarginPct !== null && (
                          <span
                            className={`inline-block mt-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              baseCost.realMarginPct >= rec.targetMarginPct - 5
                                ? isSelected
                                  ? "bg-emerald-400/20 text-emerald-200"
                                  : "bg-emerald-50 text-emerald-700"
                                : isSelected
                                ? "bg-amber-400/25 text-amber-200"
                                : "bg-amber-50 text-amber-800"
                            }`}
                          >
                            Margen {baseCost.realMarginPct}%
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Detail */}
            <div className="lg:col-span-7">
              {selectedRecipe && costSummary ? (
                <div className="rounded-3xl bg-white border border-[#E7DDD0] shadow-xs overflow-hidden">
                  {/* Recipe Header */}
                  <div className="p-5 sm:p-6 bg-[#FAF6F0]/70 border-b border-[#E7DDD0]">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-[#B85D3B] bg-[#B85D3B]/10 px-2.5 py-1 rounded-full">
                            {getRecipeCategoryLabel(selectedRecipe.category)}
                          </span>
                          <span className="text-xs text-[#6E655D] inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            Prep {selectedRecipe.prepMinutes} min · Cocción{" "}
                            {selectedRecipe.cookMinutes} min
                          </span>
                        </div>
                        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D] mt-2">
                          {selectedRecipe.name}
                        </h2>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRecipe(selectedRecipe);
                            setModalOpen(true);
                          }}
                          className="min-h-[42px] px-3.5 rounded-xl bg-white border border-[#E7DDD0] text-xs font-semibold text-[#231F1D] flex items-center gap-1.5 hover:bg-[#F4EDE3]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `¿Eliminar la receta "${selectedRecipe.name}"?`
                              )
                            ) {
                              deleteRecipe(selectedRecipe.id);
                            }
                          }}
                          className="h-[42px] w-[42px] rounded-xl bg-white border border-[#E7DDD0] text-[#8A8077] hover:text-red-600 flex items-center justify-center"
                          aria-label="Eliminar receta"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Interactive Scaler Bar */}
                    <div className="mt-5 p-4 rounded-2xl bg-white border border-[#E7DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-[#1E3A2F]/10 text-[#1E3A2F] flex items-center justify-center shrink-0">
                          <Scale className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-[#6E655D]">
                            Escalador de cocina
                          </p>
                          <p className="text-sm font-bold text-[#1E3A2F]">
                            Calculado para {scaledYield}{" "}
                            {selectedRecipe.yieldUnit} ({scaleFactor}×)
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {[0.5, 1, 2, 3, 5].map((mult) => (
                          <button
                            key={mult}
                            type="button"
                            onClick={() => setScaleFactor(mult)}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold transition ${
                              scaleFactor === mult
                                ? "bg-[#1E3A2F] text-white"
                                : "bg-[#FAF6F0] text-[#231F1D] border border-[#E7DDD0] hover:border-[#C6924A]"
                            }`}
                          >
                            {mult}×
                          </button>
                        ))}
                        <input
                          type="number"
                          step="0.5"
                          min="0.25"
                          value={scaleFactor}
                          onChange={(e) => {
                            const v = parseFloat(e.target.value);
                            if (!isNaN(v) && v > 0) setScaleFactor(v);
                          }}
                          aria-label="Factor personalizado"
                          className="w-16 min-h-[38px] rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] px-2 text-xs font-bold text-center"
                        />
                      </div>
                    </div>

                    {/* Costing KPIs */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                      <div className="rounded-2xl bg-white border border-[#E7DDD0] p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655D]">
                          Costo total ({scaleFactor}×)
                        </p>
                        <p className="text-lg font-bold text-[#231F1D] mt-1 tabular-nums">
                          {formatMXN(costSummary.totalCost)}
                        </p>
                        <p className="text-[11px] text-[#8A8077]">
                          {formatMXN(costSummary.costPerYieldUnit)} /{" "}
                          {selectedRecipe.yieldUnit}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-white border border-[#E7DDD0] p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655D]">
                          Sugerido ({selectedRecipe.targetMarginPct}%)
                        </p>
                        <p className="text-lg font-bold text-[#1E3A2F] mt-1 tabular-nums">
                          {formatMXN(costSummary.suggestedPrice)}
                        </p>
                        <p className="text-[11px] text-[#8A8077]">
                          para lograr tu meta
                        </p>
                      </div>

                      <div className="rounded-2xl bg-[#1E3A2F] text-white p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-[#C8D5CE]">
                          Tu precio venta
                        </p>
                        <p className="text-lg font-bold mt-1 tabular-nums">
                          {selectedRecipe.salePrice
                            ? formatMXN(selectedRecipe.salePrice * scaleFactor)
                            : "Sin fijar"}
                        </p>
                        <p className="text-[11px] text-[#D4A373]">
                          {selectedRecipe.salePrice
                            ? `${formatMXN(
                                (selectedRecipe.salePrice * scaleFactor) /
                                  Math.max(scaledYield, 1)
                              )} / ${selectedRecipe.yieldUnit}`
                            : "Sub-receta o pendiente"}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-emerald-50 border border-emerald-200/80 p-3.5">
                        <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                          Utilidad estimada
                        </p>
                        <p className="text-lg font-bold text-emerald-800 mt-1 tabular-nums">
                          {costSummary.profitAmount !== null
                            ? formatMXN(costSummary.profitAmount)
                            : "—"}
                        </p>
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {costSummary.realMarginPct !== null
                            ? `Margen real ${costSummary.realMarginPct}%`
                            : "Fija precio de venta"}
                        </p>
                      </div>
                    </div>

                    {costSummary.missingPricesCount > 0 && (
                      <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                        Hay {costSummary.missingPricesCount} insumo(s) sin
                        precio registrado en Historial de Precios; su costo se
                        calcula en $0.
                      </div>
                    )}
                  </div>

                  {/* Escandallo Table */}
                  <div className="p-5 sm:p-6 border-b border-[#E7DDD0]">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E655D] mb-3 flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-[#C6924A]" />
                      Escandallo en tiempo real ({scaledYield}{" "}
                      {selectedRecipe.yieldUnit})
                    </h3>

                    <div className="space-y-2">
                      {costSummary.breakdown.map((row) => (
                        <div
                          key={row.itemId}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#FAF6F0]/75 border border-[#E7DDD0]/80"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-sm text-[#231F1D] flex items-center gap-1.5">
                              {row.isSubrecipe && (
                                <Layers className="h-3.5 w-3.5 text-[#B85D3B] shrink-0" />
                              )}
                              <span className="truncate">{row.name}</span>
                            </p>
                            <p className="text-xs text-[#6E655D]">
                              {row.quantity} {row.unit} · Base{" "}
                              {formatMXN(row.unitCost)}
                            </p>
                          </div>
                          <span className="font-bold text-sm text-[#1E3A2F] tabular-nums shrink-0">
                            {formatMXN(row.totalCost)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Instructions & Chef Tips */}
                  <div className="p-5 sm:p-6 space-y-4">
                    {selectedRecipe.instructions && (
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6E655D] mb-2">
                          Preparación paso a paso
                        </h3>
                        <div className="p-4 rounded-2xl bg-[#FAF6F0]/60 border border-[#E7DDD0] text-sm text-[#231F1D] leading-relaxed whitespace-pre-line">
                          {selectedRecipe.instructions}
                        </div>
                      </div>
                    )}

                    {selectedRecipe.chefTips && (
                      <div className="p-4 rounded-2xl bg-[#C6924A]/12 border border-[#C6924A]/30 flex items-start gap-3">
                        <Lightbulb className="h-5 w-5 text-[#9C6C28] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-[#8C5E1F]">
                            Tip del chef
                          </p>
                          <p className="text-sm text-[#231F1D] mt-0.5 leading-relaxed">
                            {selectedRecipe.chefTips}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center text-sm text-[#6E655D]">
                  Selecciona una receta para ver su escandallo y escalador.
                </div>
              )}
            </div>
          </div>
        </>
      )}

      <RecipeFormModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editingRecipe}
        onSaved={(rec) => {
          setSelectedId(rec.id);
          setScaleFactor(1);
        }}
      />
    </div>
  );
}
