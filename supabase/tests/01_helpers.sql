-- Utilidades de teste (apenas no banco descartável)
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.expect_error(p_sql text, p_pattern text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm not ilike '%' || p_pattern || '%' then
      raise exception 'FALHA: esperado erro "%" mas veio "%" em: %', p_pattern, sqlerrm, p_sql;
    end if;
    raise notice 'ok (erro esperado: %)', p_pattern;
    return;
  end;
  raise exception 'FALHA: esperado erro "%" mas o comando teve sucesso: %', p_pattern, p_sql;
end;
$$;

create function tests.ok(p_cond boolean, p_label text) returns void
language plpgsql as $$
begin
  if p_cond is distinct from true then
    raise exception 'FALHA: %', p_label;
  end if;
  raise notice 'ok: %', p_label;
end;
$$;

create function tests.login(p_uid uuid) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_uid::text, ''), false);
end;
$$;

grant execute on all functions in schema tests to anon, authenticated;

-- Usuários de teste
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'master@example.test', '{"full_name":"Master"}'),
  ('00000000-0000-0000-0000-00000000000b', 'automation@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000001', 'u1@example.test', '{"full_name":"Usuária Um"}'),
  ('00000000-0000-0000-0000-000000000002', 'u2@example.test', '{}'),
  ('00000000-0000-0000-0000-000000000003', 'u3@example.test', '{}');
insert into public.admin_roles (user_id, role) values
  ('00000000-0000-0000-0000-00000000000a', 'master'),
  ('00000000-0000-0000-0000-00000000000b', 'automation');
