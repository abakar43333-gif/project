-- ============================================================
-- SkyFly : règles de sécurité Supabase (Row Level Security)
-- À exécuter dans Supabase > SQL Editor (une seule fois).
-- Prérequis : la fonction public.is_admin() existe déjà (le site l'utilise).
-- ============================================================

-- ---------- reservations ----------
alter table public.reservations enable row level security;

drop policy if exists "reservations_select_own_or_admin" on public.reservations;
drop policy if exists "reservations_insert_own"          on public.reservations;
drop policy if exists "reservations_update_admin"        on public.reservations;
drop policy if exists "reservations_delete_admin"        on public.reservations;

-- Un client voit ses réservations ; l'admin voit tout
create policy "reservations_select_own_or_admin" on public.reservations
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- Un client crée seulement ses réservations, en statut "pending"
create policy "reservations_insert_own" on public.reservations
  for insert to authenticated
  with check (user_id = auth.uid() and (status is null or status = 'pending'));

-- Seul l'admin change le statut ou supprime
create policy "reservations_update_admin" on public.reservations
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy "reservations_delete_admin" on public.reservations
  for delete to authenticated
  using (public.is_admin());

-- ---------- profiles (lecture seule pour le client) ----------
alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- ---------- contact_messages ----------
alter table public.contact_messages enable row level security;

drop policy if exists "contact_insert_anyone" on public.contact_messages;
drop policy if exists "contact_select_admin"  on public.contact_messages;

create policy "contact_insert_anyone" on public.contact_messages
  for insert to anon, authenticated with check (true);

create policy "contact_select_admin" on public.contact_messages
  for select to authenticated using (public.is_admin());

-- ---------- Vérification ----------
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' and tablename in ('reservations','profiles','contact_messages');

select tablename, policyname, cmd from pg_policies
 where schemaname = 'public' and tablename in ('reservations','profiles','contact_messages')
 order by tablename, policyname;
