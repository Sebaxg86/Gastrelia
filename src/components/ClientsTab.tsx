"use client";

import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  MessageCircle,
  Phone,
  Edit3,
  Trash2,
  X,
  Users,
  MapPin,
  AlertTriangle,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useFloatingFilter } from "@/lib/floating-filter";
import { useConfirm } from "@/lib/confirm-dialog";
import { buildWhatsAppUrl, formatMXN, type Client } from "@/types/gastrelia";

export function ClientsTab() {
  const { clients, orders, addClient, updateClient, deleteClient } =
    useGastrelia();
  const { setHideDock } = useFloatingFilter();
  const confirm = useConfirm();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [modalClosing, setModalClosing] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [dietaryNotes, setDietaryNotes] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    setHideDock(modalOpen);
    return () => setHideDock(false);
  }, [modalOpen, setHideDock]);

  const closeModal = () => {
    if (!modalOpen || modalClosing) return;
    setModalClosing(true);
  };

  useEffect(() => {
    if (!modalClosing) return;
    const t = setTimeout(() => {
      setModalOpen(false);
      setModalClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [modalClosing]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalClosing(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalOpen]);

  const openEdit = (c: Client) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setDietaryNotes(c.dietaryNotes);
    setNotes(c.notes);
    setModalClosing(false);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const payload = {
      name: name.trim(),
      phone: phone.trim(),
      whatsapp: phone.replace(/\D/g, ""),
      address: address.trim(),
      dietaryNotes: dietaryNotes.trim(),
      notes: notes.trim(),
    };
    if (editing) updateClient(editing.id, payload);
    else addClient(payload);
    closeModal();
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.dietaryNotes.toLowerCase().includes(q)
    );
  }, [clients, search]);

  const inputClass =
    "w-full h-10 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all";
  const labelClass = "block text-xs font-semibold text-slate-600 mb-1.5";

  const editModalPortal =
    modalOpen && typeof document !== "undefined"
      ? createPortal(
          <div
            onClick={closeModal}
            className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
              modalClosing
                ? "modal-backdrop-out pointer-events-none"
                : "modal-backdrop-in pointer-events-auto"
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full sm:max-w-md max-h-[88dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                modalClosing ? "modal-card-out" : "modal-card-in"
              }`}
            >
              <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0 bg-white">
                <div className="h-1 w-10 rounded-full bg-slate-300/80" />
              </div>
              {/* Pinned Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shrink-0">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-slate-900 truncate">
                      {editing ? "Editar cliente" : "Nuevo cliente"}
                    </h2>
                    <p className="text-xs text-slate-500 truncate">
                      Contacto, dirección y preferencias
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  aria-label="Cerrar"
                  className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center shrink-0 transition-all"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="flex-1 min-h-0 flex flex-col overflow-hidden"
              >
                <div className="flex-1 overflow-y-auto p-5 space-y-4">
                  <div>
                    <label className={labelClass}>Nombre</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Nombre o familia"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>WhatsApp / Teléfono</label>
                    <div className="relative">
                      <Phone className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        placeholder="55 1234 5678"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Dirección</label>
                    <div className="relative">
                      <MapPin className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Calle, número, colonia"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>
                      Preferencias / Alergias
                    </label>
                    <div className="relative">
                      <AlertTriangle className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Ej. Sin nuez, sin picante"
                        value={dietaryNotes}
                        onChange={(e) => setDietaryNotes(e.target.value)}
                        className={`${inputClass} pl-10`}
                      />
                    </div>
                  </div>
                </div>

                {/* Pinned Footer */}
                <div className="px-5 py-4 border-t border-slate-100 bg-slate-50/80 flex items-center gap-2.5 shrink-0 pb-safe">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="cursor-pointer h-11 px-4 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-600 hover:bg-slate-100 active:scale-[0.97] transition-all"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="cursor-pointer flex-1 h-11 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all shadow-sm"
                  >
                    Guardar cambios
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="space-y-4">
      <div className="relative w-full">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar cliente..."
          className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all"
        />
      </div>

      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-3xl bg-white border border-slate-200/90 p-10 text-center space-y-2">
            <div className="h-11 w-11 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-slate-900">
              Sin clientes encontrados
            </p>
          </div>
        ) : (
          filtered.map((cli) => {
            const cliOrders = orders.filter(
              (o) => o.clientId === cli.id && o.status !== "cancelled"
            );
            const totalSpent = cliOrders.reduce(
              (sum, o) => sum + o.totalAmount,
              0
            );
            const hasRealDietary =
              cli.dietaryNotes &&
              !["ninguna", "ninguno", "no", "n/a", "-"].includes(
                cli.dietaryNotes.trim().toLowerCase()
              );

            return (
              <article
                key={cli.id}
                className="rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden"
              >
                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-slate-900 leading-snug truncate">
                        {cli.name}
                      </h3>
                      {cli.address && (
                        <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{cli.address}</span>
                        </p>
                      )}
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <p className="text-sm font-bold text-slate-900">
                        {formatMXN(totalSpent)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {cliOrders.length}{" "}
                        {cliOrders.length === 1 ? "pedido" : "pedidos"}
                      </p>
                    </div>
                  </div>

                  {hasRealDietary && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-medium max-w-full">
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                      <span className="truncate">{cli.dietaryNotes}</span>
                    </div>
                  )}
                </div>

                <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2">
                  {cli.phone ? (
                    <div className="flex items-center gap-2">
                      <a
                        href={buildWhatsAppUrl(cli.whatsapp || cli.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cursor-pointer h-9 px-3.5 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-all"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                      <a
                        href={`tel:${cli.phone.replace(/\s+/g, "")}`}
                        aria-label="Llamar"
                        className="cursor-pointer h-9 w-9 rounded-xl bg-white border border-slate-200 text-slate-600 active:scale-95 inline-flex items-center justify-center transition-all"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">Sin teléfono</span>
                  )}

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(cli)}
                      aria-label="Editar cliente"
                      className="cursor-pointer h-9 w-9 rounded-xl bg-white border border-slate-200 text-slate-500 active:scale-90 inline-flex items-center justify-center transition-all"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar a "${cli.name}"?`,
                          description:
                            "Se eliminará este cliente de tu directorio.",
                          confirmLabel: "Eliminar cliente",
                        });
                        if (ok) deleteClient(cli.id);
                      }}
                      aria-label="Eliminar cliente"
                      className="cursor-pointer h-9 w-9 rounded-xl bg-white border border-slate-200 text-slate-400 hover:text-rose-600 active:scale-90 inline-flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      <div className="hidden md:block bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-3 px-5 font-semibold">Cliente</th>
                <th className="py-3 px-3 font-semibold">Preferencias</th>
                <th className="py-3 px-3 font-semibold text-right">
                  Histórico
                </th>
                <th className="py-3 px-3 font-semibold">Contacto</th>
                <th className="py-3 px-5 font-semibold text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((cli) => {
                const cliOrders = orders.filter(
                  (o) => o.clientId === cli.id && o.status !== "cancelled"
                );
                const totalSpent = cliOrders.reduce(
                  (sum, o) => sum + o.totalAmount,
                  0
                );
                const hasRealDietary =
                  cli.dietaryNotes &&
                  !["ninguna", "ninguno", "no", "n/a", "-"].includes(
                    cli.dietaryNotes.trim().toLowerCase()
                  );

                return (
                  <tr
                    key={cli.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-4 px-5">
                      <p className="font-semibold text-slate-900">{cli.name}</p>
                      {cli.address && (
                        <p className="text-xs text-slate-400 truncate max-w-[210px] mt-0.5">
                          {cli.address}
                        </p>
                      )}
                    </td>
                    <td className="py-4 px-3 max-w-[220px]">
                      {hasRealDietary ? (
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-amber-800 text-xs font-medium">
                          {cli.dietaryNotes}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-4 px-3 text-right tabular-nums whitespace-nowrap">
                      <p className="font-semibold text-slate-900">
                        {formatMXN(totalSpent)}
                      </p>
                      <p className="text-xs text-slate-400">
                        {cliOrders.length} ped.
                      </p>
                    </td>
                    <td className="py-4 px-3 whitespace-nowrap">
                      {cli.phone ? (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppUrl(cli.whatsapp || cli.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cursor-pointer h-8 px-3 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-emerald-100 active:scale-95 transition-all"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            WA
                          </a>
                          <a
                            href={`tel:${cli.phone.replace(/\s+/g, "")}`}
                            className="cursor-pointer h-8 w-8 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 active:scale-95 inline-flex items-center justify-center transition-all"
                          >
                            <Phone className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(cli)}
                          aria-label="Editar cliente"
                          className="cursor-pointer h-8 w-8 rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 active:scale-90 inline-flex items-center justify-center transition-all"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: `¿Eliminar a "${cli.name}"?`,
                              description:
                                "Se eliminará este cliente de tu directorio.",
                              confirmLabel: "Eliminar cliente",
                            });
                            if (ok) deleteClient(cli.id);
                          }}
                          aria-label="Eliminar cliente"
                          className="cursor-pointer h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 inline-flex items-center justify-center transition-all"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-sm text-slate-400"
                  >
                    Sin clientes encontrados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editModalPortal}
    </div>
  );
}
