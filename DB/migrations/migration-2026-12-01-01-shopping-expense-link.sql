-- ============================================================================
-- Gastrelia · Migración: Vínculo entre Lista de Compras y Egresos en Finanzas
-- Permite registrar el monto pagado al tachar una compra y enlazarlo
-- automáticamente con el egreso correspondiente en `transactions` (reversible).
-- ============================================================================

alter table public.shopping_items
  add column if not exists paid_amount numeric(12, 2) default null,
  add column if not exists transaction_id uuid references public.transactions(id) on delete set null;

create index if not exists idx_shopping_items_transaction
  on public.shopping_items(transaction_id);
