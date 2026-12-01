"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  Minus,
  Trash2,
  Layers,
  Package,
  ChefHat,
  Clock,
  Scale,
  DollarSign,
  Percent,
  Sparkles,
  BookOpen,
  Calculator,
  CheckCircle2,
  ArrowLeftRight,
  ChevronUp,
  ChevronDown,
  ListOrdered,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { parseInstructionSteps } from "@/lib/kitchen-helpers";
import { RECIPE_CAT_STYLE } from "@/components/RecipeDetailModal";
import {
  BASE_UNITS,
  RECIPE_CATEGORIES,
  calculateSuggestedPrice,
  convertQuantityToBaseUnit,
  formatMXN,
  type BaseUnit,
  type Recipe,
  type RecipeCategory,
  type RecipeIngredientItem,
} from "@/types/gastrelia";

interface RecipeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Recipe | null;
  onSaved?: (recipe: Recipe) => void;
}

interface DraftItem {
  id: string;
  sourceType: "ingredient" | "subrecipe";
  sourceId: string;
  quantity: number;
  unit: BaseUnit;
  notes: string;
}

interface DraftStep {
  id: string;
  text: string;
}

type ModalTab = "general" | "ingredients" | "steps";

const MARGIN_PRESETS = [40, 50, 60];

function roundUpTo50(value: number): number {
  if (value <= 0) return 0;
  return Math.ceil(value / 50) * 50;
}

function makeStepId(): string {
  return `step-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Auto-growing single-step textarea for the numbered step builder */
function StepTextarea({
  value,
  placeholder,
  autoFocusTrigger,
  onChange,
  onEnterNext,
  onBackspaceEmpty,
  onPasteLines,
}: {
  value: string;
  placeholder: string;
  autoFocusTrigger: boolean;
  onChange: (val: string) => void;
  onEnterNext: () => void;
  onBackspaceEmpty: () => void;
  onPasteLines: (lines: string[]) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.max(24, el.scrollHeight)}px`;
  }, [value]);

  useEffect(() => {
    if (autoFocusTrigger && ref.current) {
      ref.current.focus();
      const len = ref.current.value.length;
      ref.current.setSelectionRange(len, len);
    }
  }, [autoFocusTrigger]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          onEnterNext();
        } else if (e.key === "Backspace" && value === "") {
          e.preventDefault();
          onBackspaceEmpty();
        }
      }}
      onPaste={(e) => {
        const pasted = e.clipboardData.getData("text");
        if (pasted.includes("\n")) {
          const parsed = parseInstructionSteps(pasted);
          if (parsed.length > 1) {
            e.preventDefault();
            onPasteLines(parsed);
          }
        }
      }}
      className="w-full resize-none overflow-hidden bg-transparent text-sm text-slate-800 placeholder:text-slate-400 leading-relaxed focus:outline-none py-0.5"
    />
  );
}

