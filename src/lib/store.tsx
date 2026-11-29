"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  SEED_INGREDIENTS,
  SEED_NOTES,
  SEED_PACKAGES,
  SEED_PRICES,
  SEED_RECIPES,
  SEED_SEASONS,
  SEED_SUPPLIERS,
} from "@/lib/seed-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import {
  fetchAllFromSupabase,
  sbDeleteIngredient,
  sbDeleteNote,
  sbDeletePackage,
  sbDeletePriceEntry,
  sbDeleteRecipe,
  sbDeleteSeason,
  sbDeleteSupplier,
  sbInsertIngredient,
  sbInsertNote,
  sbInsertPriceEntry,
  sbInsertSeason,
  sbInsertSupplier,
  sbUpdateIngredient,
  sbUpdateNote,
  sbUpdateSeason,
  sbUpdateSupplier,
  sbUpsertPackage,
  sbUpsertRecipe,
  seedRemoteDatabase,
} from "@/lib/supabase-sync";
import {
  calculateNormalizedUnitPrice,
  calculateSuggestedPrice,
  convertQuantityToBaseUnit,
  type ChristmasPackage,
  type Ingredient,
  type NotebookEntry,
  type PriceEntry,
  type Recipe,
  type Season,
  type Supplier,
} from "@/types/gastrelia";

const STORAGE_KEY = "gastrelia_state_v2";

interface GastreliaState {
  seasons: Season[];
  activeSeasonId: string;
  suppliers: Supplier[];
  ingredients: Ingredient[];
  prices: PriceEntry[];
  notes: NotebookEntry[];
  recipes: Recipe[];
  packages: ChristmasPackage[];
}

export interface IngredientPriceSummary {
  latest?: PriceEntry;
  previous?: PriceEntry;
  changePct: number | null;
  historyCount: number;
  lowestUnitPrice: number | null;
}

export interface RecipeItemCostBreakdown {
  itemId: string;
  name: string;
  isSubrecipe: boolean;
  quantity: number;
  unit: string;
  unitCost: number;
  totalCost: number;
  missingPrice: boolean;
}

export interface RecipeCostSummary {
  totalCost: number;
  costPerYieldUnit: number;
  suggestedPrice: number;
  realMarginPct: number | null;
  profitAmount: number | null;
  missingPricesCount: number;
  breakdown: RecipeItemCostBreakdown[];
}

export interface PackageCostSummary {
  totalCost: number;
  costPerPerson: number;
  suggestedPrice: number;
  realMarginPct: number | null;
  profitAmount: number;
  breakdown: {
    itemId: string;
    name: string;
    kind: "recipe" | "ingredient";
    quantity: number;
    totalCost: number;
  }[];
}

interface GastreliaContextValue extends GastreliaState {
  isHydrated: boolean;
  storageMode: "supabase" | "local";
  activeSeason: Season | undefined;
  setActiveSeasonId: (id: string) => void;

  // Seasons
  addSeason: (data: Omit<Season, "id" | "createdAt">) => Season;
  updateSeason: (id: string, patch: Partial<Season>) => void;
  deleteSeason: (id: string) => void;

