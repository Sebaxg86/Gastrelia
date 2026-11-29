"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  MessageCircle,
  Phone,
  Edit3,
  Trash2,
  X,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { buildWhatsAppUrl, formatMXN, type Client } from "@/types/gastrelia";

export function ClientsTab() {
  const { clients, orders, addClient, updateClient, deleteClient } =
    useGastrelia();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Client | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [dietaryNotes, setDietaryNotes] = useState("");
  const [notes, setNotes] = useState("");

  const openCreate = () => {
    setEditing(null);
    setName("");
    setPhone("");
    setAddress("");
    setDietaryNotes("");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditing(c);
    setName(c.name);
    setPhone(c.phone);
    setAddress(c.address);
    setDietaryNotes(c.dietaryNotes);
    setNotes(c.notes);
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
    setModalOpen(false);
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

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente..."
            className="w-full h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-800 shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          Nuevo cliente
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Cliente</th>
                <th className="py-2.5 px-3 font-semibold">Preferencias / Notas</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Histórico
                </th>
                <th className="py-2.5 px-3 font-semibold">Contacto</th>
                <th className="py-2.5 px-4 font-semibold text-right"></th>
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
                return (
                  <tr key={cli.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{cli.name}</p>
                      <p className="text-[11px] text-slate-400 truncate max-w-[200px]">
                        {cli.address || "—"}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-slate-600 max-w-[240px]">
                      {cli.dietaryNotes ? (
                        <span className="inline-block px-2 py-0.5 rounded bg-amber-50 text-amber-800 text-[11px]">
                          {cli.dietaryNotes}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      <p className="font-semibold text-slate-900">
                        {formatMXN(totalSpent)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {cliOrders.length} ped.
                      </p>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {cli.phone ? (
                        <div className="flex items-center gap-1.5">
                          <a
                            href={buildWhatsAppUrl(cli.whatsapp || cli.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="h-7 px-2.5 rounded-md bg-emerald-50 text-emerald-700 font-medium inline-flex items-center gap-1 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3 w-3" />
                            WA
                          </a>
                          <a
                            href={`tel:${cli.phone.replace(/\s+/g, "")}`}
                            className="h-7 px-2 rounded-md border border-slate-200 text-slate-600 inline-flex items-center"
                          >
                            <Phone className="h-3 w-3" />
                          </a>
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(cli)}
                        className="h-7 w-7 rounded text-slate-400 hover:text-slate-900 inline-flex items-center justify-center mr-1"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`¿Eliminar a "${cli.name}"?`)) {
                            deleteClient(cli.id);
                          }
                        }}
                        className="h-7 w-7 rounded text-slate-400 hover:text-rose-600 inline-flex items-center justify-center"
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
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                {editing ? "Editar cliente" : "Nuevo cliente"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-3.5 pb-safe">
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
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  WhatsApp / Teléfono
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
                  Dirección
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Preferencias / Alergias
                </label>
                <input
                  type="text"
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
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
