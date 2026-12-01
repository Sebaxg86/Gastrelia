"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  CalendarRange,
  FileText,
  CheckCircle2,
  Sparkles,
  Check,
  Archive,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import type { Season, SeasonStatus } from "@/types/gastrelia";

export const SEASON_STATUS_STYLE: Record<
  SeasonStatus,
  {
    label: string;
    bar: string;
    badge: string;
    dot: string;
  }
> = {
  active: {
    label: "Activa",
    bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
  },
  planning: {
    label: "Planeación",
    bar: "bg-indigo-500",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    dot: "bg-indigo-500",
  },
  closed: {
    label: "Cerrada",
    bar: "bg-slate-400",
    badge: "bg-slate-100 text-slate-600 border-slate-200/90",
    dot: "bg-slate-500",
  },
};

interface SeasonFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Season | null;
  onSaved?: (season: Season) => void;
}

export function SeasonFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: SeasonFormModalProps) {
  const { seasons, addSeason, updateSeason } = useGastrelia();

  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [name, setName] = useState("");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [status, setStatus] = useState<SeasonStatus>("planning");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setName(editing.name);
        setYear(String(editing.year));
        setStatus(editing.status);
        setNotes(editing.notes ?? "");
      } else {
        setName("");
        setYear(String(new Date().getFullYear()));
        setStatus("planning");
        setNotes("");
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
  const statusStyle = SEASON_STATUS_STYLE[status];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const payload = {
      name: name.trim(),
      year: parseInt(year, 10) || new Date().getFullYear(),
      status,
      notes: notes.trim(),
    };

    if (editing) {
      updateSeason(editing.id, payload);
      setSavedToast("Temporada actualizada");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 600);
    } else {
      const created = addSeason(payload);
      setSavedToast("Temporada creada");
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
        className={`w-full sm:max-w-lg max-h-[88dvh] sm:max-h-[85dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${statusStyle.bar}`}
        />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 transition-colors duration-300 ${statusStyle.badge}`}
            >
              <CalendarRange className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {editing ? "Editar temporada" : "Nueva temporada"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Separa pedidos, precios y finanzas por campaña
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 transition-all duration-150"
          >
            <X className="h-4 w-4" />
          </button>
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
              {/* Identidad */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-8">
                    <label className={labelClass}>Nombre de temporada</label>
                    <input
                      type="text"
                      required
                      autoFocus
                      placeholder="Ej. Navidad 2026 / Año Nuevo 2026"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className={labelClass}>Año</label>
                    <input
                      type="number"
                      required
                      min="2020"
                      max="2100"
                      value={year}
                      onChange={(e) => setYear(e.target.value)}
                      className={`${inputClass} font-bold tabular-nums`}
                    />
                  </div>
                </div>

                {/* Estado visual en 3 botones */}
                <div>
                  <label className={labelClass}>Estado</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        {
                          value: "planning",
                          label: "Planeación",
                          icon: Sparkles,
                        },
                        { value: "active", label: "Activa", icon: Check },
                        { value: "closed", label: "Cerrada", icon: Archive },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.icon;
                      const active = status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setStatus(opt.value)}
                          className={`cursor-pointer h-10 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all ${
                            active
                              ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Notas de campaña */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4">
                <label className={`${labelClass} inline-flex items-center gap-1`}>
                  <FileText className="h-3 w-3 text-slate-400" />
                  Notas / metas (opcional)
                </label>
                <textarea
                  rows={3}
                  placeholder="Ej. Meta de 40 cenas, cerrar pedidos el 20 de diciembre..."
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
                  Historial
                </p>
                <p className="text-sm font-bold text-slate-900 tabular-nums">
                  {seasons.length}{" "}
                  {seasons.length === 1 ? "temporada" : "temporadas"}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] transition-all shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear temporada"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
