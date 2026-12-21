#!/usr/bin/env bash
# Restores a dump into a throwaway PostgreSQL (same image as Compose) and compares row counts per table with the
# local database. Never writes to the local database. Usage: restore-check.sh [backups/<file>.dump] (default: newest).
set -euo pipefail
cd "$(dirname "$0")/../../.."
file="${1:-$(ls -t backups/*.dump | head -1)}"
image="$(docker compose config --images postgres)"
name="fit-tracker-restore-check-$$"
docker run -d --rm --name "$name" -e POSTGRES_USER=check -e POSTGRES_PASSWORD=check -e POSTGRES_DB=check "$image" >/dev/null
trap 'docker stop "$name" >/dev/null' EXIT
until docker exec "$name" pg_isready -U check -d check >/dev/null 2>&1; do sleep 1; done
sleep 2 # the image restarts once after init
until docker exec "$name" pg_isready -U check -d check >/dev/null 2>&1; do sleep 1; done
docker exec -i "$name" pg_restore -U check -d check --no-owner --exit-on-error < "$file"

# Exact counts of every table in public, as "table count" lines.
count='SELECT string_agg(format($$SELECT %L AS t, count(*) AS n FROM %I$$, tablename, tablename), $$ UNION ALL $$ ORDER BY tablename) FROM pg_tables WHERE schemaname = $$public$$'
counts() { local query; query="$("$@" -Atc "$count")"; "$@" -AtF ' ' -c "$query ORDER BY 1"; }
live="$(counts docker compose exec -T postgres psql -U fit_tracker -d fit_tracker)"
restored="$(counts docker exec "$name" psql -U check -d check)"
echo "$restored"
if [ "$live" = "$restored" ]; then
  echo "OK: $file restaura $(echo "$restored" | wc -l | tr -d ' ') tablas con las mismas filas que la base local"
else
  echo "DIFERENCIAS (base local a la izquierda, restaurada a la derecha):"
  diff <(echo "$live") <(echo "$restored") || true
  exit 1
fi
