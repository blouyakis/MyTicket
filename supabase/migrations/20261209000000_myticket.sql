-- MyTicket database schema.
-- Run this once in your Supabase project: Dashboard > SQL Editor > New query > paste > Run.
-- Every row belongs to the signed-in user, and row level security keeps each mariner's data private.

-- ---------- Profiles (the name printed on the summary and sign-off sheets) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 200),
  updated_at timestamptz not null default now()
);

-- ---------- Credentials (A2, C2, A1) ----------
create table if not exists public.credentials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 200),
  type text not null default 'License'
    check (type in ('License', 'Endorsement', 'Certificate', 'Medical', 'Training', 'ID card', 'Other')),
  number text not null default '' check (char_length(number) <= 100),
  issue_date date,
  expiration_date date,
  issuer text not null default '' check (char_length(issuer) <= 200),
  warn_days integer check (warn_days between 1 and 366),
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint credentials_dates check (issue_date is null or expiration_date is null or expiration_date >= issue_date)
);
create index if not exists credentials_user_idx on public.credentials (user_id, expiration_date);

-- ---------- Trips (B2, C1) ----------
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vessel text not null check (char_length(trim(vessel)) between 1 and 200),
  days integer not null check (days between 1 and 366),
  start_date date,
  end_date date,
  year integer check (year between 1950 and 2100),
  role text not null default '' check (char_length(role) <= 100),
  notes text not null default '' check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trips_dates check (start_date is null or end_date is null or end_date >= start_date)
);
create index if not exists trips_user_idx on public.trips (user_id);

-- ---------- Keep updated_at current ----------
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists credentials_updated on public.credentials;
create trigger credentials_updated before update on public.credentials for each row execute function public.set_updated_at();
drop trigger if exists trips_updated on public.trips;
create trigger trips_updated before update on public.trips for each row execute function public.set_updated_at();
drop trigger if exists profiles_updated on public.profiles;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();

-- ---------- Row level security: each user sees and changes only their own rows ----------
alter table public.profiles enable row level security;
alter table public.credentials enable row level security;
alter table public.trips enable row level security;

drop policy if exists "Own profile" on public.profiles;
create policy "Own profile" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Own credentials" on public.credentials;
create policy "Own credentials" on public.credentials
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Own trips" on public.trips;
create policy "Own trips" on public.trips
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------- Private bucket for credential photos ----------
-- Files are stored as <user id>/<credential id>.jpg, and only that user can read or write them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('credential-photos', 'credential-photos', false, 5242880, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "Own photos: read" on storage.objects;
create policy "Own photos: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'credential-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Own photos: add" on storage.objects;
create policy "Own photos: add" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'credential-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Own photos: replace" on storage.objects;
create policy "Own photos: replace" on storage.objects
  for update to authenticated
  using (bucket_id = 'credential-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Own photos: delete" on storage.objects;
create policy "Own photos: delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'credential-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
