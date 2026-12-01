"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Layers,
  Edit3,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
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
  const confirm = useConfirm();

  const [activeTab, setActiveTab] = useState<"recipes" | "packages">("recipes");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [selectedId, setSelectedId] = useState<string>(
    recipes.find((r) => !r.isSubrecipe)?.id ?? recipes[0]?.id ?? ""
  );
  const [scaleFactor, setScaleFactor] = useState<number>(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (catFilter !== "all" && r.category !== catFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return r.name.toLowerCase().includes(q);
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
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Recetas y Paquetes
        </h1>

        {activeTab === "recipes" && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar..."
                className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-40 sm:w-48"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
            >
              <option value="all">Todas</option>
              {RECIPE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                setEditingRecipe(null);
                setModalOpen(true);
              }}
              className="cursor-pointer h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800 active:scale-95 transition-all"
            >
              <Plus className="h-3.5 w-3.5" />
              Nueva receta
            </button>
          </div>
        )}
      </div>

      {/* Standardized Full-Width Animated Segmented Selector */}
      <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
        <div
          aria-hidden="true"
          className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
            activeTab === "packages" ? "translate-x-full" : "translate-x-0"
          }`}
        />
        <button
          type="button"
          onClick={() => {
            if (activeTab !== "recipes") {
              setTabAnimated(true);
              setActiveTab("recipes");
            }
          }}
          className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
            activeTab === "recipes"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Recetas ({recipes.length})
        </button>
        <button
          type="button"
          onClick={() => {
            if (activeTab !== "packages") {
              setTabAnimated(true);
              setActiveTab("packages");
            }
          }}
          className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold transition-colors duration-200 ${
            activeTab === "packages"
              ? "text-slate-900"
              : "text-slate-500 hover:text-slate-800"
          }`}
        >
          Paquetes
        </button>
      </div>

      <div key={activeTab} className={tabAnimated ? "animate-tab-enter" : ""}>
      {activeTab === "packages" ? (
        <PackagesTab />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Recipes Table */}
          <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Receta</th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Costo
                    </th>
                    <th className="py-2.5 px-3 font-semibold text-right">
                      Venta
                    </th>
                    <th className="py-2.5 px-4 font-semibold text-right">
                      Margen
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRecipes.map((rec) => {
                    const baseCost = getRecipeCostSummary(rec.id, 1);
                    const isSelected = selectedRecipe?.id === rec.id;
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => {
                          setSelectedId(rec.id);
                          setScaleFactor(1);
                        }}
                        className={`cursor-pointer transition ${
                          isSelected ? "bg-indigo-50/70" : "hover:bg-slate-50"
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-1.5">
                            {rec.isSubrecipe && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                Sub
                              </span>
                            )}
                            <p className="font-medium text-slate-900">
                              {rec.name}
                            </p>
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {rec.yieldQuantity} {rec.yieldUnit} ·{" "}
                            {getRecipeCategoryLabel(rec.category)}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-right font-medium text-slate-700 tabular-nums">
                          {formatMXN(baseCost.totalCost)}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                          {rec.salePrice ? formatMXN(rec.salePrice) : "—"}
                        </td>
                        <td className="py-3 px-4 text-right tabular-nums">
                          {baseCost.realMarginPct !== null ? (
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded font-semibold text-[11px] ${
                                baseCost.realMarginPct >=
                                rec.targetMarginPct - 5
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {baseCost.realMarginPct}%
                            </span>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Escandallo & Scaler Inspector */}
          <div className="xl:col-span-6">
            {selectedRecipe && costSummary ? (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      {selectedRecipe.name}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Prep {selectedRecipe.prepMinutes} min · Cocción{" "}
                      {selectedRecipe.cookMinutes} min · Rinde {scaledYield}{" "}
                      {selectedRecipe.yieldUnit}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRecipe(selectedRecipe);
                        setModalOpen(true);
                      }}
                      className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 inline-flex items-center gap-1 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar "${selectedRecipe.name}"?`,
                          description:
                            "Se eliminará esta receta y sus ingredientes configurados.",
                          confirmLabel: "Eliminar receta",
                        });
                        if (ok) deleteRecipe(selectedRecipe.id);
                      }}
                      className="cursor-pointer h-8 w-8 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Scaler + Financial Strip */}
                <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      Escalar ({scaledYield} {selectedRecipe.yieldUnit})
                    </span>
                    <div className="flex items-center gap-1">
                      {[0.5, 1, 2, 3, 5].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setScaleFactor(m)}
                          className={`h-7 px-2.5 rounded-md text-xs font-semibold transition ${
                            scaleFactor === m
                              ? "bg-slate-900 text-white"
                              : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          {m}×
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        Costo
                      </p>
                      <p className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                        {formatMXN(costSummary.totalCost)}
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        Sugerido
                      </p>
                      <p className="text-sm font-semibold text-indigo-600 tabular-nums mt-0.5">
                        {formatMXN(costSummary.suggestedPrice)}
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        Venta
                      </p>
                      <p className="text-sm font-semibold text-slate-900 tabular-nums mt-0.5">
                        {selectedRecipe.salePrice
                          ? formatMXN(selectedRecipe.salePrice * scaleFactor)
                          : "—"}
                      </p>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                      <p className="text-[10px] text-slate-400 uppercase font-semibold">
                        Utilidad
                      </p>
                      <p className="text-sm font-semibold text-emerald-600 tabular-nums mt-0.5">
                        {costSummary.profitAmount !== null
                          ? formatMXN(costSummary.profitAmount)
                          : "—"}
                      </p>
                    </div>
                  </div>

                  {costSummary.missingPricesCount > 0 && (
                    <p className="text-[11px] text-amber-700 flex items-center gap-1.5">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      {costSummary.missingPricesCount} insumo(s) sin precio
                      registrado.
                    </p>
                  )}
                </div>

                {/* Escandallo Table */}
                <div className="overflow-x-auto border-b border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[10px] uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="py-2 px-4 font-semibold">Ingrediente</th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Cant.
                        </th>
                        <th className="py-2 px-3 font-semibold text-right">
                          Unit.
                        </th>
                        <th className="py-2 px-4 font-semibold text-right">
                          Subtotal
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {costSummary.breakdown.map((row) => (
                        <tr key={row.itemId}>
                          <td className="py-2.5 px-4 font-medium text-slate-800 flex items-center gap-1.5">
                            {row.isSubrecipe && (
                              <Layers className="h-3 w-3 text-indigo-600 shrink-0" />
                            )}
                            {row.name}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-600 tabular-nums">
                            {row.quantity} {row.unit}
                          </td>
                          <td className="py-2.5 px-3 text-right text-slate-400 tabular-nums">
                            {formatMXN(row.unitCost)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-slate-900 tabular-nums">
                            {formatMXN(row.totalCost)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Instructions & Tips */}
                {(selectedRecipe.instructions || selectedRecipe.chefTips) && (
                  <div className="p-4 space-y-3 text-xs">
                    {selectedRecipe.instructions && (
                      <div>
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                          Preparación
                        </p>
                        <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                          {selectedRecipe.instructions}
                        </p>
                      </div>
                    )}
                    {selectedRecipe.chefTips && (
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-600">
                        <strong className="text-slate-900">Tip:</strong>{" "}
                        {selectedRecipe.chefTips}
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-400">
                Selecciona una receta.
              </div>
            )}
          </div>
        </div>
      )}
      </div>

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
