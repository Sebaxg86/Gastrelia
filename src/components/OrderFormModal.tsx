"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  Users,
  Phone,
  Calendar,
  Clock,
  MapPin,
  Store,
  Truck,
  Gift,
  ChefHat,
  Sparkles,
  CheckCircle2,
  StickyNote,
} from "lucide-react";
import { useGastrelia } from "@/lib/store";
import {
  formatMXN,
  type DeliveryType,
  type Order,
  type OrderItem,
  type OrderStatus,
} from "@/types/gastrelia";

interface OrderFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editing?: Order | null;
  onSaved?: (order: Order) => void;
}

interface DraftOrderItem {
  id: string;
  kind: "package" | "recipe" | "custom";
  sourceId: string;
  customName: string;
  quantity: number;
  unitPrice: string;
  notes: string;
}

const STATUS_PILLS: { value: OrderStatus; label: string; dot: string }[] = [
  { value: "quoted", label: "Cotizado", dot: "bg-stone-400" },
  { value: "confirmed", label: "Confirmado", dot: "bg-blue-500" },
  { value: "preparing", label: "Preparando", dot: "bg-amber-500" },
  { value: "ready", label: "Listo", dot: "bg-purple-500" },
];

export function OrderFormModal({
  isOpen,
  onClose,
  editing,
  onSaved,
}: OrderFormModalProps) {
  const {
    clients,
    packages,
    recipes,
    activeSeason,
    addClient,
    addOrder,
    updateOrder,
  } = useGastrelia();

  const sellableRecipes = recipes.filter((r) => !r.isSubrecipe);

  // Deterministic mount/exit state driven by CSS keyframes (zero rAF glitches)
  const [phase, setPhase] = useState<"closed" | "open" | "closing">(
    isOpen ? "open" : "closed"
  );
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  const [clientId, setClientId] = useState("");
  const [quickClientName, setQuickClientName] = useState("");
  const [quickClientPhone, setQuickClientPhone] = useState("");
  const [creatingClient, setCreatingClient] = useState(false);

  const [status, setStatus] = useState<OrderStatus>("confirmed");
  const [deliveryDate, setDeliveryDate] = useState("2026-12-24");
  const [deliveryTime, setDeliveryTime] = useState("14:00");
  const [deliveryType, setDeliveryType] = useState<DeliveryType>("pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [draftItems, setDraftItems] = useState<DraftOrderItem[]>([]);

  // Initialize form ONLY when transitioning closed -> open
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setPhase("open");
      setSavedToast(null);
      setCreatingClient(false);
      setQuickClientName("");
      setQuickClientPhone("");

      if (editing) {
        setClientId(editing.clientId);
        setStatus(editing.status);
        setDeliveryDate(editing.deliveryDate ?? "2026-12-24");
        setDeliveryTime(editing.deliveryTime ?? "14:00");
        setDeliveryType(editing.deliveryType);
        setDeliveryAddress(editing.deliveryAddress);
        setNotes(editing.notes);
        setDraftItems(
          editing.items.map((it) => ({
            id: it.id,
            kind: it.packageId ? "package" : it.recipeId ? "recipe" : "custom",
            sourceId: it.packageId ?? it.recipeId ?? "",
            customName: it.customName ?? "",
            quantity: it.quantity,
            unitPrice: String(it.unitPrice),
            notes: it.notes ?? "",
          }))
        );
      } else {
        setClientId(clients[0]?.id ?? "");
        setStatus("confirmed");
        setDeliveryDate(`${activeSeason?.year ?? 2026}-12-24`);
        setDeliveryTime("14:00");
        setDeliveryType("pickup");
        setDeliveryAddress("");
        setNotes("");
        const firstPkg = packages[0];
        setDraftItems(
          firstPkg
            ? [
                {
                  id: `oi-${Date.now()}`,
                  kind: "package",
                  sourceId: firstPkg.id,
                  customName: "",
                  quantity: 1,
                  unitPrice: String(firstPkg.salePrice),
                  notes: "",
                },
              ]
            : []
        );
      }
    } else if (!isOpen && wasOpenRef.current) {
      wasOpenRef.current = false;
      setPhase("closing");
    }
  }, [isOpen, editing, clients, packages, activeSeason]);

  // Dedicated exit timer (never cancelled by unrelated store updates!)
  useEffect(() => {
    if (phase !== "closing") return;
    const timer = setTimeout(() => setPhase("closed"), 250);
    return () => clearTimeout(timer);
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

  const addItemRow = (kind: "package" | "recipe" | "custom") => {
    const newId = `oi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    if (kind === "package") {
      const p = packages[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: newId,
          kind: "package",
          sourceId: p?.id ?? "",
          customName: "",
          quantity: 1,
          unitPrice: String(p?.salePrice ?? 0),
          notes: "",
        },
      ]);
    } else if (kind === "recipe") {
      const r = sellableRecipes[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: newId,
          kind: "recipe",
          sourceId: r?.id ?? "",
          customName: "",
          quantity: 1,
          unitPrice: String(r?.salePrice ?? 0),
          notes: "",
        },
      ]);
    } else {
      setDraftItems((prev) => [
        ...prev,
        {
          id: newId,
          kind: "custom",
          sourceId: "",
          customName: "",
          quantity: 1,
          unitPrice: "0",
          notes: "",
        },
      ]);
    }
  };

  const stepItemQty = (id: string, delta: number) => {
    setDraftItems((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              quantity: Math.max(0.5, Number((d.quantity + delta).toFixed(2))),
            }
          : d
      )
    );
  };

  const totalAmount = draftItems.reduce((sum, it) => {
    const p = parseFloat(it.unitPrice) || 0;
    return sum + it.quantity * p;
  }, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSeason) return;

    let finalClientId = clientId;
    if (creatingClient || !finalClientId) {
      if (!quickClientName.trim()) return;
      const newCli = addClient({
        name: quickClientName.trim(),
        phone: quickClientPhone.trim(),
        whatsapp: quickClientPhone.replace(/\D/g, ""),
        address: deliveryAddress.trim(),
        dietaryNotes: "",
        notes: "",
      });
      finalClientId = newCli.id;
    }

    const cleanItems: OrderItem[] = draftItems
      .filter((d) => d.quantity > 0)
      .map((d) => ({
        id: d.id,
        packageId: d.kind === "package" ? d.sourceId : undefined,
        recipeId: d.kind === "recipe" ? d.sourceId : undefined,
        customName: d.kind === "custom" ? d.customName.trim() : undefined,
        quantity: d.quantity,
        unitPrice: parseFloat(d.unitPrice) || 0,
        notes: d.notes.trim() || undefined,
      }));

    const payload = {
      seasonId: editing?.seasonId ?? activeSeason.id,
      clientId: finalClientId,
      status,
      deliveryDate: deliveryDate || undefined,
      deliveryTime: deliveryTime.trim(),
      deliveryType,
      deliveryAddress: deliveryAddress.trim(),
      totalAmount: Number(totalAmount.toFixed(2)),
      notes: notes.trim(),
      items: cleanItems,
      payments: editing?.payments ?? [],
    };

    if (editing) {
      updateOrder(editing.id, payload);
      setSavedToast("Pedido actualizado");
      setTimeout(() => {
        onSaved?.({ ...editing, ...payload });
        onClose();
      }, 650);
    } else {
      const created = addOrder(payload);
      setSavedToast("Pedido creado");
      setTimeout(() => {
        onSaved?.(created);
        onClose();
      }, 650);
    }
  };

  const inputClass =
    "w-full h-10 sm:h-9 rounded-xl sm:rounded-lg border border-slate-200 bg-slate-50/80 px-3 text-sm sm:text-xs text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-500 transition-all duration-150";
  const labelClass =
    "block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1";

  return createPortal(
    <div
      onClick={onClose}
      className={`fixed inset-0 lg:pl-64 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 backdrop-blur-md bg-slate-950/35 ${
        isClosing
          ? "modal-backdrop-out pointer-events-none"
          : "modal-backdrop-in pointer-events-auto"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-xl h-[92dvh] sm:h-auto sm:max-h-[85dvh] rounded-t-3xl sm:rounded-2xl bg-white border border-slate-200/90 shadow-2xl overflow-hidden flex flex-col ${
          isClosing ? "modal-card-out" : "modal-card-in"
        }`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0 bg-white">
          <div className="h-1 w-10 rounded-full bg-slate-300/80" />
        </div>
        {/* ================= Pinned Header ================= */}
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0 bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
              <ShoppingBag className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-slate-900 truncate">
                {editing ? "Editar pedido" : "Nuevo pedido"}
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                {activeSeason?.name ?? "Temporada actual"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer h-8 w-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ================= Form Shell ================= */}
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
            {/* Scrollable Content */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {/* 1. Cliente */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5 text-indigo-600" />
                    Cliente
                  </span>
                  <button
                    type="button"
                    onClick={() => setCreatingClient((v) => !v)}
                    className="cursor-pointer px-2 py-1 -mr-2 rounded-md text-[11px] font-semibold text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 active:scale-95 inline-flex items-center gap-0.5 transition-all duration-150"
                  >
                    {creatingClient ? (
                      "Elegir existente"
                    ) : (
                      <>
                        <Plus className="h-3 w-3" />
                        Nuevo cliente
                      </>
                    )}
                  </button>
                </div>

                {creatingClient || clients.length === 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 animate-tab-enter">
                    <input
                      type="text"
                      required
                      placeholder="Nombre o familia"
                      value={quickClientName}
                      onChange={(e) => setQuickClientName(e.target.value)}
                      className={inputClass}
                    />
                    <div className="relative">
                      <Phone className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        placeholder="WhatsApp"
                        value={quickClientPhone}
                        onChange={(e) => setQuickClientPhone(e.target.value)}
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                ) : (
                  <select
                    value={clientId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setClientId(id);
                      const cli = clients.find((c) => c.id === id);
                      if (cli && !deliveryAddress) {
                        setDeliveryAddress(cli.address);
                      }
                    }}
                    className={`${inputClass} cursor-pointer`}
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.phone ? `· ${c.phone}` : ""}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* 2. Platillos y Paquetes (Bounded Scroll List) */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Conceptos ({draftItems.length})
                  </span>
                  <div className="flex items-center gap-1.5">
                    {packages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => addItemRow("package")}
                        className="cursor-pointer h-7 px-2.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-100 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-indigo-100 hover:border-indigo-200 active:scale-95 transition-all duration-150"
                      >
                        <Gift className="h-3 w-3" />
                        Paquete
                      </button>
                    )}
                    {sellableRecipes.length > 0 && (
                      <button
                        type="button"
                        onClick={() => addItemRow("recipe")}
                        className="cursor-pointer h-7 px-2.5 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 hover:bg-slate-200 hover:text-slate-900 active:scale-95 transition-all duration-150"
                      >
                        <ChefHat className="h-3 w-3" />
                        Platillo
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => addItemRow("custom")}
                      className="cursor-pointer h-7 px-2.5 rounded-lg bg-white text-slate-600 border border-slate-200 text-[11px] font-medium inline-flex items-center gap-1 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900 active:scale-95 transition-all duration-150"
                    >
                      <Sparkles className="h-3 w-3" />
                      Extra
                    </button>
                  </div>
                </div>

                {/* Internal Scroll Area (only bounded on sm+ so mobile scrolls effortlessly in one motion) */}
                <div className="sm:max-h-[210px] sm:overflow-y-auto space-y-2 sm:pr-0.5">
                  {draftItems.length === 0 ? (
                    <p className="py-5 text-center text-xs text-slate-400">
                      Agrega un paquete, platillo o extra arriba.
                    </p>
                  ) : (
                    draftItems.map((row) => (
                      <div
                        key={row.id}
                        className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 hover:border-slate-300 flex flex-col sm:flex-row sm:items-center gap-2 transition-colors duration-150"
                      >
                        <div className="flex-1 min-w-0">
                          {row.kind === "package" ? (
                            <select
                              value={row.sourceId}
                              onChange={(e) => {
                                const p = packages.find(
                                  (x) => x.id === e.target.value
                                );
                                setDraftItems((prev) =>
                                  prev.map((d) =>
                                    d.id === row.id
                                      ? {
                                          ...d,
                                          sourceId: e.target.value,
                                          unitPrice: String(p?.salePrice ?? 0),
                                        }
                                      : d
                                  )
                                );
                              }}
                              className="cursor-pointer w-full h-8 rounded-lg bg-white border border-slate-200 hover:border-slate-300 px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500 transition-colors"
                            >
                              {packages.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name}
                                </option>
                              ))}
                            </select>
                          ) : row.kind === "recipe" ? (
                            <select
                              value={row.sourceId}
                              onChange={(e) => {
                                const r = sellableRecipes.find(
                                  (x) => x.id === e.target.value
                                );
                                setDraftItems((prev) =>
                                  prev.map((d) =>
                                    d.id === row.id
                                      ? {
                                          ...d,
                                          sourceId: e.target.value,
                                          unitPrice: String(r?.salePrice ?? 0),
                                        }
                                      : d
                                  )
                                );
                              }}
                              className="cursor-pointer w-full h-8 rounded-lg bg-white border border-slate-200 hover:border-slate-300 px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500 transition-colors"
                            >
                              {sellableRecipes.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <input
                              type="text"
                              placeholder="Ej. Litro extra de gravy"
                              value={row.customName}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((d) =>
                                    d.id === row.id
                                      ? { ...d, customName: e.target.value }
                                      : d
                                  )
                                )
                              }
                              className="w-full h-8 rounded-lg bg-white border border-slate-200 hover:border-slate-300 px-2.5 text-xs font-medium text-slate-800 focus:outline-none focus:border-indigo-500 transition-colors"
                            />
                          )}
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white h-8 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => stepItemQty(row.id, -0.5)}
                              className="cursor-pointer h-8 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-8 text-center text-xs font-semibold text-slate-900 tabular-nums">
                              {row.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => stepItemQty(row.id, 0.5)}
                              className="cursor-pointer h-8 w-7 flex items-center justify-center text-slate-500 hover:bg-slate-100 hover:text-slate-900 active:scale-90 transition-all duration-150"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="relative w-24">
                            <span className="text-xs text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2">
                              $
                            </span>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={row.unitPrice}
                              onChange={(e) =>
                                setDraftItems((prev) =>
                                  prev.map((d) =>
                                    d.id === row.id
                                      ? { ...d, unitPrice: e.target.value }
                                      : d
                                  )
                                )
                              }
                              className="w-full h-8 rounded-lg bg-white border border-slate-200 hover:border-slate-300 focus:border-indigo-500 focus:outline-none pl-6 pr-2 text-xs font-semibold text-right text-slate-900 tabular-nums transition-colors"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              setDraftItems((prev) =>
                                prev.filter((d) => d.id !== row.id)
                              )
                            }
                            className="cursor-pointer h-8 w-8 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 active:scale-90 flex items-center justify-center transition-all duration-150"
                            aria-label="Quitar"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* 3. Entrega y Estado */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setDeliveryType("pickup")}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      deliveryType === "pickup"
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Store className="h-3.5 w-3.5" />
                    Recoge en casa
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeliveryType("delivery")}
                    className={`cursor-pointer h-9 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 active:scale-[0.97] transition-all duration-150 ${
                      deliveryType === "delivery"
                        ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Truck className="h-3.5 w-3.5" />
                    Envío a domicilio
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className={labelClass}>Fecha</label>
                    <div className="relative">
                      <Calendar className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="date"
                        value={deliveryDate}
                        onChange={(e) => setDeliveryDate(e.target.value)}
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelClass}>Hora</label>
                    <div className="relative">
                      <Clock className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="time"
                        value={deliveryTime}
                        onChange={(e) => setDeliveryTime(e.target.value)}
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                </div>

                {deliveryType === "delivery" && (
                  <div className="animate-tab-enter">
                    <label className={labelClass}>Dirección de entrega</label>
                    <div className="relative">
                      <MapPin className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Calle, número, colonia..."
                        className={`${inputClass} pl-8`}
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className={labelClass}>Estado inicial</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {STATUS_PILLS.map((st) => (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setStatus(st.value)}
                        className={`cursor-pointer h-9 sm:h-8 rounded-xl sm:rounded-lg border text-xs sm:text-[11px] font-medium inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all duration-150 ${
                          status === st.value
                            ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300 hover:text-slate-900"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${st.dot}`}
                        />
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 4. Notas */}
              <div className="relative">
                <StickyNote className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notas especiales (ej. sin pasas, salsa aparte)..."
                  className={`${inputClass} pl-8`}
                />
              </div>
            </div>

            {/* ================= Pinned Footer ================= */}
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/90 flex items-center justify-between gap-4 shrink-0 pb-safe">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Total · {draftItems.length}{" "}
                  {draftItems.length === 1 ? "concepto" : "conceptos"}
                </p>
                <p className="text-xl font-bold text-slate-900 tabular-nums leading-tight">
                  {formatMXN(totalAmount)}
                </p>
              </div>
              <button
                type="submit"
                className="cursor-pointer h-11 px-6 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 hover:shadow-md active:scale-[0.97] transition-all duration-150 shadow-sm shrink-0"
              >
                {editing ? "Guardar cambios" : "Crear pedido"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
