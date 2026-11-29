-- ============================================================================
-- Migration: 2026-11-29 (03) — Clientes, Pedidos, Items y Anticipos (Fase 3)
-- Tablas: clients, orders, order_items, order_payments
-- ============================================================================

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
