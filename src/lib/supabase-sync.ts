import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  BaseUnit,
  ChristmasPackage,
  Client,
  DeliveryType,
  Ingredient,
  IngredientCategory,
  KitchenStage,
  NotebookEntry,
  Order,
  OrderItem,
  OrderPayment,
  OrderStatus,
  PackageItem,
  PaymentMethod,
  PriceEntry,
  PriceEntryType,
  Recipe,
  RecipeCategory,
  RecipeIngredientItem,
  Season,
  SeasonStatus,
  ShoppingItem,
  Supplier,
  SupplierCategory,
  Transaction,
  TransactionCategory,
  TransactionType,
} from "@/types/gastrelia";

export interface FullRemoteData {
  seasons: Season[];
  suppliers: Supplier[];
  ingredients: Ingredient[];
  prices: PriceEntry[];
  notes: NotebookEntry[];
  recipes: Recipe[];
  packages: ChristmasPackage[];
  clients: Client[];
  orders: Order[];
  transactions: Transaction[];
  shoppingItems: ShoppingItem[];
}

export async function fetchAllFromSupabase(
  sb: SupabaseClient
): Promise<FullRemoteData> {
  const [
    seasonsRes,
    suppliersRes,
    ingredientsRes,
    pricesRes,
    notesRes,
    recipesRes,
    recipeItemsRes,
    packagesRes,
    packageItemsRes,
    clientsRes,
    ordersRes,
    orderItemsRes,
    orderPaymentsRes,
    transactionsRes,
    shoppingItemsRes,
  ] = await Promise.all([
    sb.from("seasons").select("*").order("year", { ascending: false }),
    sb.from("suppliers").select("*").order("created_at", { ascending: false }),
    sb.from("ingredients").select("*").order("created_at", { ascending: false }),
    sb
      .from("price_entries")
      .select("*")
      .order("recorded_at", { ascending: false }),
    sb.from("notes").select("*").order("updated_at", { ascending: false }),
    sb.from("recipes").select("*").order("created_at", { ascending: false }),
    sb.from("recipe_ingredients").select("*"),
    sb.from("packages").select("*").order("created_at", { ascending: false }),
    sb.from("package_items").select("*"),
    sb.from("clients").select("*").order("created_at", { ascending: false }),
    sb.from("orders").select("*").order("delivery_date", { ascending: true }),
    sb.from("order_items").select("*"),
    sb.from("order_payments").select("*").order("paid_at", { ascending: false }),
    sb.from("transactions").select("*").order("occurred_at", { ascending: false }),
    sb.from("shopping_items").select("*").order("created_at", { ascending: false }),
  ]);

  const seasons: Season[] = (seasonsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    year: r.year,
    startDate: r.start_date ?? undefined,
    endDate: r.end_date ?? undefined,
    status: r.status as SeasonStatus,
    notes: r.notes ?? "",
    createdAt: r.created_at,
  }));

  const suppliers: Supplier[] = (suppliersRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category as SupplierCategory,
    contactName: r.contact_name ?? "",
    phone: r.phone ?? "",
    whatsapp: r.whatsapp ?? "",
    location: r.location ?? "",
    hours: r.hours ?? "",
    paymentMethods: r.payment_methods ?? "",
    notes: r.notes ?? "",
    isFavorite: Boolean(r.is_favorite),
    createdAt: r.created_at,
  }));

  const ingredients: Ingredient[] = (ingredientsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category as IngredientCategory,
    baseUnit: r.base_unit as BaseUnit,
    stockQuantity: Number(r.stock_quantity ?? 0),
    preferredSupplierId: r.preferred_supplier_id ?? undefined,
    notes: r.notes ?? "",
    createdAt: r.created_at,
  }));

  const prices: PriceEntry[] = (pricesRes.data ?? []).map((r) => ({
    id: r.id,
    ingredientId: r.ingredient_id,
    supplierId: r.supplier_id ?? undefined,
    seasonId: r.season_id ?? undefined,
    price: Number(r.price),
    packageQuantity: Number(r.package_quantity),
    packageUnit: r.package_unit as BaseUnit,
    unitPrice: Number(r.unit_price),
    entryType: r.entry_type as PriceEntryType,
    recordedAt: r.recorded_at,
    notes: r.notes ?? "",
    receiptDataUrl: r.receipt_url ?? undefined,
    createdAt: r.created_at,
  }));

  const notes: NotebookEntry[] = (notesRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    content: r.content ?? "",
    tags: Array.isArray(r.tags) ? r.tags : [],
    seasonId: r.season_id ?? undefined,
    supplierId: r.supplier_id ?? undefined,
    ingredientId: r.ingredient_id ?? undefined,
    photoDataUrl: r.photo_url ?? undefined,
    isPinned: Boolean(r.is_pinned),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const itemsByRecipe = new Map<string, RecipeIngredientItem[]>();
  for (const row of recipeItemsRes.data ?? []) {
    const list = itemsByRecipe.get(row.recipe_id) ?? [];
    list.push({
      id: row.id,
      ingredientId: row.ingredient_id ?? undefined,
      subrecipeId: row.subrecipe_id ?? undefined,
      quantity: Number(row.quantity),
      unit: row.unit as BaseUnit,
      notes: row.notes ?? undefined,
    });
    itemsByRecipe.set(row.recipe_id, list);
  }

  const recipes: Recipe[] = (recipesRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    category: r.category as RecipeCategory,
    isSubrecipe: Boolean(r.is_subrecipe),
    yieldQuantity: Number(r.yield_quantity),
    yieldUnit: r.yield_unit ?? "porciones",
    prepMinutes: Number(r.prep_minutes ?? 0),
    cookMinutes: Number(r.cook_minutes ?? 0),
    targetMarginPct: Number(r.target_margin_pct ?? 45),
    salePrice: r.sale_price !== null ? Number(r.sale_price) : undefined,
    instructions: r.instructions ?? "",
    chefTips: r.chef_tips ?? "",
    items: itemsByRecipe.get(r.id) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const itemsByPkg = new Map<string, PackageItem[]>();
  for (const row of packageItemsRes.data ?? []) {
    const list = itemsByPkg.get(row.package_id) ?? [];
    list.push({
      id: row.id,
      recipeId: row.recipe_id ?? undefined,
      ingredientId: row.ingredient_id ?? undefined,
      quantity: Number(row.quantity),
      notes: row.notes ?? undefined,
    });
    itemsByPkg.set(row.package_id, list);
  }

  const packages: ChristmasPackage[] = (packagesRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description ?? "",
    servesPeople: Number(r.serves_people ?? 6),
    targetMarginPct: Number(r.target_margin_pct ?? 45),
    salePrice: Number(r.sale_price ?? 0),
    isActive: Boolean(r.is_active),
    items: itemsByPkg.get(r.id) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const clients: Client[] = (clientsRes.data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    phone: r.phone ?? "",
    whatsapp: r.whatsapp ?? "",
    address: r.address ?? "",
    dietaryNotes: r.dietary_notes ?? "",
    notes: r.notes ?? "",
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const itemsByOrder = new Map<string, OrderItem[]>();
  for (const row of orderItemsRes.data ?? []) {
    const list = itemsByOrder.get(row.order_id) ?? [];
    list.push({
      id: row.id,
      packageId: row.package_id ?? undefined,
      recipeId: row.recipe_id ?? undefined,
      customName: row.custom_name ?? undefined,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
      notes: row.notes ?? undefined,
    });
    itemsByOrder.set(row.order_id, list);
  }

  const paymentsByOrder = new Map<string, OrderPayment[]>();
  for (const row of orderPaymentsRes.data ?? []) {
    const list = paymentsByOrder.get(row.order_id) ?? [];
    list.push({
      id: row.id,
      amount: Number(row.amount),
      method: row.method as PaymentMethod,
      paidAt: row.paid_at,
      notes: row.notes ?? undefined,
      createdAt: row.created_at,
    });
    paymentsByOrder.set(row.order_id, list);
  }

  const orders: Order[] = (ordersRes.data ?? []).map((r) => ({
    id: r.id,
    seasonId: r.season_id,
    clientId: r.client_id,
    status: r.status as OrderStatus,
    kitchenStage: (r.kitchen_stage as KitchenStage | null) ?? undefined,
    kitchenPriority: Number(r.kitchen_priority ?? 0),
    kitchenSentAt: r.kitchen_sent_at ?? undefined,
    deliveryDate: r.delivery_date ?? undefined,
    deliveryTime: r.delivery_time ?? "",
    deliveryType: r.delivery_type as DeliveryType,
    deliveryAddress: r.delivery_address ?? "",
    totalAmount: Number(r.total_amount ?? 0),
    notes: r.notes ?? "",
    items: itemsByOrder.get(r.id) ?? [],
    payments: paymentsByOrder.get(r.id) ?? [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const transactions: Transaction[] = (transactionsRes.data ?? []).map((r) => ({
    id: r.id,
    seasonId: r.season_id,
    type: r.type as TransactionType,
    category: r.category as TransactionCategory,
    amount: Number(r.amount),
    paymentMethod: r.payment_method as PaymentMethod,
    occurredAt: r.occurred_at,
    supplierId: r.supplier_id ?? undefined,
    description: r.description ?? "",
    receiptDataUrl: r.receipt_url ?? undefined,
    createdAt: r.created_at,
  }));

  const shoppingItems: ShoppingItem[] = (shoppingItemsRes.data ?? []).map(
    (r) => ({
      id: r.id,
      seasonId: r.season_id,
      ingredientId: r.ingredient_id,
      supplierId: r.supplier_id ?? undefined,
      quantity: Number(r.quantity),
      unit: r.unit as BaseUnit,
      isPurchased: Boolean(r.is_purchased),
      paidAmount:
        r.paid_amount !== null && r.paid_amount !== undefined
          ? Number(r.paid_amount)
          : undefined,
      transactionId: r.transaction_id ?? undefined,
      notes: r.notes ?? "",
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    })
  );

  return {
    seasons,
    suppliers,
    ingredients,
    prices,
    notes,
    recipes,
    packages,
    clients,
    orders,
    transactions,
    shoppingItems,
  };
}

// ============================================================================
// Write helpers (optimistic background persistence)
// ============================================================================

export async function sbInsertSeason(sb: SupabaseClient, s: Season) {
  await sb.from("seasons").insert({
    id: s.id,
    name: s.name,
    year: s.year,
    start_date: s.startDate ?? null,
    end_date: s.endDate ?? null,
    status: s.status,
    notes: s.notes,
  });
}

export async function sbUpdateSeason(
  sb: SupabaseClient,
  id: string,
  patch: Partial<Season>
) {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.year !== undefined) row.year = patch.year;
  if (patch.status !== undefined) row.status = patch.status;
  if (patch.notes !== undefined) row.notes = patch.notes;
  await sb.from("seasons").update(row).eq("id", id);
}

export async function sbDeleteSeason(sb: SupabaseClient, id: string) {
  await sb.from("seasons").delete().eq("id", id);
}

export async function sbInsertSupplier(sb: SupabaseClient, s: Supplier) {
  await sb.from("suppliers").insert({
    id: s.id,
    name: s.name,
    category: s.category,
    contact_name: s.contactName,
    phone: s.phone,
    whatsapp: s.whatsapp,
    location: s.location,
    hours: s.hours,
    payment_methods: s.paymentMethods,
    notes: s.notes,
    is_favorite: s.isFavorite,
  });
}

export async function sbUpdateSupplier(
  sb: SupabaseClient,
  id: string,
  patch: Partial<Supplier>
) {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.contactName !== undefined) row.contact_name = patch.contactName;
  if (patch.phone !== undefined) row.phone = patch.phone;
  if (patch.whatsapp !== undefined) row.whatsapp = patch.whatsapp;
  if (patch.location !== undefined) row.location = patch.location;
  if (patch.hours !== undefined) row.hours = patch.hours;
  if (patch.paymentMethods !== undefined)
    row.payment_methods = patch.paymentMethods;
  if (patch.notes !== undefined) row.notes = patch.notes;
  if (patch.isFavorite !== undefined) row.is_favorite = patch.isFavorite;
  await sb.from("suppliers").update(row).eq("id", id);
}

export async function sbDeleteSupplier(sb: SupabaseClient, id: string) {
  await sb.from("suppliers").delete().eq("id", id);
}

export async function sbInsertIngredient(sb: SupabaseClient, i: Ingredient) {
  await sb.from("ingredients").insert({
    id: i.id,
    name: i.name,
    category: i.category,
    base_unit: i.baseUnit,
    stock_quantity: i.stockQuantity ?? 0,
    preferred_supplier_id: i.preferredSupplierId ?? null,
    notes: i.notes,
  });
}

export async function sbUpdateIngredient(
  sb: SupabaseClient,
  id: string,
  patch: Partial<Ingredient>
) {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.baseUnit !== undefined) row.base_unit = patch.baseUnit;
  if (patch.stockQuantity !== undefined) row.stock_quantity = patch.stockQuantity;
  if (patch.preferredSupplierId !== undefined)
    row.preferred_supplier_id = patch.preferredSupplierId ?? null;
  if (patch.notes !== undefined) row.notes = patch.notes;
  await sb.from("ingredients").update(row).eq("id", id);
}

export async function sbDeleteIngredient(sb: SupabaseClient, id: string) {
  await sb.from("ingredients").delete().eq("id", id);
}

export async function sbInsertPriceEntry(sb: SupabaseClient, p: PriceEntry) {
  await sb.from("price_entries").insert({
    id: p.id,
    ingredient_id: p.ingredientId,
    supplier_id: p.supplierId ?? null,
    season_id: p.seasonId ?? null,
    price: p.price,
    package_quantity: p.packageQuantity,
    package_unit: p.packageUnit,
    unit_price: p.unitPrice,
    entry_type: p.entryType,
    recorded_at: p.recordedAt,
    notes: p.notes,
    receipt_url: p.receiptDataUrl ?? null,
  });
}

export async function sbDeletePriceEntry(sb: SupabaseClient, id: string) {
  await sb.from("price_entries").delete().eq("id", id);
}

export async function sbInsertNote(sb: SupabaseClient, n: NotebookEntry) {
  await sb.from("notes").insert({
    id: n.id,
    title: n.title,
    content: n.content,
    tags: n.tags,
    season_id: n.seasonId ?? null,
    supplier_id: n.supplierId ?? null,
    ingredient_id: n.ingredientId ?? null,
    photo_url: n.photoDataUrl ?? null,
    is_pinned: n.isPinned,
  });
}

export async function sbUpdateNote(
  sb: SupabaseClient,
  id: string,
  patch: Partial<NotebookEntry>
) {
  const row: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (patch.title !== undefined) row.title = patch.title;
  if (patch.content !== undefined) row.content = patch.content;
  if (patch.tags !== undefined) row.tags = patch.tags;
  if (patch.isPinned !== undefined) row.is_pinned = patch.isPinned;
  await sb.from("notes").update(row).eq("id", id);
}

export async function sbDeleteNote(sb: SupabaseClient, id: string) {
  await sb.from("notes").delete().eq("id", id);
}

export async function sbUpsertRecipe(sb: SupabaseClient, r: Recipe) {
  await sb.from("recipes").upsert({
    id: r.id,
    name: r.name,
    category: r.category,
    is_subrecipe: r.isSubrecipe,
    yield_quantity: r.yieldQuantity,
    yield_unit: r.yieldUnit,
    prep_minutes: r.prepMinutes,
    cook_minutes: r.cookMinutes,
    target_margin_pct: r.targetMarginPct,
    sale_price: r.salePrice ?? null,
    instructions: r.instructions,
    chef_tips: r.chefTips,
    updated_at: new Date().toISOString(),
  });

  await sb.from("recipe_ingredients").delete().eq("recipe_id", r.id);
  if (r.items.length > 0) {
    await sb.from("recipe_ingredients").insert(
      r.items.map((it) => ({
        recipe_id: r.id,
        ingredient_id: it.ingredientId ?? null,
        subrecipe_id: it.subrecipeId ?? null,
        quantity: it.quantity,
        unit: it.unit,
        notes: it.notes ?? "",
      }))
    );
  }
}

export async function sbDeleteRecipe(sb: SupabaseClient, id: string) {
  await sb.from("recipes").delete().eq("id", id);
}

export async function sbUpsertPackage(sb: SupabaseClient, p: ChristmasPackage) {
  await sb.from("packages").upsert({
    id: p.id,
    name: p.name,
    description: p.description,
    serves_people: p.servesPeople,
    target_margin_pct: p.targetMarginPct,
    sale_price: p.salePrice,
    is_active: p.isActive,
    updated_at: new Date().toISOString(),
  });

  await sb.from("package_items").delete().eq("package_id", p.id);
  if (p.items.length > 0) {
    await sb.from("package_items").insert(
      p.items.map((it) => ({
        package_id: p.id,
        recipe_id: it.recipeId ?? null,
        ingredient_id: it.ingredientId ?? null,
        quantity: it.quantity,
        notes: it.notes ?? "",
      }))
    );
  }
}

export async function sbDeletePackage(sb: SupabaseClient, id: string) {
  await sb.from("packages").delete().eq("id", id);
}

// Fase 3: Clients, Orders & Payments
export async function sbUpsertClient(sb: SupabaseClient, c: Client) {
  await sb.from("clients").upsert({
    id: c.id,
    name: c.name,
    phone: c.phone,
    whatsapp: c.whatsapp,
    address: c.address,
    dietary_notes: c.dietaryNotes,
    notes: c.notes,
    updated_at: new Date().toISOString(),
  });
}

export async function sbDeleteClient(sb: SupabaseClient, id: string) {
  await sb.from("clients").delete().eq("id", id);
}

export async function sbUpsertOrder(sb: SupabaseClient, o: Order) {
  await sb.from("orders").upsert({
    id: o.id,
    season_id: o.seasonId,
    client_id: o.clientId,
    status: o.status,
    kitchen_stage: o.kitchenStage ?? null,
    kitchen_priority: o.kitchenPriority ?? 0,
    kitchen_sent_at: o.kitchenSentAt ?? null,
    delivery_date: o.deliveryDate ?? null,
    delivery_time: o.deliveryTime,
    delivery_type: o.deliveryType,
    delivery_address: o.deliveryAddress,
    total_amount: o.totalAmount,
    notes: o.notes,
    updated_at: new Date().toISOString(),
  });

  await sb.from("order_items").delete().eq("order_id", o.id);
  if (o.items.length > 0) {
    await sb.from("order_items").insert(
      o.items.map((it) => ({
        order_id: o.id,
        package_id: it.packageId ?? null,
        recipe_id: it.recipeId ?? null,
        custom_name: it.customName ?? "",
        quantity: it.quantity,
        unit_price: it.unitPrice,
        notes: it.notes ?? "",
      }))
    );
  }
}

export async function sbPatchOrdersKitchen(
  sb: SupabaseClient,
  patches: {
    id: string;
    status: OrderStatus;
    kitchenStage?: KitchenStage;
    kitchenPriority: number;
    kitchenSentAt?: string;
  }[]
) {
  const now = new Date().toISOString();
  await Promise.all(
    patches.map((p) =>
      sb
        .from("orders")
        .update({
          status: p.status,
          kitchen_stage: p.kitchenStage ?? null,
          kitchen_priority: p.kitchenPriority,
          kitchen_sent_at: p.kitchenSentAt ?? null,
          updated_at: now,
        })
        .eq("id", p.id)
    )
  );
}

export async function sbDeleteOrder(sb: SupabaseClient, id: string) {
  await sb.from("orders").delete().eq("id", id);
}

export async function sbInsertOrderPayment(
  sb: SupabaseClient,
  orderId: string,
  p: OrderPayment
) {
  await sb.from("order_payments").insert({
    id: p.id,
    order_id: orderId,
    amount: p.amount,
    method: p.method,
    paid_at: p.paidAt,
    notes: p.notes ?? "",
  });
}

export async function sbDeleteOrderPayment(sb: SupabaseClient, id: string) {
  await sb.from("order_payments").delete().eq("id", id);
}

// Fase 4: Transactions
export async function sbUpsertTransaction(
  sb: SupabaseClient,
  t: Transaction
) {
  await sb.from("transactions").upsert({
    id: t.id,
    season_id: t.seasonId,
    type: t.type,
    category: t.category,
    amount: t.amount,
    payment_method: t.paymentMethod,
    occurred_at: t.occurredAt,
    supplier_id: t.supplierId ?? null,
    description: t.description,
    receipt_url: t.receiptDataUrl ?? null,
  });
}

export async function sbInsertTransaction(
  sb: SupabaseClient,
  t: Transaction
) {
  await sbUpsertTransaction(sb, t);
}

export async function sbDeleteTransaction(sb: SupabaseClient, id: string) {
  await sb.from("transactions").delete().eq("id", id);
}

// Shopping Items
export async function sbUpsertShoppingItem(
  sb: SupabaseClient,
  item: ShoppingItem
) {
  await sb.from("shopping_items").upsert({
    id: item.id,
    season_id: item.seasonId,
    ingredient_id: item.ingredientId,
    supplier_id: item.supplierId ?? null,
    quantity: item.quantity,
    unit: item.unit,
    is_purchased: item.isPurchased,
    paid_amount: item.paidAmount ?? null,
    transaction_id: item.transactionId ?? null,
    notes: item.notes,
    updated_at: new Date().toISOString(),
  });
}

export async function sbDeleteShoppingItem(sb: SupabaseClient, id: string) {
  await sb.from("shopping_items").delete().eq("id", id);
}

/**
 * Si la base de datos remota está completamente vacía, inserta los datos de
 * ejemplo con UUIDs reales para que la app arranque lista para probarse.
 */
export async function seedRemoteDatabase(
  sb: SupabaseClient,
  seed: FullRemoteData
): Promise<FullRemoteData> {
  const idMap = new Map<string, string>();
  const mapId = (oldId?: string): string | undefined => {
    if (!oldId) return undefined;
    let mapped = idMap.get(oldId);
    if (!mapped) {
      mapped = crypto.randomUUID();
      idMap.set(oldId, mapped);
    }
    return mapped;
  };

  const seasons: Season[] = seed.seasons.map((s) => ({
    ...s,
    id: mapId(s.id)!,
  }));
  const suppliers: Supplier[] = seed.suppliers.map((s) => ({
    ...s,
    id: mapId(s.id)!,
  }));
  const ingredients: Ingredient[] = seed.ingredients.map((i) => ({
    ...i,
    id: mapId(i.id)!,
    preferredSupplierId: mapId(i.preferredSupplierId),
  }));
  const prices: PriceEntry[] = seed.prices.map((p) => ({
    ...p,
    id: mapId(p.id)!,
    ingredientId: mapId(p.ingredientId)!,
    supplierId: mapId(p.supplierId),
    seasonId: mapId(p.seasonId),
  }));
  const notes: NotebookEntry[] = seed.notes.map((n) => ({
    ...n,
    id: mapId(n.id)!,
    seasonId: mapId(n.seasonId),
    supplierId: mapId(n.supplierId),
    ingredientId: mapId(n.ingredientId),
  }));

  // Map all recipe IDs first so subrecipe references resolve cleanly
  seed.recipes.forEach((r) => mapId(r.id));
  const recipes: Recipe[] = seed.recipes.map((r) => ({
    ...r,
    id: mapId(r.id)!,
    items: r.items.map((it) => ({
      ...it,
      id: crypto.randomUUID(),
      ingredientId: mapId(it.ingredientId),
      subrecipeId: mapId(it.subrecipeId),
    })),
  }));

  const packages: ChristmasPackage[] = seed.packages.map((p) => ({
    ...p,
    id: mapId(p.id)!,
    items: p.items.map((it) => ({
      ...it,
      id: crypto.randomUUID(),
      recipeId: mapId(it.recipeId),
      ingredientId: mapId(it.ingredientId),
    })),
  }));

  // Insert in FK-safe order
  for (const s of seasons) await sbInsertSeason(sb, s);
  for (const sup of suppliers) await sbInsertSupplier(sb, sup);
  for (const ing of ingredients) await sbInsertIngredient(sb, ing);
  for (const pr of prices) await sbInsertPriceEntry(sb, pr);
  for (const n of notes) await sbInsertNote(sb, n);

  // Sub-recipes first, then main recipes
  const orderedRecipes = [
    ...recipes.filter((r) => r.isSubrecipe),
    ...recipes.filter((r) => !r.isSubrecipe),
  ];
  for (const rec of orderedRecipes) await sbUpsertRecipe(sb, rec);
  for (const pkg of packages) await sbUpsertPackage(sb, pkg);

  const clients: Client[] = seed.clients.map((c) => ({
    ...c,
    id: mapId(c.id)!,
  }));
  const orders: Order[] = seed.orders.map((o) => ({
    ...o,
    id: mapId(o.id)!,
    seasonId: mapId(o.seasonId)!,
    clientId: mapId(o.clientId)!,
    items: o.items.map((it) => ({
      ...it,
      id: crypto.randomUUID(),
      packageId: mapId(it.packageId),
      recipeId: mapId(it.recipeId),
    })),
    payments: o.payments.map((p) => ({
      ...p,
      id: crypto.randomUUID(),
    })),
  }));

  for (const cli of clients) await sbUpsertClient(sb, cli);
  for (const ord of orders) {
    await sbUpsertOrder(sb, ord);
    for (const pay of ord.payments) {
      await sbInsertOrderPayment(sb, ord.id, pay);
    }
  }

  const transactions: Transaction[] = seed.transactions.map((t) => ({
    ...t,
    id: mapId(t.id)!,
    seasonId: mapId(t.seasonId)!,
    supplierId: mapId(t.supplierId),
  }));
  for (const tx of transactions) await sbInsertTransaction(sb, tx);

  const shoppingItems: ShoppingItem[] = [];

  return {
    seasons,
    suppliers,
    ingredients,
    prices,
    notes,
    recipes,
    packages,
    clients,
    orders,
    transactions,
    shoppingItems,
  };
}
