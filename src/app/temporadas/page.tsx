"use client";

import React, { useState } from "react";
import {
  CalendarRange,
  Plus,
  CheckCircle2,
  RotateCcw,
  TrendingUp,
  BookOpen,
  X,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import type { SeasonStatus } from "@/types/gastrelia";

const STATUS_LABELS: Record<
  SeasonStatus,
  { label: string; badgeClass: string }
> = {
  active: {
    label: "Activa",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  planning: {
    label: "En planeación",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  closed: {
    label: "Cerrada",
    badgeClass: "bg-stone-100 text-stone-600 border-stone-200",
  },
};

export default function TemporadasPage() {
  const {
    seasons,
    activeSeason,
    setActiveSeasonId,
    addSeason,
    updateSeason,
    prices,
    notes,
    resetDemoData,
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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Temporadas Anuales
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Organiza cada edición navideña por separado para comparar precios,
            notas, pedidos y utilidades año contra año.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] transition shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Nueva temporada
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {seasons.map((season) => {
          const isCurrent = activeSeason?.id === season.id;
          const priceCount = prices.filter(
            (p) => p.seasonId === season.id
          ).length;
          const noteCount = notes.filter(
            (n) => n.seasonId === season.id
          ).length;
          const statusMeta = STATUS_LABELS[season.status];

          return (
            <div
              key={season.id}
              className={`rounded-3xl p-5 border flex flex-col justify-between transition ${
                isCurrent
                  ? "bg-[#1E3A2F] text-white border-[#1E3A2F] shadow-md"
                  : "bg-white text-[#231F1D] border-[#E7DDD0]"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarRange
                      className={`h-5 w-5 ${
                        isCurrent ? "text-[#D4A373]" : "text-[#B85D3B]"
                      }`}
                    />
                    <span
                      className={`text-xs font-semibold ${
                        isCurrent ? "text-[#C8D5CE]" : "text-[#6E655D]"
                      }`}
                    >
                      Año {season.year}
                    </span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                      isCurrent
                        ? "bg-white/15 text-[#F3E5D0] border-white/20"
                        : statusMeta.badgeClass
                    }`}
                  >
                    {statusMeta.label}
                  </span>
                </div>

                <h2 className="font-display text-2xl font-semibold mt-2">
                  {season.name}
                </h2>
                {season.notes && (
                  <p
                    className={`text-xs mt-2 leading-relaxed ${
                      isCurrent ? "text-[#DCE6E0]" : "text-[#6E655D]"
                    }`}
                  >
                    {season.notes}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-2.5 mt-4">
                  <div
                    className={`rounded-2xl p-3 ${
                      isCurrent ? "bg-white/10" : "bg-[#FAF6F0]"
                    }`}
                  >
                    <p
                      className={`text-[11px] flex items-center gap-1 ${
                        isCurrent ? "text-[#C8D5CE]" : "text-[#6E655D]"
                      }`}
                    >
                      <TrendingUp className="h-3.5 w-3.5" />
                      Precios
                    </p>
                    <p className="text-lg font-bold mt-0.5">{priceCount}</p>
                  </div>
                  <div
                    className={`rounded-2xl p-3 ${
                      isCurrent ? "bg-white/10" : "bg-[#FAF6F0]"
                    }`}
                  >
                    <p
                      className={`text-[11px] flex items-center gap-1 ${
                        isCurrent ? "text-[#C8D5CE]" : "text-[#6E655D]"
                      }`}
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Notas
                    </p>
                    <p className="text-lg font-bold mt-0.5">{noteCount}</p>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-current/10 flex items-center justify-between gap-2">
                {isCurrent ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D4A373]">
                    <CheckCircle2 className="h-4 w-4" />
                    Seleccionada actualmente
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveSeasonId(season.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[#FAF6F0] text-[#1E3A2F] border border-[#E7DDD0] text-xs font-semibold hover:bg-[#F4EDE3] transition"
                  >
                    Trabajar en esta
                  </button>
                )}

                <select
                  value={season.status}
                  onChange={(e) =>
                    updateSeason(season.id, {
                      status: e.target.value as SeasonStatus,
                    })
                  }
                  aria-label="Cambiar estado de temporada"
                  className={`text-xs rounded-lg px-2 py-1.5 border ${
                    isCurrent
                      ? "bg-[#274A3C] border-[#3B6454] text-white"
                      : "bg-white border-[#E7DDD0] text-[#231F1D]"
                  }`}
                >
                  <option value="planning" className="text-[#231F1D] bg-white">
                    Planeación
                  </option>
                  <option value="active" className="text-[#231F1D] bg-white">
                    Activa
                  </option>
                  <option value="closed" className="text-[#231F1D] bg-white">
                    Cerrada
                  </option>
                </select>
              </div>
            </div>
          );
        })}
      </div>

      {/* Demo Data Reset Utility */}
      <div className="rounded-3xl bg-white border border-[#E7DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-semibold text-sm text-[#231F1D]">
            Datos de ejemplo locales
          </h3>
          <p className="text-xs text-[#6E655D] mt-0.5">
            Mientras pruebas Gastrelia antes de conectar Supabase, puedes
            restaurar los datos de muestra en cualquier momento.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (
              window.confirm(
                "¿Restaurar los datos de ejemplo iniciales? Esto reemplazará los cambios locales."
              )
            ) {
              resetDemoData();
            }
          }}
          className="min-h-[42px] px-4 rounded-xl border border-[#E7DDD0] text-xs font-semibold text-[#6E655D] hover:bg-[#FAF6F0] flex items-center justify-center gap-2 transition shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restaurar ejemplo
        </button>
      </div>

      {/* Modal: New Season */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                Nueva temporada
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-5 space-y-4 pb-safe">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Nombre de la temporada
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Año Nuevo 2026 o Navidad 2027"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Año
                  </label>
                  <input
                    type="number"
                    required
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Estado
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as SeasonStatus)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                  >
                    <option value="planning">Planeación</option>
                    <option value="active">Activa</option>
                    <option value="closed">Cerrada</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Notas de la temporada
                </label>
                <textarea
                  rows={3}
                  value={seasonNotes}
                  onChange={(e) => setSeasonNotes(e.target.value)}
                  placeholder="Meta de cenas, fechas clave..."
                  className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3.5 text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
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
