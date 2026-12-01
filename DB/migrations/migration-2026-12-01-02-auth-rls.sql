-- ============================================================================
-- Gastrelia · Migración: Autenticación, Perfiles y Seguridad Multi-Usuario (RLS)
-- Protege TODAS las tablas con Row Level Security (RLS) estricto por `auth.uid()`,
-- revoca acceso público (`anon`) y provee `claim_legacy_workspace()` para migrar
-- de forma segura los datos existentes al primer propietario que inicie sesión.
-- ============================================================================

-- 1. Tabla de perfiles sincronizada con auth.users (Google OAuth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text default '',
  full_name text default '',
  avatar_url text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_auth_user_upsert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    coalesce(
      new.raw_user_meta_data ->> 'avatar_url',
      new.raw_user_meta_data ->> 'picture',
      ''
    )
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end,
        avatar_url = case when excluded.avatar_url <> '' then excluded.avatar_url else public.profiles.avatar_url end,
        updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert or update on auth.users
  for each row execute procedure public.handle_auth_user_upsert();

-- 2. Columna `user_id` con default `auth.uid()` en todas las tablas principales
alter table public.seasons        add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.suppliers      add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.ingredients    add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.price_entries  add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.notes          add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.recipes        add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.packages       add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.clients        add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.orders         add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.transactions   add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();
alter table public.shopping_items add column if not exists user_id uuid references auth.users(id) on delete cascade default auth.uid();

-- Índices por propietario para consultas rápidas bajo RLS
create index if not exists idx_seasons_user        on public.seasons(user_id);
create index if not exists idx_suppliers_user      on public.suppliers(user_id);
create index if not exists idx_ingredients_user    on public.ingredients(user_id);
create index if not exists idx_price_entries_user  on public.price_entries(user_id);
create index if not exists idx_notes_user          on public.notes(user_id);
create index if not exists idx_recipes_user        on public.recipes(user_id);
create index if not exists idx_packages_user       on public.packages(user_id);
create index if not exists idx_clients_user        on public.clients(user_id);
create index if not exists idx_orders_user         on public.orders(user_id);
create index if not exists idx_transactions_user   on public.transactions(user_id);
create index if not exists idx_shopping_items_user on public.shopping_items(user_id);

-- 3. Revocar todo acceso anónimo y habilitar RLS forzado en TODAS las tablas
revoke all on all tables in schema public from anon, public;
grant select, insert, update, delete on
  public.profiles,
  public.seasons,
  public.suppliers,
  public.ingredients,
  public.price_entries,
  public.notes,
  public.recipes,
  public.recipe_ingredients,
  public.packages,
  public.package_items,
  public.clients,
  public.orders,
  public.order_items,
  public.order_payments,
  public.transactions,
  public.shopping_items
to authenticated;

alter table public.profiles           enable row level security;
alter table public.seasons            enable row level security;
alter table public.suppliers          enable row level security;
alter table public.ingredients        enable row level security;
alter table public.price_entries      enable row level security;
alter table public.notes              enable row level security;
alter table public.recipes            enable row level security;
alter table public.recipe_ingredients enable row level security;
alter table public.packages           enable row level security;
alter table public.package_items      enable row level security;
alter table public.clients            enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.order_payments     enable row level security;
alter table public.transactions       enable row level security;
alter table public.shopping_items     enable row level security;

alter table public.profiles           force row level security;
alter table public.seasons            force row level security;
alter table public.suppliers          force row level security;
alter table public.ingredients        force row level security;
alter table public.price_entries      force row level security;
alter table public.notes              force row level security;
alter table public.recipes            force row level security;
alter table public.recipe_ingredients force row level security;
alter table public.packages           force row level security;
alter table public.package_items      force row level security;
alter table public.clients            force row level security;
alter table public.orders             force row level security;
alter table public.order_items        force row level security;
alter table public.order_payments     force row level security;
alter table public.transactions       force row level security;
alter table public.shopping_items     force row level security;

-- 4. Políticas RLS estrictas en `profiles`
drop policy if exists "profiles_owner_select" on public.profiles;
drop policy if exists "profiles_owner_update" on public.profiles;
create policy "profiles_owner_select" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles_owner_update" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- 5. Políticas RLS estrictas en las 11 tablas principales (`auth.uid() = user_id`)
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'seasons',
    'suppliers',
    'ingredients',
    'price_entries',
    'notes',
    'recipes',
    'packages',
    'clients',
    'orders',
    'transactions',
    'shopping_items'
  ] loop
    execute format('drop policy if exists %I on public.%I', tbl || '_owner_all', tbl);
    execute format(
      'create policy %I on public.%I for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      tbl || '_owner_all',
      tbl
    );
  end loop;
