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
