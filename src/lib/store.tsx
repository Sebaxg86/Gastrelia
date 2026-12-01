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
  SEED_CLIENTS,
  SEED_INGREDIENTS,
  SEED_NOTES,
  SEED_ORDERS,
  SEED_PACKAGES,
  SEED_PRICES,
  SEED_RECIPES,
  SEED_SEASONS,
  SEED_SUPPLIERS,
  SEED_TRANSACTIONS,
} from "@/lib/seed-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { useAuth } from "@/lib/auth";
import {
  fetchAllFromSupabase,
  sbDeleteClient,
  sbDeleteIngredient,
  sbDeleteNote,
  sbDeleteOrder,
  sbDeleteOrderPayment,
  sbDeletePackage,
  sbDeletePriceEntry,
  sbDeleteRecipe,
  sbDeleteSeason,
  sbDeleteShoppingItem,
  sbDeleteSupplier,
  sbDeleteTransaction,
  sbInsertIngredient,
  sbInsertNote,
  sbInsertOrderPayment,
  sbInsertPriceEntry,
  sbInsertSeason,
  sbInsertSupplier,
  sbInsertTransaction,
  sbPatchOrdersKitchen,
  sbUpdateIngredient,
  sbUpdateNote,
  sbUpdateSeason,
  sbUpdateSupplier,
  sbUpsertClient,
  sbUpsertOrder,
  sbUpsertPackage,
  sbUpsertRecipe,
  sbUpsertShoppingItem,
  sbUpsertTransaction,
} from "@/lib/supabase-sync";
import {
  calculateNormalizedUnitPrice,
  calculateSuggestedPrice,
  convertQuantityToBaseUnit,
  getOrderPaidAmount,
  getOrderPaymentStatus,
  type ChristmasPackage,
  type Client,
  type Ingredient,
  type KitchenStage,
  type NotebookEntry,
  type Order,
  type OrderPayment,
  type PaymentMethod,
  type PriceEntry,
  type Recipe,
  type Season,
  type ShoppingItem,
  type Supplier,
  type Transaction,
  type TransactionCategory,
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
  clients: Client[];
  orders: Order[];
  transactions: Transaction[];
  shoppingItems: ShoppingItem[];
}

export interface SeasonFinancialSummary {
  ordersCount: number;
  confirmedOrdersCount: number;
  quotedOrdersCount: number;
  quotedAmount: number;
  totalSoldOrders: number;
  orderPaymentsIncome: number;
  manualIncome: number;
  totalIncome: number;
  pendingReceivable: number;
  deliveredUnpaidCount: number;
  deliveredUnpaidAmount: number;
  paidUndeliveredCount: number;
  paidUndeliveredAmount: number;
  totalExpenses: number;
  netProfit: number;
  projectedIncome: number;
  projectedProfit: number;
  marginPct: number | null;
  expensesByCategory: { category: TransactionCategory; amount: number }[];
  incomeByMethod: { method: PaymentMethod; amount: number }[];
}

export interface CompleteShoppingPurchaseInput {
  actualQty?: number;
  paidAmount?: number;
  paymentMethod?: PaymentMethod;
  recordExpense?: boolean;
  recordPrice?: boolean;
}

export interface KitchenRecipeBatch {
  recipe: Recipe;
  totalBatches: number;
  totalYield: number;
}

export interface ShoppingListItem {
  ingredient: Ingredient;
  supplier?: Supplier;
  totalQuantity: number; // total required across orders
  stockQuantity: number; // already in inventory
  toBuyQuantity: number; // max(0, totalQuantity - stockQuantity)
  unit: Ingredient["baseUnit"];
  latestUnitPrice: number;
  estimatedCost: number; // toBuyQuantity * latestUnitPrice
  usedInCount: number;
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

  // Ingredients & Inventory
  addIngredient: (
    data: Omit<Ingredient, "id" | "createdAt" | "stockQuantity"> & {
      stockQuantity?: number;
    }
  ) => Ingredient;
  updateIngredient: (id: string, patch: Partial<Ingredient>) => void;
  adjustIngredientStock: (id: string, delta: number) => void;
  setIngredientStock: (id: string, quantity: number) => void;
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

  // Clients & Orders (Fase 3)
  addClient: (data: Omit<Client, "id" | "createdAt" | "updatedAt">) => Client;
  updateClient: (id: string, patch: Partial<Client>) => void;
  deleteClient: (id: string) => void;
  addOrder: (data: Omit<Order, "id" | "createdAt" | "updatedAt">) => Order;
  updateOrder: (id: string, patch: Partial<Order>) => void;
  deleteOrder: (id: string) => void;
  addOrderPayment: (
    orderId: string,
    data: Omit<OrderPayment, "id" | "createdAt">
  ) => OrderPayment;
  deleteOrderPayment: (orderId: string, paymentId: string) => void;
  getShoppingListForSeason: (
    seasonId: string,
    includeQuoted?: boolean
  ) => ShoppingListItem[];

  // Persistent Manual Shopping List (syncs with Inventory, Prices & Finanzas!)
  addShoppingItem: (
    data: Omit<ShoppingItem, "id" | "isPurchased" | "createdAt" | "updatedAt">
  ) => ShoppingItem;
  toggleShoppingItemPurchased: (id: string) => void;
  completeShoppingPurchase: (
    id: string,
    opts?: CompleteShoppingPurchaseInput
  ) => void;
  unmarkShoppingPurchased: (id: string) => void;
  deleteShoppingItem: (id: string) => void;
  clearPurchasedShoppingItems: (seasonId: string) => void;

