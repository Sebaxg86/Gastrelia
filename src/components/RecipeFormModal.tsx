"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  Lightbulb,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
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

  const availableSubrecipes = recipes.filter(
    (r) => r.isSubrecipe && r.id !== editing?.id
  );

  // Deterministic GPU keyframe phase (matches OrderFormModal)
  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<RecipeCategory>("plato_fuerte");
  const [isSubrecipe, setIsSubrecipe] = useState(false);
  const [yieldQuantity, setYieldQuantity] = useState("8");
  const [yieldUnit, setYieldUnit] = useState("personas");
  const [prepMinutes, setPrepMinutes] = useState("30");
  const [cookMinutes, setCookMinutes] = useState("60");
  const [targetMarginPct, setTargetMarginPct] = useState("50");
  const [salePrice, setSalePrice] = useState("");
  const [instructions, setInstructions] = useState("");
  const [chefTips, setChefTips] = useState("");
  const [draftItems, setDraftItems] = useState<DraftItem[]>([]);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setName(editing.name);
        setCategory(editing.category);
        setIsSubrecipe(editing.isSubrecipe);
        setYieldQuantity(String(editing.yieldQuantity));
        setYieldUnit(editing.yieldUnit);
        setPrepMinutes(String(editing.prepMinutes));
        setCookMinutes(String(editing.cookMinutes));
        setTargetMarginPct(String(editing.targetMarginPct));
        setSalePrice(editing.salePrice ? String(editing.salePrice) : "");
        setInstructions(editing.instructions);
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
        setInstructions("");
        setChefTips("");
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
  }, [isOpen, editing, ingredients]);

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

  // Live cost calculation for the pinned footer!
  const liveEstimate = useMemo(() => {
    let cost = 0;
    for (const row of draftItems) {
      if (!row.sourceId || row.quantity <= 0) continue;
      if (row.sourceType === "ingredient") {
        const ing = ingredients.find((i) => i.id === row.sourceId);
        const priceSum = getIngredientPriceSummary(row.sourceId);
        const unitPrice = priceSum.latest?.unitPrice ?? 0;
        const baseQty = ing
          ? convertQuantityToBaseUnit(row.quantity, row.unit, ing.baseUnit)
          : row.quantity;
        cost += baseQty * unitPrice;
      } else {
        const sub = recipes.find((r) => r.id === row.sourceId);
        if (sub) {
          const subSum = getRecipeCostSummary(sub.id, 1);
          const subUnit =
            sub.yieldQuantity > 0
              ? subSum.totalCost / sub.yieldQuantity
              : subSum.totalCost;
          cost += row.quantity * subUnit;
        }
      }
    }
    const totalCost = Number(cost.toFixed(2));
    const margin = parseFloat(targetMarginPct) || 45;
    const suggested = calculateSuggestedPrice(totalCost, margin);
    return { totalCost, suggested };
  }, [
    draftItems,
    ingredients,
    recipes,
    targetMarginPct,
    getIngredientPriceSummary,
    getRecipeCostSummary,
  ]);

  if (phase === "closed") return null;

  const isClosing = phase === "closing";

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
              quantity: Math.max(0.1, Number((row.quantity + delta).toFixed(2))),
            }
          : row
      )
    );
  };

  const removeRow = (id: string) => {
    setDraftItems((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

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

    const payload = {
      name: name.trim(),
      category: isSubrecipe ? "subreceta" : category,
      isSubrecipe,
      yieldQuantity: parseFloat(yieldQuantity) || 1,
      yieldUnit: yieldUnit.trim() || "porciones",
      prepMinutes: parseInt(prepMinutes, 10) || 0,
      cookMinutes: parseInt(cookMinutes, 10) || 0,
      targetMarginPct: parseFloat(targetMarginPct) || 45,
      salePrice: salePrice ? parseFloat(salePrice) : undefined,
      instructions: instructions.trim(),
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
    "w-full h-9 rounded-lg border border-slate-200 bg-slate-50/80 px-3 text-xs text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1";

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/35 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-xl h-[86vh] sm:h-auto sm:max-h-[84vh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* ================= Pinned Header ================= */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center shrink-0">
              <ChefHat className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                {editing ? "Editar receta" : "Nueva receta"}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Escandallo automático conectado a tus precios actuales
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ================= Form Shell ================= */}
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
            className="flex-1 min-h-0 flex flex-col overflow-hidden"
          >
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* 1. Identidad y Tipo */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSubrecipe(false);
                      if (category === "subreceta") setCategory("plato_fuerte");
                    }}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      !isSubrecipe
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <ChefHat className="h-3.5 w-3.5" />
                    Platillo vendible
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSubrecipe(true);
                      setCategory("subreceta");
                      setYieldUnit("kg");
                    }}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      isSubrecipe
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                    }`}
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Sub-receta base
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <div className="sm:col-span-7">
                    <label className={labelClass}>Nombre</label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Pierna Adobada Navideña"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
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

              {/* 2. Ingredientes y Sub-recetas (Bounded Scroll — Never Stretches Modal!) */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Ingredientes ({draftItems.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addDraftRow("ingredient")}
                      className="cursor-pointer h-7 px-2.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-indigo-100 active:scale-95 transition-all duration-150"
                    >
                      <Package className="h-3 w-3" />
                      Insumo
                    </button>
                    {availableSubrecipes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => addDraftRow("subrecipe")}
                        className="cursor-pointer h-7 px-2.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-200 active:scale-95 transition-all duration-150"
                      >
                        <Layers className="h-3 w-3" />
                        Sub-receta
                      </button>
                    )}
                  </div>
                </div>

                <div className="max-h-[180px] overflow-y-auto space-y-2 pr-0.5">
                  {draftItems.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-400">
                      Agrega insumos o sub-recetas arriba.
                    </p>
                  ) : (
                    draftItems.map((row) => (
                      <div
                        key={row.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 flex flex-col sm:flex-row sm:items-center gap-2 transition-colors duration-150"
                      >
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          {row.sourceType === "subrecipe" ? (
                            <Layers className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                          ) : (
                            <Package className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                          )}
                          <select
                            value={row.sourceId}
                            onChange={(e) => {
                              const id = e.target.value;
                              if (row.sourceType === "ingredient") {
                                const ing = ingredients.find((i) => i.id === id);
                                updateRow(row.id, {
                                  sourceId: id,
                                  unit: ing?.baseUnit ?? row.unit,
                                });
                              } else {
                                updateRow(row.id, { sourceId: id });
                              }
                            }}
                            className="cursor-pointer w-full h-8 rounded-lg bg-white border border-slate-200 hover:border-slate-300 px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500"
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

                        <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white h-8 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => stepRowQty(row.id, -0.5)}
                              className="cursor-pointer h-8 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150"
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
                              className="w-12 text-center text-xs font-semibold text-slate-900 tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => stepRowQty(row.id, 0.5)}
                              className="cursor-pointer h-8 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150"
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
                            className="cursor-pointer h-8 rounded-lg bg-white border border-slate-200 px-2 text-xs text-slate-700"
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
                            className="cursor-pointer h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center transition-all duration-150"
                            aria-label="Quitar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 3. Rendimiento, Tiempos y Precio */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div>
                    <label className={labelClass}>Rinde</label>
                    <div className="relative">
                      <Scale className="h-3 w-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        step="0.1"
                        min="0.1"
                        required
                        value={yieldQuantity}
                        onChange={(e) => setYieldQuantity(e.target.value)}
                        className={`${inputClass} pl-7`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Unidad</label>
                    <input
                      type="text"
                      required
                      placeholder="personas / kg"
                      value={yieldUnit}
                      onChange={(e) => setYieldUnit(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Margen (%)</label>
                    <input
                      type="number"
                      min="5"
                      max="90"
                      value={targetMarginPct}
                      onChange={(e) => setTargetMarginPct(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Precio venta</label>
                    <div className="relative">
                      <DollarSign className="h-3 w-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        step="1"
                        min="0"
                        placeholder={
                          liveEstimate.suggested > 0
                            ? String(Math.round(liveEstimate.suggested))
                            : "Opcional"
                        }
                        value={salePrice}
                        onChange={(e) => setSalePrice(e.target.value)}
                        className={`${inputClass} pl-7`}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Preparación (min)</label>
                    <div className="relative">
                      <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min="0"
                        value={prepMinutes}
                        onChange={(e) => setPrepMinutes(e.target.value)}
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Horneado / Cocción (min)</label>
                    <div className="relative">
                      <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min="0"
                        value={cookMinutes}
                        onChange={(e) => setCookMinutes(e.target.value)}
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Preparación y Tips */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                <div>
                  <label className={`${labelClass} inline-flex items-center gap-1`}>
                    <FileText className="h-3 w-3 text-slate-400" />
                    Pasos de preparación
                  </label>
                  <textarea
                    rows={3}
                    placeholder="1. Marinar...&#10;2. Hornear a 180 °C..."
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 text-xs text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150"
                  />
                </div>
                <div className="relative">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tip del chef (opcional)..."
                    value={chefTips}
                    onChange={(e) => setChefTips(e.target.value)}
                    className={`${inputClass} pl-8`}
                  />
                </div>
              </div>
            </div>

            {/* ================= Pinned Footer (Live Cost & Suggested Price!) ================= */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Costo est.{" "}
                  {liveEstimate.suggested > 0 && !isSubrecipe
                    ? `· Sugerido ${formatMXN(liveEstimate.suggested)}`
                    : ""}
                </p>
                <p className="text-xl font-bold text-slate-900 tabular-nums leading-tight">
                  {formatMXN(liveEstimate.totalCost)}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150 shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear receta"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
