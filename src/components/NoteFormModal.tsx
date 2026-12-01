"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  BookOpen,
  Pin,
  Tag,
  Camera,
  Trash2,
  Store,
  Package,
  CheckCircle2,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import type { NotebookEntry } from "@/types/gastrelia";

interface NoteFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: NotebookEntry | null;
  onSaved?: (note: NotebookEntry) => void;
}

export function NoteFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: NoteFormModalProps) {
  const {
    suppliers,
    ingredients,
    activeSeason,
    addNote,
    updateNote,
  } = useGastrelia();

  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [ingredientId, setIngredientId] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );
  const [isPinned, setIsPinned] = useState(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);

      if (editing) {
        setTitle(editing.title);
        setContent(editing.content);
        setTagsInput(editing.tags.join(", "));
        setSupplierId(editing.supplierId ?? "");
        setIngredientId(editing.ingredientId ?? "");
        setPhotoDataUrl(editing.photoDataUrl);
        setIsPinned(editing.isPinned);
      } else {
        setTitle("");
        setContent("");
        setTagsInput("");
        setSupplierId("");
        setIngredientId("");
        setPhotoDataUrl(undefined);
        setIsPinned(false);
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

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const cleanTags = Array.from(
      new Set(
        tagsInput
          .split(",")
          .map((t) => t.replace(/^#/, "").trim().toLowerCase())
          .filter(Boolean)
      )
    );

    const payload = {
      title: title.trim(),
      content: content.trim(),
      tags: cleanTags,
      seasonId: editing?.seasonId ?? activeSeason?.id,
      supplierId: supplierId || undefined,
      ingredientId: ingredientId || undefined,
      photoDataUrl,
      isPinned,
    };

    if (editing) {
      updateNote(editing.id, payload);
      setSavedToast("Nota actualizada");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 600);
    } else {
      const created = addNote(payload);
      setSavedToast("Nota guardada");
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
        {/* Top Accent Strip */}
        <div
          className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${
            isPinned ? "bg-indigo-600" : "bg-slate-800"
          }`}
        />
        <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>

        {/* Pinned Header */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <BookOpen className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 truncate">
                {editing ? "Editar nota" : "Nueva nota"}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Apuntes, recordatorios, ideas o fotos de cocina
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsPinned((prev) => !prev)}
              aria-label={isPinned ? "Desfijar nota" : "Fijar nota"}
              className={`cursor-pointer h-9 w-9 rounded-xl border flex items-center justify-center active:scale-90 transition-all ${
                isPinned
                  ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                  : "bg-white border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-200"
              }`}
            >
              <Pin className={`h-4 w-4 ${isPinned ? "fill-indigo-600" : ""}`} />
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
              {/* Card 1: Título y Contenido */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3.5">
                <div>
                  <label className={labelClass}>Título</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    placeholder="Ej. Confirmar lomos con Don Ernesto"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className={labelClass}>Contenido</label>
                  <textarea
                    rows={5}
                    placeholder="Escribe libremente como en tu libreta..."
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/80 p-3 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150 resize-y"
                  />
                </div>

                <div>
                  <label className={labelClass}>Etiquetas (opcional)</label>
                  <div className="relative">
                    <Tag className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="compras, recetas, urgente"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      className={`${inputClass} pl-9`}
                    />
                  </div>
                </div>
              </div>

              {/* Card 2: Vínculos opcionales */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Vincular (opcional)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <Store className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={supplierId}
                      onChange={(e) => setSupplierId(e.target.value)}
                      className={`${inputClass} pl-9 cursor-pointer`}
                    >
                      <option value="">Sin proveedor</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="relative">
                    <Package className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <select
                      value={ingredientId}
                      onChange={(e) => setIngredientId(e.target.value)}
                      className={`${inputClass} pl-9 cursor-pointer`}
                    >
                      <option value="">Sin insumo</option>
                      {ingredients.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Card 3: Foto adjunta */}
              <div className="rounded-2xl border border-slate-200/90 bg-white p-4 space-y-3">
                {photoDataUrl && (
                  <div className="relative rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Vista previa"
                      className="w-full max-h-48 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(undefined)}
                      aria-label="Quitar foto"
                      className="cursor-pointer absolute top-2 right-2 h-8 w-8 rounded-full bg-slate-900/75 text-white hover:bg-rose-600 flex items-center justify-center backdrop-blur-xs active:scale-90 transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <label className="flex items-center justify-center gap-2 h-11 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-xs sm:text-sm font-semibold text-slate-600 cursor-pointer hover:bg-indigo-50/40 hover:border-indigo-300 hover:text-indigo-700 transition-all">
                  <Camera className="h-4 w-4" />
                  {photoDataUrl ? "Cambiar foto" : "Adjuntar foto (opcional)"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Pinned Footer */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Cuaderno digital
                </p>
                <p className="text-sm font-bold text-slate-900 truncate">
                  {activeSeason?.name ?? "General"}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] transition-all shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Guardar nota"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