  // Accounting & Kitchen (Fase 4)
  addTransaction: (data: Omit<Transaction, "id" | "createdAt">) => Transaction;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  getSeasonFinancialSummary: (seasonId: string) => SeasonFinancialSummary;
  getKitchenProductionForSeason: (
    seasonId: string,
    includeQuoted?: boolean
  ) => KitchenRecipeBatch[];
  sendOrderToKitchen: (orderId: string) => void;
  removeOrderFromKitchen: (orderId: string) => void;
  moveKitchenOrder: (
    orderId: string,
    targetStage: KitchenStage,
    targetIndex?: number
  ) => void;
  deliverKitchenOrder: (orderId: string) => void;

  // Utility
  resetDemoData: () => void;
}

const EMPTY_STATE: GastreliaState = {
  seasons: [],
  activeSeasonId: "",
  suppliers: [],
  ingredients: [],
  prices: [],
  notes: [],
  recipes: [],
  packages: [],
  clients: [],
  orders: [],
  transactions: [],
  shoppingItems: [],
};

const DEFAULT_STATE: GastreliaState = {
  seasons: SEED_SEASONS,
  activeSeasonId: SEED_SEASONS[0].id,
  suppliers: SEED_SUPPLIERS,
  ingredients: SEED_INGREDIENTS,
  prices: SEED_PRICES,
  notes: SEED_NOTES,
  recipes: SEED_RECIPES,
  packages: SEED_PACKAGES,
  clients: SEED_CLIENTS,
  orders: SEED_ORDERS,
  transactions: SEED_TRANSACTIONS,
  shoppingItems: [],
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
  const { user, isLoading: authLoading } = useAuth();
  const [state, setState] = useState<GastreliaState>(
    isSupabaseConfigured ? EMPTY_STATE : DEFAULT_STATE
  );
  const [isHydrated, setIsHydrated] = useState(false);

  // Hydrate strictly scoped to the authenticated user (or local fallback if Supabase isn't configured)
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      const sb = getSupabaseClient();
      if (sb) {
        if (authLoading) return;

        // Signed out -> immediately wipe memory & legacy localStorage, never query Supabase
        if (!user) {
          if (!cancelled) {
            setState(EMPTY_STATE);
            setIsHydrated(false);
          }
          try {
            window.localStorage.removeItem(STORAGE_KEY);
          } catch {
            // ignore
          }
          return;
        }

        if (!cancelled) setIsHydrated(false);

        try {
          // One-time atomic claim of legacy pre-auth rows for the very first owner account
          await sb.rpc("claim_legacy_workspace");

          let remote = await fetchAllFromSupabase(sb);
          const isBrandNewUser =
            remote.seasons.length === 0 &&
            remote.suppliers.length === 0 &&
            remote.ingredients.length === 0;

          if (isBrandNewUser) {
            // Give brand-new Google accounts a clean private active season (no fake demo money!)
            const currentYear = new Date().getFullYear();
            const starterSeason: Season = {
              id: makeUuid(),
              name: `Navidad ${currentYear}`,
              year: currentYear,
              status: "active",
              notes: "",
              createdAt: new Date().toISOString(),
            };
            await sbInsertSeason(sb, starterSeason);
            remote = {
              ...remote,
              seasons: [starterSeason],
            };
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
          if (!cancelled) {
            setState(EMPTY_STATE);
            setIsHydrated(true);
          }
          return;
        }
      }

      // Fallback local mode (only when NEXT_PUBLIC_SUPABASE_URL is not configured)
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
            clients: parsed.clients?.length
              ? parsed.clients
              : DEFAULT_STATE.clients,
            orders: parsed.orders?.length
              ? parsed.orders
              : DEFAULT_STATE.orders,
            transactions: parsed.transactions?.length
              ? parsed.transactions
              : DEFAULT_STATE.transactions,
            shoppingItems: parsed.shoppingItems ?? [],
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
  }, [user, authLoading]);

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

  // Ingredients & Inventory
  const addIngredient = useCallback(
    (
      data: Omit<Ingredient, "id" | "createdAt" | "stockQuantity"> & {
        stockQuantity?: number;
      }
    ) => {
      const created: Ingredient = {
        ...data,
        stockQuantity: data.stockQuantity ?? 0,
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
    },
    []
  );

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

  const setIngredientStock = useCallback((id: string, quantity: number) => {
    const safe = Math.max(0, Number(quantity.toFixed(3)));
    setState((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((i) =>
        i.id === id ? { ...i, stockQuantity: safe } : i
      ),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbUpdateIngredient(sb, id, { stockQuantity: safe });
  }, []);

  const adjustIngredientStock = useCallback((id: string, delta: number) => {
    let nextVal = 0;
    setState((prev) => ({
      ...prev,
      ingredients: prev.ingredients.map((i) => {
        if (i.id !== id) return i;
        nextVal = Math.max(0, Number(((i.stockQuantity ?? 0) + delta).toFixed(3)));
        return { ...i, stockQuantity: nextVal };
      }),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbUpdateIngredient(sb, id, { stockQuantity: nextVal });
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

  // Clients & Orders (Fase 3)
  const addClient = useCallback(
    (data: Omit<Client, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const created: Client = {
        ...data,
        id: makeUuid(),
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, clients: [created, ...prev.clients] }));
      const sb = getSupabaseClient();
      if (sb) void sbUpsertClient(sb, created);
      return created;
    },
    []
  );

  const updateClient = useCallback((id: string, patch: Partial<Client>) => {
    let updatedFull: Client | null = null;
    setState((prev) => ({
      ...prev,
      clients: prev.clients.map((c) => {
        if (c.id !== id) return c;
        updatedFull = { ...c, ...patch, updatedAt: new Date().toISOString() };
        return updatedFull;
      }),
    }));
    const sb = getSupabaseClient();
    if (sb && updatedFull) void sbUpsertClient(sb, updatedFull);
  }, []);

  const deleteClient = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      clients: prev.clients.filter((c) => c.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteClient(sb, id);
  }, []);

  const addOrder = useCallback(
    (data: Omit<Order, "id" | "createdAt" | "updatedAt">) => {
      const now = new Date().toISOString();
      const autoStage: KitchenStage | undefined =
        data.kitchenStage ??
        (data.status === "preparing"
          ? "cooking"
          : data.status === "ready"
          ? "ready"
          : undefined);
      const created: Order = {
        ...data,
        id: makeUuid(),
        kitchenStage: autoStage,
        kitchenSentAt: autoStage ? data.kitchenSentAt ?? now : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({ ...prev, orders: [created, ...prev.orders] }));
      const sb = getSupabaseClient();
      if (sb) void sbUpsertOrder(sb, created);
      return created;
    },
    []
  );

  const updateOrder = useCallback((id: string, patch: Partial<Order>) => {
    let updatedFull: Order | null = null;
    const now = new Date().toISOString();
    setState((prev) => ({
      ...prev,
      orders: prev.orders.map((o) => {
        if (o.id !== id) return o;
        const next: Order = { ...o, ...patch, updatedAt: now };
        if (patch.status !== undefined && patch.kitchenStage === undefined) {
          if (patch.status === "preparing") {
            next.kitchenStage = "cooking";
            next.kitchenSentAt = o.kitchenSentAt ?? now;
          } else if (patch.status === "ready") {
            next.kitchenStage = "ready";
            next.kitchenSentAt = o.kitchenSentAt ?? now;
          } else if (
            patch.status === "quoted" ||
            patch.status === "delivered" ||
            patch.status === "cancelled"
          ) {
            next.kitchenStage = undefined;
          }
        }
        updatedFull = next;
        return next;
      }),
    }));
    const sb = getSupabaseClient();
    if (sb && updatedFull) void sbUpsertOrder(sb, updatedFull);
  }, []);

  const sendOrderToKitchen = useCallback((orderId: string) => {
    const now = new Date().toISOString();
    let patchToSync: {
      id: string;
      status: Order["status"];
      kitchenStage?: KitchenStage;
      kitchenPriority: number;
      kitchenSentAt?: string;
    } | null = null;

    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      const queuedSameSeason = prev.orders.filter(
        (o) => o.seasonId === target.seasonId && o.kitchenStage === "queued"
      );
      const maxPrio = queuedSameSeason.reduce(
        (m, o) => Math.max(m, o.kitchenPriority ?? 0),
        -1
      );
      const nextStatus: Order["status"] =
        target.status === "quoted" ? "confirmed" : target.status;
      const nextPriority = maxPrio + 1;
      patchToSync = {
        id: orderId,
        status: nextStatus,
        kitchenStage: "queued",
        kitchenPriority: nextPriority,
        kitchenSentAt: now,
      };
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: nextStatus,
                kitchenStage: "queued",
                kitchenPriority: nextPriority,
                kitchenSentAt: now,
                updatedAt: now,
              }
            : o
        ),
      };
    });

    const sb = getSupabaseClient();
    if (sb && patchToSync) void sbPatchOrdersKitchen(sb, [patchToSync]);
  }, []);

  const removeOrderFromKitchen = useCallback((orderId: string) => {
    const now = new Date().toISOString();
    let patchToSync: {
      id: string;
      status: Order["status"];
      kitchenStage?: KitchenStage;
      kitchenPriority: number;
      kitchenSentAt?: string;
    } | null = null;

    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      patchToSync = {
        id: orderId,
        status: "confirmed",
        kitchenStage: undefined,
        kitchenPriority: 0,
        kitchenSentAt: undefined,
      };
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "confirmed",
                kitchenStage: undefined,
                kitchenPriority: 0,
                kitchenSentAt: undefined,
                updatedAt: now,
              }
            : o
        ),
      };
    });

    const sb = getSupabaseClient();
    if (sb && patchToSync) void sbPatchOrdersKitchen(sb, [patchToSync]);
  }, []);

  const moveKitchenOrder = useCallback(
    (orderId: string, targetStage: KitchenStage, targetIndex?: number) => {
      const now = new Date().toISOString();
      const stageToStatus = (st: KitchenStage): Order["status"] => {
        if (st === "cooking") return "preparing";
        if (st === "ready") return "ready";
        return "confirmed";
      };

      const patchesToSync: {
        id: string;
        status: Order["status"];
        kitchenStage?: KitchenStage;
        kitchenPriority: number;
        kitchenSentAt?: string;
      }[] = [];

      setState((prev) => {
        const moving = prev.orders.find((o) => o.id === orderId);
        if (!moving) return prev;
        const sourceStage = moving.kitchenStage;
        const seasonId = moving.seasonId;

        const targetList = prev.orders
          .filter(
            (o) =>
              o.seasonId === seasonId &&
              o.kitchenStage === targetStage &&
              o.id !== orderId
          )
          .sort(
            (a, b) => (a.kitchenPriority ?? 0) - (b.kitchenPriority ?? 0)
          );

        const clampedIdx =
          targetIndex === undefined
            ? targetList.length
            : Math.max(0, Math.min(targetIndex, targetList.length));

        const updatedMoving: Order = {
          ...moving,
          kitchenStage: targetStage,
          status: stageToStatus(targetStage),
          kitchenSentAt: moving.kitchenSentAt ?? now,
          updatedAt: now,
        };
        targetList.splice(clampedIdx, 0, updatedMoving);

        const updatesById = new Map<string, Order>();
        targetList.forEach((ord, idx) => {
          const nextOrd: Order = {
            ...ord,
            kitchenStage: targetStage,
            kitchenPriority: idx,
            status:
              ord.id === orderId ? stageToStatus(targetStage) : ord.status,
            kitchenSentAt: ord.kitchenSentAt ?? now,
            updatedAt: now,
          };
          updatesById.set(ord.id, nextOrd);
        });

        if (sourceStage && sourceStage !== targetStage) {
          const sourceList = prev.orders
            .filter(
              (o) =>
                o.seasonId === seasonId &&
                o.kitchenStage === sourceStage &&
                o.id !== orderId
            )
            .sort(
              (a, b) => (a.kitchenPriority ?? 0) - (b.kitchenPriority ?? 0)
            );
          sourceList.forEach((ord, idx) => {
            if ((ord.kitchenPriority ?? 0) !== idx) {
              updatesById.set(ord.id, {
                ...ord,
                kitchenPriority: idx,
                updatedAt: now,
              });
            }
          });
        }

        for (const ord of updatesById.values()) {
          patchesToSync.push({
            id: ord.id,
            status: ord.status,
            kitchenStage: ord.kitchenStage,
            kitchenPriority: ord.kitchenPriority ?? 0,
            kitchenSentAt: ord.kitchenSentAt,
          });
        }

        return {
          ...prev,
          orders: prev.orders.map((o) => updatesById.get(o.id) ?? o),
        };
      });

      const sb = getSupabaseClient();
      if (sb && patchesToSync.length > 0) {
        void sbPatchOrdersKitchen(sb, patchesToSync);
      }
    },
    []
  );

  const deliverKitchenOrder = useCallback((orderId: string) => {
    const now = new Date().toISOString();
    let patchToSync: {
      id: string;
      status: Order["status"];
      kitchenStage?: KitchenStage;
      kitchenPriority: number;
      kitchenSentAt?: string;
    } | null = null;

    setState((prev) => {
      const target = prev.orders.find((o) => o.id === orderId);
      if (!target) return prev;
      patchToSync = {
        id: orderId,
        status: "delivered",
        kitchenStage: undefined,
        kitchenPriority: 0,
        kitchenSentAt: target.kitchenSentAt,
      };
      return {
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "delivered",
                kitchenStage: undefined,
                kitchenPriority: 0,
                updatedAt: now,
              }
            : o
        ),
      };
    });

    const sb = getSupabaseClient();
    if (sb && patchToSync) void sbPatchOrdersKitchen(sb, [patchToSync]);
  }, []);

  const deleteOrder = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      orders: prev.orders.filter((o) => o.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteOrder(sb, id);
  }, []);

  const addOrderPayment = useCallback(
    (orderId: string, data: Omit<OrderPayment, "id" | "createdAt">) => {
      const created: OrderPayment = {
        ...data,
        id: makeUuid(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, payments: [created, ...o.payments] } : o
        ),
      }));
      const sb = getSupabaseClient();
      if (sb) void sbInsertOrderPayment(sb, orderId, created);
      return created;
    },
    []
  );

  const deleteOrderPayment = useCallback(
    (orderId: string, paymentId: string) => {
      setState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? { ...o, payments: o.payments.filter((p) => p.id !== paymentId) }
            : o
        ),
      }));
      const sb = getSupabaseClient();
      if (sb) void sbDeleteOrderPayment(sb, paymentId);
    },
    []
  );

  const getShoppingListForSeason = useCallback(
    (seasonId: string, includeQuoted = false): ShoppingListItem[] => {
      const eligibleStatuses = includeQuoted
        ? new Set(["quoted", "confirmed", "preparing", "ready"])
        : new Set(["confirmed", "preparing", "ready"]);

      const targetOrders = state.orders.filter(
        (o) => o.seasonId === seasonId && eligibleStatuses.has(o.status)
      );

      const totals = new Map<string, { qty: number; count: number }>();

      const addIngredientNeed = (
        ingredientId: string,
        qty: number,
        unit: Ingredient["baseUnit"]
      ) => {
        const ing = state.ingredients.find((i) => i.id === ingredientId);
        if (!ing) return;
        const baseQty = convertQuantityToBaseUnit(qty, unit, ing.baseUnit);
        const cur = totals.get(ingredientId) ?? { qty: 0, count: 0 };
        totals.set(ingredientId, {
          qty: cur.qty + baseQty,
          count: cur.count + 1,
        });
      };

      const explodeRecipe = (
        recipeId: string,
        scale: number,
        visited: Set<string>
      ) => {
        if (visited.has(recipeId)) return;
        const recipe = state.recipes.find((r) => r.id === recipeId);
        if (!recipe) return;
        const nextVisited = new Set(visited);
        nextVisited.add(recipeId);

        for (const item of recipe.items) {
          const scaledQty = item.quantity * scale;
          if (item.ingredientId) {
            addIngredientNeed(item.ingredientId, scaledQty, item.unit);
          } else if (item.subrecipeId) {
            const sub = state.recipes.find((r) => r.id === item.subrecipeId);
            if (sub && sub.yieldQuantity > 0) {
              explodeRecipe(sub.id, scaledQty / sub.yieldQuantity, nextVisited);
            }
          }
        }
      };

      for (const order of targetOrders) {
        for (const item of order.items) {
          if (item.packageId) {
            const pkg = state.packages.find((p) => p.id === item.packageId);
            if (pkg) {
              for (const pItem of pkg.items) {
                if (pItem.recipeId) {
                  explodeRecipe(
                    pItem.recipeId,
                    pItem.quantity * item.quantity,
                    new Set()
                  );
                } else if (pItem.ingredientId) {
                  const ing = state.ingredients.find(
                    (i) => i.id === pItem.ingredientId
                  );
                  if (ing) {
                    addIngredientNeed(
                      ing.id,
                      pItem.quantity * item.quantity,
                      ing.baseUnit
                    );
                  }
                }
              }
            }
          } else if (item.recipeId) {
            explodeRecipe(item.recipeId, item.quantity, new Set());
          }
        }
      }

      const result: ShoppingListItem[] = [];
      for (const [ingredientId, data] of totals.entries()) {
        const ingredient = state.ingredients.find((i) => i.id === ingredientId);
        if (!ingredient) continue;
        const supplier = state.suppliers.find(
          (s) => s.id === ingredient.preferredSupplierId
        );
        const priceSummary = getIngredientPriceSummary(ingredientId);
        const latestUnitPrice = priceSummary.latest?.unitPrice ?? 0;
        const totalQuantity = Number(data.qty.toFixed(3));
        const stockQuantity = Number((ingredient.stockQuantity ?? 0).toFixed(3));
        const toBuyQuantity = Math.max(
          0,
          Number((totalQuantity - stockQuantity).toFixed(3))
        );
        result.push({
          ingredient,
          supplier,
          totalQuantity,
          stockQuantity,
          toBuyQuantity,
          unit: ingredient.baseUnit,
          latestUnitPrice,
          estimatedCost: Number((toBuyQuantity * latestUnitPrice).toFixed(2)),
          usedInCount: data.count,
        });
      }

      return result.sort((a, b) =>
        (a.supplier?.name ?? "zzz").localeCompare(b.supplier?.name ?? "zzz")
      );
    },
    [
      state.orders,
      state.packages,
      state.recipes,
      state.ingredients,
      state.suppliers,
      getIngredientPriceSummary,
    ]
  );

  // Persistent Manual Shopping List (auto-syncs with Inventory on purchase!)
  const addShoppingItem = useCallback(
    (
      data: Omit<ShoppingItem, "id" | "isPurchased" | "createdAt" | "updatedAt">
    ) => {
      const now = new Date().toISOString();
      const created: ShoppingItem = {
        ...data,
        id: makeUuid(),
        isPurchased: false,
        createdAt: now,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        shoppingItems: [created, ...prev.shoppingItems],
      }));
      const sb = getSupabaseClient();
      if (sb) void sbUpsertShoppingItem(sb, created);
      return created;
    },
    []
  );

  const completeShoppingPurchase = useCallback(
    (id: string, opts: CompleteShoppingPurchaseInput = {}) => {
      const now = new Date().toISOString();
      const today = now.slice(0, 10);

      let updatedItem: ShoppingItem | null = null;
      let stockTargetId: string | null = null;
      let stockNextVal = 0;
      let txToUpsert: Transaction | null = null;
      let txToDeleteId: string | null = null;
      let priceToInsert: PriceEntry | null = null;

      setState((prev) => {
        const target = prev.shoppingItems.find((x) => x.id === id);
        if (!target) return prev;

        const ing = prev.ingredients.find((i) => i.id === target.ingredientId);
        const actualQty =
          opts.actualQty !== undefined && opts.actualQty > 0
            ? Number(opts.actualQty.toFixed(3))
            : target.quantity;
        const paidAmount =
          opts.paidAmount !== undefined && opts.paidAmount > 0
            ? Number(opts.paidAmount.toFixed(2))
            : undefined;
        const paymentMethod: PaymentMethod = opts.paymentMethod ?? "efectivo";
        const shouldRecordExpense = Boolean(opts.recordExpense && paidAmount);
        const shouldRecordPrice = Boolean(opts.recordPrice && paidAmount);

        // Compute exact stock delta (no double counting if already purchased!)
        const prevBaseQty = ing
          ? convertQuantityToBaseUnit(target.quantity, target.unit, ing.baseUnit)
          : target.quantity;
        const nextBaseQty = ing
          ? convertQuantityToBaseUnit(actualQty, target.unit, ing.baseUnit)
          : actualQty;
        const stockDelta = target.isPurchased
          ? nextBaseQty - prevBaseQty
          : nextBaseQty;

        let nextTransactions = prev.transactions;
        let nextTxId: string | undefined = target.transactionId;

        if (shouldRecordExpense && paidAmount) {
          const txCategory: TransactionCategory =
            ing?.category === "empaques" ? "empaques" : "insumos";
          const txDesc = `Compra: ${actualQty} ${target.unit} ${
            ing?.name ?? "Insumo"
          }`;
          const existingTx = target.transactionId
            ? prev.transactions.find((t) => t.id === target.transactionId)
            : undefined;

          if (existingTx) {
            const patchedTx: Transaction = {
              ...existingTx,
              amount: paidAmount,
              paymentMethod,
              category: txCategory,
              supplierId: target.supplierId,
              description: txDesc,
            };
            txToUpsert = patchedTx;
            nextTxId = patchedTx.id;
            nextTransactions = prev.transactions.map((t) =>
              t.id === patchedTx.id ? patchedTx : t
            );
          } else {
            const createdTx: Transaction = {
              id: makeUuid(),
              seasonId: target.seasonId,
              type: "expense",
              category: txCategory,
              amount: paidAmount,
              paymentMethod,
              occurredAt: today,
              supplierId: target.supplierId,
              description: txDesc,
              createdAt: now,
            };
            txToUpsert = createdTx;
            nextTxId = createdTx.id;
            nextTransactions = [createdTx, ...prev.transactions];
          }
        } else if (opts.recordExpense === false && target.transactionId) {
          txToDeleteId = target.transactionId;
          nextTxId = undefined;
          nextTransactions = prev.transactions.filter(
            (t) => t.id !== target.transactionId
          );
        }

        let nextPrices = prev.prices;
        if (shouldRecordPrice && paidAmount && ing) {
          const unitPrice = calculateNormalizedUnitPrice(
            paidAmount,
            actualQty,
            target.unit,
            ing.baseUnit
          );
          const createdPrice: PriceEntry = {
            id: makeUuid(),
            ingredientId: target.ingredientId,
            supplierId: target.supplierId,
            seasonId: target.seasonId,
            price: paidAmount,
            packageQuantity: actualQty,
            packageUnit: target.unit,
            unitPrice,
            entryType: "purchase",
            recordedAt: today,
            notes: "Comprado desde Lista de Compras",
            createdAt: now,
          };
          priceToInsert = createdPrice;
          nextPrices = [createdPrice, ...prev.prices];
        }

        updatedItem = {
          ...target,
          quantity: actualQty,
          isPurchased: true,
          paidAmount: shouldRecordExpense ? paidAmount : undefined,
          transactionId: nextTxId,
          updatedAt: now,
        };

        const nextIngredients =
          Math.abs(stockDelta) > 0.0001
            ? prev.ingredients.map((i) => {
                if (i.id !== target.ingredientId) return i;
                stockTargetId = i.id;
                stockNextVal = Math.max(
                  0,
                  Number(((i.stockQuantity ?? 0) + stockDelta).toFixed(3))
                );
                return { ...i, stockQuantity: stockNextVal };
              })
            : prev.ingredients;

        return {
          ...prev,
          ingredients: nextIngredients,
          prices: nextPrices,
          transactions: nextTransactions,
          shoppingItems: prev.shoppingItems.map((x) =>
            x.id === id ? updatedItem! : x
          ),
        };
      });

      const sb = getSupabaseClient();
      if (sb) {
        void (async () => {
          // Insert/update transaction FIRST so shopping_items.transaction_id FK succeeds
          if (txToUpsert) await sbUpsertTransaction(sb, txToUpsert);
          if (updatedItem) await sbUpsertShoppingItem(sb, updatedItem);
          if (txToDeleteId) await sbDeleteTransaction(sb, txToDeleteId);
          if (stockTargetId) {
            await sbUpdateIngredient(sb, stockTargetId, {
              stockQuantity: stockNextVal,
            });
          }
          if (priceToInsert) await sbInsertPriceEntry(sb, priceToInsert);
        })();
      }
    },
    []
  );

  const unmarkShoppingPurchased = useCallback((id: string) => {
    const now = new Date().toISOString();
    let updatedItem: ShoppingItem | null = null;
    let stockTargetId: string | null = null;
    let stockNextVal = 0;
    let txToDeleteId: string | null = null;

    setState((prev) => {
      const target = prev.shoppingItems.find((x) => x.id === id);
      if (!target || !target.isPurchased) return prev;

      const ing = prev.ingredients.find((i) => i.id === target.ingredientId);
      const deltaInBase = ing
        ? convertQuantityToBaseUnit(target.quantity, target.unit, ing.baseUnit)
        : target.quantity;

      txToDeleteId = target.transactionId ?? null;
      updatedItem = {
        ...target,
        isPurchased: false,
        paidAmount: undefined,
        transactionId: undefined,
        updatedAt: now,
      };

      const nextIngredients = prev.ingredients.map((i) => {
        if (i.id !== target.ingredientId) return i;
        stockTargetId = i.id;
        stockNextVal = Math.max(
          0,
          Number(((i.stockQuantity ?? 0) - deltaInBase).toFixed(3))
        );
        return { ...i, stockQuantity: stockNextVal };
      });

      const nextTransactions = txToDeleteId
        ? prev.transactions.filter((t) => t.id !== txToDeleteId)
        : prev.transactions;

      return {
        ...prev,
        ingredients: nextIngredients,
        transactions: nextTransactions,
        shoppingItems: prev.shoppingItems.map((x) =>
          x.id === id ? updatedItem! : x
        ),
      };
    });

    const sb = getSupabaseClient();
    if (sb) {
      void (async () => {
        if (updatedItem) await sbUpsertShoppingItem(sb, updatedItem);
        if (txToDeleteId) await sbDeleteTransaction(sb, txToDeleteId);
        if (stockTargetId) {
          await sbUpdateIngredient(sb, stockTargetId, {
            stockQuantity: stockNextVal,
          });
        }
      })();
    }
  }, []);

  const toggleShoppingItemPurchased = useCallback(
    (id: string) => {
      const existing = state.shoppingItems.find((x) => x.id === id);
      if (!existing) return;
      if (existing.isPurchased) {
        unmarkShoppingPurchased(id);
      } else {
        completeShoppingPurchase(id, {
          recordExpense: false,
          recordPrice: false,
        });
      }
    },
    [state.shoppingItems, unmarkShoppingPurchased, completeShoppingPurchase]
  );

  const deleteShoppingItem = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      shoppingItems: prev.shoppingItems.filter((x) => x.id !== id),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteShoppingItem(sb, id);
  }, []);

  const clearPurchasedShoppingItems = useCallback((seasonId: string) => {
    let idsToDelete: string[] = [];
    setState((prev) => {
      idsToDelete = prev.shoppingItems
        .filter((x) => x.seasonId === seasonId && x.isPurchased)
        .map((x) => x.id);
      return {
        ...prev,
        shoppingItems: prev.shoppingItems.filter(
          (x) => !(x.seasonId === seasonId && x.isPurchased)
        ),
      };
    });
    const sb = getSupabaseClient();
    if (sb) {
      for (const id of idsToDelete) void sbDeleteShoppingItem(sb, id);
    }
  }, []);

  // Accounting & Kitchen (Fase 4)
  const addTransaction = useCallback(
    (data: Omit<Transaction, "id" | "createdAt">) => {
      const created: Transaction = {
        ...data,
        id: makeUuid(),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        transactions: [created, ...prev.transactions],
      }));
      const sb = getSupabaseClient();
      if (sb) void sbInsertTransaction(sb, created);
      return created;
    },
    []
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      let updated: Transaction | null = null;
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => {
          if (t.id !== id) return t;
          updated = { ...t, ...patch };
          return updated;
        }),
      }));
      const sb = getSupabaseClient();
      if (sb && updated) void sbUpsertTransaction(sb, updated);
    },
    []
  );

  const deleteTransaction = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
      shoppingItems: prev.shoppingItems.map((it) =>
        it.transactionId === id
          ? { ...it, transactionId: undefined, paidAmount: undefined }
          : it
      ),
    }));
    const sb = getSupabaseClient();
    if (sb) void sbDeleteTransaction(sb, id);
  }, []);

  const getSeasonFinancialSummary = useCallback(
    (seasonId: string): SeasonFinancialSummary => {
      const validOrders = state.orders.filter(
        (o) => o.seasonId === seasonId && o.status !== "cancelled"
      );

      let confirmedOrdersCount = 0;
      let quotedOrdersCount = 0;
      let quotedAmount = 0;
      let totalSoldOrders = 0;
      let orderPaymentsIncome = 0;
      let pendingReceivable = 0;
      let deliveredUnpaidCount = 0;
      let deliveredUnpaidAmount = 0;
      let paidUndeliveredCount = 0;
      let paidUndeliveredAmount = 0;

      const methodMap = new Map<PaymentMethod, number>();

      for (const o of validOrders) {
        const pay = getOrderPaymentStatus(o);
        orderPaymentsIncome += pay.paid;

        for (const p of o.payments) {
          methodMap.set(
            p.method,
            (methodMap.get(p.method) ?? 0) + Number(p.amount || 0)
          );
        }

        // Unconfirmed pure quotes ($0 paid) don't inflate committed sales or receivables!
        const isUnconfirmedQuote = o.status === "quoted" && pay.paid === 0;
        if (isUnconfirmedQuote) {
          quotedOrdersCount++;
          quotedAmount += o.totalAmount;
        } else {
          confirmedOrdersCount++;
          totalSoldOrders += o.totalAmount;
          // Sum per-order remaining balance so an overpayment on one order never hides debt on another
          pendingReceivable += pay.balance;

          if (o.status === "delivered" && pay.balance > 0) {
            deliveredUnpaidCount++;
            deliveredUnpaidAmount += pay.balance;
          }
          if (o.status !== "delivered" && pay.state === "paid") {
            paidUndeliveredCount++;
            paidUndeliveredAmount += o.totalAmount;
          }
        }
      }

      const seasonTxs = state.transactions.filter(
        (t) => t.seasonId === seasonId
      );
      let manualIncome = 0;
      let totalExpenses = 0;
      const catMap = new Map<TransactionCategory, number>();

      for (const tx of seasonTxs) {
        if (tx.type === "income") {
          manualIncome += tx.amount;
          methodMap.set(
            tx.paymentMethod,
            (methodMap.get(tx.paymentMethod) ?? 0) + tx.amount
          );
        } else {
          totalExpenses += tx.amount;
          catMap.set(tx.category, (catMap.get(tx.category) ?? 0) + tx.amount);
        }
      }

      const expensesByCategory = Array.from(catMap.entries())
        .map(([category, amount]) => ({
          category,
          amount: Number(amount.toFixed(2)),
        }))
        .sort((a, b) => b.amount - a.amount);

      const incomeByMethod = Array.from(methodMap.entries())
        .map(([method, amount]) => ({
          method,
          amount: Number(amount.toFixed(2)),
        }))
        .sort((a, b) => b.amount - a.amount);

      totalSoldOrders = Number(totalSoldOrders.toFixed(2));
      quotedAmount = Number(quotedAmount.toFixed(2));
      orderPaymentsIncome = Number(orderPaymentsIncome.toFixed(2));
      pendingReceivable = Number(pendingReceivable.toFixed(2));
      deliveredUnpaidAmount = Number(deliveredUnpaidAmount.toFixed(2));
      paidUndeliveredAmount = Number(paidUndeliveredAmount.toFixed(2));
      manualIncome = Number(manualIncome.toFixed(2));
      totalExpenses = Number(totalExpenses.toFixed(2));

      const totalIncome = Number(
        (orderPaymentsIncome + manualIncome).toFixed(2)
      );
      const netProfit = Number((totalIncome - totalExpenses).toFixed(2));
      const projectedIncome = Number(
        (totalIncome + pendingReceivable).toFixed(2)
      );
      const projectedProfit = Number(
        (projectedIncome - totalExpenses).toFixed(2)
      );
      const marginPct =
        totalIncome > 0
          ? Number(((netProfit / totalIncome) * 100).toFixed(1))
          : null;

      return {
        ordersCount: validOrders.length,
        confirmedOrdersCount,
        quotedOrdersCount,
        quotedAmount,
        totalSoldOrders,
        orderPaymentsIncome,
        manualIncome,
        totalIncome,
        pendingReceivable,
        deliveredUnpaidCount,
        deliveredUnpaidAmount,
        paidUndeliveredCount,
        paidUndeliveredAmount,
        totalExpenses,
        netProfit,
        projectedIncome,
        projectedProfit,
        marginPct,
        expensesByCategory,
        incomeByMethod,
      };
    },
    [state.orders, state.transactions]
  );

  const getKitchenProductionForSeason = useCallback(
    (seasonId: string, includeQuoted = false): KitchenRecipeBatch[] => {
      const eligibleStatuses = includeQuoted
        ? new Set(["quoted", "confirmed", "preparing", "ready"])
        : new Set(["confirmed", "preparing", "ready"]);

      const targetOrders = state.orders.filter(
        (o) => o.seasonId === seasonId && eligibleStatuses.has(o.status)
      );

      const batchMap = new Map<string, number>();

      const addRecipeBatch = (
        recipeId: string,
        batches: number,
        visited: Set<string>
      ) => {
        if (visited.has(recipeId)) return;
        const recipe = state.recipes.find((r) => r.id === recipeId);
        if (!recipe) return;
        batchMap.set(recipeId, (batchMap.get(recipeId) ?? 0) + batches);

        const nextVisited = new Set(visited);
        nextVisited.add(recipeId);
        for (const item of recipe.items) {
          if (item.subrecipeId) {
            const sub = state.recipes.find((r) => r.id === item.subrecipeId);
            if (sub && sub.yieldQuantity > 0) {
              addRecipeBatch(
                sub.id,
                (item.quantity * batches) / sub.yieldQuantity,
                nextVisited
              );
            }
          }
        }
      };

      for (const order of targetOrders) {
        for (const item of order.items) {
          if (item.packageId) {
            const pkg = state.packages.find((p) => p.id === item.packageId);
            if (pkg) {
              for (const pItem of pkg.items) {
                if (pItem.recipeId) {
                  addRecipeBatch(
                    pItem.recipeId,
                    pItem.quantity * item.quantity,
                    new Set()
                  );
                }
              }
            }
          } else if (item.recipeId) {
            addRecipeBatch(item.recipeId, item.quantity, new Set());
          }
        }
      }

      const result: KitchenRecipeBatch[] = [];
      for (const [recipeId, totalBatches] of batchMap.entries()) {
        const recipe = state.recipes.find((r) => r.id === recipeId);
        if (!recipe) continue;
        result.push({
          recipe,
          totalBatches: Number(totalBatches.toFixed(2)),
          totalYield: Number((totalBatches * recipe.yieldQuantity).toFixed(2)),
        });
      }

      return result.sort((a, b) => {
        if (a.recipe.isSubrecipe !== b.recipe.isSubrecipe) {
          return Number(a.recipe.isSubrecipe) - Number(b.recipe.isSubrecipe);
        }
        return b.totalBatches - a.totalBatches;
      });
    },
    [state.orders, state.packages, state.recipes]
  );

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
      adjustIngredientStock,
      setIngredientStock,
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
      addClient,
      updateClient,
      deleteClient,
      addOrder,
      updateOrder,
      deleteOrder,
      addOrderPayment,
      deleteOrderPayment,
      getShoppingListForSeason,
      addShoppingItem,
      toggleShoppingItemPurchased,
      completeShoppingPurchase,
      unmarkShoppingPurchased,
      deleteShoppingItem,
      clearPurchasedShoppingItems,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      getSeasonFinancialSummary,
      getKitchenProductionForSeason,
      sendOrderToKitchen,
      removeOrderFromKitchen,
      moveKitchenOrder,
      deliverKitchenOrder,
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
      adjustIngredientStock,
      setIngredientStock,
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
      addClient,
      updateClient,
      deleteClient,
      addOrder,
      updateOrder,
      deleteOrder,
      addOrderPayment,
      deleteOrderPayment,
      getShoppingListForSeason,
      addShoppingItem,
      toggleShoppingItemPurchased,
      completeShoppingPurchase,
      unmarkShoppingPurchased,
      deleteShoppingItem,
      clearPurchasedShoppingItems,
      addTransaction,
      updateTransaction,
      deleteTransaction,
      getSeasonFinancialSummary,
      getKitchenProductionForSeason,
      sendOrderToKitchen,
      removeOrderFromKitchen,
      moveKitchenOrder,
      deliverKitchenOrder,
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
