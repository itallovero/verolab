-- MASTER inicial definido pelo proprietário (e-mail fixo), concedido somente quando:
--  * o e-mail da conta está CONFIRMADO (Google ou código/link por e-mail), e
--  * ainda não existe nenhum MASTER.
-- Não é concessão ao "primeiro usuário": só esta conta específica, uma única vez.
create or replace function public.tg_bootstrap_master()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if lower(new.email) = 'it4llobiel@gmail.com'
     and new.email_confirmed_at is not null
     and not exists (select 1 from public.admin_roles where role = 'master') then
    insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
    insert into public.admin_roles (user_id, role, note)
    values (new.id, 'master', 'MASTER inicial definido pelo proprietário')
    on conflict (user_id) do update set role = 'master';
  end if;
  return null;
end;
$$;
revoke execute on function public.tg_bootstrap_master() from public, anon, authenticated;

create trigger on_auth_user_bootstrap_master
  after insert or update of email_confirmed_at, email on auth.users
  for each row execute function public.tg_bootstrap_master();
