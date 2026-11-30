-- ============================================================================
-- Migration: 2026-11-29 (06) — Lista de Compras Persistente (Manual + Pedidos)
-- Tabla: shopping_items
-- ============================================================================

create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  season_id uuid not null references public.seasons(id) on delete cascade,
  ingredient_id uuid not null references public.ingredients(id) on delete cascade,
  supplier_id uuid references public.suppliers(id) on delete set null,
  quantity numeric(12, 3) not null default 1,
  unit text not null default 'kg',
  is_purchased boolean not null default false,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_shopping_items_season on public.shopping_items(season_id, is_purchased);
