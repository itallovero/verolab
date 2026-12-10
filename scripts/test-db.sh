#!/usr/bin/env bash
# Testes do banco em um PostgreSQL 16 local e descartável (sem tocar em nenhum projeto remoto).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${PGBIN:-$(dirname "$(command -v pg_ctl 2>/dev/null || echo /usr/lib/postgresql/16/bin/pg_ctl)")}"
[ -x "$PGBIN/pg_ctl" ] || PGBIN=/usr/lib/postgresql/16/bin
PORT="${PGPORT_TEST:-54329}"
DATA="$(mktemp -d /tmp/verolab-pg.XXXXXX)"
RUNAS=()
if [ "$(id -u)" = "0" ]; then
  chown -R postgres "$DATA"
  RUNAS=(runuser -u postgres --)
fi
cleanup() { "${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

"${RUNAS[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust >/dev/null
"${RUNAS[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c listen_addresses=''" -w start >/dev/null

PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$ROOT/supabase/tests/00_supabase_stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "migração: $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
"${PSQL[@]}" -f "$ROOT/supabase/tests/01_helpers.sql"
status=0
for f in "$ROOT"/supabase/tests/[1-9]*_*.sql; do
  echo "== $(basename "$f")"
  "${PSQL[@]}" -f "$f" >/dev/null || status=1
done
if [ -x "$ROOT/supabase/tests/concurrency.sh" ]; then
  echo "== concurrency.sh"
  PSQL_CMD="${PSQL[*]}" bash "$ROOT/supabase/tests/concurrency.sh" || status=1
fi
exit $status
