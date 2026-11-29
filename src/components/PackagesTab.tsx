"use client";

import React, { useState } from "react";
import {
  Gift,
  Plus,
  Users,
  Trash2,
  ChefHat,
  Package,
  X,
  Edit3,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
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

    if (editing) {
      updatePackage(editing.id, payload);
    } else {
      addPackage(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-[#6E655D]">
          Combina platillos, guarniciones y empaques en cenas completas listas
          para cotizar con costo y ganancia en tiempo real.
        </p>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] transition shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nuevo paquete
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {packages.map((pkg) => {
          const summary = getPackageCostSummary(pkg.id);
          return (
            <div
              key={pkg.id}
              className="rounded-3xl bg-white border border-[#E7DDD0] p-5 sm:p-6 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B85D3B] bg-[#B85D3B]/10 px-2.5 py-1 rounded-full">
                      <Users className="h-3.5 w-3.5" />
                      Para {pkg.servesPeople} personas
                    </span>
                    <h3 className="font-display text-xl font-semibold text-[#231F1D] mt-2">
                      {pkg.name}
                    </h3>
                    {pkg.description && (
                      <p className="text-xs text-[#6E655D] mt-1 leading-relaxed">
                        {pkg.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(pkg)}
                      className="h-9 w-9 rounded-xl hover:bg-[#FAF6F0] text-[#6E655D] flex items-center justify-center"
                      aria-label="Editar paquete"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(`¿Eliminar el paquete "${pkg.name}"?`)
                        ) {
                          deletePackage(pkg.id);
                        }
                      }}
                      className="h-9 w-9 rounded-xl hover:bg-red-50 text-[#8A8077] hover:text-red-600 flex items-center justify-center"
                      aria-label="Eliminar paquete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Included Items Breakdown */}
                <div className="mt-4 space-y-2">
                  {summary.breakdown.map((b) => (
                    <div
                      key={b.itemId}
                      className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0]/60"
                    >
                      <span className="flex items-center gap-2 font-medium text-[#231F1D]">
                        {b.kind === "recipe" ? (
                          <ChefHat className="h-3.5 w-3.5 text-[#1E3A2F]" />
                        ) : (
                          <Package className="h-3.5 w-3.5 text-[#B85D3B]" />
                        )}
                        {b.quantity}× {b.name}
                      </span>
                      <span className="font-semibold text-[#6E655D] tabular-nums">
                        {formatMXN(b.totalCost)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Financial Strip */}
              <div className="mt-5 pt-4 border-t border-[#E7DDD0] grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-[#FAF6F0] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#6E655D]">
                    Costo real
                  </p>
                  <p className="text-sm sm:text-base font-bold text-[#231F1D] mt-0.5 tabular-nums">
                    {formatMXN(summary.totalCost)}
                  </p>
                  <p className="text-[10px] text-[#8A8077]">
                    {formatMXN(summary.costPerPerson)}/pers
                  </p>
                </div>

                <div className="rounded-2xl bg-[#1E3A2F] text-white p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#C8D5CE]">
                    Precio venta
                  </p>
                  <p className="text-sm sm:text-base font-bold mt-0.5 tabular-nums">
                    {formatMXN(pkg.salePrice)}
                  </p>
                  <p className="text-[10px] text-[#D4A373]">
                    Sug: {formatMXN(summary.suggestedPrice)}
                  </p>
                </div>

                <div className="rounded-2xl bg-emerald-50 border border-emerald-200/70 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-800">
                    Ganancia
                  </p>
                  <p className="text-sm sm:text-base font-bold text-emerald-800 mt-0.5 tabular-nums">
                    {formatMXN(summary.profitAmount)}
                  </p>
                  <p className="text-[10px] font-semibold text-emerald-700">
                    Margen {summary.realMarginPct ?? 0}%
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Create/Edit Package Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-[#B85D3B]" />
                <h2 className="font-display text-lg font-semibold">
                  {editing ? "Editar paquete navideño" : "Nuevo paquete navideño"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="p-5 space-y-4 overflow-y-auto pb-safe"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Nombre del paquete / combo
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Cena Navideña Familiar (10 personas)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Descripción corta (ideal para catálogo de clientes)
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qué incluye el paquete..."
                  className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3 text-sm"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Personas
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={servesPeople}
                    onChange={(e) => setServesPeople(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                    Margen (%)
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
                    Precio venta
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    placeholder="Ej. 1850"
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  />
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
                    Contenido del paquete
                  </h3>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => addItemRow("recipe")}
                      className="px-2.5 py-1.5 rounded-lg bg-[#1E3A2F]/10 text-[#1E3A2F] text-xs font-semibold"
                    >
                      + Receta
                    </button>
                    <button
                      type="button"
                      onClick={() => addItemRow("ingredient")}
                      className="px-2.5 py-1.5 rounded-lg bg-[#B85D3B]/10 text-[#B85D3B] text-xs font-semibold"
                    >
                      + Empaque/Insumo
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {draftItems.map((row) => (
                    <div
                      key={row.id}
                      className="flex items-center gap-2 p-2 rounded-xl bg-[#FAF6F0]"
                    >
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
                        className="flex-1 min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2.5 text-xs"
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
                        className="w-20 min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2 text-xs text-center"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftItems((prev) =>
                            prev.filter((d) => d.id !== row.id)
                          )
                        }
                        className="h-9 w-9 rounded-lg text-[#8A8077] hover:text-red-600 flex items-center justify-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                {editing ? "Guardar paquete" : "Crear paquete navideño"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
