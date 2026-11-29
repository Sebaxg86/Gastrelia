"use client";

import React, { useEffect, useState } from "react";
import { X, Plus, Trash2, ShoppingBag } from "lucide-react";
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
  quantity: string;
  unitPrice: string;
  notes: string;
}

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

  useEffect(() => {
    if (!isOpen) return;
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
          quantity: String(it.quantity),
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
                quantity: "1",
                unitPrice: String(firstPkg.salePrice),
                notes: "",
              },
            ]
          : []
      );
    }
  }, [isOpen, editing, clients, packages, activeSeason]);

  if (!isOpen) return null;

  const addItemRow = (kind: "package" | "recipe" | "custom") => {
    if (kind === "package") {
      const p = packages[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: `oi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: "package",
          sourceId: p?.id ?? "",
          customName: "",
          quantity: "1",
          unitPrice: String(p?.salePrice ?? 0),
          notes: "",
        },
      ]);
    } else if (kind === "recipe") {
      const r = sellableRecipes[0];
      setDraftItems((prev) => [
        ...prev,
        {
          id: `oi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: "recipe",
          sourceId: r?.id ?? "",
          customName: "",
          quantity: "1",
          unitPrice: String(r?.salePrice ?? 0),
          notes: "",
        },
      ]);
    } else {
      setDraftItems((prev) => [
        ...prev,
        {
          id: `oi-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          kind: "custom",
          sourceId: "",
          customName: "",
          quantity: "1",
          unitPrice: "0",
          notes: "",
        },
      ]);
    }
  };

  const totalAmount = draftItems.reduce((sum, it) => {
    const q = parseFloat(it.quantity) || 0;
    const p = parseFloat(it.unitPrice) || 0;
    return sum + q * p;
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
      .filter((d) => (parseFloat(d.quantity) || 0) > 0)
      .map((d) => ({
        id: d.id,
        packageId: d.kind === "package" ? d.sourceId : undefined,
        recipeId: d.kind === "recipe" ? d.sourceId : undefined,
        customName: d.kind === "custom" ? d.customName.trim() : undefined,
        quantity: parseFloat(d.quantity) || 1,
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
      onSaved?.({ ...editing, ...payload });
    } else {
      const created = addOrder(payload);
      onSaved?.(created);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl rounded-t-3xl sm:rounded-3xl bg-[#FAF6F0] border border-[#E7DDD0] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 bg-white border-b border-[#E7DDD0]">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-[#B85D3B]" />
            <h2 className="font-display text-lg font-semibold text-[#231F1D]">
              {editing ? "Editar pedido" : "Nuevo pedido navideño"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-full flex items-center justify-center text-[#6E655D] hover:bg-[#F4EDE3]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-5 space-y-5 overflow-y-auto pb-safe"
        >
          {/* Client Selection */}
          <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
                Cliente
              </label>
              <button
                type="button"
                onClick={() => setCreatingClient((v) => !v)}
                className="text-xs font-semibold text-[#B85D3B] hover:underline"
              >
                {creatingClient ? "Elegir existente" : "+ Nuevo cliente rápido"}
              </button>
            </div>

            {creatingClient || clients.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nombre del cliente / familia"
                  value={quickClientName}
                  onChange={(e) => setQuickClientName(e.target.value)}
                  className="min-h-[44px] rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] px-3.5 text-sm"
                />
                <input
                  type="tel"
                  placeholder="WhatsApp / Teléfono"
                  value={quickClientPhone}
                  onChange={(e) => setQuickClientPhone(e.target.value)}
                  className="min-h-[44px] rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] px-3.5 text-sm"
                />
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
                className="w-full min-h-[44px] rounded-xl bg-[#FAF6F0] border border-[#E7DDD0] px-3.5 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Items Builder */}
          <div className="rounded-2xl bg-white border border-[#E7DDD0] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1E3A2F]">
                Platillos / Paquetes ({draftItems.length})
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {packages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => addItemRow("package")}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1E3A2F]/10 text-[#1E3A2F] text-xs font-semibold"
                  >
                    + Paquete
                  </button>
                )}
                {sellableRecipes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => addItemRow("recipe")}
                    className="px-2.5 py-1.5 rounded-lg bg-[#B85D3B]/10 text-[#B85D3B] text-xs font-semibold"
                  >
                    + Platillo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => addItemRow("custom")}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 text-stone-700 text-xs font-semibold"
                >
                  + Extra libre
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              {draftItems.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-12 gap-2 items-center p-2.5 rounded-xl bg-[#FAF6F0] border border-[#E7DDD0]/70"
                >
                  <div className="col-span-12 sm:col-span-6">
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
                        className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2.5 text-xs"
                      >
                        {packages.map((p) => (
                          <option key={p.id} value={p.id}>
                            [Paquete] {p.name}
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
                        className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2.5 text-xs"
                      >
                        {sellableRecipes.map((r) => (
                          <option key={r.id} value={r.id}>
                            [Platillo] {r.name}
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
                        className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2.5 text-xs"
                      />
                    )}
                  </div>

                  <div className="col-span-4 sm:col-span-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={row.quantity}
                      onChange={(e) =>
                        setDraftItems((prev) =>
                          prev.map((d) =>
                            d.id === row.id
                              ? { ...d, quantity: e.target.value }
                              : d
                          )
                        )
                      }
                      className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2 text-xs text-center"
                    />
                  </div>

                  <div className="col-span-6 sm:col-span-3">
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
                      className="w-full min-h-[40px] rounded-lg bg-white border border-[#E7DDD0] px-2 text-xs"
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        setDraftItems((prev) =>
                          prev.filter((d) => d.id !== row.id)
                        )
                      }
                      className="h-9 w-9 rounded-lg text-[#8A8077] hover:text-red-600 flex items-center justify-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#E7DDD0] text-sm">
              <span className="font-semibold text-[#6E655D]">
                Total del pedido
              </span>
              <span className="font-bold text-lg text-[#1E3A2F] tabular-nums">
                {formatMXN(totalAmount)}
              </span>
            </div>
          </div>

          {/* Delivery & Status */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Estado
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as OrderStatus)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              >
                <option value="quoted">Cotizado</option>
                <option value="confirmed">Confirmado</option>
                <option value="preparing">En preparación</option>
                <option value="ready">Listo</option>
                <option value="delivered">Entregado</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Fecha entrega
              </label>
              <input
                type="date"
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Hora
              </label>
              <input
                type="time"
                value={deliveryTime}
                onChange={(e) => setDeliveryTime(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6E655D] mb-1">
                Modalidad
              </label>
              <select
                value={deliveryType}
                onChange={(e) =>
                  setDeliveryType(e.target.value as DeliveryType)
                }
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3 text-sm"
              >
                <option value="pickup">Recoge en casa</option>
                <option value="delivery">Envío a domicilio</option>
              </select>
            </div>
          </div>

          {deliveryType === "delivery" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
                Dirección de entrega
              </label>
              <input
                type="text"
                value={deliveryAddress}
                onChange={(e) => setDeliveryAddress(e.target.value)}
                placeholder="Calle, número, colonia y referencias..."
                className="w-full min-h-[44px] rounded-xl bg-white border border-[#E7DDD0] px-3.5 text-sm"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-[#6E655D] mb-1">
              Notas especiales del pedido
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ej. Sin pasas, salsa aparte, confirmar por WhatsApp..."
              className="w-full rounded-xl bg-white border border-[#E7DDD0] p-3 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#1E3A2F] text-white font-semibold text-sm hover:bg-[#2C5243] transition shadow-sm"
          >
            {editing ? "Guardar cambios del pedido" : "Crear pedido"}
          </button>
        </form>
      </div>
    </div>
  );
}
