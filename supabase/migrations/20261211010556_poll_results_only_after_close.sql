-- Resultados por participante só são divulgados após o encerramento, inclusive em votações legadas.
create or replace function public.get_poll_results(p_poll_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_poll public.polls;
  v_exp public.experiments;
  v_state text;
  v_total bigint;
  v_invalid bigint;
  v_rows jsonb;
begin
  select * into v_poll from public.polls where id = p_poll_id;
  if not found then
    return null;
  end if;
  select * into v_exp from public.experiments where id = v_poll.experiment_id;
  if (v_poll.status = 'draft' or v_exp.status <> 'published') and not public.is_staff() then
    return null;
  end if;

  v_state := public.poll_state(v_poll.status, v_poll.opens_at, v_poll.closes_at);
  if v_state <> 'closed' then
    return jsonb_build_object('poll_id', v_poll.id, 'state', v_state, 'visible', false,
      'opens_at', v_poll.opens_at, 'closes_at', v_poll.closes_at, 'server_time', now());
  end if;

  select coalesce(max(total), 0) into v_total from public.poll_tally(p_poll_id);
  select count(*) into v_invalid from public.votes where poll_id = p_poll_id and status = 'invalidated';

  select coalesce(jsonb_agg(jsonb_build_object(
      'participant_id', t.participant_id,
      'votes', t.votes,
      'percentage', case when t.total > 0 then round(t.votes * 100.0 / t.total, 1) else 0 end,
      'rank', (select count(*) + 1 from public.poll_tally(p_poll_id) t2 where t2.votes > t.votes),
      'is_winner', t.total > 0 and t.votes = t.top and t.n_top = 1,
      'is_tie', t.total > 0 and t.votes = t.top and t.n_top > 1
    ) order by t.votes desc), '[]'::jsonb)
  into v_rows
  from public.poll_tally(p_poll_id) t;

  return jsonb_build_object(
    'poll_id', v_poll.id, 'state', v_state, 'visible', true, 'final', true,
    'opens_at', v_poll.opens_at, 'closes_at', v_poll.closes_at, 'server_time', now(),
    'total_valid', v_total, 'invalidated', v_invalid,
    'has_winner', v_total > 0 and (select bool_or(t.votes = t.top and t.n_top = 1) from public.poll_tally(p_poll_id) t),
    'results', v_rows);
end;
$$;
