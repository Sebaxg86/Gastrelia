"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Search,
  Layers,
  ChefHat,
  Gift,
  Clock,
  AlertTriangle,
  X,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  RECIPE_CATEGORIES,
  formatMXN,
  getRecipeCategoryLabel,
  type Recipe,
  type RecipeCategory,
} from "@/types/gastrelia";
import { RecipeFormModal } from "@/components/RecipeFormModal";
import {
  RecipeDetailModal,
  RECIPE_CAT_STYLE,
} from "@/components/RecipeDetailModal";
import { PackagesTab } from "@/components/PackagesTab";
import { StickyPageHeader } from "@/components/StickyPageHeader";

const RECIPE_FILTER_OPTIONS = [
  { value: "all", label: "Todas las categorías", dotClass: "bg-slate-400" },
  ...RECIPE_CATEGORIES.map((c) => ({
    value: c.value,
    label: c.label,
    dotClass: RECIPE_CAT_STYLE[c.value].dot,
  })),
];

export default function RecetarioPage() {
  const { recipes, packages, getRecipeCostSummary } = useGastrelia();
  const { setFilterConfig, setHideDock, setFabContext } = useFloatingFilter();

  // Paquetes is FIRST tab by default!
  const [activeTab, setActiveTab] = useState<"packages" | "recipes">(
    "packages"
  );
  const [tabAnimated, setTabAnimated] = useState(false);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");

  // Detail & Form Modals
  const [detailRecipeId, setDetailRecipeId] = useState<string | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingRecipe, setEditingRecipe] = useState<Recipe | null>(null);
  const [pkgModalOpen, setPkgModalOpen] = useState(false);

  // Adapt (+) FAB and white Filter FAB to active tab
  useEffect(() => {
    setFabContext(
      activeTab === "packages" ? "recetario:packages" : "recetario:recipes"
    );
    if (activeTab === "recipes") {
      setFilterConfig({
        title: "Filtrar recetas por categoría",
        value: catFilter,
        options: RECIPE_FILTER_OPTIONS,
        onChange: setCatFilter,
      });
    } else {
      setFilterConfig(null);
    }
    return () => {
      setFilterConfig(null);
      setFabContext(null);
    };
  }, [activeTab, catFilter, setFilterConfig, setFabContext]);

  // Single source of truth for hiding floating dock across both tabs
  useEffect(() => {
    setHideDock(pkgModalOpen || detailRecipeId !== null || editModalOpen);
    return () => setHideDock(false);
  }, [pkgModalOpen, detailRecipeId, editModalOpen, setHideDock]);

  const filteredRecipes = useMemo(() => {
    return recipes.filter((r) => {
      if (catFilter !== "all" && r.category !== catFilter) return false;
      const q = search.trim().toLowerCase();
      if (!q) return true;
      return r.name.toLowerCase().includes(q);
    });
  }, [recipes, catFilter, search]);

  const activeDetailRecipe = useMemo(
    () =>
      detailRecipeId
        ? recipes.find((r) => r.id === detailRecipeId) ?? null
        : null,
    [recipes, detailRecipeId]
  );

  const activeCatLabel =
    catFilter !== "all"
      ? getRecipeCategoryLabel(catFilter as RecipeCategory)
      : null;

  return (
    <div className="space-y-4 min-w-0">
      <StickyPageHeader>
        {/* Clean Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
              Recetas y Paquetes
            </h1>
            {activeTab === "recipes" && activeCatLabel && (
              <button
                type="button"
                onClick={() => setCatFilter("all")}
                className="cursor-pointer h-7 px-2.5 rounded-full bg-indigo-50 border border-indigo-200/80 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 active:scale-95 inline-flex items-center gap-1 transition-all"
              >
                {activeCatLabel}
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
              placeholder={
                activeTab === "packages"
                  ? "Buscar paquete..."
                  : "Buscar receta..."
              }
              className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {/* Standardized Full-Width Animated Segmented Selector: PAQUETES primero | RECETAS */}
        <div className="relative grid grid-cols-2 p-1 rounded-xl bg-slate-200/75 border border-slate-200/80">
          <div
            aria-hidden="true"
            className={`absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out ${
              activeTab === "recipes" ? "translate-x-full" : "translate-x-0"
            }`}
          />
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "packages") {
                setTabAnimated(true);
                setActiveTab("packages");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              activeTab === "packages"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <Gift
              className={`h-4 w-4 ${
                activeTab === "packages" ? "text-indigo-600" : "text-slate-400"
              }`}
            />
            <span>Paquetes ({packages.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (activeTab !== "recipes") {
                setTabAnimated(true);
                setActiveTab("recipes");
              }
            }}
            className={`cursor-pointer relative z-10 h-10 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-200 ${
              activeTab === "recipes"
                ? "text-slate-900"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            <ChefHat
              className={`h-4 w-4 ${
                activeTab === "recipes" ? "text-amber-500" : "text-slate-400"
              }`}
            />
            <span>Recetas ({recipes.length})</span>
          </button>
        </div>
      </StickyPageHeader>

      {/* ================= TAB CONTENT ================= */}
      <div key={activeTab} className={tabAnimated ? "animate-tab-enter" : ""}>
        {activeTab === "packages" ? (
          <PackagesTab
            search={search}
            onInspectRecipe={(recId) => setDetailRecipeId(recId)}
            onModalStateChange={setPkgModalOpen}
          />
        ) : filteredRecipes.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
            <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <ChefHat className="h-6 w-6" />
            </div>
            <p className="text-base font-semibold text-slate-900">
              Sin recetas encontradas
            </p>
            <p className="text-sm text-slate-400">
              Usa el botón <strong>+</strong> abajo para crear una nueva receta.
            </p>
          </div>
        ) : (
          /* ================= VISUAL, GRAPHIC RECIPE CARDS ================= */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRecipes.map((rec) => {
              const baseCost = getRecipeCostSummary(rec.id, 1);
              const style =
                RECIPE_CAT_STYLE[rec.category] ?? RECIPE_CAT_STYLE.plato_fuerte;
              const totalMins = rec.prepMinutes + rec.cookMinutes;
              const costRatio =
                rec.salePrice && rec.salePrice > 0
                  ? Math.min(
                      100,
                      Math.max(
                        0,
                        Math.round((baseCost.totalCost / rec.salePrice) * 100)
                      )
                    )
                  : 0;

              return (
                <article
                  key={rec.id}
                  onClick={() => setDetailRecipeId(rec.id)}
                  className="cursor-pointer group rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
                >
                  <div>
                    {/* Category Color Top Strip */}
                    <div className={`h-1 w-full ${style.bar}`} />

                    <div className="p-4 sm:p-5 space-y-3">
                      {/* Row 1: Category Badge + Total Time */}
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${style.badge}`}
                        >
                          {rec.isSubrecipe && (
                            <Layers className="h-3 w-3 shrink-0" />
                          )}
                          <span className="truncate max-w-[140px]">
                            {rec.isSubrecipe
                              ? "Sub-receta"
                              : getRecipeCategoryLabel(rec.category).split(
                                  " / "
                                )[0]}
                          </span>
                        </span>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {baseCost.missingPricesCount > 0 && (
                            <span
                              title="Faltan precios de insumos"
                              className="h-6 w-6 rounded-full bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center"
                            >
                              <AlertTriangle className="h-3 w-3" />
                            </span>
                          )}
                          {totalMins > 0 && (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 tabular-nums">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              {totalMins}m
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Recipe Name & Yield */}
                      <div>
                        <h3 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                          {rec.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-1 tabular-nums">
                          Rinde {rec.yieldQuantity} {rec.yieldUnit} ·{" "}
                          {rec.items.length} ing.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Row 3: Graphic Cost / Margin Strip */}
                  <div className="px-4 sm:px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 space-y-2">
                    {rec.salePrice ? (
                      <>
                        <div className="flex items-baseline justify-between gap-2">
                          <div className="flex items-baseline gap-2">
                            <span className="text-base font-bold text-slate-900 tabular-nums">
                              {formatMXN(rec.salePrice)}
                            </span>
                            <span className="text-xs text-slate-400 tabular-nums">
                              Costo {formatMXN(baseCost.totalCost)}
                            </span>
                          </div>
                          {baseCost.realMarginPct !== null && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                                baseCost.realMarginPct >=
                                rec.targetMarginPct - 5
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-amber-50 text-amber-700"
                              }`}
                            >
                              {baseCost.realMarginPct}%
                            </span>
                          )}
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-emerald-500/85 overflow-hidden flex">
                          <div
                            style={{ width: `${costRatio}%` }}
                            className="h-full bg-slate-800/80"
                          />
                        </div>
                      </>
                    ) : (
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-xs font-medium text-slate-500">
                          Costo base
                        </span>
                        <span className="text-base font-bold text-slate-900 tabular-nums">
                          {formatMXN(baseCost.totalCost)}
                        </span>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Recipe Detail Modal */}
      <RecipeDetailModal
        recipe={activeDetailRecipe}
        onEdit={(rec) => {
          setEditingRecipe(rec);
          setEditModalOpen(true);
        }}
        onClose={() => setDetailRecipeId(null)}
      />

      {/* Recipe Edit Modal */}
      <RecipeFormModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        editing={editingRecipe}
        onSaved={(rec) => setDetailRecipeId(rec.id)}
      />
    </div>
  );
}
