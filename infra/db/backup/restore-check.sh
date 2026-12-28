#!/usr/bin/env bash
# Restores a dump into a throwaway PostgreSQL (same image as Compose) and compares row counts per table with the
# database it came from (local, or Railway for a fit-tracker-railway-* dump, in PostgreSQL 18 like Railway). Never writes
# to either. Usage: restore-check.sh [backups/<file>.dump] (default: newest).
set -euo pipefail
cd "$(dirname "$0")/../../.."
file="${1:-$(ls -t backups/*.dump | head -1)}"
if [[ "$file" == *railway* ]]; then
  image=postgres:18-alpine
  live_db=(railway ssh -s Postgres -- psql)
else
  image="$(docker compose config --images postgres)"
  live_db=(docker compose exec -T postgres psql -U fit_tracker -d fit_tracker)
fi
name="fit-tracker-restore-check-$$"
docker run -d --rm --name "$name" -e POSTGRES_USER=check -e POSTGRES_PASSWORD=check -e POSTGRES_DB=check "$image" >/dev/null
trap 'docker stop "$name" >/dev/null' EXIT
# Over TCP: the server that runs the init scripts only listens on the socket, so this waits for the real one.
until docker exec "$name" pg_isready -h 127.0.0.1 -U check -d check >/dev/null 2>&1; do sleep 1; done
docker exec -i "$name" pg_restore -U check -d check --no-owner --exit-on-error < "$file"

# Exact counts of every table in public, as "table|count" lines. SQL goes on stdin: `railway ssh` re-joins arguments
# into a remote shell line, which would mangle a query passed with -c.
count='SELECT string_agg(format($$SELECT %L AS t, count(*) AS n FROM %I$$, tablename, tablename), $$ UNION ALL $$ ORDER BY tablename) FROM pg_tables WHERE schemaname = $$public$$'
counts() { local query; query="$(echo "$count" | "$@" -At)"; echo "$query ORDER BY 1" | "$@" -At; }
live="$(counts "${live_db[@]}")"
restored="$(counts docker exec -i "$name" psql -U check -d check)"
echo "$restored"
if [ "$live" = "$restored" ]; then
  echo "OK: $file restaura $(echo "$restored" | wc -l | tr -d ' ') tablas con las mismas filas que la base de origen"
else
  echo "DIFERENCIAS (base de origen a la izquierda, restaurada a la derecha):"
  diff <(echo "$live") <(echo "$restored") || true
  exit 1
fi