export function RecipeFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: RecipeFormModalProps) {
  const {
    ingredients,
    recipes,
    addRecipe,
    updateRecipe,
    getIngredientPriceSummary,
    getRecipeCostSummary,
  } = useGastrelia();

  const availableSubrecipes = useMemo(
    () => recipes.filter((r) => r.isSubrecipe && r.id !== editing?.id),
    [recipes, editing?.id]
  );

  // Deterministic GPU keyframe phase
  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  // Modal tabs with smooth animation
  const [activeTab, setActiveTab] = useState<ModalTab>("general");
  const [tabAnimated, setTabAnimated] = useState(false);
  const [nameError, setNameError] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Core recipe fields
  const [name, setName] = useState("");
  const [category, setCategory] = useState<RecipeCategory>("plato_fuerte");
  const [isSubrecipe, setIsSubrecipe] = useState(false);
  const [yieldQuantity, setYieldQuantity] = useState("8");
  const [yieldUnit, setYieldUnit] = useState("personas");
  const [prepMinutes, setPrepMinutes] = useState("30");
  const [cookMinutes, setCookMinutes] = useState("60");
  const [targetMarginPct, setTargetMarginPct] = useState("50");
  const [salePrice, setSalePrice] = useState("");
  const [syncPriceToMargin, setSyncPriceToMargin] = useState(true);
  const [chefTips, setChefTips] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);
  const [draftSteps, setDraftSteps] = useState<DraftStep[]>([]);
  const [focusStepId, setFocusStepId] = useState<string | null>(null);

  // Calculate live cost per ingredient row & total
  const itemCosts = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const row of draftItems) {
      let rowCost = 0;
      if (row.sourceId && row.quantity > 0) {
        if (row.sourceType === "ingredient") {
          const ing = ingredients.find((i) => i.id === row.sourceId);
          const priceSum = getIngredientPriceSummary(row.sourceId);
          const unitPrice = priceSum.latest?.unitPrice ?? 0;
          const baseQty = ing
            ? convertQuantityToBaseUnit(row.quantity, row.unit, ing.baseUnit)
            : row.quantity;
          rowCost = baseQty * unitPrice;
        } else {
          const sub = recipes.find((r) => r.id === row.sourceId);
          if (sub) {
            const subSum = getRecipeCostSummary(sub.id, 1);
            const subUnit =
              sub.yieldQuantity > 0
                ? subSum.totalCost / sub.yieldQuantity
                : subSum.totalCost;
            rowCost = row.quantity * subUnit;
          }
        }
      }
      const rounded = Number(rowCost.toFixed(2));
      map.set(row.id, rounded);
      total += rounded;
    }
    return { map, totalCost: Number(total.toFixed(2)) };
  }, [
    draftItems,
    ingredients,
    recipes,
    getIngredientPriceSummary,
    getRecipeCostSummary,
  ]);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);
      setActiveTab("general");
      setTabAnimated(false);
      setNameError(false);
      setFocusStepId(null);

      if (editing) {
        setName(editing.name);
        setCategory(editing.category);
        setIsSubrecipe(editing.isSubrecipe);
        setYieldQuantity(String(editing.yieldQuantity));
        setYieldUnit(editing.yieldUnit);
        setPrepMinutes(String(editing.prepMinutes));
        setCookMinutes(String(editing.cookMinutes));
        setChefTips(editing.chefTips);
        setDraftItems(
          editing.items.map((it) => ({
            id: it.id,
            sourceType: it.subrecipeId ? "subrecipe" : "ingredient",
            sourceId: it.subrecipeId ?? it.ingredientId ?? "",
            quantity: it.quantity,
            unit: it.unit,
            notes: it.notes ?? "",
          }))
        );

        const parsedSteps = parseInstructionSteps(editing.instructions);
        setDraftSteps(
          parsedSteps.length > 0
            ? parsedSteps.map((text) => ({ id: makeStepId(), text }))
            : [{ id: makeStepId(), text: "" }]
        );

        const initCost = getRecipeCostSummary(editing.id, 1).totalCost;
        if (editing.salePrice && editing.salePrice > 0 && initCost > 0) {
          const actualM = Math.round(
            ((editing.salePrice - initCost) / editing.salePrice) * 100
          );
          setTargetMarginPct(String(actualM));
          setSalePrice(String(editing.salePrice));
          setSyncPriceToMargin(false);
        } else {
          setTargetMarginPct(String(editing.targetMarginPct));
          setSalePrice(editing.salePrice ? String(editing.salePrice) : "");
          setSyncPriceToMargin(!editing.salePrice);
        }
      } else {
        setName("");
        setCategory("plato_fuerte");
        setIsSubrecipe(false);
        setYieldQuantity("8");
        setYieldUnit("personas");
        setPrepMinutes("30");
        setCookMinutes("60");
        setTargetMarginPct("50");
        setSalePrice("");
        setSyncPriceToMargin(true);
        setChefTips("");
        setDraftSteps([{ id: makeStepId(), text: "" }]);
        setDraftItems(
          ingredients[0]
            ? [
                {
                  id: `draft-${Date.now()}`,
                  sourceType: "ingredient",
                  sourceId: ingredients[0].id,
                  quantity: 1,
                  unit: ingredients[0].baseUnit,
                  notes: "",
                },
              ]
            : []
        );
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPhase("closing");
    }
  }, [isOpen, editing, ingredients, getRecipeCostSummary]);

  // Keep price/margin synchronized when ingredient costs change
  useEffect(() => {
    if (phase !== "open" || isSubrecipe) return;
    const cost = itemCosts.totalCost;
    if (cost <= 0) return;

    if (syncPriceToMargin) {
      const m = parseFloat(targetMarginPct);
      if (!isNaN(m) && m > 0 && m < 95) {
        const nextPrice = Math.round(calculateSuggestedPrice(cost, m));
        setSalePrice(nextPrice > 0 ? String(nextPrice) : "");
      }
    } else {
      const sale = parseFloat(salePrice);
      if (!isNaN(sale) && sale > 0) {
        const realM = Math.round(((sale - cost) / sale) * 100);
        setTargetMarginPct(String(realM));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemCosts.totalCost, isSubrecipe]);

  useEffect(() => {
    if (phase !== "closing") return;
    const timer = setTimeout(() => setPhase("closed"), 250);
    return () => clearTimeout(timer);
  }, [phase]);

  useEffect(() => {
    if (phase !== "open") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, onClose]);

  const liveEstimate = useMemo(() => {
    const totalCost = itemCosts.totalCost;
    const marginNum = parseFloat(targetMarginPct);
    const safeMargin = !isNaN(marginNum)
      ? Math.min(94, Math.max(1, marginNum))
      : 45;
    const suggested = calculateSuggestedPrice(totalCost, safeMargin);
    const sale = parseFloat(salePrice) || 0;
    const profit = sale > 0 ? Number((sale - totalCost).toFixed(2)) : null;
    const realMargin =
      sale > 0 ? Math.round(((sale - totalCost) / sale) * 100) : null;
    const costPct =
      sale > 0
        ? Math.min(100, Math.max(0, Math.round((totalCost / sale) * 100)))
        : 0;
    const rounded50 = sale > 0 ? roundUpTo50(sale) : 0;
    return {
      totalCost,
      suggested,
      sale,
      profit,
      realMargin,
      costPct,
      rounded50,
    };
  }, [itemCosts.totalCost, targetMarginPct, salePrice]);

  if (phase === "closed" || typeof document === "undefined") return null;

  const isClosing = phase === "closing";
  const activeCatStyle =
    RECIPE_CAT_STYLE[isSubrecipe ? "subreceta" : category] ??
    RECIPE_CAT_STYLE.plato_fuerte;
  const filledStepsCount = draftSteps.filter((s) => s.text.trim().length > 0).length;
  const totalMinutes =
    (parseInt(prepMinutes, 10) || 0) + (parseInt(cookMinutes, 10) || 0);
  const isLoss = liveEstimate.profit !== null && liveEstimate.profit < 0;

  const switchTab = (next: ModalTab) => {
    if (next === activeTab) return;
    setFocusStepId(null);
    setTabAnimated(true);
    setActiveTab(next);
  };

  // Bidirectional Margin <-> Sale Price handlers
  const handleMarginChange = (raw: string) => {
    setTargetMarginPct(raw);
    setSyncPriceToMargin(true);
    const m = parseFloat(raw);
    if (!isNaN(m) && m > 0 && m < 95 && itemCosts.totalCost > 0) {
      const calculated = Math.round(
        calculateSuggestedPrice(itemCosts.totalCost, m)
      );
      setSalePrice(String(calculated));
    }
  };

  const applyMarginPreset = (preset: number) => {
    setTargetMarginPct(String(preset));
    setSyncPriceToMargin(true);
    if (itemCosts.totalCost > 0) {
      const calculated = Math.round(
        calculateSuggestedPrice(itemCosts.totalCost, preset)
      );
      setSalePrice(String(calculated));
    }
  };

  const handleSalePriceChange = (raw: string) => {
    setSalePrice(raw);
    setSyncPriceToMargin(false);
    const sale = parseFloat(raw);
    if (!isNaN(sale) && sale > 0 && itemCosts.totalCost > 0) {
      const realM = Math.round(((sale - itemCosts.totalCost) / sale) * 100);
      setTargetMarginPct(String(realM));
    }
  };

  // Ingredient helpers
  const addDraftRow = (type: "ingredient" | "subrecipe") => {
    const rowId = `draft-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    if (type === "ingredient") {
      const first = ingredients[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: rowId,
          sourceType: "ingredient",
          sourceId: first?.id ?? "",
          quantity: 1,
          unit: first?.baseUnit ?? "kg",
          notes: "",
        },
      ]);
    } else {
      const firstSub = availableSubrecipes[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: rowId,
          sourceType: "subrecipe",
          sourceId: firstSub?.id ?? "",
          quantity: 0.5,
          unit: "kg",
          notes: "",
        },
      ]);
    }
  };

  const updateRow = (id: string, patch: Partial<DraftItem>) => {
    setDraftItems((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const stepRowQty = (id: string, delta: number) => {
    setDraftItems((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              quantity: Math.max(
                0.1,
                Number((row.quantity + delta).toFixed(2))
              ),
            }
          : row
      )
    );
  };

  const removeRow = (id: string) => {
    setDraftItems((prev) => prev.filter((row) => row.id !== id));
  };

  // Step Builder helpers
  const addStepAfter = (afterIndex?: number) => {
    const newId = makeStepId();
    setDraftSteps((prev) => {
      if (afterIndex === undefined || afterIndex >= prev.length - 1) {
        return [...prev, { id: newId, text: "" }];
      }
      const next = [...prev];
      next.splice(afterIndex + 1, 0, { id: newId, text: "" });
      return next;
    });
    setFocusStepId(newId);
  };

  const updateStepText = (id: string, text: string) => {
    setDraftSteps((prev) =>
      prev.map((s) => (s.id === id ? { ...s, text } : s))
    );
  };

  const removeStepAt = (index: number) => {
    setDraftSteps((prev) => {
      if (prev.length <= 1) {
        return [{ id: prev[0].id, text: "" }];
      }
      const prevStepId = prev[Math.max(0, index - 1)]?.id ?? null;
      const next = prev.filter((_, i) => i !== index);
      setFocusStepId(prevStepId);
      return next;
    });
  };

  const moveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftSteps.length) return;
    setDraftSteps((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const insertPastedStepsAt = (index: number, lines: string[]) => {
    const newSteps = lines.map((line) => ({ id: makeStepId(), text: line }));
    setDraftSteps((prev) => {
      const next = [...prev];
      next.splice(index, 1, ...newSteps);
      return next;
    });
    setFocusStepId(newSteps[newSteps.length - 1]?.id ?? null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setNameError(true);
      switchTab("general");
      setTimeout(() => nameInputRef.current?.focus(), 60);
      return;
    }

    const cleanItems: RecipeIngredientItem[] = draftItems
      .filter((d) => d.sourceId && d.quantity > 0)
      .map((d) => ({
        id: d.id,
        ingredientId: d.sourceType === "ingredient" ? d.sourceId : undefined,
        subrecipeId: d.sourceType === "subrecipe" ? d.sourceId : undefined,
        quantity: d.quantity,
        unit: d.unit,
        notes: d.notes.trim() || undefined,
      }));

    const serializedInstructions = draftSteps
      .map((s) => s.text.replace(/\s*\r?\n+\s*/g, " ").trim())
      .filter(Boolean)
      .map((text, i) => `${i + 1}. ${text}`)
      .join("\n");

    const finalMargin = Math.min(
      95,
      Math.max(1, parseFloat(targetMarginPct) || 45)
    );

    const payload = {
      name: name.trim(),
      category: isSubrecipe ? "subreceta" : category,
      isSubrecipe,
      yieldQuantity: parseFloat(yieldQuantity) || 1,
      yieldUnit: yieldUnit.trim() || "porciones",
      prepMinutes: parseInt(prepMinutes, 10) || 0,
      cookMinutes: parseInt(cookMinutes, 10) || 0,
      targetMarginPct: finalMargin,
      salePrice:
        !isSubrecipe && salePrice ? parseFloat(salePrice) : undefined,
      instructions: serializedInstructions,
      chefTips: chefTips.trim(),
      items: cleanItems,
    };

    if (editing) {
      updateRecipe(editing.id, payload);
      setSavedToast("Receta actualizada");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 650);
    } else {
      const created = addRecipe(payload);
      setSavedToast("Receta creada");
      setTimeout(() => {
        onSaved?.(created);
        onClose();
      }, 650);
    }
  };

  const inputClass =
    "w-full h-10 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5";

  const tabIndex =
    activeTab === "general" ? 0 : activeTab === "ingredients" ? 1 : 2;

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-2xl h-[90dvh] sm:h-[85dvh] sm:max-h-[780px] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Dynamic Category Color Accent Strip */}
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${activeCatStyle.bar}`}
        />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-300 ${activeCatStyle.badge}`}
            >
              {isSubrecipe ? (
                <Layers className="h-4 w-4" />
              ) : (
                <ChefHat className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {editing ? "Editar receta" : "Nueva receta"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {name.trim() || "Escandallo, ingredientes y pasos numerados"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 transition-all duration-150"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Shell */}
        {savedToast ? (
          <div className="flex-1 py-16 flex flex-col items-center justify-center gap-2.5 animate-tab-enter">
            <div className="h-14 w-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <p className="text-sm font-semibold text-slate-900">{savedToast}</p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            {/* 3-Tab Animated Segmented Switcher */}
            <div className="px-4 sm:px-5 pt-3 pb-1.5 shrink-0 bg-white">
              <div className="relative grid grid-cols-3 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                <div
                  aria-hidden="true"
                  style={{ transform: `translateX(${tabIndex * 100}%)` }}
                  className="absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-lg bg-white shadow-xs transition-transform duration-300 ease-out"
                />
                <button
                  type="button"
                  onClick={() => switchTab("general")}
                  className={`cursor-pointer relative z-10 h-9 px-1 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
                    activeTab === "general"
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <ChefHat className="hidden sm:block h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span>Receta</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("ingredients")}
                  className={`cursor-pointer relative z-10 h-9 px-1 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
                    activeTab === "ingredients"
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Calculator className="hidden sm:block h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">Ingredientes</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                      activeTab === "ingredients"
                        ? "bg-indigo-50 text-indigo-700"
                        : "bg-slate-200/80 text-slate-600"
                    }`}
                  >
                    {draftItems.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => switchTab("steps")}
                  className={`cursor-pointer relative z-10 h-9 px-1 rounded-lg text-[12px] sm:text-sm font-semibold inline-flex items-center justify-center gap-1 sm:gap-1.5 transition-colors ${
                    activeTab === "steps"
                      ? "text-slate-900"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <BookOpen className="hidden sm:block h-3.5 w-3.5 text-indigo-600 shrink-0" />
                  <span className="truncate">Preparación</span>
                  {filledStepsCount > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums shrink-0 ${
                        activeTab === "steps"
                          ? "bg-indigo-50 text-indigo-700"
                          : "bg-slate-200/80 text-slate-600"
                      }`}
                    >
                      {filledStepsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Animated Scrollable Tab Body */}
            <div
              key={activeTab}
              className={`flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4 ${
                tabAnimated ? "animate-tab-enter" : ""
              }`}
            >
              {/* ================= TAB 1: RECETA ================= */}
              {activeTab === "general" && (
                <>
                  {/* Identidad y Tipo */}
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3.5">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSubrecipe(false);
                          if (category === "subreceta")
                            setCategory("plato_fuerte");
                        }}
                        className={`cursor-pointer h-10 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all duration-150 ${
                          !isSubrecipe
                            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <ChefHat className="h-4 w-4" />
                        Platillo vendible
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsSubrecipe(true);
                          setCategory("subreceta");
                          setYieldUnit("kg");
                        }}
                        className={`cursor-pointer h-10 rounded-xl border text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-all duration-150 ${
                          isSubrecipe
                            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                            : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                        }`}
                      >
                        <Layers className="h-4 w-4" />
                        Sub-receta base
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-7">
                        <label className={labelClass}>Nombre</label>
                        <input
                          ref={nameInputRef}
                          type="text"
                          placeholder="Ej. Pierna Adobada Navideña"
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            if (nameError) setNameError(false);
                          }}
                          className={`${inputClass} ${
                            nameError
                              ? "border-rose-400 bg-rose-50/40 ring-2 ring-rose-500/20"
                              : ""
                          }`}
                        />
                        {nameError && (
                          <p className="text-[11px] font-medium text-rose-600 mt-1">
                            Escribe un nombre para la receta.
                          </p>
                        )}
                      </div>
                      <div className="sm:col-span-5">
                        <label className={labelClass}>Categoría</label>
                        <select
                          value={isSubrecipe ? "subreceta" : category}
                          onChange={(e) => {
                            const val = e.target.value as RecipeCategory;
                            setCategory(val);
                            setIsSubrecipe(val === "subreceta");
                          }}
                          className={`${inputClass} cursor-pointer`}
                        >
                          {RECIPE_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Rendimiento y Tiempos */}
                  <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className={labelClass}>Rinde</label>
                        <div className="relative">
                          <Scale className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={yieldQuantity}
                            onChange={(e) => setYieldQuantity(e.target.value)}
                            className={`${inputClass} pl-8 font-semibold tabular-nums`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Unidad</label>
                        <input
                          type="text"
                          placeholder="personas / kg"
                          value={yieldUnit}
                          onChange={(e) => setYieldUnit(e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Prep (min)</label>
                        <div className="relative">
                          <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            min="0"
                            value={prepMinutes}
                            onChange={(e) => setPrepMinutes(e.target.value)}
                            className={`${inputClass} pl-8 tabular-nums`}
                          />
                        </div>
                      </div>
                      <div>
                        <label className={labelClass}>Cocción (min)</label>
                        <div className="relative">
                          <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="number"
                            min="0"
                            value={cookMinutes}
                            onChange={(e) => setCookMinutes(e.target.value)}
                            className={`${inputClass} pl-8 tabular-nums`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Precio y Margen en Vivo (solo para platillos vendibles) */}
                  {!isSubrecipe && (
                    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-4 space-y-3.5">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Precio y margen en vivo
                        </span>
                        <div className="flex items-center gap-1">
                          {MARGIN_PRESETS.map((preset) => {
                            const active =
                              Math.round(parseFloat(targetMarginPct)) === preset;
                            return (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => applyMarginPreset(preset)}
                                className={`cursor-pointer h-7 px-2.5 rounded-lg text-xs font-bold tabular-nums active:scale-95 transition-all ${
                                  active
                                    ? "bg-slate-900 text-white shadow-2xs"
                                    : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300"
                                }`}
                              >
                                {preset}%
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2.5">
                        <div>
                          <label className={labelClass}>Margen deseado</label>
                          <div className="relative">
                            <input
                              type="number"
                              min="1"
                              max="94"
                              step="1"
                              value={targetMarginPct}
                              onChange={(e) =>
                                handleMarginChange(e.target.value)
                              }
                              className={`${inputClass} bg-white pr-8 font-bold tabular-nums`}
                            />
                            <Percent className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                          </div>
                        </div>

                        <div className="h-10 flex items-center justify-center text-slate-400">
                          <ArrowLeftRight className="h-4 w-4" />
                        </div>

                        <div>
                          <label className={labelClass}>Precio de venta</label>
                          <div className="relative">
                            <DollarSign className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="number"
                              min="0"
                              step="1"
                              placeholder={
                                liveEstimate.suggested > 0
                                  ? String(Math.round(liveEstimate.suggested))
                                  : "Opcional"
                              }
                              value={salePrice}
                              onChange={(e) =>
                                handleSalePriceChange(e.target.value)
                              }
                              className={`${inputClass} bg-white pl-8 font-bold text-indigo-700 tabular-nums`}
                            />
                          </div>
                        </div>
                      </div>

                      {liveEstimate.sale > 0 &&
                        liveEstimate.rounded50 !== liveEstimate.sale && (
                          <div className="flex items-center justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                handleSalePriceChange(
                                  String(liveEstimate.rounded50)
                                )
                              }
                              className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-xs font-semibold hover:bg-indigo-100 active:scale-95 transition-all"
                            >
                              <Sparkles className="h-3 w-3" />
                              Redondear a {formatMXN(liveEstimate.rounded50)}
                            </button>
                          </div>
                        )}

                      {liveEstimate.sale > 0 && (
                        <div className="space-y-1.5 pt-0.5">
                          <div
                            className={`h-2.5 w-full rounded-full overflow-hidden flex ${
                              isLoss ? "bg-rose-500" : "bg-emerald-500"
                            }`}
                          >
                            <div
                              style={{ width: `${liveEstimate.costPct}%` }}
                              className="h-full bg-slate-800 transition-all duration-300"
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className="text-slate-500 tabular-nums">
                              Costo {formatMXN(liveEstimate.totalCost)} (
                              {liveEstimate.costPct}%)
                            </span>
                            <span
                              className={`tabular-nums ${
                                isLoss ? "text-rose-600" : "text-emerald-700"
                              }`}
                            >
                              {isLoss
                                ? `Pérdida ${formatMXN(liveEstimate.profit ?? 0)}`
                                : `Utilidad +${formatMXN(liveEstimate.profit ?? 0)}`}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* ================= TAB 2: INGREDIENTES ================= */}
              {activeTab === "ingredients" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Escandallo ({draftItems.length})
                      </p>
                      <p className="text-xs text-slate-400">
                        Conectado en tiempo real a tus precios actuales
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => addDraftRow("ingredient")}
                        className="cursor-pointer h-8 px-3 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-100 active:scale-95 transition-all"
                      >
                        <Package className="h-3.5 w-3.5" />
                        + Insumo
                      </button>
                      {availableSubrecipes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => addDraftRow("subrecipe")}
                          className="cursor-pointer h-8 px-3 rounded-xl bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-200 active:scale-95 transition-all"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          + Sub-receta
                        </button>
                      )}
                    </div>
                  </div>

                  {draftItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 py-12 text-center space-y-2">
                      <Package className="h-7 w-7 text-slate-300 mx-auto" />
                      <p className="text-sm font-medium text-slate-600">
                        Aún sin ingredientes
                      </p>
                      <p className="text-xs text-slate-400">
                        Agrega insumos o sub-recetas arriba para calcular el
                        costo exacto.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {draftItems.map((row) => {
                        const rowCost = itemCosts.map.get(row.id) ?? 0;
                        return (
                          <div
                            key={row.id}
                            className="p-3 rounded-2xl bg-slate-50/90 border border-slate-200/80 hover:border-slate-300 flex flex-col sm:flex-row sm:items-center gap-2.5 transition-colors"
                          >
                            <div className="flex-1 min-w-0 flex items-center gap-2">
                              <div
                                className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                                  row.sourceType === "subrecipe"
                                    ? "bg-indigo-50 text-indigo-600"
                                    : "bg-white border border-slate-200 text-slate-500"
                                }`}
                              >
                                {row.sourceType === "subrecipe" ? (
                                  <Layers className="h-4 w-4" />
                                ) : (
                                  <Package className="h-4 w-4" />
                                )}
                              </div>
                              <select
                                value={row.sourceId}
                                onChange={(e) => {
                                  const id = e.target.value;
                                  if (row.sourceType === "ingredient") {
                                    const ing = ingredients.find(
                                      (i) => i.id === id
                                    );
                                    updateRow(row.id, {
                                      sourceId: id,
                                      unit: ing?.baseUnit ?? row.unit,
                                    });
                                  } else {
                                    updateRow(row.id, { sourceId: id });
                                  }
                                }}
                                className="cursor-pointer w-full h-9 rounded-xl bg-white border border-slate-200 hover:border-slate-300 px-2.5 text-xs sm:text-sm font-medium text-slate-800 focus:outline-none focus:border-indigo-500"
                              >
                                {row.sourceType === "ingredient"
                                  ? ingredients.map((i) => (
                                      <option key={i.id} value={i.id}>
                                        {i.name} ({i.baseUnit})
                                      </option>
                                    ))
                                  : availableSubrecipes.map((s) => (
                                      <option key={s.id} value={s.id}>
                                        [Sub] {s.name} ({s.yieldUnit})
                                      </option>
                                    ))}
                              </select>
                            </div>

                            <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                              <span className="text-xs font-bold text-slate-600 tabular-nums min-w-[60px] text-right">
                                {formatMXN(rowCost)}
                              </span>

                              <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white h-9 overflow-hidden">
                                <button
                                  type="button"
                                  onClick={() => stepRowQty(row.id, -0.5)}
                                  className="cursor-pointer h-9 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all"
                                >
                                  <Minus className="h-3 w-3" />
                                </button>
                                <input
                                  type="number"
                                  step="0.05"
                                  min="0.01"
                                  value={row.quantity}
                                  onChange={(e) => {
                                    const v = parseFloat(e.target.value);
                                    if (!isNaN(v) && v >= 0) {
                                      updateRow(row.id, { quantity: v });
                                    }
                                  }}
                                  className="w-12 text-center text-xs font-bold text-slate-900 tabular-nums focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => stepRowQty(row.id, 0.5)}
                                  className="cursor-pointer h-9 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </div>

                              <select
                                value={row.unit}
                                onChange={(e) =>
                                  updateRow(row.id, {
                                    unit: e.target.value as BaseUnit,
                                  })
                                }
                                className="cursor-pointer h-9 rounded-xl bg-white border border-slate-200 px-2 text-xs font-semibold text-slate-700"
                              >
                                {BASE_UNITS.map((u) => (
                                  <option key={u.value} value={u.value}>
                                    {u.value}
                                  </option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() => removeRow(row.id)}
                                className="cursor-pointer h-9 w-9 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center transition-all"
                                aria-label="Quitar"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* ================= TAB 3: PREPARACIÓN (NUMBERED STEP BUILDER) ================= */}
              {activeTab === "steps" && (
                <div className="space-y-4">
                  {/* Top Info Bar */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <ListOrdered className="h-4 w-4 text-indigo-600" />
                      <span>
                        <strong className="text-slate-900 tabular-nums">
                          {draftSteps.length}
                        </strong>{" "}
                        {draftSteps.length === 1 ? "paso" : "pasos"}
                        {totalMinutes > 0 && (
                          <span className="tabular-nums">
                            {" "}
                            · {totalMinutes} min totales
                          </span>
                        )}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      Presiona{" "}
                      <kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-600 font-semibold">
                        Enter
                      </kbd>{" "}
                      para crear el siguiente paso
                    </span>
                  </div>

                  {/* Visual Timeline of System-Numbered Step Cards */}
                  <div className="relative space-y-2.5">
                    {draftSteps.length > 1 && (
                      <div
                        aria-hidden="true"
                        className="absolute left-[27px] top-7 bottom-7 w-0.5 bg-slate-200/80 rounded-full pointer-events-none"
                      />
                    )}

                    {draftSteps.map((step, index) => {
                      const hasContent = step.text.trim().length > 0;
                      const isFirst = index === 0;
                      const isLast = index === draftSteps.length - 1;

                      return (
                        <div
                          key={step.id}
                          className="group relative flex items-start gap-3 p-3.5 rounded-2xl bg-slate-50/75 border border-slate-200/85 hover:border-slate-300 focus-within:bg-white focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 focus-within:shadow-xs transition-all duration-150"
                        >
                          {/* Auto-numbered circular badge */}
                          <div
                            className={`relative z-10 h-7 w-7 rounded-full text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5 transition-colors duration-200 ${
                              hasContent
                                ? "bg-slate-900 text-white shadow-2xs"
                                : "bg-white border-2 border-slate-300 text-slate-500 group-focus-within:border-indigo-500 group-focus-within:text-indigo-600"
                            }`}
                          >
                            {index + 1}
                          </div>

                          {/* Auto-growing Step Textfield */}
                          <div className="flex-1 min-w-0 pt-0.5">
                            <StepTextarea
                              value={step.text}
                              placeholder={
                                index === 0
                                  ? "Ej. Precalentar el horno a 180 °C y salpimentar la carne..."
                                  : `Describe el paso ${index + 1}...`
                              }
                              autoFocusTrigger={focusStepId === step.id}
                              onChange={(val) => updateStepText(step.id, val)}
                              onEnterNext={() => addStepAfter(index)}
                              onBackspaceEmpty={() => {
                                if (draftSteps.length > 1) removeStepAt(index);
                              }}
                              onPasteLines={(lines) =>
                                insertPastedStepsAt(index, lines)
                              }
                            />
                          </div>

                          {/* Compact Reorder & Remove Controls */}
                          <div className="flex items-center gap-0.5 shrink-0 opacity-70 sm:opacity-40 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                            {draftSteps.length > 1 && (
                              <>
                                <button
                                  type="button"
                                  disabled={isFirst}
                                  onClick={() => moveStep(index, -1)}
                                  aria-label="Subir paso"
                                  className="cursor-pointer h-7 w-7 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-800 disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center transition-colors"
                                >
                                  <ChevronUp className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isLast}
                                  onClick={() => moveStep(index, 1)}
                                  aria-label="Bajar paso"
                                  className="cursor-pointer h-7 w-7 rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-800 disabled:opacity-25 disabled:pointer-events-none flex items-center justify-center transition-colors"
                                >
                                  <ChevronDown className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => removeStepAt(index)}
                              aria-label="Eliminar paso"
                              className="cursor-pointer h-7 w-7 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 active:scale-90 flex items-center justify-center transition-all"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Add Next Numbered Step Button */}
                    <button
                      type="button"
                      onClick={() => addStepAfter()}
                      className="cursor-pointer w-full p-3.5 rounded-2xl border border-dashed border-slate-300 bg-white/60 hover:bg-indigo-50/40 hover:border-indigo-300 text-slate-500 hover:text-indigo-700 active:scale-[0.99] flex items-center gap-3 transition-all duration-150"
                    >
                      <span className="h-7 w-7 rounded-full bg-slate-100 border border-slate-200 text-xs font-bold tabular-nums flex items-center justify-center shrink-0">
                        <Plus className="h-3.5 w-3.5" />
                      </span>
                      <span className="text-sm font-semibold">
                        Agregar paso {draftSteps.length + 1}
                      </span>
                    </button>
                  </div>

                  {/* Chef Tip Callout Card */}
                  <div className="rounded-2xl bg-indigo-50/70 border border-indigo-200/80 p-3.5 flex items-start gap-3 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-500/15 transition-all">
                    <div className="h-8 w-8 rounded-xl bg-white border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                      <Sparkles className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-indigo-700 mb-1">
                        Tip del chef (opcional)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Reposar 15 min tapado con aluminio antes de rebanar..."
                        value={chefTips}
                        onChange={(e) => setChefTips(e.target.value)}
                        className="w-full bg-transparent text-sm text-indigo-950 placeholder:text-indigo-400/90 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Pinned Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {!isSubrecipe && liveEstimate.sale > 0
                    ? `Venta ${formatMXN(liveEstimate.sale)} · Costo`
                    : "Costo estimado"}
                </p>
                <div className="flex items-baseline gap-2">
                  <p className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                    {formatMXN(liveEstimate.totalCost)}
                  </p>
                  {!isSubrecipe && liveEstimate.profit !== null && (
                    <span
                      className={`text-xs font-bold tabular-nums ${
                        isLoss ? "text-rose-600" : "text-emerald-600"
                      }`}
                    >
                      {isLoss ? "" : "+"}
                      {formatMXN(liveEstimate.profit)}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] transition-all duration-150 shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear receta"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
