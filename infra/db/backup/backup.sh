#!/usr/bin/env bash
# Dumps the local Compose database (or, with "railway", the Railway one) to backups/ (custom format, owner-only file).
# Health data: never commit it. Railway: pg_dump runs inside its Postgres container over `railway ssh`, so the
# client matches the server version and no password leaves Railway.
set -euo pipefail
cd "$(dirname "$0")/../../.."
mkdir -p backups
chmod 700 backups
if [ "${1:-}" = railway ]; then
  file="backups/fit-tracker-railway-$(date +%Y-%m-%dT%H%M%S).dump"
  (umask 077 && railway ssh -s Postgres -- pg_dump --format=custom --no-owner > "$file")
  # Weekly copies for 8 weeks are enough; older ones only pile up health data.
  find backups -name 'fit-tracker-railway-*.dump' -mtime +56 -delete
else
  file="backups/fit-tracker-$(date +%Y-%m-%dT%H%M%S).dump"
  (umask 077 && docker compose exec -T postgres pg_dump -U fit_tracker -d fit_tracker --format=custom --no-owner > "$file")
fi
echo "$file"
