-- Run only after creating the private `mis-templates` Storage bucket.
-- Templates are stored below <auth user UUID>/<generation>/... .
-- Access requires both matching ownership and membership in allowed_users.

drop policy if exists mis_templates_select_owner on storage.objects;
drop policy if exists mis_templates_insert_owner on storage.objects;
drop policy if exists mis_templates_update_owner on storage.objects;
drop policy if exists mis_templates_delete_owner on storage.objects;

create policy mis_templates_select_owner
  on storage.objects for select to authenticated
  using (
    bucket_id = 'mis-templates'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and exists (
      select 1 from public.allowed_users au
      where au.user_id = (select auth.uid())
    )
  );

create policy mis_templates_insert_owner
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'mis-templates'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and exists (
      select 1 from public.allowed_users au
      where au.user_id = (select auth.uid())
    )
  );

create policy mis_templates_update_owner
  on storage.objects for update to authenticated
  using (
    bucket_id = 'mis-templates'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and exists (
      select 1 from public.allowed_users au
      where au.user_id = (select auth.uid())
    )
  )
  with check (
    bucket_id = 'mis-templates'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and exists (
      select 1 from public.allowed_users au
      where au.user_id = (select auth.uid())
    )
  );

create policy mis_templates_delete_owner
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'mis-templates'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
    and exists (
      select 1 from public.allowed_users au
      where au.user_id = (select auth.uid())
    )
  );
