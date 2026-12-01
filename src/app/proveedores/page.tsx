"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Phone,
  MessageCircle,
  Star,
  Trash2,
  X,
  Edit3,
  Store,
  MapPin,
  Clock,
  User,
  CreditCard,
  FileText,
  Package,
  ChevronRight,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import { useConfirm } from "@/lib/confirm-dialog";
import { useFloatingFilter } from "@/lib/floating-filter";
import {
  SUPPLIER_CAT_STYLE,
  SupplierFormModal,
} from "@/components/SupplierFormModal";
import { StickyPageHeader } from "@/components/StickyPageHeader";
import {
  SUPPLIER_CATEGORIES,
  buildWhatsAppUrl,
  formatMXN,
  getSupplierCategoryLabel,
  type Supplier,
} from "@/types/gastrelia";

export default function ProveedoresPage() {
  const {
    suppliers,
    ingredients,
    prices,
    updateSupplier,
    deleteSupplier,
  } = useGastrelia();
  const confirm = useConfirm();
  const { setFilterConfig, setHideDock } = useFloatingFilter();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<string>("all");

  // Blurred detail modal state with smooth exit animation
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [renderedSup, setRenderedSup] = useState<Supplier | null>(null);
  const [detailClosing, setDetailClosing] = useState(false);
  const prevIdRef = useRef<string | null>(null);

  // Edit modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);

  const liveSelected = useMemo(
    () =>
      selectedId ? suppliers.find((s) => s.id === selectedId) ?? null : null,
    [suppliers, selectedId]
  );

  // Synchronize floating dock visibility with open modals
  useEffect(() => {
    setHideDock(renderedSup !== null || editOpen);
    return () => setHideDock(false);
  }, [renderedSup, editOpen, setHideDock]);

  // Contextual white Filter FAB next to (+)
  useEffect(() => {
    setFilterConfig({
      title: "Filtrar proveedores",
      value: catFilter,
      onChange: (val) => setCatFilter(val),
      options: [
        {
          value: "all",
          label: "Todos los proveedores",
          dotClass: "bg-slate-400",
        },
        {
          value: "favorites",
          label: "Solo favoritos",
          dotClass: "bg-amber-400",
        },
        ...SUPPLIER_CATEGORIES.map((c) => ({
          value: c.value,
          label: c.label,
          dotClass: SUPPLIER_CAT_STYLE[c.value]?.dot ?? "bg-slate-400",
        })),
      ],
    });
    return () => setFilterConfig(null);
  }, [catFilter, setFilterConfig]);

  // Smooth enter/exit lifecycle for Detail Modal
  useEffect(() => {
    if (liveSelected) {
      prevIdRef.current = liveSelected.id;
      setRenderedSup(liveSelected);
      setDetailClosing(false);
    } else if (prevIdRef.current) {
      prevIdRef.current = null;
      setDetailClosing(true);
    }
  }, [liveSelected]);

  useEffect(() => {
    if (!detailClosing) return;
    const t = setTimeout(() => {
      setRenderedSup(null);
      setDetailClosing(false);
    }, 240);
    return () => clearTimeout(t);
  }, [detailClosing]);

  useEffect(() => {
    if (!renderedSup) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [renderedSup]);

  // Precompute linked ingredients & latest price per supplier
  const supplierStatsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        preferredCount: number;
        items: {
          ingredientId: string;
          name: string;
          baseUnit: string;
          isPreferred: boolean;
          latestPrice?: number;
        }[];
      }
    >();

    for (const sup of suppliers) {
      const latestByIng = new Map<string, { unitPrice: number; date: string }>();
      for (const p of prices) {
        if (p.supplierId !== sup.id) continue;
        const prev = latestByIng.get(p.ingredientId);
        if (!prev || p.recordedAt >= prev.date) {
          latestByIng.set(p.ingredientId, {
            unitPrice: p.unitPrice,
            date: p.recordedAt,
          });
        }
      }

      const items: {
        ingredientId: string;
        name: string;
        baseUnit: string;
        isPreferred: boolean;
        latestPrice?: number;
      }[] = [];

      let preferredCount = 0;
      for (const ing of ingredients) {
        const isPref = ing.preferredSupplierId === sup.id;
        const quoted = latestByIng.get(ing.id);
        if (isPref) preferredCount++;
        if (isPref || quoted) {
          items.push({
            ingredientId: ing.id,
            name: ing.name,
            baseUnit: ing.baseUnit,
            isPreferred: isPref,
            latestPrice: quoted?.unitPrice,
          });
        }
      }

      items.sort((a, b) => {
        if (a.isPreferred !== b.isPreferred) return a.isPreferred ? -1 : 1;
        return a.name.localeCompare(b.name, "es");
      });

      map.set(sup.id, { preferredCount, items });
    }
    return map;
  }, [suppliers, ingredients, prices]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return suppliers
      .filter((s) => {
        if (catFilter === "favorites" && !s.isFavorite) return false;
        if (
          catFilter !== "all" &&
          catFilter !== "favorites" &&
          s.category !== catFilter
        ) {
          return false;
        }
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.location.toLowerCase().includes(q) ||
          s.contactName.toLowerCase().includes(q) ||
          s.notes.toLowerCase().includes(q) ||
          getSupplierCategoryLabel(s.category).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isFavorite !== b.isFavorite) return a.isFavorite ? -1 : 1;
        return a.name.localeCompare(b.name, "es");
      });
  }, [suppliers, catFilter, search]);

  const activeFilterMeta = useMemo(() => {
    if (catFilter === "all") return null;
    if (catFilter === "favorites") {
      return { label: "Favoritos", dot: "bg-amber-400" };
    }
    const found = SUPPLIER_CATEGORIES.find((c) => c.value === catFilter);
    return found
      ? {
          label: found.label,
          dot: SUPPLIER_CAT_STYLE[found.value]?.dot ?? "bg-slate-400",
        }
      : null;
  }, [catFilter]);

  const detailStats = renderedSup
    ? supplierStatsMap.get(renderedSup.id) ?? { preferredCount: 0, items: [] }
    : null;

  const detailPortal =
    renderedSup && detailStats && typeof document !== "undefined"
      ? (() => {
          const style =
            SUPPLIER_CAT_STYLE[renderedSup.category] ??
            SUPPLIER_CAT_STYLE.otros;
          const infoRows = [
            renderedSup.contactName
              ? {
                  icon: User,
                  label: "Contacto",
                  value: renderedSup.contactName,
                }
              : null,
            renderedSup.location
              ? {
                  icon: MapPin,
                  label: "Ubicación",
                  value: renderedSup.location,
                }
              : null,
            renderedSup.hours
              ? {
                  icon: Clock,
                  label: "Horarios",
                  value: renderedSup.hours,
                }
              : null,
            renderedSup.paymentMethods
              ? {
                  icon: CreditCard,
                  label: "Métodos de pago",
                  value: renderedSup.paymentMethods,
                }
              : null,
            renderedSup.notes
              ? {
                  icon: FileText,
                  label: "Notas",
                  value: renderedSup.notes,
                }
              : null,
          ].filter(Boolean) as {
            icon: React.ComponentType<{ className?: string }>;
            label: string;
            value: string;
          }[];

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
                {/* Top Category Color Strip */}
                <div className={`h-1.5 w-full shrink-0 ${style.bar}`} />
                <div className="sm:hidden flex justify-center pt-2 pb-0 shrink-0 bg-white">
                  <div className="h-1 w-10 rounded-full bg-slate-300/80" />
                </div>

                {/* Pinned Header */}
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${style.badge}`}
                    >
                      <Store className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                        {renderedSup.name}
                      </h2>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {getSupplierCategoryLabel(renderedSup.category)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateSupplier(renderedSup.id, {
                          isFavorite: !renderedSup.isFavorite,
                        })
                      }
                      aria-label={
                        renderedSup.isFavorite
                          ? "Quitar favorito"
                          : "Marcar favorito"
                      }
                      className={`cursor-pointer h-9 w-9 rounded-xl border flex items-center justify-center active:scale-90 transition-all ${
                        renderedSup.isFavorite
                          ? "bg-amber-50 border-amber-200 text-amber-500"
                          : "bg-white border-slate-200 text-slate-400 hover:text-amber-500 hover:border-amber-200"
                      }`}
                    >
                      <Star
                        className={`h-4 w-4 ${
                          renderedSup.isFavorite ? "fill-amber-400" : ""
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: `¿Eliminar "${renderedSup.name}"?`,
                          description:
                            "Se eliminará este proveedor de tu directorio.",
                          confirmLabel: "Eliminar proveedor",
                        });
                        if (ok) {
                          deleteSupplier(renderedSup.id);
                          setSelectedId(null);
                        }
                      }}
                      aria-label="Eliminar proveedor"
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
                <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-4">
                  {/* Direct Contact Actions */}
                  {renderedSup.phone && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={buildWhatsAppUrl(
                          renderedSup.whatsapp || renderedSup.phone
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-11 px-4 rounded-xl bg-emerald-600 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-emerald-700 active:scale-[0.98] shadow-xs transition-all"
                      >
                        <MessageCircle className="h-4 w-4" />
                        WhatsApp
                      </a>
                      <a
                        href={`tel:${renderedSup.phone.replace(/\s+/g, "")}`}
                        className="h-11 px-4 rounded-xl bg-white border border-slate-200 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all tabular-nums"
                      >
                        <Phone className="h-4 w-4 text-slate-500" />
                        {renderedSup.phone}
                      </a>
                    </div>
                  )}

                  {/* Details Card */}
                  {infoRows.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/90 bg-slate-50/70 divide-y divide-slate-200/70 overflow-hidden">
                      {infoRows.map((row) => {
                        const Icon = row.icon;
                        return (
                          <div
                            key={row.label}
                            className="px-4 py-3 flex items-start gap-3"
                          >
                            <div className="h-8 w-8 rounded-lg bg-white border border-slate-200/80 text-slate-500 flex items-center justify-center shrink-0 mt-0.5">
                              <Icon className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                {row.label}
                              </p>
                              <p className="text-sm font-medium text-slate-800 leading-snug mt-0.5">
                                {row.value}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Linked Ingredients & Recorded Prices */}
                  <div className="space-y-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                      Insumos y precios ({detailStats.items.length})
                    </p>
                    {detailStats.items.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 py-7 px-4 text-center">
                        <p className="text-sm text-slate-400">
                          Aún sin insumos ni precios registrados con este
                          proveedor.
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden divide-y divide-slate-100">
                        {detailStats.items.map((item) => (
                          <div
                            key={item.ingredientId}
                            className="px-4 py-3 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center shrink-0">
                                <Package className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {item.name}
                                </p>
                                {item.isPreferred && (
                                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                                    Proveedor preferido
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="text-sm font-bold text-slate-900 tabular-nums shrink-0">
                              {item.latestPrice !== undefined ? (
                                <>
                                  {formatMXN(item.latestPrice)}
                                  <span className="text-xs font-medium text-slate-400">
                                    /{item.baseUnit}
                                  </span>
                                </>
                              ) : (
                                <span className="text-xs font-medium text-slate-400">
                                  Sin precio
                                </span>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Pinned Footer (Single Edit CTA) */}
                <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/80 flex items-center justify-between gap-3 shrink-0 pb-safe">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Insumos vinculados
                    </p>
                    <p className="text-sm font-bold text-slate-900 tabular-nums">
                      {detailStats.items.length}{" "}
                      {detailStats.items.length === 1 ? "insumo" : "insumos"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = renderedSup;
                      setSelectedId(null);
                      setTimeout(() => {
                        setEditingSup(target);
                        setEditOpen(true);
                      }, 220);
                    }}
                    className="cursor-pointer h-10 px-5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-indigo-600 hover:shadow-md active:scale-[0.97] inline-flex items-center gap-1.5 transition-all"
                  >
                    <Edit3 className="h-4 w-4" />
                    Editar proveedor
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
        {/* Clean Header: Title + Active Filter Pill + Search (No top + button or native select) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Proveedores
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold tabular-nums">
              {filtered.length}
            </span>
            {activeFilterMeta && (
              <button
                type="button"
                onClick={() => setCatFilter("all")}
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
              placeholder="Buscar proveedor o ubicación..."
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

      {/* Spacious Visual Supplier Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/90 p-12 text-center space-y-2.5">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Store className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-slate-900">
            {suppliers.length === 0
              ? "Aún no tienes proveedores"
              : "Sin proveedores con este filtro"}
          </p>
          <p className="text-sm text-slate-400">
            {suppliers.length === 0
              ? "Usa el botón + abajo para agregar tu primer proveedor."
              : "Prueba con otra categoría en el filtro o limpia la búsqueda."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((sup) => {
            const style =
              SUPPLIER_CAT_STYLE[sup.category] ?? SUPPLIER_CAT_STYLE.otros;
            const stats = supplierStatsMap.get(sup.id) ?? {
              preferredCount: 0,
              items: [],
            };

            return (
              <article
                key={sup.id}
                onClick={() => setSelectedId(sup.id)}
                className="cursor-pointer group rounded-2xl bg-white border border-slate-200/85 shadow-xs overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-slate-300"
              >
                <div>
                  {/* Category Color Top Strip */}
                  <div className={`h-1 w-full ${style.bar}`} />

                  <div className="p-5 space-y-3.5">
                    {/* Header: Avatar + Name + Category + Favorite Star */}
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-10 w-10 rounded-xl border flex items-center justify-center shrink-0 ${style.badge}`}
                        >
                          <Store className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-bold text-slate-900 leading-snug truncate">
                            {sup.name}
                          </h3>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 mt-0.5">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${style.dot}`}
                            />
                            <span className="truncate">
                              {getSupplierCategoryLabel(sup.category)}
                            </span>
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          updateSupplier(sup.id, {
                            isFavorite: !sup.isFavorite,
                          });
                        }}
                        aria-label={
                          sup.isFavorite
                            ? "Quitar favorito"
                            : "Marcar favorito"
                        }
                        className={`cursor-pointer h-8 w-8 rounded-xl flex items-center justify-center shrink-0 active:scale-90 transition-all ${
                          sup.isFavorite
                            ? "bg-amber-50 text-amber-500"
                            : "text-slate-300 hover:bg-slate-100 hover:text-amber-400"
                        }`}
                      >
                        <Star
                          className={`h-4 w-4 ${
                            sup.isFavorite ? "fill-amber-400" : ""
                          }`}
                        />
                      </button>
                    </div>

                    {/* Concise Metadata (Only filled fields, zero noise) */}
                    <div className="space-y-1.5 text-sm text-slate-600">
                      {sup.location && (
                        <p className="flex items-center gap-2 truncate">
                          <MapPin className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{sup.location}</span>
                        </p>
                      )}
                      {sup.hours && (
                        <p className="flex items-center gap-2 truncate text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span className="truncate">{sup.hours}</span>
                        </p>
                      )}
                    </div>

                    {/* Linked Ingredients Pill */}
                    {stats.items.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-semibold text-slate-700 tabular-nums">
                          <Package className="h-3.5 w-3.5 text-indigo-500" />
                          {stats.items.length}{" "}
                          {stats.items.length === 1 ? "insumo" : "insumos"}
                        </span>
                        {sup.contactName && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-50 border border-slate-200/80 text-xs font-medium text-slate-600 truncate max-w-[160px]">
                            <User className="h-3 w-3 text-slate-400 shrink-0" />
                            <span className="truncate">{sup.contactName}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: 1-Tap Contact Actions + Detail Cue */}
                <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-2">
                  {sup.phone ? (
                    <div
                      className="flex items-center gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <a
                        href={buildWhatsAppUrl(sup.whatsapp || sup.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-8 px-3 rounded-lg bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-emerald-100 active:scale-95 transition-all"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                      <a
                        href={`tel:${sup.phone.replace(/\s+/g, "")}`}
                        aria-label="Llamar"
                        className="h-8 w-8 rounded-lg bg-white border border-slate-200 text-slate-600 inline-flex items-center justify-center hover:bg-slate-100 hover:text-slate-900 active:scale-95 transition-all"
                      >
                        <Phone className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Sin teléfono registrado
                    </span>
                  )}

                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-400 group-hover:text-indigo-600 transition-colors">
                    Detalle
                    <ChevronRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {detailPortal}

      <SupplierFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        editing={editingSup}
        onSaved={(saved) => setSelectedId(saved.id)}
      />
    </div>
  );
}
