"use client";

import React, { useState } from "react";
import { X, TrendingUp, BookOpen, Store, Sparkles } from "lucide-react";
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

  // Price form state
  const [ingredientId, setIngredientId] = useState(ingredients[0]?.id ?? "");
  const [supplierId, setSupplierId] = useState(suppliers[0]?.id ?? "");
  const [price, setPrice] = useState("");
  const [packageQuantity, setPackageQuantity] = useState("1");
  const [packageUnit, setPackageUnit] = useState<BaseUnit>("kg");
  const [entryType, setEntryType] = useState<PriceEntryType>("purchase");
  const [priceNotes, setPriceNotes] = useState("");

  // Note form state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteTags, setNoteTags] = useState("");

  // Supplier form state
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
    }, 650);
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
    showSuccessAndClose("Precio guardado en el historial");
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
    showSuccessAndClose("Nota agregada al cuaderno");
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
    showSuccessAndClose("Proveedor registrado");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-[#1E3A2F] text-[#F3E5D0] flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-[#231F1D]">
                Captura rápida
              </h2>
              <p className="text-xs text-[#6E655D]">
                {activeSeason ? `Temporada: ${activeSeason.name}` : "Sin temporada"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3] active:scale-95 transition"
            aria-label="Cerrar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-2 p-3 bg-[#F4EDE3]/70 border-b border-[#E7DDD0]">
          <button
            type="button"
            onClick={() => setTab("price")}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-medium transition ${
              tab === "price"
                ? "bg-[#1E3A2F] text-white shadow-xs"
                : "text-[#6E655D] hover:bg-white/70"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            Precio
          </button>
          <button
            type="button"
            onClick={() => setTab("note")}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-medium transition ${
              tab === "note"
                ? "bg-[#1E3A2F] text-white shadow-xs"
                : "text-[#6E655D] hover:bg-white/70"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            Nota
          </button>
          <button
            type="button"
            onClick={() => setTab("supplier")}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-sm font-medium transition ${
              tab === "supplier"
                ? "bg-[#1E3A2F] text-white shadow-xs"
                : "text-[#6E655D] hover:bg-white/70"
            }`}
          >
            <Store className="h-4 w-4" />
            Proveedor
          </button>
        </div>

        {/* Form Body */}
        <div className="p-5 overflow-y-auto pb-safe">
          {savedToast ? (
            <div className="py-10 text-center">
              <div className="mx-auto mb-3 h-12 w-12 rounded-full bg-[#1E3A2F]/10 text-[#1E3A2F] flex items-center justify-center text-xl">
                ✓
              </div>
              <p className="font-semibold text-[#1E3A2F]">{savedToast}</p>
            </div>
          ) : tab === "price" ? (
            <form onSubmit={handleSavePrice} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Insumo
                </label>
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
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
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
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Precio total (MXN)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="Ej. 185.00"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Tipo
                  </label>
                  <select
                    value={entryType}
                    onChange={(e) => setEntryType(e.target.value as PriceEntryType)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                  >
                    <option value="purchase">Compra real</option>
                    <option value="quote">Cotización</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Cantidad / Presentación
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={packageQuantity}
                    onChange={(e) => setPackageQuantity(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Unidad
                  </label>
                  <select
                    value={packageUnit}
                    onChange={(e) => setPackageUnit(e.target.value as BaseUnit)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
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
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Proveedor
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                >
                  <option value="">Sin proveedor específico</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Nota rápida (opcional)
                </label>
                <input
                  type="text"
                  placeholder="Ej. Precio mayoreo, buena calidad..."
                  value={priceNotes}
                  onChange={(e) => setPriceNotes(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] active:scale-[0.99] transition shadow-sm"
              >
                Guardar precio en historial
              </button>
            </form>
          ) : tab === "note" ? (
            <form onSubmit={handleSaveNote} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Título de la nota
                </label>
                <input
                  type="text"
                  placeholder="Ej. Recordar pedir lomo sin grasa..."
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Detalle
                </label>
                <textarea
                  rows={4}
                  placeholder="Escribe libremente como en tu cuaderno..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="w-full rounded-xl border border-[#E7DDD0] bg-white p-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Etiquetas (separadas por coma)
                </label>
                <input
                  type="text"
                  placeholder="Ej. compras, recetas, urgente"
                  value={noteTags}
                  onChange={(e) => setNoteTags(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] active:scale-[0.99] transition shadow-sm"
              >
                Guardar en el cuaderno
              </button>
            </form>
          ) : (
            <form onSubmit={handleSaveSupplier} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Nombre del proveedor o local
                </label>
                <input
                  type="text"
                  placeholder="Ej. Pollería La Palma"
                  value={supName}
                  onChange={(e) => setSupName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Categoría
                  </label>
                  <select
                    value={supCategory}
                    onChange={(e) =>
                      setSupCategory(e.target.value as SupplierCategory)
                    }
                    className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    placeholder="55 1234 5678"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Ubicación / Puesto
                </label>
                <input
                  type="text"
                  placeholder="Ej. Mercado Central, Local 12"
                  value={supLocation}
                  onChange={(e) => setSupLocation(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-[#E7DDD0] bg-white px-3.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] active:scale-[0.99] transition shadow-sm"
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
