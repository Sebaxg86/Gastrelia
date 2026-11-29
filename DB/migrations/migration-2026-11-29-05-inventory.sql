-- ============================================================================
-- Migration: 2026-11-29 (05) — Inventario de Insumos
-- Agrega stock_quantity a public.ingredients para descontar existencias en compras
-- ============================================================================

alter table public.ingredients
  add column if not exists stock_quantity numeric(12, 3) not null default 0;
