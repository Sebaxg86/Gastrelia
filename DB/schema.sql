-- ============================================================================
-- GASTRELIA — Esquema Actualizado de Base de Datos (PostgreSQL / Supabase)
-- Última actualización: 2026-11-30 (Sistema de Comandas / Kanban de Cocina)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. TEMPORADAS
-- ----------------------------------------------------------------------------
create table if not exists public.seasons (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  year integer not null,
  start_date date,
  end_date date,
  status text not null default 'planning' check (status in ('planning', 'active', 'closed')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. PROVEEDORES
-- ----------------------------------------------------------------------------
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'otros',
  contact_name text default '',
  phone text default '',
  whatsapp text default '',
  location text default '',
  hours text default '',
  payment_methods text default '',
  notes text default '',
  photo_url text,
  is_favorite boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. INSUMOS (Ingredientes, empaques y consumibles)
-- ----------------------------------------------------------------------------
create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'otros',
  base_unit text not null default 'kg' check (base_unit in ('kg', 'g', 'L', 'ml', 'pza', 'paquete', 'caja')),
  stock_quantity numeric(12, 3) not null default 0,
  preferred_supplier_id uuid references public.suppliers(id) on delete set null,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. VERSIONAMIENTO / HISTORIAL DE PRECIOS
-- ----------------------------------------------------------------------------
create table if not exists public.price_entries (
  id uuid primary key default gen_random_uuid(),
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  season_id uuid references public.seasons(id) on delete set null,
  price numeric(12, 2) not null,
  package_quantity numeric(12, 3) not null default 1,
  package_unit text not null default 'kg',
  unit_price numeric(12, 4) not null,
  entry_type text not null default 'purchase' check (entry_type in ('quote', 'purchase')),
  recorded_at date not null default current_date,
  notes text default '',
  receipt_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_price_entries_ingredient on public.price_entries(ingredient_id, recorded_at desc);
create index if not exists idx_price_entries_supplier on public.price_entries(supplier_id);
create index if not exists idx_price_entries_season on public.price_entries(season_id);

-- ----------------------------------------------------------------------------
-- 5. CUADERNO DIGITAL / BITÁCORA
-- ----------------------------------------------------------------------------
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null default '',
  tags text[] not null default '{}',
  season_id uuid references public.seasons(id) on delete set null,
  supplier_id uuid references public.suppliers(id) on delete set null,
  ingredient_id uuid references public.ingredients(id) on delete set null,
  photo_url text,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 6. RECETARIO, SUB-RECETAS Y ESCANDALLOS (Fase 2)
-- ----------------------------------------------------------------------------
create table if not exists public.recipes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'plato_fuerte' check (
    category in ('plato_fuerte', 'guarnicion', 'ensalada', 'salsa_adobo', 'postre', 'subreceta')
  ),
  is_subrecipe boolean not null default false,
  yield_quantity numeric(10, 2) not null default 1,
  yield_unit text not null default 'porciones',
  prep_minutes integer not null default 0,
  cook_minutes integer not null default 0,
  target_margin_pct numeric(5, 2) not null default 45,
  sale_price numeric(12, 2),
  instructions text default '',
  chef_tips text default '',
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete cascade,
  subrecipe_id uuid references public.recipes(id) on delete cascade,
  quantity numeric(12, 3) not null,
  unit text not null,
  notes text default '',
  constraint chk_recipe_item_source check (
    (ingredient_id is not null and subrecipe_id is null) or
    (ingredient_id is null and subrecipe_id is not null)
  )
);

create index if not exists idx_recipe_ingredients_recipe on public.recipe_ingredients(recipe_id);

-- ----------------------------------------------------------------------------
-- 7. PAQUETES / MENÚS NAVIDEÑOS (COMBOS) (Fase 2)
-- ----------------------------------------------------------------------------
create table if not exists public.packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  serves_people integer not null default 6,
  target_margin_pct numeric(5, 2) not null default 45,
  sale_price numeric(12, 2) not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.package_items (
  id uuid primary key default gen_random_uuid(),
  package_id uuid not null references public.packages(id) on delete cascade,
  recipe_id uuid references public.recipes(id) on delete cascade,
  ingredient_id uuid references public.ingredients(id) on delete cascade,
  quantity numeric(12, 3) not null default 1,
  notes text default '',
  constraint chk_package_item_source check (
    (recipe_id is not null and ingredient_id is null) or
    (recipe_id is null and ingredient_id is not null)
  )
);

create index if not exists idx_package_items_package on public.package_items(package_id);

-- ----------------------------------------------------------------------------
-- 8. CLIENTES Y PEDIDOS (CRM NAVIDEÑO) (Fase 3)
-- ----------------------------------------------------------------------------
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text default '',
  whatsapp text default '',
  address text default '',
  dietary_notes text default '',
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  client_id uuid not null references public.clients(id) on delete restrict,
  status text not null default 'quoted' check (
    status in ('quoted', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled')
  ),
  kitchen_stage text default null check (kitchen_stage in ('queued', 'cooking', 'ready')),
  kitchen_priority integer not null default 0,
  kitchen_sent_at timestamptz,
  delivery_date date,
  delivery_time text default '',
  delivery_type text not null default 'pickup' check (delivery_type in ('pickup', 'delivery')),
  delivery_address text default '',
  total_amount numeric(12, 2) not null default 0,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_season on public.orders(season_id);
create index if not exists idx_orders_client on public.orders(client_id);
create index if not exists idx_orders_kitchen on public.orders(season_id, kitchen_stage, kitchen_priority);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  package_id uuid references public.packages(id) on delete set null,
  recipe_id uuid references public.recipes(id) on delete set null,
  custom_name text default '',
  quantity numeric(10, 2) not null default 1,
  unit_price numeric(12, 2) not null default 0,
  notes text default ''
);

create index if not exists idx_order_items_order on public.order_items(order_id);

create table if not exists public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  amount numeric(12, 2) not null,
  method text not null default 'transferencia' check (method in ('efectivo', 'transferencia', 'tarjeta')),
  paid_at date not null default current_date,
  notes text default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_order_payments_order on public.order_payments(order_id);

-- ----------------------------------------------------------------------------
-- 9. CONTABILIDAD: INGRESOS Y EGRESOS (Fase 4)
-- ----------------------------------------------------------------------------
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  type text not null check (type in ('income', 'expense')),
  category text not null default 'insumos' check (
    category in (
      'insumos',
      'empaques',
      'gas_servicios',
      'ayudantes',
      'envios',
      'marketing',
      'venta_extra',
      'otros'
    )
  ),
  amount numeric(12, 2) not null,
  payment_method text not null default 'efectivo' check (
    payment_method in ('efectivo', 'transferencia', 'tarjeta')
  ),
  occurred_at date not null default current_date,
  supplier_id uuid references public.suppliers(id) on delete set null,
  description text default '',
  receipt_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_transactions_season on public.transactions(season_id, occurred_at desc);

-- ----------------------------------------------------------------------------
-- 10. LISTA DE COMPRAS PERSISTENTE
-- ----------------------------------------------------------------------------
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  quantity numeric(12, 3) not null default 1,
  unit text not null default 'kg',
  is_purchased boolean not null default false,
  paid_amount numeric(12, 2) default null,
  transaction_id uuid references public.transactions(id) on delete set null,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shopping_items_season on public.shopping_items(season_id, is_purchased);
create index if not exists idx_shopping_items_transaction on public.shopping_items(transaction_id);

-- ----------------------------------------------------------------------------
-- 11. PERFILES Y SEGURIDAD MULTI-USUARIO (RLS POR `auth.uid()`)
-- Ver migración `DB/migrations/migration-2026-12-01-02-auth-rls.sql`:
--   - `public.profiles` sincronizada por trigger desde `auth.users`
--   - Columna `user_id uuid references auth.users(id) on delete cascade default auth.uid()` en las 11 tablas principales
--   - `revoke all ... from anon, public` + `enable/force row level security` en las 16 tablas
--   - Políticas estrictas por propietario en tablas principales e hijas
--   - Función `public.claim_legacy_workspace()` de un solo uso para el propietario inicial
-- ----------------------------------------------------------------------------
