import type {
  ChristmasPackage,
  Ingredient,
  Order,
  Recipe,
} from "@/types/gastrelia";

export interface ScaledKitchenIngredient {
  key: string;
  name: string;
  quantity: number;
  unit: string;
  notes?: string;
  isSubrecipe: boolean;
  stockQuantity?: number;
  stockUnit?: string;
}

export interface ResolvedKitchenRecipeBlock {
  key: string;
  recipeId?: string;
  title: string;
  packageBadge?: string;
  multiplier: number;
  yieldLabel?: string;
  prepMinutes: number;
  cookMinutes: number;
  instructions: string;
  chefTips: string;
  itemNotes?: string;
  ingredients: ScaledKitchenIngredient[];
}

export function formatKitchenQty(val: number): string {
  if (!Number.isFinite(val)) return "0";
  const rounded = Number(val.toFixed(2));
  return String(rounded);
}

export function formatDayMonth(dateStr?: string): string {
  if (!dateStr) return "Sin fecha";
  const [, month, day] = dateStr.split("T")[0].split("-");
  if (!month || !day) return dateStr;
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
  return `${parseInt(day, 10)} ${months[parseInt(month, 10) - 1] ?? ""}`.trim();
}

const IGNORED_DIETARY_VALUES = new Set([
  "ninguna",
  "ninguno",
  "ninguna.",
  "ninguno.",
  "no",
  "n/a",
  "na",
  "-",
  "sin alergias",
  "sin restricciones",
]);

export function getKitchenAlerts(
  dietaryNotes?: string,
  orderNotes?: string
): { dietary?: string; orderNote?: string } {
  const cleanDietary = dietaryNotes?.trim() ?? "";
  const cleanOrder = orderNotes?.trim() ?? "";
  return {
    dietary:
      cleanDietary && !IGNORED_DIETARY_VALUES.has(cleanDietary.toLowerCase())
        ? cleanDietary
        : undefined,
    orderNote: cleanOrder || undefined,
  };
}

export function parseInstructionSteps(instructions: string): string[] {
  if (!instructions.trim()) return [];
  return instructions
    .split(/\r?\n+/)
    .map((line) => line.replace(/^\s*(?:\d+[\.\)\-]|[\-\*•])\s*/, "").trim())
    .filter(Boolean);
}

export function formatElapsedTime(isoDate?: string): string {
  if (!isoDate) return "";
  const ms = Date.now() - new Date(isoDate).getTime();
  if (ms < 60_000) return "Recién llegada";
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  if (hrs < 24) return remMins > 0 ? `Hace ${hrs}h ${remMins}m` : `Hace ${hrs}h`;
  const days = Math.floor(hrs / 24);
  return `Hace ${days}d`;
}

