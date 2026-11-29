-- ============================================================================
-- Migration: 2026-11-29 (01) — Esquema Inicial (Fase 1)
-- Tablas: seasons, suppliers, ingredients, price_entries, notes
-- ============================================================================

create extension if not exists "pgcrypto";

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

create table if not exists public.ingredients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null default 'otros',
  base_unit text not null default 'kg' check (base_unit in ('kg', 'g', 'L', 'ml', 'pza', 'paquete', 'caja')),
  preferred_supplier_id uuid references public.suppliers(id) on delete set null,
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
