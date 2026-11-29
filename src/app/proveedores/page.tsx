"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  MapPin,
  Clock,
  CreditCard,
  Phone,
  MessageCircle,
  Star,
  Trash2,
  X,
  Edit3,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  SUPPLIER_CATEGORIES,
  buildWhatsAppUrl,
  getSupplierCategoryLabel,
  type Supplier,
  type SupplierCategory,
} from "@/types/gastrelia";

export default function ProveedoresPage() {
  const {
    suppliers,
    ingredients,
    addSupplier,
    updateSupplier,
    deleteSupplier,
  } = useGastrelia();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
  const [onlyFavorites, setOnlyFavorites] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<SupplierCategory>("mercado");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [hours, setHours] = useState("");
  const [paymentMethods, setPaymentMethods] = useState("");
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setCategory("mercado");
    setContactName("");
    setPhone("");
    setLocation("");
    setHours("");
    setPaymentMethods("");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (sup: Supplier) => {
    setEditing(sup);
    setName(sup.name);
    setCategory(sup.category);
    setContactName(sup.contactName);
    setPhone(sup.phone);
    setLocation(sup.location);
    setHours(sup.hours);
    setPaymentMethods(sup.paymentMethods);
    setNotes(sup.notes);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      category,
      contactName: contactName.trim(),
      phone: phone.trim(),
      whatsapp: phone.replace(/\D/g, ""),
      location: location.trim(),
      hours: hours.trim(),
      paymentMethods: paymentMethods.trim(),
      notes: notes.trim(),
      isFavorite: editing?.isFavorite ?? false,
    };

    if (editing) {
      updateSupplier(editing.id, payload);
    } else {
      addSupplier(payload);
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    return suppliers
      .filter((s) => {
        if (onlyFavorites && !s.isFavorite) return false;
        if (catFilter !== "all" && s.category !== catFilter) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          s.contactName.toLowerCase().includes(q) ||
          s.notes.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [suppliers, onlyFavorites, catFilter, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Proveedores y Puestos
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Dónde conseguir cada insumo, horarios, ubicación exacta y acceso
            directo a WhatsApp.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] active:scale-[0.98] transition shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Nuevo proveedor
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#8A8077] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar proveedor, puesto, mercado..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E7DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#E7DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
        >
          <option value="all">Todas las categorías</option>
          {SUPPLIER_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => setOnlyFavorites((v) => !v)}
          className={`min-h-[44px] px-4 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 transition ${
            onlyFavorites
              ? "bg-[#C6924A]/15 border-[#C6924A] text-[#8C5E1F]"
              : "bg-white border-[#E7DDD0] text-[#6E655D]"
          }`}
        >
          <Star
            className={`h-4 w-4 ${
              onlyFavorites ? "fill-[#C6924A] text-[#C6924A]" : ""
            }`}
          />
          Favoritos
        </button>
      </div>

      {/* Supplier Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((sup) => {
          const linkedIngredients = ingredients.filter(
            (i) => i.preferredSupplierId === sup.id
          );
          return (
            <div
              key={sup.id}
              className="rounded-3xl bg-white border border-[#E7DDD0] p-5 flex flex-col justify-between shadow-xs hover:border-[#C6924A]/70 transition"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B85D3B]">
                      {getSupplierCategoryLabel(sup.category)}
                    </span>
                    <h2 className="font-display text-xl font-semibold text-[#231F1D] mt-0.5">
                      {sup.name}
                    </h2>
                    {sup.contactName && (
                      <p className="text-xs text-[#6E655D]">
                        Contacto: {sup.contactName}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        updateSupplier(sup.id, { isFavorite: !sup.isFavorite })
                      }
                      className="h-10 w-10 rounded-xl hover:bg-[#FAF6F0] flex items-center justify-center transition"
                      aria-label="Marcar favorito"
                    >
                      <Star
                        className={`h-5 w-5 ${
                          sup.isFavorite
                            ? "fill-[#C6924A] text-[#C6924A]"
                            : "text-[#B5ABA1]"
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(sup)}
                      className="h-10 w-10 rounded-xl hover:bg-[#FAF6F0] text-[#6E655D] flex items-center justify-center transition"
                      aria-label="Editar proveedor"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `¿Eliminar al proveedor "${sup.name}"?`
                          )
                        ) {
                          deleteSupplier(sup.id);
                        }
                      }}
                      className="h-10 w-10 rounded-xl hover:bg-red-50 text-[#8A8077] hover:text-red-600 flex items-center justify-center transition"
                      aria-label="Eliminar proveedor"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 space-y-2 text-sm text-[#4A433D]">
                  {sup.location && (
                    <p className="flex items-start gap-2">
                      <MapPin className="h-4 w-4 text-[#B85D3B] shrink-0 mt-0.5" />
                      <span>{sup.location}</span>
                    </p>
                  )}
                  {sup.hours && (
                    <p className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-[#6E655D] shrink-0" />
                      <span>{sup.hours}</span>
                    </p>
                  )}
                  {sup.paymentMethods && (
                    <p className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#6E655D] shrink-0" />
                      <span>{sup.paymentMethods}</span>
                    </p>
                  )}
                </div>

                {sup.notes && (
                  <div className="mt-3 p-3 rounded-2xl bg-[#FAF6F0] border border-[#E7DDD0]/70 text-xs text-[#4A433D] leading-relaxed">
                    {sup.notes}
                  </div>
                )}

                {linkedIngredients.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {linkedIngredients.map((ing) => (
                      <span
                        key={ing.id}
                        className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#1E3A2F]/8 text-[#1E3A2F]"
                      >
                        {ing.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Buttons (WhatsApp + Call) */}
              {sup.phone && (
                <div className="mt-5 pt-4 border-t border-[#E7DDD0] flex items-center gap-2.5">
                  <a
                    href={buildWhatsAppUrl(
                      sup.whatsapp || sup.phone,
                      `Hola ${sup.contactName || sup.name}, te escribo para cotizar insumos para cenas navideñas.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 min-h-[44px] rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] active:scale-[0.98] transition"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </a>
                  <a
                    href={`tel:${sup.phone.replace(/\s+/g, "")}`}
                    className="min-h-[44px] px-4 rounded-xl border border-[#E7DDD0] bg-[#FAF6F0] text-[#231F1D] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#F4EDE3] active:scale-[0.98] transition"
                  >
                    <Phone className="h-4 w-4" />
                    Llamar
                  </a>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Create / Edit Supplier Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                {editing ? "Editar proveedor" : "Nuevo proveedor"}
              </h2>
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
                  Nombre del local / proveedor
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Carnicería Don Ernesto"
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as SupplierCategory)
                    }
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Persona de contacto
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Ej. Don Ernesto"
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="55 1234 5678"
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Horarios
                  </label>
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    placeholder="Lun–Dom 7:00 a 16:00"
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Ubicación / Dirección
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Central de Abastos, Nave B, Local 42"
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Formas de pago
                </label>
                <input
                  type="text"
                  value={paymentMethods}
                  onChange={(e) => setPaymentMethods(e.target.value)}
                  placeholder="Efectivo, transferencia, tarjeta..."
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Notas y consejos
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ej. Apartar con 5 días de anticipación..."
                  className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3.5 text-sm"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                {editing ? "Guardar cambios" : "Registrar proveedor"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
