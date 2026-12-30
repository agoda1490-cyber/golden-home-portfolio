# Backup scripts

Run from the repository root. Keep all output in ignored .backup/ and copy it to encrypted independent storage.

- backup-database.sh: exports public application data with pg_dump and records row counts; requires SUPABASE_DB_URL, pg_dump and psql.
- backup-media.mjs: recursively exports project-media and writes a SHA-256 manifest linked to project_media_assets.id; requires NEXT_PUBLIC_SUPABASE_URL and local-only SUPABASE_SERVICE_ROLE_KEY.
- restore-media.mjs: validates checksums and restores object paths to the target bucket.
- verify-restore.sql: checks counts, RLS, policies, bucket metadata and SECURITY DEFINER function settings.

Auth users/passwords/sessions are excluded. See DEPLOY_CLONE.md for Auth identity recreation and restore ordering.
