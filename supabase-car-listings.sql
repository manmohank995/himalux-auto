-- HIMALUX AUTO car inventory setup
create table if not exists public.car_listings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  make text not null,
  model text not null,
  year integer not null,
  fuel text,
  transmission text,
  km text,
  price_npr numeric,
  description text,
  photo_paths text[] not null default '{}',
  status text not null default 'published' check (status in ('draft','published','sold'))
);
alter table public.car_listings enable row level security;
drop policy if exists "Admins manage car listings" on public.car_listings;
create policy "Admins manage car listings" on public.car_listings
for all to authenticated
using (exists (select 1 from public.admin_users where user_id = auth.uid()))
with check (exists (select 1 from public.admin_users where user_id = auth.uid()));
grant select, insert, update, delete on public.car_listings to authenticated, service_role;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-listings','car-listings',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['image/jpeg','image/png','image/webp'];