  // Suppliers
  addSupplier: (data: Omit<Supplier, "id" | "createdAt">) => Supplier;
  updateSupplier: (id: string, patch: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;

  // Ingredients
  addIngredient: (data: Omit<Ingredient, "id" | "createdAt">) => Ingredient;
  updateIngredient: (id: string, patch: Partial<Ingredient>) => void;
  deleteIngredient: (id: string) => void;

  // Prices
  addPriceEntry: (
    data: Omit<PriceEntry, "id" | "createdAt" | "unitPrice">
  ) => PriceEntry;
  deletePriceEntry: (id: string) => void;
  getIngredientPriceSummary: (ingredientId: string) => IngredientPriceSummary;
  getIngredientPriceHistory: (ingredientId: string) => PriceEntry[];

  // Notebook
  addNote: (data: Omit<NotebookEntry, "id" | "createdAt" | "updatedAt">) => NotebookEntry;
  updateNote: (id: string, patch: Partial<NotebookEntry>) => void;
  deleteNote: (id: string) => void;

  // Recipes (Fase 2)
  addRecipe: (data: Omit<Recipe, "id" | "createdAt" | "updatedAt">) => Recipe;
  updateRecipe: (id: string, patch: Partial<Recipe>) => void;
  deleteRecipe: (id: string) => void;
  getRecipeCostSummary: (recipeId: string, scaleFactor?: number) => RecipeCostSummary;

  // Packages (Fase 2)
  addPackage: (
    data: Omit<ChristmasPackage, "id" | "createdAt" | "updatedAt">
  ) => ChristmasPackage;
  updatePackage: (id: string, patch: Partial<ChristmasPackage>) => void;
  deletePackage: (id: string) => void;
  getPackageCostSummary: (packageId: string) => PackageCostSummary;

  // Utility
  resetDemoData: () => void;
}

const DEFAULT_STATE: GastreliaState = {
  seasons: SEED_SEASONS,
  activeSeasonId: SEED_SEASONS[0].id,
  suppliers: SEED_SUPPLIERS,
  ingredients: SEED_INGREDIENTS,
  prices: SEED_PRICES,
  notes: SEED_NOTES,
  recipes: SEED_RECIPES,
  packages: SEED_PACKAGES,
};

function makeUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

const GastreliaContext = createContext<GastreliaContextValue | null>(null);

export function GastreliaProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<GastreliaState>(DEFAULT_STATE);
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate from Supabase (if configured) or localStorage
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const sb = getSupabaseClient();
      if (sb) {
        try {
          let remote = await fetchAllFromSupabase(sb);
          const isEmpty =
            remote.seasons.length === 0 &&
            remote.suppliers.length === 0 &&
            remote.ingredients.length === 0;

          if (isEmpty) {
            remote = await seedRemoteDatabase(sb, {
              seasons: SEED_SEASONS,
              suppliers: SEED_SUPPLIERS,
              ingredients: SEED_INGREDIENTS,
              prices: SEED_PRICES,
              notes: SEED_NOTES,
              recipes: SEED_RECIPES,
              packages: SEED_PACKAGES,
            });
          }

          if (!cancelled) {
            const preferredActive =
              remote.seasons.find((s) => s.status === "active")?.id ??
              remote.seasons[0]?.id ??
              "";
            setState({
              ...remote,
              activeSeasonId: preferredActive,
            });
            setIsHydrated(true);
          }
          return;
        } catch (err) {
          console.error("Error cargando datos desde Supabase:", err);
        }
      }

