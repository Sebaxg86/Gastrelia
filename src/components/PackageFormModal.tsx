"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  Minus,
  Trash2,
  Gift,
  ChefHat,
  Package,
  Users,
  DollarSign,
  Percent,
  Sparkles,
  CheckCircle2,
  ArrowLeftRight,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  calculateSuggestedPrice,
  formatMXN,
  type ChristmasPackage,
  type PackageItem,
} from "@/types/gastrelia";

interface PackageFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: ChristmasPackage | null;
  onSaved?: (pkg: ChristmasPackage) => void;
}

interface DraftPkgItem {
  id: string;
  kind: "recipe" | "ingredient";
  sourceId: string;
  quantity: number;
}

const MARGIN_PRESETS = [35, 45, 55, 65];

function roundUpTo50(value: number): number {
  if (value <= 0) return 0;
  return Math.ceil(value / 50) * 50;
}

export function PackageFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: PackageFormModalProps) {
  const {
    recipes,
    ingredients,
    addPackage,
    updatePackage,
    getRecipeCostSummary,
    getIngredientPriceSummary,
  } = useGastrelia();

  const mainRecipes = useMemo(
    () => recipes.filter((r) => !r.isSubrecipe),
    [recipes]
  );

  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [servesPeople, setServesPeople] = useState("8");
  const [targetMarginPct, setTargetMarginPct] = useState("50");
  const [salePrice, setSalePrice] = useState("");
  const [syncPriceToMargin, setSyncPriceToMargin] = useState(true);
  const [draftItems, setDraftItems] = useState<DraftPkgItem[]>([]);

  // Calculate live cost per item & total
  const itemCosts = useMemo(() => {
    const map = new Map<string, number>();
    let total = 0;
    for (const row of draftItems) {
      let rowCost = 0;
      if (row.sourceId && row.quantity > 0) {
        if (row.kind === "recipe") {
          rowCost = getRecipeCostSummary(row.sourceId, row.quantity).totalCost;
        } else {
          const latest =
            getIngredientPriceSummary(row.sourceId).latest?.unitPrice ?? 0;
          rowCost = latest * row.quantity;
        }
      }
      const rounded = Number(rowCost.toFixed(2));
      map.set(row.id, rounded);
      total += rounded;
    }
    return { map, totalCost: Number(total.toFixed(2)) };
  }, [draftItems, getRecipeCostSummary, getIngredientPriceSummary]);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setName(editing.name);
        setDescription(editing.description);
        setServesPeople(String(editing.servesPeople));
        const items: DraftPkgItem[] = editing.items.map((it) => ({
          id: it.id,
          kind: it.recipeId ? "recipe" : "ingredient",
          sourceId: it.recipeId ?? it.ingredientId ?? "",
          quantity: it.quantity,
        }));
        setDraftItems(items);

        // Compute initial cost to keep displayed margin aligned with saved salePrice
        let initCost = 0;
        for (const row of items) {
          if (!row.sourceId || row.quantity <= 0) continue;
          if (row.kind === "recipe") {
            initCost += getRecipeCostSummary(row.sourceId, row.quantity).totalCost;
          } else {
            const latest =
              getIngredientPriceSummary(row.sourceId).latest?.unitPrice ?? 0;
            initCost += latest * row.quantity;
          }
        }
        if (editing.salePrice > 0 && initCost > 0) {
          const actualMargin = Math.round(
            ((editing.salePrice - initCost) / editing.salePrice) * 100
          );
          setTargetMarginPct(String(actualMargin));
          setSalePrice(String(editing.salePrice));
          setSyncPriceToMargin(false);
        } else {
          setTargetMarginPct(String(editing.targetMarginPct));
          setSalePrice(editing.salePrice ? String(editing.salePrice) : "");
          setSyncPriceToMargin(false);
        }
      } else {
        setName("");
        setDescription("");
        setServesPeople("8");
        setTargetMarginPct("50");
        setSyncPriceToMargin(true);
        const initialItems: DraftPkgItem[] = mainRecipes[0]
          ? [
              {
                id: `pi-${Date.now()}`,
                kind: "recipe",
                sourceId: mainRecipes[0].id,
                quantity: 1,
              },
            ]
          : [];
        setDraftItems(initialItems);
        if (initialItems[0]) {
          const initCost = getRecipeCostSummary(
            initialItems[0].sourceId,
            1
          ).totalCost;
          const initSale =
            initCost > 0 ? Math.round(calculateSuggestedPrice(initCost, 50)) : 0;
          setSalePrice(initSale > 0 ? String(initSale) : "");
        } else {
          setSalePrice("");
        }
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPhase("closing");
    }
  }, [
    isOpen,
    editing,
    mainRecipes,
    getRecipeCostSummary,
    getIngredientPriceSummary,
  ]);

  // Keep price/margin synchronized when items (and thus totalCost) change
  useEffect(() => {
    if (phase !== "open") return;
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
  }, [itemCosts.totalCost]);

  useEffect(() => {
    if (phase !== "closing") return;
    const t = setTimeout(() => setPhase("closed"), 250);
    return () => clearTimeout(t);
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
    const safeMargin = !isNaN(marginNum) ? Math.min(94, Math.max(1, marginNum)) : 45;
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

  // Bidirectional handlers: Margin <-> Sale Price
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

  const addItemRow = (kind: "recipe" | "ingredient") => {
    const sourceId =
      kind === "recipe" ? mainRecipes[0]?.id ?? "" : ingredients[0]?.id ?? "";
    setDraftItems((prev) => [
      ...prev,
      {
        id: `pi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind,
        sourceId,
        quantity: 1,
      },
    ]);
  };

  const stepQty = (id: string, delta: number) => {
    setDraftItems((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              quantity: Math.max(0.5, Number((d.quantity + delta).toFixed(2))),
            }
          : d
      )
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanItems: PackageItem[] = draftItems
      .filter((d) => d.sourceId && d.quantity > 0)
      .map((d) => ({
        id: d.id,
        recipeId: d.kind === "recipe" ? d.sourceId : undefined,
        ingredientId: d.kind === "ingredient" ? d.sourceId : undefined,
        quantity: d.quantity,
      }));

    const finalSale =
      parseFloat(salePrice) || Math.round(liveEstimate.suggested);
    const finalMargin = Math.min(
      95,
      Math.max(1, parseFloat(targetMarginPct) || 45)
    );

    const payload = {
      name: name.trim(),
      description: description.trim(),
      servesPeople: parseInt(servesPeople, 10) || 6,
      targetMarginPct: finalMargin,
      salePrice: finalSale,
      isActive: editing?.isActive ?? true,
      items: cleanItems,
    };

    if (editing) {
      updatePackage(editing.id, payload);
      setSavedToast("Paquete actualizado");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 650);
    } else {
      const created = addPackage(payload);
      setSavedToast("Paquete creado");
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

  const isLoss = liveEstimate.profit !== null && liveEstimate.profit < 0;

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
        className={`w-full sm:max-w-xl h-[89dvh] sm:h-auto sm:max-h-[86dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        <div className="h-1.5 w-full bg-indigo-600 shrink-0" />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Gift className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {editing ? "Editar paquete" : "Nuevo paquete"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Ajusta contenido, margen o precio y calcula tu ganancia al vuelo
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
              {/* 1. Identidad */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-8">
                    <label className={labelClass}>Nombre del paquete</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Ej. Cena Navideña Familiar"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className={labelClass}>Personas</label>
                    <div className="relative">
                      <Users className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min="1"
                        required
                        value={servesPeople}
                        onChange={(e) => setServesPeople(e.target.value)}
                        className={`${inputClass} pl-9 font-semibold tabular-nums`}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Descripción breve (opcional)</label>
                  <input
                    type="text"
                    placeholder="Ej. Incluye plato fuerte, 2 guarniciones y salsa"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              {/* 2. Contenido del paquete */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Contenido ({draftItems.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addItemRow("recipe")}
                      className="cursor-pointer h-8 px-3 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-indigo-100 active:scale-95 transition-all"
                    >
                      <ChefHat className="h-3.5 w-3.5" />
                      + Receta
                    </button>
                    <button
                      type="button"
                      onClick={() => addItemRow("ingredient")}
                      className="cursor-pointer h-8 px-3 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-200 active:scale-95 transition-all"
                    >
                      <Package className="h-3.5 w-3.5" />
                      + Empaque
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {draftItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Agrega recetas o empaques arriba para calcular el costo.
                    </p>
                  ) : (
                    draftItems.map((row) => {
                      const rowCost = itemCosts.map.get(row.id) ?? 0;
                      return (
                        <div
                          key={row.id}
                          className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex flex-wrap sm:flex-nowrap items-center gap-2"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-[170px]">
                            {row.kind === "recipe" ? (
                              <ChefHat className="h-4 w-4 text-indigo-600 shrink-0" />
                            ) : (
                              <Package className="h-4 w-4 text-slate-500 shrink-0" />
                            )}
                            <select
                              value={row.sourceId}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((d) =>
                                    d.id === row.id
                                      ? { ...d, sourceId: e.target.value }
                                      : d
                                  )
                                )
                              }
                              className="cursor-pointer flex-1 min-w-0 h-8 rounded-lg bg-white border border-slate-200 px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500"
                            >
                              {row.kind === "recipe"
                                ? mainRecipes.map((r) => (
                                    <option key={r.id} value={r.id}>
                                      {r.name}
                                    </option>
                                  ))
                                : ingredients.map((i) => (
                                    <option key={i.id} value={i.id}>
                                      {i.name} ({i.baseUnit})
                                    </option>
                                  ))}
                            </select>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                            <span className="text-xs font-semibold text-slate-500 tabular-nums min-w-[58px] text-right">
                              {formatMXN(rowCost)}
                            </span>

                            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white h-8 overflow-hidden shrink-0">
                              <button
                                type="button"
                                onClick={() => stepQty(row.id, -0.5)}
                                className="cursor-pointer h-8 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 active:scale-90 transition-all"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-8 text-center text-xs font-bold text-slate-900 tabular-nums">
                                {row.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => stepQty(row.id, 0.5)}
                                className="cursor-pointer h-8 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 active:scale-90 transition-all"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                setDraftItems((prev) =>
                                  prev.filter((d) => d.id !== row.id)
                                )
                              }
                              aria-label="Quitar"
                              className="cursor-pointer h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center shrink-0 transition-all"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* 3. Calculadora en vivo: Margen <-> Precio de venta */}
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

                {/* Linked Inputs */}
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
                        onChange={(e) => handleMarginChange(e.target.value)}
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
                        required
                        placeholder="0"
                        value={salePrice}
                        onChange={(e) => handleSalePriceChange(e.target.value)}
                        className={`${inputClass} bg-white pl-8 font-bold text-indigo-700 tabular-nums`}
                      />
                    </div>
                  </div>
                </div>

                {/* One-tap rounding pill when price isn't a clean multiple of $50 */}
                {liveEstimate.sale > 0 &&
                  liveEstimate.rounded50 !== liveEstimate.sale && (
                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          handleSalePriceChange(String(liveEstimate.rounded50))
                        }
                        className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-xs font-semibold hover:bg-indigo-100 active:scale-95 transition-all"
                      >
                        <Sparkles className="h-3 w-3" />
                        Redondear a {formatMXN(liveEstimate.rounded50)}
                      </button>
                    </div>
                  )}

                {/* Visual Cost vs Profit Bar */}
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
                          : `Ganancia +${formatMXN(liveEstimate.profit ?? 0)}`}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Venta · Costo {formatMXN(liveEstimate.totalCost)}
                </p>
                <div className="flex items-baseline gap-2">
                  <p className="text-lg font-bold text-slate-900 tabular-nums leading-tight">
                    {formatMXN(liveEstimate.sale || liveEstimate.totalCost)}
                  </p>
                  {liveEstimate.profit !== null && (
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
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] transition-all shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear paquete"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
