-- ============================================================================
-- Migration: 2026-11-29 (02) — Recetario, Sub-recetas y Paquetes Navideños (Fase 2)
-- Tablas: recipes, recipe_ingredients, packages, package_items
-- ============================================================================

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
