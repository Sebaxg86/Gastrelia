"use client";

import React, { useState } from "react";
import { Plus, Trash2, X, Edit3 } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import {
  formatMXN,
  type ChristmasPackage,
  type PackageItem,
} from "@/types/gastrelia";

interface DraftPkgItem {
  id: string;
  kind: "recipe" | "ingredient";
  sourceId: string;
  quantity: string;
}

export function PackagesTab() {
  const {
    packages,
    recipes,
    ingredients,
    addPackage,
    updatePackage,
    deletePackage,
    getPackageCostSummary,
  } = useGastrelia();
  const confirm = useConfirm();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ChristmasPackage | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [servesPeople, setServesPeople] = useState("8");
  const [targetMarginPct, setTargetMarginPct] = useState("50");
  const [salePrice, setSalePrice] = useState("");
  const [draftItems, setDraftItems] = useState<DraftPkgItem[]>([]);

  const mainRecipes = recipes.filter((r) => !r.isSubrecipe);

  const openCreate = () => {
    setEditing(null);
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
              quantity: "1",
            },
          ]
        : []
    );
    setModalOpen(true);
  };

  const openEdit = (pkg: ChristmasPackage) => {
    setEditing(pkg);
    setName(pkg.name);
    setDescription(pkg.description);
    setServesPeople(String(pkg.servesPeople));
    setTargetMarginPct(String(pkg.targetMarginPct));
    setSalePrice(String(pkg.salePrice));
    setDraftItems(
      pkg.items.map((it) => ({
        id: it.id,
        kind: it.recipeId ? "recipe" : "ingredient",
        sourceId: it.recipeId ?? it.ingredientId ?? "",
        quantity: String(it.quantity),
      }))
    );
    setModalOpen(true);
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
        quantity: "1",
      },
    ]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const cleanItems: PackageItem[] = draftItems
      .filter((d) => d.sourceId && parseFloat(d.quantity) > 0)
      .map((d) => ({
        id: d.id,
        recipeId: d.kind === "recipe" ? d.sourceId : undefined,
        ingredientId: d.kind === "ingredient" ? d.sourceId : undefined,
        quantity: parseFloat(d.quantity) || 1,
      }));

    const payload = {
      name: name.trim(),
      description: description.trim(),
      servesPeople: parseInt(servesPeople, 10) || 6,
      targetMarginPct: parseFloat(targetMarginPct) || 45,
      salePrice: parseFloat(salePrice) || 0,
      isActive: editing?.isActive ?? true,
      items: cleanItems,
    };

    if (editing) updatePackage(editing.id, payload);
    else addPackage(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={openCreate}
          className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo paquete
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Paquete</th>
                <th className="py-2.5 px-3 font-semibold text-right">Pers.</th>
                <th className="py-2.5 px-3 font-semibold text-right">Costo</th>
                <th className="py-2.5 px-3 font-semibold text-right">Venta</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Ganancia
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">Margen</th>
                <th className="py-2.5 px-4 font-semibold text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {packages.map((pkg) => {
                const summary = getPackageCostSummary(pkg.id);
                return (
                  <tr key={pkg.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{pkg.name}</p>
                      <p className="text-[11px] text-slate-400">
                        {summary.breakdown
                          .map((b) => `${b.quantity}× ${b.name}`)
                          .join(" + ")}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-right text-slate-600 tabular-nums">
                      {pkg.servesPeople}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-700 tabular-nums">
                      {formatMXN(summary.totalCost)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-slate-900 tabular-nums">
                      {formatMXN(pkg.salePrice)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-emerald-600 tabular-nums">
                      {formatMXN(summary.profitAmount)}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <span className="inline-block px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold">
                        {summary.realMarginPct ?? 0}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(pkg)}
                        className="h-7 w-7 rounded text-slate-400 hover:text-slate-900 inline-flex items-center justify-center mr-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: `¿Eliminar "${pkg.name}"?`,
                            description:
                              "Este paquete dejará de estar disponible para nuevos pedidos.",
                            confirmLabel: "Eliminar paquete",
                          });
                          if (ok) deletePackage(pkg.id);
                        }}
                        className="cursor-pointer h-7 w-7 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center justify-center transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                {editing ? "Editar paquete" : "Nuevo paquete"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-5 space-y-4 overflow-y-auto pb-safe"
            >
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Personas
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={servesPeople}
                    onChange={(e) => setServesPeople(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Margen (%)
                  </label>
                  <input
                    type="number"
                    min="5"
                    max="90"
                    value={targetMarginPct}
                    onChange={(e) => setTargetMarginPct(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Precio venta
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase text-slate-500">
                    Contenido
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => addItemRow("recipe")}
                      className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700"
                    >
                      + Receta
                    </button>
                    <button
                      type="button"
                      onClick={() => addItemRow("ingredient")}
                      className="px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700"
                    >
                      + Empaque
                    </button>
                  </div>
                </div>
                {draftItems.map((row) => (
                  <div key={row.id} className="flex items-center gap-2">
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
                      className="flex-1 h-9 rounded-lg bg-white border border-slate-200 px-2.5 text-xs"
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
                    <input
                      type="number"
                      step="0.25"
                      min="0.25"
                      value={row.quantity}
                      onChange={(e) =>
                        setDraftItems((prev) =>
                          prev.map((d) =>
                            d.id === row.id
                              ? { ...d, quantity: e.target.value }
                              : d
                          )
                        )
                      }
                      className="w-16 h-9 rounded-lg bg-white border border-slate-200 px-2 text-xs text-center"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setDraftItems((prev) =>
                          prev.filter((d) => d.id !== row.id)
                        )
                      }
                      className="h-8 w-8 rounded text-slate-400 hover:text-rose-600 flex items-center justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800"
              >
                Guardar
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
