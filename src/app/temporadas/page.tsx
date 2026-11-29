"use client";

import React, { useState } from "react";
import { Plus, Check, X } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import type { SeasonStatus } from "@/types/gastrelia";

export default function TemporadasPage() {
  const {
    seasons,
    activeSeason,
    setActiveSeasonId,
    addSeason,
    updateSeason,
    prices,
    orders,
  } = useGastrelia();

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [status, setStatus] = useState<SeasonStatus>("planning");
  const [seasonNotes, setSeasonNotes] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addSeason({
      name: name.trim(),
      year: parseInt(year, 10) || new Date().getFullYear(),
      status,
      notes: seasonNotes.trim(),
    });
    setName("");
    setSeasonNotes("");
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Temporadas
        </h1>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" />
          Nueva temporada
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Temporada</th>
                <th className="py-2.5 px-3 font-semibold text-right">Año</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Pedidos
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Precios
                </th>
                <th className="py-2.5 px-3 font-semibold">Estado</th>
                <th className="py-2.5 px-4 font-semibold text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {seasons.map((season) => {
                const isCurrent = activeSeason?.id === season.id;
                const orderCount = orders.filter(
                  (o) => o.seasonId === season.id && o.status !== "cancelled"
                ).length;
                const priceCount = prices.filter(
                  (p) => p.seasonId === season.id
                ).length;

                return (
                  <tr
                    key={season.id}
                    className={
                      isCurrent ? "bg-indigo-50/60" : "hover:bg-slate-50"
                    }
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900">
                      {season.name}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-600 tabular-nums">
                      {season.year}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-700 tabular-nums">
                      {orderCount}
                    </td>
                    <td className="py-3 px-3 text-right text-slate-700 tabular-nums">
                      {priceCount}
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={season.status}
                        onChange={(e) =>
                          updateSeason(season.id, {
                            status: e.target.value as SeasonStatus,
                          })
                        }
                        className="h-7 px-2 rounded-md border border-slate-200 bg-white text-xs text-slate-700"
                      >
                        <option value="planning">Planeación</option>
                        <option value="active">Activa</option>
                        <option value="closed">Cerrada</option>
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {isCurrent ? (
                        <span className="inline-flex items-center gap-1 text-indigo-600 font-semibold">
                          <Check className="h-3.5 w-3.5" />
                          Activa
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveSeasonId(season.id)}
                          className="h-7 px-2.5 rounded-md border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50"
                        >
                          Seleccionar
                        </button>
                      )}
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
                Nueva temporada
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-3.5 pb-safe">
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Año Nuevo 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Año
                  </label>
                  <input
                    type="number"
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                    Estado
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SeasonStatus)}
                    className="w-full h-10 rounded-lg border border-slate-200 px-2.5 text-sm"
                  >
                    <option value="planning">Planeación</option>
                    <option value="active">Activa</option>
                    <option value="closed">Cerrada</option>
                  </select>
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-slate-900 text-white font-medium text-sm hover:bg-slate-800"
              >
                Crear temporada
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
