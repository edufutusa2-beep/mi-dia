-- ============ Apuestas · tabla propia en Supabase ============
-- Ya aplicada en el proyecto mi-dia. No toca nada de Mi Día ni de Rutina.
create table if not exists public.apuestas_items (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null,
  data jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.apuestas_items enable row level security;
drop policy if exists "Apuestas: cada usuario solo ve y cambia lo suyo" on public.apuestas_items;
create policy "Apuestas: cada usuario solo ve y cambia lo suyo" on public.apuestas_items
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create or replace function public.apuestas_items_touch() returns trigger
  language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists apuestas_items_touch on public.apuestas_items;
create trigger apuestas_items_touch before insert or update on public.apuestas_items
  for each row execute function public.apuestas_items_touch();
create index if not exists apuestas_items_user_updated on public.apuestas_items (user_id, updated_at);
