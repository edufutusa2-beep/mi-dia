-- ============ Rutina en casa · tabla propia en Supabase ============
-- Se ejecuta UNA sola vez en Supabase > SQL Editor. No toca nada de Mi Día.
create table if not exists public.rutina_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  data jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.rutina_items enable row level security;
drop policy if exists "Rutina: cada usuario solo ve y cambia lo suyo" on public.rutina_items;
create policy "Rutina: cada usuario solo ve y cambia lo suyo" on public.rutina_items
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create or replace function public.rutina_items_touch() returns trigger
  language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists rutina_items_touch on public.rutina_items;
create trigger rutina_items_touch before insert or update on public.rutina_items
  for each row execute function public.rutina_items_touch();
create index if not exists rutina_items_user_updated on public.rutina_items (user_id, updated_at);