end $$;

-- 6. Políticas RLS estrictas en tablas hijas (validando propiedad del padre y referencias)
drop policy if exists "recipe_ingredients_owner_all" on public.recipe_ingredients;
create policy "recipe_ingredients_owner_all" on public.recipe_ingredients
  for all to authenticated
  using (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_ingredients.recipe_id and r.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.recipes r
      where r.id = recipe_ingredients.recipe_id and r.user_id = auth.uid()
    )
    and (
      recipe_ingredients.ingredient_id is null
      or exists (
        select 1 from public.ingredients i
        where i.id = recipe_ingredients.ingredient_id and i.user_id = auth.uid()
      )
    )
    and (
      recipe_ingredients.subrecipe_id is null
      or exists (
        select 1 from public.recipes sr
        where sr.id = recipe_ingredients.subrecipe_id and sr.user_id = auth.uid()
      )
    )
  );

drop policy if exists "package_items_owner_all" on public.package_items;
create policy "package_items_owner_all" on public.package_items
  for all to authenticated
  using (
    exists (
      select 1 from public.packages p
      where p.id = package_items.package_id and p.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.packages p
      where p.id = package_items.package_id and p.user_id = auth.uid()
    )
    and (
      package_items.recipe_id is null
      or exists (
        select 1 from public.recipes r
        where r.id = package_items.recipe_id and r.user_id = auth.uid()
      )
    )
    and (
      package_items.ingredient_id is null
      or exists (
        select 1 from public.ingredients i
        where i.id = package_items.ingredient_id and i.user_id = auth.uid()
      )
    )
  );

drop policy if exists "order_items_owner_all" on public.order_items;
create policy "order_items_owner_all" on public.order_items
  for all to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id and o.user_id = auth.uid()
    )
  );

drop policy if exists "order_payments_owner_all" on public.order_payments;
create policy "order_payments_owner_all" on public.order_payments
  for all to authenticated
  using (
    exists (
      select 1 from public.orders o
      where o.id = order_payments.order_id and o.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.orders o
      where o.id = order_payments.order_id and o.user_id = auth.uid()
    )
  );

-- 7. RPC de un solo uso para migrar los datos previos a la activación de auth
--    al primer propietario autenticado (sin exponerlos nunca a `anon` ni a cuentas futuras).
create or replace function public.claim_legacy_workspace()
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return false;
  end if;

  -- Candado transaccional para evitar condiciones de carrera
  perform pg_advisory_xact_lock(782341901);

  -- Solo corre si todavía existen datos sin dueño y nadie ha reclamado antes
  if exists (select 1 from public.seasons where user_id is not null) then
    return false;
  end if;

  if not exists (select 1 from public.seasons where user_id is null)
     and not exists (select 1 from public.ingredients where user_id is null)
     and not exists (select 1 from public.recipes where user_id is null) then
    return false;
  end if;

  update public.seasons        set user_id = v_uid where user_id is null;
  update public.suppliers      set user_id = v_uid where user_id is null;
  update public.ingredients    set user_id = v_uid where user_id is null;
  update public.price_entries  set user_id = v_uid where user_id is null;
  update public.notes          set user_id = v_uid where user_id is null;
  update public.recipes        set user_id = v_uid where user_id is null;
  update public.packages       set user_id = v_uid where user_id is null;
  update public.clients        set user_id = v_uid where user_id is null;
  update public.orders         set user_id = v_uid where user_id is null;
  update public.transactions   set user_id = v_uid where user_id is null;
  update public.shopping_items set user_id = v_uid where user_id is null;

  return true;
end;
$$;

revoke all on function public.claim_legacy_workspace() from public, anon;
grant execute on function public.claim_legacy_workspace() to authenticated;
