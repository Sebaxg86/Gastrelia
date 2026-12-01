"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Phone,
  MessageCircle,
  Star,
  Trash2,
  X,
  Edit3,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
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
  const confirm = useConfirm();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("all");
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
    if (editing) updateSupplier(editing.id, payload);
    else addSupplier(payload);
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    return suppliers
      .filter((s) => {
        if (catFilter !== "all" && s.category !== catFilter) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          s.contactName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite));
  }, [suppliers, catFilter, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Proveedores
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar..."
              className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-44 sm:w-52"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-9 px-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-700"
          >
            <option value="all">Todas</option>
            {SUPPLIER_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Nuevo proveedor
          </button>
        </div>
      </div>

      {/* Crisp Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Proveedor</th>
                <th className="py-2.5 px-3 font-semibold">Ubicación / Horario</th>
                <th className="py-2.5 px-3 font-semibold hidden md:table-cell">
                  Insumos
                </th>
                <th className="py-2.5 px-3 font-semibold">Contacto</th>
                <th className="py-2.5 px-4 font-semibold text-right">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((sup) => {
                const linkedCount = ingredients.filter(
                  (i) => i.preferredSupplierId === sup.id
                ).length;
                return (
                  <tr key={sup.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            updateSupplier(sup.id, {
                              isFavorite: !sup.isFavorite,
                            })
                          }
                          aria-label="Favorito"
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              sup.isFavorite
                                ? "fill-indigo-500 text-indigo-500"
                                : "text-slate-300"
                            }`}
                          />
                        </button>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {sup.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {getSupplierCategoryLabel(sup.category)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-[240px]">
                      <p className="truncate">{sup.location || "—"}</p>
                      {sup.hours && (
                        <p className="text-[11px] text-slate-400">{sup.hours}</p>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 hidden md:table-cell">
                      {linkedCount > 0 ? `${linkedCount} insumos` : "—"}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {sup.phone ? (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppUrl(sup.whatsapp || sup.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2.5 rounded-md bg-emerald-50 text-emerald-700 font-medium inline-flex items-center gap-1 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WA
                          </a>
                          <a
                            href={`tel:${sup.phone.replace(/\s+/g, "")}`}
                            className="h-7 px-2 rounded-md border border-slate-200 text-slate-600 inline-flex items-center hover:bg-slate-50"
                            aria-label="Llamar"
                          >
                            <Phone className="h-3 w-3" />
                          </a>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(sup)}
                        className="h-7 w-7 rounded text-slate-400 hover:text-slate-900 hover:bg-slate-100 inline-flex items-center justify-center mr-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await confirm({
                            title: `¿Eliminar "${sup.name}"?`,
                            description:
                              "Se eliminará este proveedor de tu directorio.",
                            confirmLabel: "Eliminar proveedor",
                          });
                          if (ok) deleteSupplier(sup.id);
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
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                {editing ? "Editar proveedor" : "Nuevo proveedor"}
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
              className="p-5 space-y-3.5 overflow-y-auto pb-safe"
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
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Categoría
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as SupplierCategory)
                    }
                    className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
                  >
                    {SUPPLIER_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Contacto
                  </label>
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Horarios
                  </label>
                  <input
                    type="text"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Ubicación
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Pagos / Notas
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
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
