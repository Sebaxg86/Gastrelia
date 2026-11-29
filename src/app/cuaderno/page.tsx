"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Plus,
  Pin,
  Trash2,
  Camera,
  Store,
  Package,
  X,
  Tag,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { formatShortDate } from "@/types/gastrelia";

export default function CuadernoPage() {
  const {
    notes,
    suppliers,
    ingredients,
    seasons,
    activeSeason,
    addNote,
    updateNote,
    deleteNote,
  } = useGastrelia();

  const [search, setSearch] = useState("");
  const [tagFilter, setTagFilter] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [ingredientId, setIngredientId] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );

  const allTags = useMemo(() => {
    const set = new Set<string>();
    notes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [notes]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        if (tagFilter !== "all" && !n.tags.includes(tagFilter)) return false;
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.includes(q))
        );
      })
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return Number(b.isPinned) - Number(a.isPinned);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, tagFilter, search]);

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addNote({
      title: title.trim(),
      content: content.trim(),
      tags: tagsInput
        .split(",")
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean),
      seasonId: activeSeason?.id,
      supplierId: supplierId || undefined,
      ingredientId: ingredientId || undefined,
      photoDataUrl,
      isPinned: false,
    });
    setTitle("");
    setContent("");
    setTagsInput("");
    setSupplierId("");
    setIngredientId("");
    setPhotoDataUrl(undefined);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#231F1D]">
            Cuaderno Digital
          </h1>
          <p className="text-sm text-[#6E655D] mt-1">
            Tu espacio libre para recordatorios, trucos de cocina, pendientes y
            fotos de tickets o apuntes escritos a mano.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#1E3A2F] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#2C5243] transition shrink-0 shadow-xs"
        >
          <Plus className="h-4 w-4" />
          Nueva nota
        </button>
      </div>

      {/* Search + Tag Chips */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="h-4 w-4 text-[#8A8077] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar en tus notas..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white border border-[#E7DDD0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A2F]"
          />
        </div>

        {allTags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setTagFilter("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                tagFilter === "all"
                  ? "bg-[#1E3A2F] text-white"
                  : "bg-white border border-[#E7DDD0] text-[#6E655D]"
              }`}
            >
              Todas ({notes.length})
            </button>
            {allTags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setTagFilter(tag)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition ${
                  tagFilter === tag
                    ? "bg-[#B85D3B] text-white"
                    : "bg-white border border-[#E7DDD0] text-[#6E655D]"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-3xl bg-white border border-[#E7DDD0] p-10 text-center">
          <p className="text-sm text-[#6E655D]">
            No hay notas que coincidan con tu búsqueda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredNotes.map((note) => {
            const sup = suppliers.find((s) => s.id === note.supplierId);
            const ing = ingredients.find((i) => i.id === note.ingredientId);
            const season = seasons.find((s) => s.id === note.seasonId);

            return (
              <article
                key={note.id}
                className={`rounded-3xl bg-white border p-5 flex flex-col justify-between shadow-xs transition ${
                  note.isPinned
                    ? "border-[#C6924A] ring-1 ring-[#C6924A]/30"
                    : "border-[#E7DDD0]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-lg font-semibold text-[#231F1D] leading-snug">
                      {note.title}
                    </h2>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          updateNote(note.id, { isPinned: !note.isPinned })
                        }
                        className="h-9 w-9 rounded-xl hover:bg-[#FAF6F0] flex items-center justify-center transition"
                        aria-label="Fijar nota"
                      >
                        <Pin
                          className={`h-4 w-4 ${
                            note.isPinned
                              ? "fill-[#B85D3B] text-[#B85D3B]"
                              : "text-[#A0968C]"
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteNote(note.id)}
                        className="h-9 w-9 rounded-xl hover:bg-red-50 text-[#A0968C] hover:text-red-600 flex items-center justify-center transition"
                        aria-label="Eliminar nota"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {note.photoDataUrl && (
                    <div className="mt-3 rounded-2xl overflow-hidden border border-[#E7DDD0] bg-[#FAF6F0]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={note.photoDataUrl}
                        alt={note.title}
                        className="w-full h-40 object-cover"
                      />
                    </div>
                  )}

                  {note.content && (
                    <p className="mt-3 text-sm text-[#4A433D] leading-relaxed whitespace-pre-line">
                      {note.content}
                    </p>
                  )}

                  {/* Linked entities */}
                  {(sup || ing) && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {sup && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#1E3A2F]/8 text-[#1E3A2F]">
                          <Store className="h-3 w-3" />
                          {sup.name}
                        </span>
                      )}
                      {ing && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-[#B85D3B]/10 text-[#B85D3B]">
                          <Package className="h-3 w-3" />
                          {ing.name}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#E7DDD0] flex items-center justify-between gap-2 text-[11px] text-[#8A8077]">
                  <div className="flex flex-wrap gap-1">
                    {note.tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FAF6F0] text-[#6E655D]"
                      >
                        <Tag className="h-2.5 w-2.5" />
                        {t}
                      </span>
                    ))}
                  </div>
                  <span className="shrink-0">
                    {season ? `${season.year} · ` : ""}
                    {formatShortDate(note.updatedAt)}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* New Note Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
              <h2 className="font-display text-lg font-semibold">
                Nueva nota de cuaderno
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-5 space-y-4 overflow-y-auto pb-safe"
            >
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Título
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Pendiente para compras del 20 dic..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Contenido
                </label>
                <textarea
                  rows={4}
                  placeholder="Anota cualquier idea, tip de receta o recordatorio..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Vincular proveedor
                  </label>
                  <select
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  >
                    <option value="">Ninguno</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                    Vincular insumo
                  </label>
                  <select
                    value={ingredientId}
                    onChange={(e) => setIngredientId(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
                  >
                    <option value="">Ninguno</option>
                    {ingredients.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                  Etiquetas (separadas por coma)
                </label>
                <input
                  type="text"
                  placeholder="compras, recetas, empaques"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1.5">
                  Adjuntar foto (ticket, apunte a mano, puesto)
                </label>
                <label className="flex items-center justify-center gap-2 min-h-[46px] rounded-xl border border-dashed border-[#C6924A] bg-white text-sm font-medium text-[#1E3A2F] cursor-pointer hover:bg-[#FAF6F0] transition">
                  <Camera className="h-4 w-4 text-[#B85D3B]" />
                  <span>
                    {photoDataUrl ? "Cambiar foto" : "Tomar o elegir foto"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                {photoDataUrl && (
                  <div className="mt-2 relative rounded-xl overflow-hidden border border-[#E7DDD0]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoDataUrl}
                      alt="Vista previa"
                      className="w-full h-32 object-cover"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition"
              >
                Guardar nota
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
