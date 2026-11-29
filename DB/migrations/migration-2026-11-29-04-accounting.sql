-- ============================================================================
-- Migration: 2026-11-29 (04) — Contabilidad: Ingresos y Egresos (Fase 4)
-- Tabla: transactions
-- ============================================================================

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
