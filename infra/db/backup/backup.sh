#!/usr/bin/env bash
# Dumps the local Compose database to backups/ (custom format, owner-only file). Health data: never commit it.
set -euo pipefail
cd "$(dirname "$0")/../../.."
mkdir -p backups
chmod 700 backups
file="backups/fit-tracker-$(date +%Y-%m-%dT%H%M%S).dump"
(umask 077 && docker compose exec -T postgres pg_dump -U fit_tracker -d fit_tracker --format=custom --no-owner > "$file")
echo "$file"
