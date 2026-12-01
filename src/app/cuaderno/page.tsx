"use client";

import React, { useMemo, useState } from "react";
import { Search, Plus, Pin, Trash2, Camera, X } from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { formatShortDate } from "@/types/gastrelia";

export default function CuadernoPage() {
  const {
    notes,
    suppliers,
    ingredients,
    activeSeason,
    addNote,
    updateNote,
    deleteNote,
  } = useGastrelia();
  const confirm = useConfirm();

  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [ingredientId, setIngredientId] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    undefined
  );

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return notes
      .filter(
        (n) =>
          !q ||
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          n.tags.some((t) => t.includes(q))
      )
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned)
          return Number(b.isPinned) - Number(a.isPinned);
        return b.updatedAt.localeCompare(a.updatedAt);
      });
  }, [notes, search]);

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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
          Cuaderno
        </h1>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nota..."
              className="h-9 pl-8 pr-3 rounded-lg bg-white border border-slate-200 text-xs w-44 sm:w-56"
            />
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="h-9 px-3.5 rounded-lg bg-slate-900 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Nueva nota
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {filteredNotes.map((note) => {
          const sup = suppliers.find((s) => s.id === note.supplierId);
          const ing = ingredients.find((i) => i.id === note.ingredientId);
          return (
            <article
              key={note.id}
              className={`bg-white border rounded-xl p-4 flex flex-col justify-between transition ${
                note.isPinned
                  ? "border-indigo-300 ring-1 ring-indigo-500/15"
                  : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-semibold text-slate-900">
                    {note.title}
                  </h2>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateNote(note.id, { isPinned: !note.isPinned })
                      }
                      className="h-7 w-7 rounded hover:bg-slate-100 flex items-center justify-center"
                    >
                      <Pin
                        className={`h-3.5 w-3.5 ${
                          note.isPinned
                            ? "fill-indigo-600 text-indigo-600"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar nota "${note.title}"?`,
                          description: "Esta nota se borrará de tu cuaderno.",
                          confirmLabel: "Eliminar nota",
                        });
                        if (ok) deleteNote(note.id);
                      }}
                      className="cursor-pointer h-7 w-7 rounded hover:bg-rose-50 text-slate-300 hover:text-rose-600 flex items-center justify-center transition-all"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {note.photoDataUrl && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={note.photoDataUrl}
                    alt={note.title}
                    className="mt-2.5 w-full h-36 object-cover rounded-lg border border-slate-200"
                  />
                )}

                {note.content && (
                  <p className="mt-2 text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                    {note.content}
                  </p>
                )}
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex flex-wrap gap-1">
                  {sup && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                      {sup.name}
                    </span>
                  )}
                  {ing && (
                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                      {ing.name}
                    </span>
                  )}
                </div>
                <span className="shrink-0">
                  {formatShortDate(note.updatedAt)}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-white border border-slate-200 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200">
              <h2 className="text-sm font-semibold text-slate-900">
                Nueva nota
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="h-8 w-8 rounded-lg flex items-center justify-center text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-5 space-y-3.5 overflow-y-auto pb-safe"
            >
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Título
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase text-slate-500 mb-1">
                  Contenido
                </label>
                <textarea
                  rows={4}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 px-2.5 text-xs"
                >
                  <option value="">Sin proveedor</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={ingredientId}
                  onChange={(e) => setIngredientId(e.target.value)}
                  className="h-10 rounded-lg border border-slate-200 px-2.5 text-xs"
                >
                  <option value="">Sin insumo</option>
                  {ingredients.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="flex items-center justify-center gap-2 h-10 rounded-lg border border-dashed border-slate-300 text-xs font-medium text-slate-600 cursor-pointer hover:bg-slate-50">
                <Camera className="h-4 w-4" />
                {photoDataUrl ? "Cambiar foto" : "Adjuntar foto"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
              </label>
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
