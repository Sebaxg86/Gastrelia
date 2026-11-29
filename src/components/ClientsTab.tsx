"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  MessageCircle,
  Phone,
  MapPin,
  AlertCircle,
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
    if (editing) {
      updateClient(editing.id, payload);
    } else {
      addClient(payload);
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.dietaryNotes.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q)
    );
  }, [clients, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#8A8077] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cliente, teléfono, alergias..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E7DDD0] text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] transition shrink-0"
        >
          <Plus className="h-4 w-4" />
          Nuevo cliente
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center text-sm text-[#6E655D]">
          No hay clientes registrados todavía.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((cli) => {
            const cliOrders = orders.filter(
              (o) => o.clientId === cli.id && o.status !== "cancelled"
            );
            const totalSpent = cliOrders.reduce(
              (sum, o) => sum + o.totalAmount,
              0
            );

            return (
              <div
                key={cli.id}
                className="rounded-3xl bg-white border border-[#E7DDD0] p-5 flex flex-col justify-between shadow-xs"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xl font-semibold text-[#231F1D]">
                        {cli.name}
                      </h3>
                      <p className="text-xs text-[#6E655D] mt-0.5">
                        {cliOrders.length}{" "}
                        {cliOrders.length === 1 ? "pedido" : "pedidos"} ·
                        Histórico {formatMXN(totalSpent)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(cli)}
                        className="h-9 w-9 rounded-xl hover:bg-[#FAF6F0] text-[#6E655D] flex items-center justify-center"
                        aria-label="Editar cliente"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (
                            window.confirm(
                              `¿Eliminar al cliente "${cli.name}"?`
                            )
                          ) {
                            deleteClient(cli.id);
                          }
                        }}
                        className="h-9 w-9 rounded-xl hover:bg-red-50 text-[#8A8077] hover:text-red-600 flex items-center justify-center"
                        aria-label="Eliminar cliente"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2 text-xs text-[#4A433D]">
                    {cli.address && (
                      <p className="flex items-start gap-2">
                        <MapPin className="h-4 w-4 text-[#B85D3B] shrink-0" />
                        <span>{cli.address}</span>
                      </p>
                    )}
                    {cli.dietaryNotes && (
                      <p className="flex items-start gap-2 text-amber-900 bg-amber-50 border border-amber-200/70 p-2.5 rounded-xl">
                        <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                        <span>
                          <strong>Preferencias:</strong> {cli.dietaryNotes}
                        </span>
                      </p>
                    )}
                    {cli.notes && (
                      <p className="p-2.5 rounded-xl bg-[#FAF6F0] text-[#6E655D]">
                        {cli.notes}
                      </p>
                    )}
                  </div>
                </div>

                {cli.phone && (
                  <div className="mt-4 pt-3 border-t border-[#E7DDD0] flex gap-2">
                    <a
                      href={buildWhatsAppUrl(
                        cli.whatsapp || cli.phone,
                        `Hola ${cli.name}, te escribo respecto a tu cena navideña.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 min-h-[42px] rounded-xl bg-[#1E3A2F] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2C5243] transition"
                    >
                      <MessageCircle className="h-4 w-4" />
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${cli.phone.replace(/\s+/g, "")}`}
                      className="min-h-[42px] px-4 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] text-[#231F1D] text-xs font-semibold flex items-center justify-center gap-1.5"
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
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                {editing ? "Editar cliente" : "Nuevo cliente"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4 pb-safe">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Nombre completo / Familia
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Teléfono / WhatsApp
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Dirección habitual
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Alergias o preferencias de cocina
                </label>
                <input
                  type="text"
                  placeholder="Ej. Sin pasas, poca sal, salsa aparte..."
                  value={dietaryNotes}
                  onChange={(e) => setDietaryNotes(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Notas generales
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                {editing ? "Guardar cambios" : "Guardar cliente"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
