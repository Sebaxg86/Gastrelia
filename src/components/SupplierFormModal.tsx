"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Store,
  User,
  Phone,
  MapPin,
  Clock,
  CreditCard,
  FileText,
  Star,
  CheckCircle2,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  SUPPLIER_CATEGORIES,
  type Supplier,
  type SupplierCategory,
} from "@/types/gastrelia";

export const SUPPLIER_CAT_STYLE: Record<
  SupplierCategory,
  {
    bar: string;
    badge: string;
    dot: string;
  }
> = {
  carniceria: {
    bar: "bg-rose-500",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
  },
  mercado: {
    bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  cremeria: {
    bar: "bg-sky-500",
    badge: "bg-sky-50 text-sky-700 border-sky-200/80",
    dot: "bg-sky-500",
  },
  abarrotes: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-800 border-amber-200/80",
    dot: "bg-amber-500",
  },
  empaques: {
    bar: "bg-slate-600",
    badge: "bg-slate-100 text-slate-700 border-slate-200/90",
    dot: "bg-slate-600",
  },
  vinos_licores: {
    bar: "bg-violet-500",
    badge: "bg-violet-50 text-violet-700 border-violet-200/80",
    dot: "bg-violet-500",
  },
  panaderia: {
    bar: "bg-orange-500",
    badge: "bg-orange-50 text-orange-700 border-orange-200/80",
    dot: "bg-orange-500",
  },
  otros: {
    bar: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    dot: "bg-indigo-500",
  },
};

interface SupplierFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Supplier | null;
  onSaved?: (supplier: Supplier) => void;
}

export function SupplierFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: SupplierFormModalProps) {
  const { suppliers, addSupplier, updateSupplier } = useGastrelia();

  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState<SupplierCategory>("mercado");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [hours, setHours] = useState("");
  const [paymentMethods, setPaymentMethods] = useState("");
  const [notes, setNotes] = useState("");
  const [isFavorite, setIsFavorite] = useState(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setName(editing.name);
        setCategory(editing.category);
        setContactName(editing.contactName);
        setPhone(editing.phone);
        setLocation(editing.location);
        setHours(editing.hours);
        setPaymentMethods(editing.paymentMethods);
        setNotes(editing.notes);
        setIsFavorite(editing.isFavorite);
      } else {
        setName("");
        setCategory("mercado");
        setContactName("");
        setPhone("");
        setLocation("");
        setHours("");
        setPaymentMethods("");
        setNotes("");
        setIsFavorite(false);
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPhase("closing");
    }
  }, [isOpen, editing]);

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

  if (phase === "closed" || typeof document === "undefined") return null;

  const isClosing = phase === "closing";
  const catStyle = SUPPLIER_CAT_STYLE[category] ?? SUPPLIER_CAT_STYLE.otros;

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
      isFavorite,
    };

    if (editing) {
      updateSupplier(editing.id, payload);
      setSavedToast("Proveedor actualizado");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 600);
    } else {
      const created = addSupplier(payload);
      setSavedToast("Proveedor guardado");
      setTimeout(() => {
        onSaved?.(created);
        onClose();
      }, 600);
    }
  };

  const inputClass =
    "w-full h-10 rounded-xl border border-slate-200 bg-slate-50/80 px-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5";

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
        className={`w-full sm:max-w-lg max-h-[89dvh] sm:max-h-[86dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        {/* Dynamic Category Accent Strip */}
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${catStyle.bar}`}
        />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-300 ${catStyle.badge}`}
            >
              <Store className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {editing ? "Editar proveedor" : "Nuevo proveedor"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Contacto, ubicación, horarios y condiciones
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsFavorite((prev) => !prev)}
              aria-label={isFavorite ? "Quitar de favoritos" : "Marcar favorito"}
              className={`cursor-pointer h-9 w-9 rounded-xl border flex items-center justify-center active:scale-90 transition-all ${
                isFavorite
                  ? "bg-amber-50 border-amber-200 text-amber-500"
                  : "bg-white border-slate-200 text-slate-400 hover:text-amber-500 hover:border-amber-200"
              }`}
            >
              <Star
                className={`h-4 w-4 ${isFavorite ? "fill-amber-400" : ""}`}
              />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 transition-all duration-150"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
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
              {/* Card 1: Identidad y Contacto */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                <div>
                  <label className={labelClass}>Nombre del proveedor</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Carnicería Don Ernesto"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Categoría</label>
                    <select
                      value={category}
                      onChange={(e) =>
                        setCategory(e.target.value as SupplierCategory)
                      }
                      className={`${inputClass} cursor-pointer`}
                    >
                      {SUPPLIER_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelClass}>Teléfono / WhatsApp</label>
                    <div className="relative">
                      <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        placeholder="55 1234 5678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className={labelClass}>Persona de contacto</label>
                  <div className="relative">
                    <User className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Ej. Don Ernesto / Sra. Lupita"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Ubicación y Horarios */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                <div>
                  <label className={labelClass}>Ubicación / Puesto</label>
                  <div className="relative">
                    <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Mercado, nave, pasillo o dirección"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Horarios</label>
                    <div className="relative">
                      <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Lun–Dom 7:00 a 16:00"
                        value={hours}
                        onChange={(e) => setHours(e.target.value)}
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Métodos de pago</label>
                    <div className="relative">
                      <CreditCard className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Efectivo, transferencia..."
                        value={paymentMethods}
                        onChange={(e) => setPaymentMethods(e.target.value)}
                        className={`${inputClass} pl-9`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Card 3: Notas */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                <label className={`${labelClass} inline-flex items-center gap-1`}>
                  <FileText className="h-3 w-3 text-slate-400" />
                  Notas (opcional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Apartar lomo con 3 días de anticipación, mejora precio arriba de 20 kg..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150 resize-none"
                />
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Directorio
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {suppliers.length}{" "}
                  {suppliers.length === 1 ? "proveedor" : "proveedores"}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] transition-all shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear proveedor"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
