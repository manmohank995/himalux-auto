-- Run this once in Supabase SQL Editor to allow signed-in administrators to view private car photos.
create policy "Admins can view car photos"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'car-photos'
  and exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  )
);
