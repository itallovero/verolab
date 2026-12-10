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
rollback;
