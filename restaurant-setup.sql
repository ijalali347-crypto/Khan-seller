-- KHAN Restaurants v46: run once in Supabase SQL Editor (Jalali Tech)
alter table public.khan_products add column if not exists shop_type text not null default 'shop';
alter table public.khan_products add column if not exists description text;
alter table public.khan_profiles add column if not exists shop_type text;
update public.khan_products set shop_type='restaurant' where category like 'Food%';
