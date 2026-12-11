create or replace function public.has_admin_panel_access()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_master() and exists (
    select 1
    from auth.users u
    where u.id = (select auth.uid())
      and lower(u.email) = 'it4llobiel@gmail.com'
      and u.email_confirmed_at is not null
  )
$$;

revoke execute on function public.has_admin_panel_access() from public, anon, authenticated;
grant execute on function public.has_admin_panel_access() to authenticated;
