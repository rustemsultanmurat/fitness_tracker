-- Выполнить один раз: Supabase → SQL Editor → New query → вставить → Run.
-- Одна строка на пользователя: полная копия данных приложения.
create table if not exists public.snapshots (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.snapshots enable row level security;

-- Каждый видит и меняет только свою строку.
create policy "own snapshot" on public.snapshots
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Права для вошедшего пользователя (в новых проектах Supabase они не выдаются таблице автоматически).
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.snapshots to authenticated;
