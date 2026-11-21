-- Optionnel : à exécuter dans Supabase > SQL Editor pour garder la référence et le prix
alter table public.reservations
  add column if not exists booking_reference text,
  add column if not exists total_price numeric,
  add column if not exists currency text;
