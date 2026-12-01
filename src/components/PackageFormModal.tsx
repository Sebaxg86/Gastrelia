"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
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
  CheckCircle2,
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
  const [draftItems, setDraftItems] = useState<DraftPkgItem[]>([]);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setName(editing.name);
        setDescription(editing.description);
        setServesPeople(String(editing.servesPeople));
        setTargetMarginPct(String(editing.targetMarginPct));
        setSalePrice(editing.salePrice ? String(editing.salePrice) : "");
        setDraftItems(
          editing.items.map((it) => ({
            id: it.id,
            kind: it.recipeId ? "recipe" : "ingredient",
            sourceId: it.recipeId ?? it.ingredientId ?? "",
            quantity: it.quantity,
          }))
        );
      } else {
        setName("");
        setDescription("");
        setServesPeople("8");
        setTargetMarginPct("50");
        setSalePrice("");
        setDraftItems(
          mainRecipes[0]
            ? [
                {
                  id: `pi-${Date.now()}`,
                  kind: "recipe",
                  sourceId: mainRecipes[0].id,
                  quantity: 1,
                },
              ]
            : []
        );
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPhase("closing");
    }
  }, [isOpen, editing, mainRecipes]);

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
    let cost = 0;
    for (const row of draftItems) {
      if (!row.sourceId || row.quantity <= 0) continue;
      if (row.kind === "recipe") {
        cost += getRecipeCostSummary(row.sourceId, row.quantity).totalCost;
      } else {
        const latest = getIngredientPriceSummary(row.sourceId).latest?.unitPrice ?? 0;
        cost += latest * row.quantity;
      }
    }
    const totalCost = Number(cost.toFixed(2));
    const margin = parseFloat(targetMarginPct) || 45;
    const suggested = calculateSuggestedPrice(totalCost, margin);
    const sale = parseFloat(salePrice) || 0;
    const profit = sale > 0 ? Number((sale - totalCost).toFixed(2)) : null;
    const realMargin =
      sale > 0 ? Math.round(((sale - totalCost) / sale) * 100) : null;
    return { totalCost, suggested, profit, realMargin };
  }, [
    draftItems,
    targetMarginPct,
    salePrice,
    getRecipeCostSummary,
    getIngredientPriceSummary,
  ]);

  if (phase === "closed") return null;

  const isClosing = phase === "closing";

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
          ? { ...d, quantity: Math.max(0.5, Number((d.quantity + delta).toFixed(2))) }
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

    const payload = {
      name: name.trim(),
      description: description.trim(),
      servesPeople: parseInt(servesPeople, 10) || 6,
      targetMarginPct: parseFloat(targetMarginPct) || 45,
      salePrice: parseFloat(salePrice) || Math.round(liveEstimate.suggested),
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
        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <Gift className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                {editing ? "Editar paquete" : "Nuevo paquete"}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                Combina recetas y empaques con cálculo automático de utilidad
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
              {/* Card 1: Identidad y Precio */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3">
                <div>
                  <label className={labelClass}>Nombre del paquete</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Cena Navideña Familiar (8 personas)"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className={labelClass}>Personas</label>
                    <div className="relative">
                      <Users className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min="1"
                        required
                        value={servesPeople}
                        onChange={(e) => setServesPeople(e.target.value)}
                        className={`${inputClass} pl-8 tabular-nums`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Margen (%)</label>
                    <input
                      type="number"
                      min="5"
                      max="90"
                      value={targetMarginPct}
                      onChange={(e) => setTargetMarginPct(e.target.value)}
                      className={`${inputClass} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Precio venta</label>
                    <div className="relative">
                      <DollarSign className="h-3 w-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="number"
                        min="0"
                        step="1"
                        required
                        placeholder={
                          liveEstimate.suggested > 0
                            ? String(Math.round(liveEstimate.suggested))
                            : "0"
                        }
                        value={salePrice}
                        onChange={(e) => setSalePrice(e.target.value)}
                        className={`${inputClass} pl-7 font-semibold tabular-nums`}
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

              {/* Card 2: Contenido del paquete */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Contenido ({draftItems.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => addItemRow("recipe")}
                      className="cursor-pointer h-7 px-2.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-indigo-100 active:scale-95 transition-all"
                    >
                      <ChefHat className="h-3 w-3" />
                      + Receta
                    </button>
                    <button
                      type="button"
                      onClick={() => addItemRow("ingredient")}
                      className="cursor-pointer h-7 px-2.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-200 active:scale-95 transition-all"
                    >
                      <Package className="h-3 w-3" />
                      + Empaque
                    </button>
                  </div>
                </div>

                <div className="max-h-[210px] overflow-y-auto space-y-2 pr-0.5">
                  {draftItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      Agrega recetas o empaques arriba.
                    </p>
                  ) : (
                    draftItems.map((row) => (
                      <div
                        key={row.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center gap-2"
                      >
                        {row.kind === "recipe" ? (
                          <ChefHat className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                        ) : (
                          <Package className="h-3.5 w-3.5 text-slate-500 shrink-0" />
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
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Pinned Footer with Live Cost & Profit */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Costo {formatMXN(liveEstimate.totalCost)}
                  {liveEstimate.suggested > 0
                    ? ` · Sug. ${formatMXN(liveEstimate.suggested)}`
                    : ""}
                </p>
                <p
                  className={`text-lg font-bold tabular-nums leading-tight ${
                    liveEstimate.profit !== null && liveEstimate.profit > 0
                      ? "text-emerald-600"
                      : "text-slate-900"
                  }`}
                >
                  {liveEstimate.profit !== null
                    ? `+${formatMXN(liveEstimate.profit)} (${liveEstimate.realMargin}%)`
                    : formatMXN(liveEstimate.totalCost)}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear paquete"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
