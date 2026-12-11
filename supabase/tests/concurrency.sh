#!/usr/bin/env bash
# Dispara votos simultâneos da mesma conta: exatamente um deve ser aceito.
set -euo pipefail
read -r -a PSQL <<< "$PSQL_CMD"
UID_C='00000000-0000-0000-0000-0000000000cc'
"${PSQL[@]}" >/dev/null <<SQL
insert into auth.users (id, email) values ('$UID_C', 'conc@example.test');
insert into public.experiments (slug, name, title, status) values ('concorrencia', 'C', 'C?', 'published');
insert into public.experiment_participants (experiment_id, model_name)
  select id, 'Modelo ' || g from public.experiments, generate_series(1, 3) g where slug = 'concorrencia';
insert into public.polls (experiment_id) select id from public.experiments where slug = 'concorrencia';
insert into public.poll_options (poll_id, experiment_id, participant_id)
  select p.id, p.experiment_id, ep.id from public.polls p join public.experiment_participants ep on ep.experiment_id = p.experiment_id
  join public.experiments e on e.id = p.experiment_id where e.slug = 'concorrencia';
update public.polls set status = 'scheduled', opens_at = now() - interval '1 second', closes_at = now() + interval '1 day'
  where experiment_id = (select id from public.experiments where slug = 'concorrencia');
SQL
POLL=$("${PSQL[@]}" -At -c "select p.id from public.polls p join public.experiments e on e.id = p.experiment_id where e.slug = 'concorrencia'")
mapfile -t OPTS < <("${PSQL[@]}" -At -c "select participant_id from public.poll_options where poll_id = '$POLL'")
for i in $(seq 1 30); do
  OPT="${OPTS[$((i % ${#OPTS[@]}))]}"
  "${PSQL[@]}" -At -c "set role authenticated; select set_config('request.jwt.claim.sub', '$UID_C', false); select public.cast_vote('$POLL', '$OPT');" >/dev/null 2>&1 &
done
wait
COUNT=$("${PSQL[@]}" -At -c "select count(*) from public.votes where poll_id = '$POLL' and user_id = '$UID_C'")
if [ "$COUNT" = "1" ]; then
  echo "ok: 30 requisições simultâneas resultaram em exatamente 1 voto"
else
  echo "FALHA: $COUNT votos registrados sob concorrência"; exit 1
fi
