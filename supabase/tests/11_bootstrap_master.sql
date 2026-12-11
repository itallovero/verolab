-- MASTER inicial: só o e-mail definido, só confirmado, só se não houver MASTER.
\set ON_ERROR_STOP on
begin;
set local role postgres;
alter table public.admin_roles disable trigger admin_roles_guard;
delete from public.admin_roles where role = 'master';
alter table public.admin_roles enable trigger admin_roles_guard;

-- outro e-mail confirmado: nada
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000000b1', 'outra@exemplo.com', now());
select tests.ok(not exists (select 1 from public.admin_roles where user_id = '00000000-0000-0000-0000-0000000000b1'), 'outro e-mail não vira MASTER');

-- e-mail certo, ainda não confirmado: nada
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000b2', 'IT4LLOBIEL@gmail.com');
select tests.ok(not exists (select 1 from public.admin_roles where user_id = '00000000-0000-0000-0000-0000000000b2'), 'e-mail não confirmado não vira MASTER');

-- confirmou: vira MASTER
update auth.users set email_confirmed_at = now() where id = '00000000-0000-0000-0000-0000000000b2';
select tests.ok(exists (select 1 from public.admin_roles where user_id = '00000000-0000-0000-0000-0000000000b2' and role = 'master'), 'e-mail definido e confirmado vira MASTER');

-- já existe MASTER: uma segunda conta com o mesmo e-mail (outro provedor) não ganha nada
insert into auth.users (id, email, email_confirmed_at) values ('00000000-0000-0000-0000-0000000000b3', 'it4llobiel@gmail.com', now());
select tests.ok(not exists (select 1 from public.admin_roles where user_id = '00000000-0000-0000-0000-0000000000b3'), 'não concede quando já existe MASTER');

insert into public.admin_roles (user_id, role)
values ('00000000-0000-0000-0000-0000000000b1', 'master');

set local role authenticated;
select tests.login('00000000-0000-0000-0000-0000000000b2');
select tests.ok(public.has_admin_panel_access(), 'o MASTER com o e-mail confirmado do proprietário acessa o painel');
select tests.login('00000000-0000-0000-0000-0000000000b1');
select tests.ok(not public.has_admin_panel_access(), 'um MASTER com outro e-mail não acessa o painel');
select tests.login('00000000-0000-0000-0000-0000000000b3');
select tests.ok(not public.has_admin_panel_access(), 'o e-mail do proprietário sem o papel MASTER não basta');
select tests.login('00000000-0000-0000-0000-00000000000b');
select tests.ok(not public.has_admin_panel_access(), 'a conta de automação não acessa o painel');

set local role anon;
select tests.login(null);
select tests.expect_error('select public.has_admin_panel_access()', 'permission denied');
rollback;
