-- ============================================================================
-- GASTRELIA — Migración 2026-11-30-01: Sistema de Comandas / Kanban de Cocina
-- ============================================================================

alter table public.orders
  add column if not exists kitchen_stage text default null
    check (kitchen_stage in ('queued', 'cooking', 'ready')),
  add column if not exists kitchen_priority integer not null default 0,
  add column if not exists kitchen_sent_at timestamptz;

create index if not exists idx_orders_kitchen
  on public.orders(season_id, kitchen_stage, kitchen_priority);

-- Backfill pedidos que ya estaban en preparación o listos para entrega
update public.orders
set
  kitchen_stage = 'cooking',
  kitchen_sent_at = coalesce(kitchen_sent_at, updated_at, now())
where status = 'preparing' and kitchen_stage is null;

update public.orders
set
  kitchen_stage = 'ready',
  kitchen_sent_at = coalesce(kitchen_sent_at, updated_at, now())
where status = 'ready' and kitchen_stage is null;