      // Fallback local mode
      try {
        const rawV2 = window.localStorage.getItem(STORAGE_KEY);
        const rawV1 = !rawV2
          ? window.localStorage.getItem("gastrelia_state_v1")
          : null;
        const raw = rawV2 ?? rawV1;
        if (raw && !cancelled) {
          const parsed = JSON.parse(raw) as Partial<GastreliaState>;
          setState({
            seasons: parsed.seasons?.length
              ? parsed.seasons
              : DEFAULT_STATE.seasons,
            activeSeasonId:
              parsed.activeSeasonId ??
              parsed.seasons?.[0]?.id ??
              DEFAULT_STATE.activeSeasonId,
            suppliers: parsed.suppliers ?? DEFAULT_STATE.suppliers,
            ingredients: parsed.ingredients ?? DEFAULT_STATE.ingredients,
            prices: parsed.prices ?? DEFAULT_STATE.prices,
            notes: parsed.notes ?? DEFAULT_STATE.notes,
            recipes: parsed.recipes?.length
              ? parsed.recipes
              : DEFAULT_STATE.recipes,
            packages: parsed.packages?.length
              ? parsed.packages
              : DEFAULT_STATE.packages,
          });
        }
      } catch {
        // Fallback to default seed data
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist to localStorage only in local mode
  useEffect(() => {
    if (!isHydrated || isSupabaseConfigured) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state, isHydrated]);

  const setActiveSeasonId = useCallback((id: string) => {
    setState((prev) => ({ ...prev, activeSeasonId: id }));
  }, []);

  // Seasons
  const addSeason = useCallback((data: Omit<Season, "id" | "createdAt">) => {
    const created: Season = {
      ...data,
      id: makeUuid(),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      seasons: [created, ...prev.seasons],
      activeSeasonId: data.status === "active" ? created.id : prev.activeSeasonId,
    }));
    const sb = getSupabaseClient();
    if (sb) void sbInsertSeason(sb, created);
    return created;
  }, []);

  const updateSeason = useCallback((id: string, patch: Partial<Season>) => {
    setState((prev) => ({
      ...prev,
      seasons: prev.seasons.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbUpdateSeason(sb, id, patch);
  }, []);

  const deleteSeason = useCallback((id: string) => {
    setState((prev) => {
      const nextSeasons = prev.seasons.filter((s) => s.id !== id);
      return {
        ...prev,
        seasons: nextSeasons,
        activeSeasonId:
          prev.activeSeasonId === id
            ? nextSeasons[0]?.id ?? ""
            : prev.activeSeasonId,
      };
    });
    const sb = getSupabaseClient();
    if (sb) void sbDeleteSeason(sb, id);
  }, []);

  // Suppliers
  const addSupplier = useCallback((data: Omit<Supplier, "id" | "createdAt">) => {
    const created: Supplier = {
      ...data,
      id: makeUuid(),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, suppliers: [created, ...prev.suppliers] }));
    const sb = getSupabaseClient();
    if (sb) void sbInsertSupplier(sb, created);
    return created;
  }, []);

  const updateSupplier = useCallback((id: string, patch: Partial<Supplier>) => {
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbUpdateSupplier(sb, id, patch);
  }, []);

  const deleteSupplier = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.filter((s) => s.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteSupplier(sb, id);
  }, []);

  // Ingredients
  const addIngredient = useCallback((data: Omit<Ingredient, "id" | "createdAt">) => {
    const created: Ingredient = {
      ...data,
      id: makeUuid(),
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      ingredients: [created, ...prev.ingredients],
    }));
    const sb = getSupabaseClient();
    if (sb) void sbInsertIngredient(sb, created);
    return created;
  }, []);

  const updateIngredient = useCallback((id: string, patch: Partial<Ingredient>) => {
    setState((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((i) =>
        i.id === id ? { ...i, ...patch } : i
      ),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbUpdateIngredient(sb, id, patch);
  }, []);

  const deleteIngredient = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      ingredients: prev.ingredients.filter((i) => i.id !== id),
      prices: prev.prices.filter((p) => p.ingredientId !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteIngredient(sb, id);
  }, []);

  // Prices
  const addPriceEntry = useCallback(
    (data: Omit<PriceEntry, "id" | "createdAt" | "unitPrice">) => {
      const ingredient = state.ingredients.find((i) => i.id === data.ingredientId);
      const baseUnit = ingredient?.baseUnit ?? data.packageUnit;
      const unitPrice = calculateNormalizedUnitPrice(
        data.price,
        data.packageQuantity,
        data.packageUnit,
        baseUnit
      );
      const created: PriceEntry = {
        ...data,
        unitPrice,
        id: makeUuid(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, prices: [created, ...prev.prices] }));
      const sb = getSupabaseClient();
      if (sb) void sbInsertPriceEntry(sb, created);
      return created;
    },
    [state.ingredients]
  );

  const deletePriceEntry = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      prices: prev.prices.filter((p) => p.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeletePriceEntry(sb, id);
  }, []);

  const getIngredientPriceHistory = useCallback(
    (ingredientId: string) => {
      return state.prices
        .filter((p) => p.ingredientId === ingredientId)
        .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
    },
    [state.prices]
  );

  const getIngredientPriceSummary = useCallback(
    (ingredientId: string): IngredientPriceSummary => {
      const history = getIngredientPriceHistory(ingredientId);
      const latest = history[0];
      const previous = history[1];
      let changePct: number | null = null;
      if (latest && previous && previous.unitPrice > 0) {
        changePct = Number(
          (((latest.unitPrice - previous.unitPrice) / previous.unitPrice) * 100).toFixed(1)
        );
      }
      const lowestUnitPrice = history.length
        ? Math.min(...history.map((h) => h.unitPrice))
        : null;
      return {
        latest,
        previous,
        changePct,
        historyCount: history.length,
        lowestUnitPrice,
      };
    },
    [getIngredientPriceHistory]
  );

  // Notebook
  const addNote = useCallback(
    (data: Omit<NotebookEntry, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: NotebookEntry = {
        ...data,
        id: makeUuid(),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, notes: [created, ...prev.notes] }));
      const sb = getSupabaseClient();
      if (sb) void sbInsertNote(sb, created);
      return created;
    },
    []
  );

  const updateNote = useCallback((id: string, patch: Partial<NotebookEntry>) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n
      ),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbUpdateNote(sb, id, patch);
  }, []);

  const deleteNote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteNote(sb, id);
  }, []);

  // Recipes (Fase 2)
  const addRecipe = useCallback(
    (data: Omit<Recipe, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: Recipe = {
        ...data,
        id: makeUuid(),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, recipes: [created, ...prev.recipes] }));
      const sb = getSupabaseClient();
      if (sb) void sbUpsertRecipe(sb, created);
      return created;
    },
    []
  );

  const updateRecipe = useCallback((id: string, patch: Partial<Recipe>) => {
    let updatedFull: Recipe | null = null;
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.map((r) => {
        if (r.id !== id) return r;
        updatedFull = { ...r, ...patch, updatedAt: new Date().toISOString() };
        return updatedFull;
      }),
    }));
    const sb = getSupabaseClient();
    if (sb && updatedFull) void sbUpsertRecipe(sb, updatedFull);
  }, []);

  const deleteRecipe = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      recipes: prev.recipes.filter((r) => r.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteRecipe(sb, id);
  }, []);

  const computeRecipeCostInternal = useCallback(
    (
      recipeId: string,
      scaleFactor: number,
      visited: Set<string>
    ): RecipeCostSummary => {
      const recipe = state.recipes.find((r) => r.id === recipeId);
      if (!recipe || visited.has(recipeId)) {
        return {
          totalCost: 0,
          costPerYieldUnit: 0,
          suggestedPrice: 0,
          realMarginPct: null,
          profitAmount: null,
          missingPricesCount: 0,
          breakdown: [],
        };
      }

      const nextVisited = new Set(visited);
      nextVisited.add(recipeId);

      let totalCost = 0;
      let missingPricesCount = 0;
      const breakdown: RecipeItemCostBreakdown[] = [];

      for (const item of recipe.items) {
        const scaledQty = item.quantity * scaleFactor;

        if (item.ingredientId) {
          const ing = state.ingredients.find((i) => i.id === item.ingredientId);
          const priceSummary = getIngredientPriceSummary(item.ingredientId);
          const latestUnitPrice = priceSummary.latest?.unitPrice ?? 0;
          const missingPrice = !priceSummary.latest;
          if (missingPrice) missingPricesCount++;

          const qtyInBase = ing
            ? convertQuantityToBaseUnit(scaledQty, item.unit, ing.baseUnit)
            : scaledQty;
          const itemCost = Number((qtyInBase * latestUnitPrice).toFixed(2));
          totalCost += itemCost;

          breakdown.push({
            itemId: item.id,
            name: ing?.name ?? "Insumo eliminado",
            isSubrecipe: false,
            quantity: Number(scaledQty.toFixed(3)),
            unit: item.unit,
            unitCost: latestUnitPrice,
            totalCost: itemCost,
            missingPrice,
          });
        } else if (item.subrecipeId) {
          const sub = state.recipes.find((r) => r.id === item.subrecipeId);
          if (sub) {
            const subCost = computeRecipeCostInternal(sub.id, 1, nextVisited);
            const subUnitCost =
              sub.yieldQuantity > 0
                ? subCost.totalCost / sub.yieldQuantity
                : subCost.totalCost;
            const itemCost = Number((scaledQty * subUnitCost).toFixed(2));
            totalCost += itemCost;
            if (subCost.missingPricesCount > 0) {
              missingPricesCount += subCost.missingPricesCount;
            }
            breakdown.push({
              itemId: item.id,
              name: sub.name,
              isSubrecipe: true,
              quantity: Number(scaledQty.toFixed(3)),
              unit: item.unit,
              unitCost: Number(subUnitCost.toFixed(2)),
              totalCost: itemCost,
              missingPrice: subCost.missingPricesCount > 0,
            });
          }
        }
      }

      totalCost = Number(totalCost.toFixed(2));
      const scaledYield = Math.max(recipe.yieldQuantity * scaleFactor, 0.01);
      const costPerYieldUnit = Number((totalCost / scaledYield).toFixed(2));
      const suggestedPrice = calculateSuggestedPrice(
        totalCost,
        recipe.targetMarginPct
      );

      let realMarginPct: number | null = null;
      let profitAmount: number | null = null;
      if (recipe.salePrice && recipe.salePrice > 0) {
        const scaledSale = recipe.salePrice * scaleFactor;
        profitAmount = Number((scaledSale - totalCost).toFixed(2));
        realMarginPct = Number(
          (((scaledSale - totalCost) / scaledSale) * 100).toFixed(1)
        );
      }

      return {
        totalCost,
        costPerYieldUnit,
        suggestedPrice,
        realMarginPct,
        profitAmount,
        missingPricesCount,
        breakdown,
      };
    },
    [state.recipes, state.ingredients, getIngredientPriceSummary]
  );

  const getRecipeCostSummary = useCallback(
    (recipeId: string, scaleFactor = 1) => {
      return computeRecipeCostInternal(recipeId, scaleFactor, new Set());
    },
    [computeRecipeCostInternal]
  );

  // Packages (Fase 2)
  const addPackage = useCallback(
    (data: Omit<ChristmasPackage, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: ChristmasPackage = {
        ...data,
        id: makeUuid(),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, packages: [created, ...prev.packages] }));
      const sb = getSupabaseClient();
      if (sb) void sbUpsertPackage(sb, created);
      return created;
    },
    []
  );

  const updatePackage = useCallback(
    (id: string, patch: Partial<ChristmasPackage>) => {
      let updatedFull: ChristmasPackage | null = null;
      setState((prev) => ({
        ...prev,
        packages: prev.packages.map((p) => {
          if (p.id !== id) return p;
          updatedFull = { ...p, ...patch, updatedAt: new Date().toISOString() };
          return updatedFull;
        }),
      }));
      const sb = getSupabaseClient();
      if (sb && updatedFull) void sbUpsertPackage(sb, updatedFull);
    },
    []
  );

  const deletePackage = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      packages: prev.packages.filter((p) => p.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeletePackage(sb, id);
  }, []);

  const getPackageCostSummary = useCallback(
    (packageId: string): PackageCostSummary => {
      const pkg = state.packages.find((p) => p.id === packageId);
      if (!pkg) {
        return {
          totalCost: 0,
          costPerPerson: 0,
          suggestedPrice: 0,
          realMarginPct: null,
          profitAmount: 0,
          breakdown: [],
        };
      }

      let totalCost = 0;
      const breakdown: PackageCostSummary["breakdown"] = [];

      for (const item of pkg.items) {
        if (item.recipeId) {
          const rec = state.recipes.find((r) => r.id === item.recipeId);
          const recCost = getRecipeCostSummary(item.recipeId, item.quantity);
          totalCost += recCost.totalCost;
          breakdown.push({
            itemId: item.id,
            name: rec?.name ?? "Receta",
            kind: "recipe",
            quantity: item.quantity,
            totalCost: recCost.totalCost,
          });
        } else if (item.ingredientId) {
          const ing = state.ingredients.find((i) => i.id === item.ingredientId);
          const summary = getIngredientPriceSummary(item.ingredientId);
          const itemCost = Number(
            ((summary.latest?.unitPrice ?? 0) * item.quantity).toFixed(2)
          );
          totalCost += itemCost;
          breakdown.push({
            itemId: item.id,
            name: ing?.name ?? "Insumo / Empaque",
            kind: "ingredient",
            quantity: item.quantity,
            totalCost: itemCost,
          });
        }
      }

      totalCost = Number(totalCost.toFixed(2));
      const costPerPerson = Number(
        (totalCost / Math.max(pkg.servesPeople, 1)).toFixed(2)
      );
      const suggestedPrice = calculateSuggestedPrice(
        totalCost,
        pkg.targetMarginPct
      );
      const profitAmount = Number((pkg.salePrice - totalCost).toFixed(2));
      const realMarginPct =
        pkg.salePrice > 0
          ? Number((((pkg.salePrice - totalCost) / pkg.salePrice) * 100).toFixed(1))
          : null;

      return {
        totalCost,
        costPerPerson,
        suggestedPrice,
        realMarginPct,
        profitAmount,
        breakdown,
      };
    },
    [
      state.packages,
      state.recipes,
      state.ingredients,
      getRecipeCostSummary,
      getIngredientPriceSummary,
    ]
  );

  const resetDemoData = useCallback(() => {
    setState(DEFAULT_STATE);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
    } catch {
      // ignore
    }
  }, []);

  const activeSeason = useMemo(
    () =>
      state.seasons.find((s) => s.id === state.activeSeasonId) ??
      state.seasons[0],
    [state.seasons, state.activeSeasonId]
  );

  const value = useMemo<GastreliaContextValue>(
    () => ({
      ...state,
      isHydrated,
      storageMode: isSupabaseConfigured ? "supabase" : "local",
      activeSeason,
      setActiveSeasonId,
      addSeason,
      updateSeason,
      deleteSeason,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      addIngredient,
      updateIngredient,
      deleteIngredient,
      addPriceEntry,
      deletePriceEntry,
      getIngredientPriceSummary,
      getIngredientPriceHistory,
      addNote,
      updateNote,
      deleteNote,
      addRecipe,
      updateRecipe,
      deleteRecipe,
      getRecipeCostSummary,
      addPackage,
      updatePackage,
      deletePackage,
      getPackageCostSummary,
      resetDemoData,
    }),
    [
      state,
      isHydrated,
      activeSeason,
      setActiveSeasonId,
      addSeason,
      updateSeason,
      deleteSeason,
      addSupplier,
      updateSupplier,
      deleteSupplier,
      addIngredient,
      updateIngredient,
      deleteIngredient,
      addPriceEntry,
      deletePriceEntry,
      getIngredientPriceSummary,
      getIngredientPriceHistory,
      addNote,
      updateNote,
      deleteNote,
      addRecipe,
      updateRecipe,
      deleteRecipe,
      getRecipeCostSummary,
      addPackage,
      updatePackage,
      deletePackage,
      getPackageCostSummary,
      resetDemoData,
    ]
  );

  return (
    <GastreliaContext.Provider value={value}>
      {children}
    </GastreliaContext.Provider>
  );
}

export function useGastrelia() {
  const ctx = useContext(GastreliaContext);
  if (!ctx) {
    throw new Error("useGastrelia debe usarse dentro de GastreliaProvider");
  }
  return ctx;
}
