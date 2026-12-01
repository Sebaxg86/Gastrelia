export type SeasonStatus = "planning" | "active" | "closed";

export type BaseUnit = "kg" | "g" | "L" | "ml" | "pza" | "paquete" | "caja";

export type SupplierCategory =
  | "carniceria"
  | "mercado"
  | "abarrotes"
  | "cremeria"
  | "empaques"
  | "vinos_licores"
  | "panaderia"
  | "otros";

export type IngredientCategory =
  | "proteinas"
  | "lacteos"
  | "frutas_verduras"
  | "especias_secos"
  | "abarrotes"
  | "empaques"
  | "bebidas_licores"
  | "consumibles";

export type PriceEntryType = "quote" | "purchase";

export type RecipeCategory =
  | "plato_fuerte"
  | "guarnicion"
  | "ensalada"
  | "salsa_adobo"
  | "postre"
  | "subreceta";

export interface RecipeIngredientItem {
  id: string;
  ingredientId?: string;
  subrecipeId?: string;
  quantity: number;
  unit: BaseUnit;
  notes?: string;
}

export interface Recipe {
  id: string;
  name: string;
  category: RecipeCategory;
  isSubrecipe: boolean;
  yieldQuantity: number;
  yieldUnit: string; // ej. "personas", "kg", "L", "piezas"
  prepMinutes: number;
  cookMinutes: number;
  targetMarginPct: number;
  salePrice?: number;
  instructions: string;
  chefTips: string;
  items: RecipeIngredientItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PackageItem {
  id: string;
  recipeId?: string;
  ingredientId?: string;
  quantity: number;
  notes?: string;
}

export interface ChristmasPackage {
  id: string;
  name: string;
  description: string;
  servesPeople: number;
  targetMarginPct: number;
  salePrice: number;
  isActive: boolean;
  items: PackageItem[];
  createdAt: string;
  updatedAt: string;
}

export const RECIPE_CATEGORIES: { value: RecipeCategory; label: string }[] = [
  { value: "plato_fuerte", label: "Plato Fuerte / Proteína" },
  { value: "guarnicion", label: "Guarnición / Pasta / Puré" },
  { value: "ensalada", label: "Ensalada" },
  { value: "salsa_adobo", label: "Salsa / Gravy / Adobo" },
  { value: "postre", label: "Postre" },
  { value: "subreceta", label: "Sub-receta / Base" },
];

export function getRecipeCategoryLabel(cat: RecipeCategory): string {
  return RECIPE_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

export function convertQuantityToBaseUnit(
  quantity: number,
  fromUnit: BaseUnit,
  baseUnit: BaseUnit
): number {
  if (fromUnit === baseUnit) return quantity;
  if (fromUnit === "g" && baseUnit === "kg") return quantity / 1000;
  if (fromUnit === "kg" && baseUnit === "g") return quantity * 1000;
  if (fromUnit === "ml" && baseUnit === "L") return quantity / 1000;
  if (fromUnit === "L" && baseUnit === "ml") return quantity * 1000;
  return quantity;
}

export function calculateSuggestedPrice(
  cost: number,
  targetMarginPct: number
): number {
  const clamped = Math.min(Math.max(targetMarginPct, 5), 90);
  return Number((cost / (1 - clamped / 100)).toFixed(2));
}

// ============================================================================
// Fase 3: Clientes, Pedidos, Anticipos y Lista de Compras
// ============================================================================

export type OrderStatus =
  | "quoted"
  | "confirmed"
  | "preparing"
  | "ready"
  | "delivered"
  | "cancelled";

export type KitchenStage = "queued" | "cooking" | "ready";

export const KITCHEN_STAGES: KitchenStage[] = ["queued", "cooking", "ready"];

export const KITCHEN_STAGE_META: Record<
  KitchenStage,
  {
    label: string;
    shortLabel: string;
    description: string;
    dotClass: string;
    barClass: string;
    badgeClass: string;
    activePillClass: string;
    colTintClass: string;
    dropRingClass: string;
  }
> = {
  queued: {
    label: "En cola",
    shortLabel: "En cola",
    description: "Listas para entrar a fuego",
    dotClass: "bg-indigo-500",
    barClass: "bg-indigo-500",
    badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    activePillClass: "bg-indigo-600 text-white border-indigo-600 shadow-xs",
    colTintClass: "bg-indigo-50/40 border-indigo-200/70",
    dropRingClass: "ring-2 ring-indigo-400/70 bg-indigo-50/70 border-indigo-300",
  },
  cooking: {
    label: "En fuego",
    shortLabel: "En fuego",
    description: "Cocinándose ahora mismo",
    dotClass: "bg-amber-500",
    barClass: "bg-amber-500",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    activePillClass: "bg-amber-500 text-white border-amber-500 shadow-xs",
    colTintClass: "bg-amber-50/40 border-amber-200/70",
    dropRingClass: "ring-2 ring-amber-400/70 bg-amber-50/70 border-amber-300",
  },
  ready: {
    label: "Listo para entrega",
    shortLabel: "Listo",
    description: "Empacado y esperando salida",
    dotClass: "bg-emerald-500",
    barClass: "bg-emerald-500",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
    activePillClass: "bg-emerald-600 text-white border-emerald-600 shadow-xs",
    colTintClass: "bg-emerald-50/40 border-emerald-200/70",
    dropRingClass: "ring-2 ring-emerald-400/70 bg-emerald-50/70 border-emerald-300",
  },
};

export type DeliveryType = "pickup" | "delivery";
export type PaymentMethod = "efectivo" | "transferencia" | "tarjeta";

export interface Client {
  id: string;
  name: string;
  phone: string;
  whatsapp: string;
  address: string;
  dietaryNotes: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  packageId?: string;
  recipeId?: string;
  customName?: string;
  quantity: number;
  unitPrice: number;
  notes?: string;
}

export interface OrderPayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string; // YYYY-MM-DD
  notes?: string;
  createdAt: string;
}

export interface Order {
  id: string;
  seasonId: string;
  clientId: string;
  status: OrderStatus;
  kitchenStage?: KitchenStage;
  kitchenPriority?: number;
  kitchenSentAt?: string;
  deliveryDate?: string; // YYYY-MM-DD
  deliveryTime: string;
  deliveryType: DeliveryType;
  deliveryAddress: string;
  totalAmount: number;
  notes: string;
  items: OrderItem[];
  payments: OrderPayment[];
  createdAt: string;
  updatedAt: string;
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string }
> = {
  quoted: {
    label: "Cotizado",
    colorClass: "bg-stone-100 text-stone-700 border-stone-200",
  },
  confirmed: {
    label: "Confirmado",
    colorClass: "bg-blue-50 text-blue-700 border-blue-200",
  },
  preparing: {
    label: "En preparación",
    colorClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  ready: {
    label: "Listo para entrega",
    colorClass: "bg-purple-50 text-purple-700 border-purple-200",
  },
  delivered: {
    label: "Entregado",
    colorClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  cancelled: {
    label: "Cancelado",
    colorClass: "bg-red-50 text-red-700 border-red-200",
  },
};

export function getOrderPaidAmount(order: Order): number {
  return Number(
    order.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0).toFixed(2)
  );
}

export type OrderPaymentState = "paid" | "partial" | "unpaid";

/**
 * Computes an order's payment status completely independently from its delivery status
 * (a delivered order can still be unpaid, and a paid order may not yet be delivered).
 */
export function getOrderPaymentStatus(order: Order): {
  paid: number;
  balance: number;
  overpaid: number;
  pct: number;
  state: OrderPaymentState;
} {
  const paid = getOrderPaidAmount(order);
  const total = Number(order.totalAmount || 0);
  const balance = Math.max(0, Number((total - paid).toFixed(2)));
  const overpaid = Math.max(0, Number((paid - total).toFixed(2)));
  const pct =
    total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : paid > 0 ? 100 : 0;
  const state: OrderPaymentState =
    total > 0 && balance === 0
      ? "paid"
      : paid > 0
      ? "partial"
      : "unpaid";
  return { paid, balance, overpaid, pct, state };
}

export function buildOrderWhatsAppSummary(params: {
  clientName: string;
  seasonName: string;
  order: Order;
  itemLabels: { label: string; quantity: number; subtotal: number; notes?: string }[];
}): string {
  const { clientName, seasonName, order, itemLabels } = params;
  const paid = getOrderPaidAmount(order);
  const balance = Math.max(0, Number((order.totalAmount - paid).toFixed(2)));
  const deliveryLine =
    order.deliveryType === "delivery"
      ? `Envío a domicilio${order.deliveryAddress ? ` (${order.deliveryAddress})` : ""}`
      : "Recoge en casa";

  const lines = [
    `Hola ${clientName}, te comparto el resumen de tu pedido de *${seasonName}* ✨🎄`,
    "",
    "*Detalle del pedido:*",
    ...itemLabels.map(
      (it) =>
        `• ${it.quantity}× ${it.label} — ${formatMXN(it.subtotal)}${
          it.notes ? ` (${it.notes})` : ""
        }`
    ),
    "",
    `*Total:* ${formatMXN(order.totalAmount)}`,
    `*Anticipo recibido:* ${formatMXN(paid)}`,
    `*Saldo pendiente:* ${formatMXN(balance)}`,
    "",
    `*Entrega:* ${order.deliveryDate ? formatShortDate(order.deliveryDate) : "Por definir"}${
      order.deliveryTime ? ` a las ${order.deliveryTime}` : ""
    }`,
    `*Modalidad:* ${deliveryLine}`,
  ];

  if (order.notes) {
    lines.push(`*Notas:* ${order.notes}`);
  }
  lines.push("", "¡Muchas gracias por tu preferencia!");
  return lines.join("\n");
}

// ============================================================================
// Fase 4: Contabilidad (Ingresos / Egresos) y Producción de Cocina
// ============================================================================

export type TransactionType = "income" | "expense";

export type TransactionCategory =
  | "insumos"
  | "empaques"
  | "gas_servicios"
  | "ayudantes"
  | "envios"
  | "marketing"
  | "venta_extra"
  | "otros";

export interface Transaction {
  id: string;
  seasonId: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: number;
  paymentMethod: PaymentMethod;
  occurredAt: string; // YYYY-MM-DD
  supplierId?: string;
  description: string;
  receiptDataUrl?: string;
  createdAt: string;
}

export const TRANSACTION_CATEGORIES: {
  value: TransactionCategory;
  label: string;
  defaultType: TransactionType;
}[] = [
  { value: "insumos", label: "Insumos e Ingredientes", defaultType: "expense" },
  { value: "empaques", label: "Empaques y Charolas", defaultType: "expense" },
  { value: "gas_servicios", label: "Gas, Luz y Servicios", defaultType: "expense" },
  { value: "ayudantes", label: "Ayudantes de Cocina", defaultType: "expense" },
  { value: "envios", label: "Envíos y Gasolina", defaultType: "expense" },
  { value: "marketing", label: "Publicidad / Menús", defaultType: "expense" },
  { value: "venta_extra", label: "Venta Extra / Propina", defaultType: "income" },
  { value: "otros", label: "Otros Movimientos", defaultType: "expense" },
];

export function getTransactionCategoryLabel(cat: TransactionCategory): string {
  return TRANSACTION_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

export interface ShoppingItem {
  id: string;
  seasonId: string;
  ingredientId: string;
  supplierId?: string;
  quantity: number;
  unit: BaseUnit;
  isPurchased: boolean;
  paidAmount?: number;
  transactionId?: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface Season {
  id: string;
  name: string;
  year: number;
  startDate?: string;
  endDate?: string;
  status: SeasonStatus;
  notes: string;
  createdAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  category: SupplierCategory;
  contactName: string;
  phone: string;
  whatsapp: string;
  location: string;
  hours: string;
  paymentMethods: string;
  notes: string;
  isFavorite: boolean;
  createdAt: string;
}

export interface Ingredient {
  id: string;
  name: string;
  category: IngredientCategory;
  baseUnit: BaseUnit;
  stockQuantity: number;
  preferredSupplierId?: string;
  notes: string;
  createdAt: string;
}

export interface PriceEntry {
  id: string;
  ingredientId: string;
  supplierId?: string;
  seasonId?: string;
  price: number;
  packageQuantity: number;
  packageUnit: BaseUnit;
  /** Precio normalizado por 1 unidad de baseUnit del insumo */
  unitPrice: number;
  entryType: PriceEntryType;
  recordedAt: string; // YYYY-MM-DD
  notes: string;
  receiptDataUrl?: string;
  createdAt: string;
}

export interface NotebookEntry {
  id: string;
  title: string;
  content: string;
  tags: string[];
  seasonId?: string;
  supplierId?: string;
  ingredientId?: string;
  photoDataUrl?: string;
  isPinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export const SUPPLIER_CATEGORIES: { value: SupplierCategory; label: string }[] = [
  { value: "carniceria", label: "Carnicería / Pollería" },
  { value: "mercado", label: "Mercado / Central de Abastos" },
  { value: "cremeria", label: "Cremería y Lácteos" },
  { value: "abarrotes", label: "Abarrotes y Semillas" },
  { value: "empaques", label: "Empaques y Desechables" },
  { value: "vinos_licores", label: "Vinos y Licores" },
  { value: "panaderia", label: "Panadería / Repostería" },
  { value: "otros", label: "Otros" },
];

export const INGREDIENT_CATEGORIES: { value: IngredientCategory; label: string }[] = [
  { value: "proteinas", label: "Proteínas y Carnes" },
  { value: "lacteos", label: "Lácteos y Quesos" },
  { value: "frutas_verduras", label: "Frutas y Verduras" },
  { value: "especias_secos", label: "Especias, Chiles y Frutos Secos" },
  { value: "abarrotes", label: "Abarrotes y Pastas" },
  { value: "empaques", label: "Empaques y Charolas" },
  { value: "bebidas_licores", label: "Vinos y Licores de Cocina" },
  { value: "consumibles", label: "Consumibles (Gas, Aluminio)" },
];

export const BASE_UNITS: { value: BaseUnit; label: string }[] = [
  { value: "kg", label: "Kilogramo (kg)" },
  { value: "g", label: "Gramo (g)" },
  { value: "L", label: "Litro (L)" },
  { value: "ml", label: "Mililitro (ml)" },
  { value: "pza", label: "Pieza (pza)" },
  { value: "paquete", label: "Paquete" },
  { value: "caja", label: "Caja" },
];

export function formatMXN(amount: number): string {
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("T")[0].split("-");
  if (!year || !month || !day) return dateStr;
  const months = [
    "ene",
    "feb",
    "mar",
    "abr",
    "may",
    "jun",
    "jul",
    "ago",
    "sep",
    "oct",
    "nov",
    "dic",
  ];
  return `${parseInt(day, 10)} ${months[parseInt(month, 10) - 1]} ${year}`;
}

/**
 * Calcula el precio normalizado a la unidad base del insumo.
 * Ej: si compró 500 g a $90 y la unidad base es kg -> $180 / kg.
 */
export function calculateNormalizedUnitPrice(
  price: number,
  packageQuantity: number,
  packageUnit: BaseUnit,
  baseUnit: BaseUnit
): number {
  if (packageQuantity <= 0) return price;
  let qtyInBase = packageQuantity;

  if (packageUnit === "g" && baseUnit === "kg") {
    qtyInBase = packageQuantity / 1000;
  } else if (packageUnit === "kg" && baseUnit === "g") {
    qtyInBase = packageQuantity * 1000;
  } else if (packageUnit === "ml" && baseUnit === "L") {
    qtyInBase = packageQuantity / 1000;
  } else if (packageUnit === "L" && baseUnit === "ml") {
    qtyInBase = packageQuantity * 1000;
  }

  return Number((price / qtyInBase).toFixed(2));
}

export function buildWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.length === 10 ? `52${digits}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : "";
  return `https://wa.me/${normalized}${query}`;
}

export function getSupplierCategoryLabel(cat: SupplierCategory): string {
  return SUPPLIER_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}

export function getIngredientCategoryLabel(cat: IngredientCategory): string {
  return INGREDIENT_CATEGORIES.find((c) => c.value === cat)?.label ?? cat;
}
