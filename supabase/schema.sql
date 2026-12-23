-- Aja tämä Supabasen SQL Editorissa (Dashboard -> SQL Editor -> New query).
-- Yksi rivi käyttäjää kohden. Row Level Security varmistaa, että jokainen näkee vain omansa.

create table if not exists public.suunnittelija_state (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.suunnittelija_state enable row level security;

create policy "oma rivi: luku" on public.suunnittelija_state
  for select using (auth.uid() = user_id);

create policy "oma rivi: lisays" on public.suunnittelija_state
  for insert with check (auth.uid() = user_id);

create policy "oma rivi: paivitys" on public.suunnittelija_state
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "oma rivi: poisto" on public.suunnittelija_state
  for delete using (auth.uid() = user_id);
