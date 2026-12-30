#!/usr/bin/env bash
set -Eeuo pipefail
: "${SUPABASE_DB_URL:?Set SUPABASE_DB_URL to the source project's Postgres connection string}"
OUT="${BACKUP_DIR:-.backup}/database"
mkdir -p "$OUT"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
pg_dump "$SUPABASE_DB_URL" --schema-only --schema=public --no-owner --no-privileges > "$OUT/public-schema-$STAMP.sql"
pg_dump "$SUPABASE_DB_URL" --data-only --schema=public --no-owner --no-privileges --format=custom --file="$OUT/public-data-$STAMP.dump"
psql "$SUPABASE_DB_URL" --no-psqlrc --set ON_ERROR_STOP=1 --tuples-only --no-align \
  --command="select jsonb_build_object('captured_at', now(), 'projects', (select count(*) from public.projects), 'profiles', (select count(*) from public.profiles), 'site_settings', (select count(*) from public.site_settings), 'project_media_assets', (select count(*) from public.project_media_assets), 'site_visitors_presence', (select count(*) from public.site_visitors_presence))::text" > "$OUT/row-counts-$STAMP.json"
printf 'Database backup written to %s\n' "$OUT"