export function resolveOrderKitchenBlocks(
  order: Order,
  recipes: Recipe[],
  packages: ChristmasPackage[],
  ingredients: Ingredient[]
): ResolvedKitchenRecipeBlock[] {
  const blocks: ResolvedKitchenRecipeBlock[] = [];

  const collectRecipeIngredients = (
    recipe: Recipe,
    scale: number,
    visited: Set<string>,
    prefix: string
  ): ScaledKitchenIngredient[] => {
    if (visited.has(recipe.id)) return [];
    const nextVisited = new Set(visited);
    nextVisited.add(recipe.id);

    const rows: ScaledKitchenIngredient[] = [];
    for (const item of recipe.items) {
      const scaledQty = item.quantity * scale;
      if (item.ingredientId) {
        const ing = ingredients.find((i) => i.id === item.ingredientId);
        rows.push({
          key: `${prefix}-${item.id}`,
          name: ing?.name ?? "Insumo",
          quantity: Number(scaledQty.toFixed(2)),
          unit: item.unit,
          notes: item.notes,
          isSubrecipe: false,
          stockQuantity: ing?.stockQuantity,
          stockUnit: ing?.baseUnit,
        });
      } else if (item.subrecipeId) {
        const sub = recipes.find((r) => r.id === item.subrecipeId);
        if (sub) {
          rows.push({
            key: `${prefix}-sub-${item.id}`,
            name: `${sub.name} (Sub-receta)`,
            quantity: Number(scaledQty.toFixed(2)),
            unit: item.unit,
            notes: item.notes,
            isSubrecipe: true,
          });
          if (sub.yieldQuantity > 0) {
            const subScale = scaledQty / sub.yieldQuantity;
            const nested = collectRecipeIngredients(
              sub,
              subScale,
              nextVisited,
              `${prefix}-${item.id}`
            );
            rows.push(...nested);
          }
        }
      }
    }
    return rows;
  };

  for (const item of order.items) {
    if (item.packageId) {
      const pkg = packages.find((p) => p.id === item.packageId);
      if (pkg) {
        const extraIngs: ScaledKitchenIngredient[] = [];
        for (const pItem of pkg.items) {
          if (pItem.recipeId) {
            const rec = recipes.find((r) => r.id === pItem.recipeId);
            if (rec) {
              const mult = Number((pItem.quantity * item.quantity).toFixed(2));
              blocks.push({
                key: `${item.id}-${pItem.id}`,
                recipeId: rec.id,
                title: rec.name,
                packageBadge: `${item.quantity}× ${pkg.name}`,
                multiplier: mult,
                yieldLabel: `${formatKitchenQty(rec.yieldQuantity * mult)} ${rec.yieldUnit}`,
                prepMinutes: rec.prepMinutes,
                cookMinutes: rec.cookMinutes,
                instructions: rec.instructions,
                chefTips: rec.chefTips,
                itemNotes: pItem.notes || item.notes,
                ingredients: collectRecipeIngredients(
                  rec,
                  mult,
                  new Set(),
                  `${item.id}-${pItem.id}`
                ),
              });
            }
          } else if (pItem.ingredientId) {
            const ing = ingredients.find((i) => i.id === pItem.ingredientId);
            if (ing) {
              extraIngs.push({
                key: `${item.id}-extra-${pItem.id}`,
                name: ing.name,
                quantity: Number((pItem.quantity * item.quantity).toFixed(2)),
                unit: ing.baseUnit,
                notes: pItem.notes,
                isSubrecipe: false,
                stockQuantity: ing.stockQuantity,
                stockUnit: ing.baseUnit,
              });
            }
          }
        }
        if (extraIngs.length > 0) {
          blocks.push({
            key: `${item.id}-pkg-extras`,
            title: `Empaques y extras · ${pkg.name}`,
            packageBadge: `${item.quantity}× Paquete`,
            multiplier: item.quantity,
            prepMinutes: 0,
            cookMinutes: 0,
            instructions: "",
            chefTips: "",
            itemNotes: item.notes,
            ingredients: extraIngs,
          });
        }
      }
    } else if (item.recipeId) {
      const rec = recipes.find((r) => r.id === item.recipeId);
      if (rec) {
        blocks.push({
          key: item.id,
          recipeId: rec.id,
          title: rec.name,
          multiplier: item.quantity,
          yieldLabel: `${formatKitchenQty(rec.yieldQuantity * item.quantity)} ${rec.yieldUnit}`,
          prepMinutes: rec.prepMinutes,
          cookMinutes: rec.cookMinutes,
          instructions: rec.instructions,
          chefTips: rec.chefTips,
          itemNotes: item.notes,
          ingredients: collectRecipeIngredients(
            rec,
            item.quantity,
            new Set(),
            item.id
          ),
        });
      }
    } else if (item.customName) {
      blocks.push({
        key: item.id,
        title: item.customName,
        multiplier: item.quantity,
        prepMinutes: 0,
        cookMinutes: 0,
        instructions: "",
        chefTips: "",
        itemNotes: item.notes,
        ingredients: [],
      });
    }
  }

  return blocks;
}
