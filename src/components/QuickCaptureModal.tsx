"use client";

import React, { useState } from "react";
import { X, TrendingUp, BookOpen, Store } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  BASE_UNITS,
  SUPPLIER_CATEGORIES,
  type BaseUnit,
  type PriceEntryType,
  type SupplierCategory,
} from "@/types/gastrelia";

type QuickTab = "price" | "note" | "supplier";

interface QuickCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: QuickTab;
}

export function QuickCaptureModal({
  isOpen,
  onClose,
  initialTab = "price",
}: QuickCaptureModalProps) {
  const {
    ingredients,
    suppliers,
    activeSeason,
    addPriceEntry,
    addNote,
    addSupplier,
  } = useGastrelia();

  const [tab, setTab] = useState<QuickTab>(initialTab);

  const [ingredientId, setIngredientId] = useState(ingredients[0]?.id ?? "");
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [price, setPrice] = useState("");
  const [packageQuantity, setPackageQuantity] = useState("1");
  const [packageUnit, setPackageUnit] = useState<BaseUnit>("kg");
  const [entryType, setEntryType] = useState<PriceEntryType>("purchase");
  const [priceNotes, setPriceNotes] = useState("");

  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");

  const [supName, setSupName] = useState("");
  const [supCategory, setSupCategory] = useState<SupplierCategory>("mercado");
  const [supPhone, setSupPhone] = useState("");
  const [supLocation, setSupLocation] = useState("");

  const [savedToast, setSavedToast] = useState<string | null>(null);

  if (!isOpen) return null;

  const showSuccessAndClose = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => {
      setSavedToast(null);
      onClose();
    }, 600);
  };

  const handleSavePrice = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = parseFloat(price);
    const numericQty = parseFloat(packageQuantity) || 1;
    if (!ingredientId || isNaN(numericPrice) || numericPrice <= 0) return;

    addPriceEntry({
      ingredientId,
      supplierId: supplierId || undefined,
      seasonId: activeSeason?.id,
      price: numericPrice,
      packageQuantity: numericQty,
      packageUnit,
      entryType,
      recordedAt: new Date().toISOString().slice(0, 10),
      notes: priceNotes.trim(),
    });
    setPrice("");
    setPriceNotes("");
    showSuccessAndClose("Precio guardado");
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    addNote({
      title: noteTitle.trim(),
      content: noteContent.trim(),
      tags: noteTags
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      seasonId: activeSeason?.id,
      isPinned: false,
    });
    setNoteTitle("");
    setNoteContent("");
    setNoteTags("");
    showSuccessAndClose("Nota guardada");
  };

  const handleSaveSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim()) return;
    addSupplier({
      name: supName.trim(),
      category: supCategory,
      contactName: "",
      phone: supPhone.trim(),
      whatsapp: supPhone.replace(/\D/g, ""),
      location: supLocation.trim(),
      hours: "",
      paymentMethods: "",
      notes: "",
      isFavorite: false,
    });
    setSupName("");
    setSupPhone("");
    setSupLocation("");
    showSuccessAndClose("Proveedor agregado");
  };

  const inputClass =
    "w-full h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500";
  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Anotar rápido · {activeSeason?.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-2 bg-slate-50 border-b border-slate-200">
          {(
            [
              { id: "price", label: "Precio", icon: TrendingUp },
              { id: "note", label: "Nota", icon: BookOpen },
              { id: "supplier", label: "Proveedor", icon: Store },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center justify-center gap-1.5 h-9 rounded-lg text-xs font-medium transition ${
                  tab === item.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto pb-safe">
          {savedToast ? (
            <div className="py-10 text-center">
              <p className="text-sm font-semibold text-emerald-600">
                ✓ {savedToast}
              </p>
            </div>
          ) : tab === "price" ? (
            <form onSubmit={handleSavePrice} className="space-y-3.5">
              <div>
                <label className={labelClass}>Insumo</label>
                <select
                  value={ingredientId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setIngredientId(id);
                    const ing = ingredients.find((i) => i.id === id);
                    if (ing) {
                      setPackageUnit(ing.baseUnit);
                      if (ing.preferredSupplierId) {
                        setSupplierId(ing.preferredSupplierId);
                      }
                    }
                  }}
                  className={inputClass}
                  required
                >
                  {ingredients.map((ing) => (
                    <option key={ing.id} value={ing.id}>
                      {ing.name} ({ing.baseUnit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Precio (MXN)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="185.00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className={labelClass}>Tipo</label>
                  <select
                    value={entryType}
                    onChange={(e) =>
                      setEntryType(e.target.value as PriceEntryType)
                    }
                    className={inputClass}
                  >
                    <option value="purchase">Compra</option>
                    <option value="quote">Cotización</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Cantidad</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={packageQuantity}
                    onChange={(e) => setPackageQuantity(e.target.value)}
                    className={inputClass}
                    required
                  />
                </div>
                <div>
                  <label className={labelClass}>Unidad</label>
                  <select
                    value={packageUnit}
                    onChange={(e) => setPackageUnit(e.target.value as BaseUnit)}
                    className={inputClass}
                  >
                    {BASE_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className={labelClass}>Proveedor</label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className={inputClass}
                >
                  <option value="">Sin proveedor</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Nota</label>
                <input
                  type="text"
                  placeholder="Opcional"
                  value={priceNotes}
                  onChange={(e) => setPriceNotes(e.target.value)}
                  className={inputClass}
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 transition"
              >
                Guardar precio
              </button>
            </form>
          ) : tab === "note" ? (
            <form onSubmit={handleSaveNote} className="space-y-3.5">
              <div>
                <label className={labelClass}>Título</label>
                <input
                  type="text"
                  placeholder="Ej. Comprar charolas antes del 15"
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label className={labelClass}>Detalle</label>
                <textarea
                  rows={4}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500"
                />
              </div>
              <div>
                <label className={labelClass}>Etiquetas</label>
                <input
                  type="text"
                  placeholder="compras, recetas"
                  value={noteTags}
                  onChange={(e) => setNoteTags(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 transition"
              >
                Guardar nota
              </button>
            </form>
          ) : (
            <form onSubmit={handleSaveSupplier} className="space-y-3.5">
              <div>
                <label className={labelClass}>Nombre</label>
                <input
                  type="text"
                  placeholder="Ej. Carnicería Don Ernesto"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Categoría</label>
                  <select
                    value={supCategory}
                    onChange={(e) =>
                      setSupCategory(e.target.value as SupplierCategory)
                    }
                    className={inputClass}
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>WhatsApp</label>
                  <input
                    type="tel"
                    placeholder="55 1234 5678"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Ubicación</label>
                <input
                  type="text"
                  placeholder="Mercado / Dirección"
                  value={supLocation}
                  onChange={(e) => setSupLocation(e.target.value)}
                  className={inputClass}
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800 transition"
              >
                Agregar proveedor
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
