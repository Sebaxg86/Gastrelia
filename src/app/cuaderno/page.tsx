"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Pin,
  Trash2,
  X,
  BookOpen,
  Edit3,
  Store,
  Package,
  Tag,
  ChevronRight,
  Calendar,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { useFloatingFilter } from "@/lib/floating-filter";
import { NoteFormModal } from "@/components/NoteFormModal";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import { formatShortDate, type NotebookEntry } from "@/types/gastrelia";

export default function CuadernoPage() {
  const { notes, suppliers, ingredients, updateNote, deleteNote } =
    useGastrelia();
  const confirm = useConfirm();
  const { setFilterConfig, setHideDock } = useFloatingFilter();

  const [search, setSearch] = useState("");
  const [filterMode, setFilterMode] = useState<string>("all");

  // Blurred detail / reader modal state
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedNote, setRenderedNote] = useState<NotebookEntry | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevIdRef = useRef<string | null>(null);

  // Blurred edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<NotebookEntry | null>(null);

  const liveSelected = useMemo(
    () => (selectedId ? notes.find((n) => n.id === selectedId) ?? null : null),
    [notes, selectedId]
  );

  // Collect top tags for the floating filter menu
  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of notes) {
      for (const t of n.tags) {
        const clean = t.trim().toLowerCase();
        if (clean) counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))
      .slice(0, 6)
      .map(([tag]) => tag);
  }, [notes]);

  // Synchronize floating dock visibility with modals
  useEffect(() => {
    setHideDock(renderedNote !== null || editOpen);
    return () => setHideDock(false);
  }, [renderedNote, editOpen, setHideDock]);

  // Contextual white Filter FAB next to (+)
  useEffect(() => {
    setFilterConfig({
      title: "Filtrar cuaderno",
      value: filterMode,
      onChange: (val) => setFilterMode(val),
      options: [
        {
          value: "all",
          label: "Todas las notas",
          dotClass: "bg-slate-400",
        },
        {
          value: "pinned",
          label: "Solo fijadas",
          dotClass: "bg-indigo-500",
        },
        {
          value: "with_photo",
          label: "Con foto",
          dotClass: "bg-emerald-500",
        },
        ...topTags.map((t) => ({
          value: `tag:${t}`,
          label: `#${t}`,
          dotClass: "bg-violet-500",
        })),
      ],
    });
    return () => setFilterConfig(null);
  }, [filterMode, topTags, setFilterConfig]);

  // Smooth enter/exit lifecycle for Detail Modal
  useEffect(() => {
    if (liveSelected) {
      prevIdRef.current = liveSelected.id;
      setRenderedNote(liveSelected);
      setDetailClosing(false);
    } else if (prevIdRef.current) {
      prevIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveSelected]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedNote(null);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  useEffect(() => {
    if (!renderedNote) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedNote]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter((n) => {
        if (filterMode === "pinned" && !n.isPinned) return false;
        if (filterMode === "with_photo" && !n.photoDataUrl) return false;
        if (filterMode.startsWith("tag:")) {
          const targetTag = filterMode.slice(4);
          if (!n.tags.some((t) => t.toLowerCase() === targetTag)) return false;
        }
        if (!q) return true;
        const sup = suppliers.find((s) => s.id === n.supplierId);
        const ing = ingredients.find((i) => i.id === n.ingredientId);
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.toLowerCase().includes(q)) ||
          (sup?.name.toLowerCase().includes(q) ?? false) ||
          (ing?.name.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned)
          return Number(b.isPinned) - Number(a.isPinned);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, suppliers, ingredients, filterMode, search]);

  const activeFilterMeta = useMemo(() => {
    if (filterMode === "all") return null;
    if (filterMode === "pinned") {
      return { label: "Solo fijadas", dot: "bg-indigo-500" };
    }
    if (filterMode === "with_photo") {
      return { label: "Con foto", dot: "bg-emerald-500" };
    }
    if (filterMode.startsWith("tag:")) {
      return { label: `#${filterMode.slice(4)}`, dot: "bg-violet-500" };
    }
    return null;
  }, [filterMode]);

  const detailPortal =
    renderedNote && typeof document !== "undefined"
      ? (() => {
          const sup = suppliers.find((s) => s.id === renderedNote.supplierId);
          const ing = ingredients.find(
            (i) => i.id === renderedNote.ingredientId
          );

          return createPortal(
            <div
              onClick={() => setSelectedId(null)}
              className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/40 ${
                detailClosing
                  ? "modal-backdrop-out pointer-events-none"
                  : "modal-backdrop-in pointer-events-auto"
              }`}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className={`w-full sm:max-w-xl max-h-[88dvh] sm:max-h-[85dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
                  detailClosing ? "modal-card-out" : "modal-card-in"
                }`}
              >
                <div
                  className={`h-1.5 w-full shrink-0 transition-colors duration-300 ${
                    renderedNote.isPinned ? "bg-indigo-600" : "bg-slate-800"
                  }`}
                />
                <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
                  <div className="h-1 w-10 rounded-full bg-slate-300/80" />
                </div>

                {/* Pinned Header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${
                        renderedNote.isPinned
                          ? "bg-indigo-50 border-indigo-100 text-indigo-600"
                          : "bg-slate-100 border-slate-200 text-slate-600"
                      }`}
                    >
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                        {renderedNote.title}
                      </h2>
                      <p className="text-xs text-slate-400 inline-flex items-center gap-1.5 mt-0.5">
                        <Calendar className="h-3 w-3" />
                        Actualizada {formatShortDate(renderedNote.updatedAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateNote(renderedNote.id, {
                          isPinned: !renderedNote.isPinned,
                        })
                      }
                      aria-label={
                        renderedNote.isPinned ? "Desfijar nota" : "Fijar nota"
                      }
                      className={`cursor-pointer h-9 w-9 rounded-xl border flex items-center justify-center active:scale-90 transition-all ${
                        renderedNote.isPinned
                          ? "bg-indigo-50 border-indigo-200 text-indigo-600"
                          : "bg-white border-slate-200 text-slate-400 hover:text-indigo-600 hover:border-indigo-200"
                      }`}
                    >
                      <Pin
                        className={`h-4 w-4 ${
                          renderedNote.isPinned ? "fill-indigo-600" : ""
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar "${renderedNote.title}"?`,
                          description: "Esta nota se borrará de tu cuaderno.",
                          confirmLabel: "Eliminar nota",
                        });
                        if (ok) {
                          deleteNote(renderedNote.id);
                          setSelectedId(null);
                        }
                      }}
                      aria-label="Eliminar nota"
                      className="cursor-pointer h-9 w-9 rounded-xl border border-slate-200 bg-white text-slate-400 hover:text-rose-600 hover:bg-rose-50 hover:border-rose-200 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedId(null)}
                      aria-label="Cerrar"
                      className="cursor-pointer h-9 w-9 rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 active:scale-90 flex items-center justify-center transition-all"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Scrollable Body */}
                <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-4">
                  {renderedNote.photoDataUrl && (
                    <div className="rounded-2xl overflow-hidden border border-slate-200/90 bg-slate-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={renderedNote.photoDataUrl}
                        alt={renderedNote.title}
                        className="w-full max-h-72 object-cover"
                      />
                    </div>
                  )}

                  {renderedNote.content ? (
                    <div className="rounded-2xl bg-slate-50/75 border border-slate-200/75 p-4">
                      <p className="text-sm sm:text-[15px] text-slate-800 leading-relaxed whitespace-pre-line">
                        {renderedNote.content}
                      </p>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-400 italic">
                      Sin contenido adicional.
                    </p>
                  )}

                  {/* Linked Items & Tags */}
                  {(sup || ing || renderedNote.tags.length > 0) && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {sup && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
                          <Store className="h-3.5 w-3.5 text-slate-500" />
                          {sup.name}
                        </span>
                      )}
                      {ing && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-700 text-xs font-semibold">
                          <Package className="h-3.5 w-3.5 text-indigo-600" />
                          {ing.name}
                        </span>
                      )}
                      {renderedNote.tags.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-violet-50 border border-violet-100 text-violet-700 text-xs font-semibold"
                        >
                          <Tag className="h-3 w-3" />
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pinned Footer (Single Edit CTA) */}
                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                  <span className="text-xs font-medium text-slate-500">
                    {renderedNote.isPinned ? "Nota fijada arriba" : "Nota del cuaderno"}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const target = renderedNote;
                      setSelectedId(null);
                      setTimeout(() => {
                        setEditingNote(target);
                        setEditOpen(true);
                      }, 220);
                    }}
                    className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
                  >
                    <Edit3 className="h-4 w-4" />
                    Editar nota
                  </button>
                </div>
              </div>
            </div>,
            document.body
          );
        })()
      : null;

  return (
    <div className="space-y-4">
      <StickyPageHeader>
        {/* Clean Header (No top + button) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Cuaderno
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums">
              {filteredNotes.length}
            </span>
            {activeFilterMeta && (
              <button
                type="button"
                onClick={() => setFilterMode("all")}
                className="cursor-pointer inline-flex items-center gap-1.5 h-7 pl-2.5 pr-2 rounded-full bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 active:scale-95 transition-all"
              >
                <span
                  className={`h-2 w-2 rounded-full ${activeFilterMeta.dot}`}
                />
                {activeFilterMeta.label}
                <X className="h-3.5 w-3.5 text-slate-400" />
              </button>
            )}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nota o etiqueta..."
              className="w-full h-10 pl-10 pr-9 rounded-xl bg-white border border-slate-200/90 text-sm text-slate-900 placeholder:text-slate-400 shadow-2xs hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Limpiar búsqueda"
                className="cursor-pointer h-6 w-6 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </StickyPageHeader>

      {/* Balanced Notebook Cards Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <BookOpen className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            {notes.length === 0
              ? "Tu cuaderno está en blanco"
              : "Sin notas con este filtro"}
          </p>
          <p className="text-sm text-slate-400">
            {notes.length === 0
              ? "Usa el botón + abajo para guardar tu primera nota o foto."
              : "Prueba con otra búsqueda o quita el filtro activo."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredNotes.map((note) => {
            const sup = suppliers.find((s) => s.id === note.supplierId);
            const ing = ingredients.find((i) => i.id === note.ingredientId);
            const visibleTags = note.tags.slice(0, 3);
            const extraTags = Math.max(0, note.tags.length - visibleTags.length);

            return (
              <article
                key={note.id}
                onClick={() => setSelectedId(note.id)}
                className={`cursor-pointer group rounded-2xl bg-white border shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                  note.isPinned
                    ? "border-indigo-200/90 hover:border-indigo-300"
                    : "border-slate-200/85 hover:border-slate-300"
                }`}
              >
                <div>
                  {/* Subtle Top Accent Bar */}
                  <div
                    className={`h-1 w-full transition-colors ${
                      note.isPinned ? "bg-indigo-600" : "bg-slate-200/70"
                    }`}
                  />

                  <div className="p-5 space-y-3">
                    {/* Title + Pin Action */}
                    <div className="flex items-start justify-between gap-2.5">
                      <h2 className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
                        {note.title}
                      </h2>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateNote(note.id, { isPinned: !note.isPinned });
                        }}
                        aria-label={
                          note.isPinned ? "Desfijar nota" : "Fijar nota"
                        }
                        className={`cursor-pointer h-8 w-8 rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all ${
                          note.isPinned
                            ? "bg-indigo-50 text-indigo-600"
                            : "text-slate-300 hover:bg-slate-100 hover:text-indigo-500"
                        }`}
                      >
                        <Pin
                          className={`h-4 w-4 ${
                            note.isPinned ? "fill-indigo-600" : ""
                          }`}
                        />
                      </button>
                    </div>

                    {/* Photo Preview */}
                    {note.photoDataUrl && (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={note.photoDataUrl}
                        alt={note.title}
                        className="w-full h-40 object-cover rounded-xl border border-slate-200/80"
                      />
                    )}

                    {/* Legible Clamped Body */}
                    {note.content && (
                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line line-clamp-4">
                        {note.content}
                      </p>
                    )}

                    {/* Context Chips (Supplier, Ingredient, Tags) */}
                    {(sup || ing || visibleTags.length > 0) && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {sup && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium max-w-full">
                            <Store className="h-3 w-3 text-slate-400 shrink-0" />
                            <span className="truncate max-w-[150px]">
                              {sup.name}
                            </span>
                          </span>
                        )}
                        {ing && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-medium max-w-full">
                            <Package className="h-3 w-3 text-indigo-500 shrink-0" />
                            <span className="truncate max-w-[150px]">
                              {ing.name}
                            </span>
                          </span>
                        )}
                        {visibleTags.map((t) => (
                          <span
                            key={t}
                            className="inline-flex items-center px-2 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-slate-600 text-[11px] font-semibold"
                          >
                            #{t}
                          </span>
                        ))}
                        {extraTags > 0 && (
                          <span className="inline-flex items-center px-2 py-1 rounded-lg bg-slate-50 text-slate-400 text-[11px] font-semibold">
                            +{extraTags}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Balanced Footer Strip */}
                <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2.5">
                  <span className="text-xs font-medium text-slate-400 tabular-nums">
                    {formatShortDate(note.updatedAt)}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-400 group-hover:text-indigo-600 transition-colors">
                    Abrir
                    <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detailPortal}

      <NoteFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        editing={editingNote}
        onSaved={(saved) => setSelectedId(saved.id)}
      />
    </div>
  );
}
