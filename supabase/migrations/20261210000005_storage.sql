-- VERO LAB — Supabase Storage
-- public-assets: capas e logos (público, apenas imagens, até 5 MB)
-- materials: arquivos de evidência (privado; download via URL assinada só se o material estiver publicado)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('public-assets', 'public-assets', true, 5242880,
   array['image/png', 'image/jpeg', 'image/webp', 'image/avif']),
  ('materials', 'materials', false, 52428800,
   array['application/pdf', 'application/zip', 'application/json', 'text/plain', 'text/markdown', 'text/csv',
         'image/png', 'image/jpeg', 'image/webp',
         'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
         'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
         'application/vnd.openxmlformats-officedocument.presentationml.presentation'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "public_assets_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'public-assets' and (select public.is_content_admin()));
create policy "public_assets_admin_update" on storage.objects for update to authenticated
  using (bucket_id = 'public-assets' and (select public.is_content_admin()));
create policy "public_assets_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'public-assets' and (select public.is_content_admin()));

create policy "materials_read_published" on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'materials' and (
      exists (
        select 1 from public.experiment_materials m
        join public.experiments e on e.id = m.experiment_id
        where m.storage_path = storage.objects.name and m.status = 'published' and e.status = 'published'
      )
      or (select public.is_staff())
    )
  );
create policy "materials_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and (select public.is_content_admin()));
create policy "materials_admin_update" on storage.objects for update to authenticated
  using (bucket_id = 'materials' and (select public.is_content_admin()));
create policy "materials_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and (select public.is_content_admin()));
