-- Uma votação agendada precisa de abertura. Uma data final nula exige encerramento manual.
alter table public.polls
  drop constraint poll_scheduled_needs_dates,
  add constraint poll_scheduled_needs_opening check (status <> 'scheduled' or opens_at is not null);

create or replace function public.poll_state(p_status text, p_opens_at timestamptz, p_closes_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_status = 'cancelled' then 'cancelled'
    when p_status = 'draft' or p_opens_at is null then 'draft'
    when now() < p_opens_at then 'scheduled'
    when p_closes_at is null or now() < p_closes_at then 'open'
    else 'closed'
  end
$$;
