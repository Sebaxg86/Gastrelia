"use client";

import React, { useEffect, useState } from "react";
import { X, Plus, Trash2, Layers, Package } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  BASE_UNITS,
  RECIPE_CATEGORIES,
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
  quantity: string;
  unit: BaseUnit;
  notes: string;
}

export function RecipeFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: RecipeFormModalProps) {
  const { ingredients, recipes, addRecipe, updateRecipe } = useGastrelia();

  const availableSubrecipes = recipes.filter(
    (r) => r.isSubrecipe && r.id !== editing?.id
  );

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
    if (!isOpen) return;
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
          quantity: String(it.quantity),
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
                quantity: "1",
                unit: ingredients[0].baseUnit,
                notes: "",
              },
            ]
          : []
      );
    }
  }, [isOpen, editing, ingredients]);

  if (!isOpen) return null;

  const addDraftRow = (type: "ingredient" | "subrecipe") => {
    if (type === "ingredient") {
      const first = ingredients[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          sourceType: "ingredient",
          sourceId: first?.id ?? "",
          quantity: "1",
          unit: first?.baseUnit ?? "kg",
          notes: "",
        },
      ]);
    } else {
      const firstSub = availableSubrecipes[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          sourceType: "subrecipe",
          sourceId: firstSub?.id ?? "",
          quantity: "0.5",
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

  const removeRow = (id: string) => {
    setDraftItems((prev) => prev.filter((row) => row.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanItems: RecipeIngredientItem[] = draftItems
      .filter((d) => d.sourceId && parseFloat(d.quantity) > 0)
      .map((d) => ({
        id: d.id,
        ingredientId: d.sourceType === "ingredient" ? d.sourceId : undefined,
        subrecipeId: d.sourceType === "subrecipe" ? d.sourceId : undefined,
        quantity: parseFloat(d.quantity) || 1,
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
      onSaved?.({ ...editing, ...payload });
    } else {
      const created = addRecipe(payload);
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
          <h2 className="font-display text-lg font-semibold text-[#231F1D]">
            {editing ? "Editar receta" : "Nueva receta / sub-receta"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 space-y-5 overflow-y-auto pb-safe"
        >
          {/* Basic Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                Nombre del platillo o sub-receta
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Pierna Adobada Navideña"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                Categoría
              </label>
              <select
                value={isSubrecipe ? "subreceta" : category}
                onChange={(e) => {
                  const val = e.target.value as RecipeCategory;
                  setCategory(val);
                  setIsSubrecipe(val === "subreceta");
                }}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
              >
                {RECIPE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2.5 min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E7DDD0] w-full cursor-pointer">
                <input
                  type="checkbox"
                  checked={isSubrecipe}
                  onChange={(e) => {
                    setIsSubrecipe(e.target.checked);
                    if (e.target.checked) {
                      setCategory("subreceta");
                      setYieldUnit("kg");
                    }
                  }}
                  className="h-4 w-4 accent-[#1E3A2F]"
                />
                <span className="text-sm text-[#231F1D] font-medium">
                  Es sub-receta reutilizable
                </span>
              </label>
            </div>
          </div>

          {/* Yield & Pricing */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Rinde
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={yieldQuantity}
                onChange={(e) => setYieldQuantity(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Unidad rendimiento
              </label>
              <input
                type="text"
                required
                placeholder="personas / kg / pzas"
                value={yieldUnit}
                onChange={(e) => setYieldUnit(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Margen objetivo (%)
              </label>
              <input
                type="number"
                min="5"
                max="90"
                value={targetMarginPct}
                onChange={(e) => setTargetMarginPct(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Precio venta (MXN)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                placeholder="Opcional"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              />
            </div>
          </div>

          {/* Times */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Preparación (min)
              </label>
              <input
                type="number"
                min="0"
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Horneado / Cocción (min)
              </label>
              <input
                type="number"
                min="0"
                value={cookMinutes}
                onChange={(e) => setCookMinutes(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              />
            </div>
          </div>

          {/* Ingredients & Sub-recipes Builder */}
          <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
                Ingredientes y sub-recetas ({draftItems.length})
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => addDraftRow("ingredient")}
                  className="px-3 py-1.5 rounded-lg bg-[#1E3A2F]/10 text-[#1E3A2F] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#1E3A2F]/20 transition"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Insumo
                </button>
                {availableSubrecipes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => addDraftRow("subrecipe")}
                    className="px-3 py-1.5 rounded-lg bg-[#B85D3B]/10 text-[#B85D3B] text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#B85D3B]/20 transition"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    Sub-receta
                  </button>
                )}
              </div>
            </div>

            {draftItems.length === 0 ? (
              <p className="text-xs text-[#6E655D] text-center py-3">
                Agrega al menos un insumo o sub-receta para calcular el costo
                automático.
              </p>
            ) : (
              <div className="space-y-2.5">
                {draftItems.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0]/70"
                  >
                    <div className="col-span-12 sm:col-span-6 flex items-center gap-2">
                      {row.sourceType === "subrecipe" ? (
                        <Layers className="h-4 w-4 text-[#B85D3B] shrink-0" />
                      ) : (
                        <Package className="h-4 w-4 text-[#1E3A2F] shrink-0" />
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
                        className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2.5 text-xs"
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

                    <div className="col-span-5 sm:col-span-2">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.id, { quantity: e.target.value })
                        }
                        className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2.5 text-xs"
                      />
                    </div>

                    <div className="col-span-5 sm:col-span-3">
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          updateRow(row.id, {
                            unit: e.target.value as BaseUnit,
                          })
                        }
                        className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2 text-xs"
                      >
                        {BASE_UNITS.map((u) => (
                          <option key={u.value} value={u.value}>
                            {u.value}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2 sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeRow(row.id)}
                        className="h-9 w-9 rounded-lg text-[#8A8077] hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                        aria-label="Quitar ingrediente"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Instructions & Tips */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
              Pasos de preparación
            </label>
            <textarea
              rows={4}
              placeholder="1. Marinar la proteína...&#10;2. Hornear a 180 °C..."
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
              Tips del chef / Secretos de cocina
            </label>
            <textarea
              rows={2}
              placeholder="Ej. Reposar 15 min antes de rebanar..."
              value={chefTips}
              onChange={(e) => setChefTips(e.target.value)}
              className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition shadow-sm"
          >
            {editing ? "Guardar cambios de receta" : "Crear receta"}
          </button>
        </form>
      </div>
    </div>
  );
}
