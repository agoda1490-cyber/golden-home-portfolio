# Golden Home — Disaster Recovery & Clone Runbook

This runbook rebuilds the Next.js application on a new Vercel project and a new Supabase project. Never commit .env files, database dumps, media archives, or service-role keys.

## 1. Repository and build environment

    git clone https://github.com/agoda1490-cyber/golden-home-portfolio.git
    cd golden-home-portfolio
    node --version
    npm --version

The application declares Node >=22, Next.js ^16.5.3, React ^19.1.0, and Supabase JS ^2.57.0. At authoring time no package-lock.json or pnpm-lock.yaml existed in the repository, so a byte-for-byte dependency lock has NOT yet been established. Generate and commit npm's lockfile before calling the build reproducible:

    npm install --package-lock-only
    npm ci

Record exact outputs of node --version, npm --version, npx next --version, and npx supabase --version in the release record. Pin the Supabase CLI version in the local/CI toolchain.

## 2. Create the new Supabase project

1. Create a new Supabase project.
2. In Project Settings → API, copy the Project URL and publishable key (or legacy anon key).
3. Configure local variables using .env.example: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.
4. For backup/restore only, set SUPABASE_SERVICE_ROLE_KEY locally. It bypasses RLS; never prefix it with NEXT_PUBLIC_, commit it, or add it to browser code.
5. Set SUPABASE_DB_URL to the target Postgres connection string when using psql/pg_restore.

## 3. Apply database schema — IMPORTANT RECOVERY GATE

The checked-in supabase/migrations directory currently contains a different/incomplete set of migration filenames compared with the live database migration history. The live database reports 14 applied versions, while the repository contains 11 migration SQL files, including an initial-schema file not represented by the remote history. Therefore do NOT assume supabase db push alone reproduces production.

Before a disaster restore, capture the authoritative source schema from the source project with Supabase CLI db pull (or a reviewed pg_dump --schema-only), reconcile all missing migration versions into ordered source-controlled migrations, then apply to the new empty project:

    npx supabase login
    npx supabase link --project-ref YOUR_NEW_PROJECT_REF
    npx supabase migration list
    npx supabase db push

Review that all public tables, indexes, functions, triggers, grants, RLS policies, storage.objects policies, project-media bucket, video poster_path and visitor RPCs are present. SECURITY DEFINER functions must have a pinned safe search_path (prefer SET search_path = '') and narrowly scoped EXECUTE grants. Never mark an unverified migration as applied to skip it.

## 4. Export source database

Install PostgreSQL client tools (pg_dump, pg_restore, psql). From a trusted local machine:

    export SUPABASE_DB_URL='postgresql://...'
    export BACKUP_DIR='.backup'
    bash scripts/backup-database.sh

The script writes a public schema snapshot for audit, a custom-format dump of public application data, and a row-count baseline JSON. It deliberately excludes auth.users, password hashes, refresh tokens, MFA secrets, and sessions.

Because profiles.id references auth.users.id, recreate target Auth identities securely with their original UUIDs before restoring public data, OR perform a reviewed ID remap across profiles, projects.owner_id and project_media_assets.owner_id. Do not restore profiles first or copy password hashes casually. Existing sessions are not portable. Users may need password resets/re-invites.

## 5. Export all Storage objects and manifest

With source project URL and service-role key available only in the local shell:

    export NEXT_PUBLIC_SUPABASE_URL='https://SOURCE_REF.supabase.co'
    export SUPABASE_SERVICE_ROLE_KEY='...'
    export SUPABASE_STORAGE_BUCKET='project-media'
    export BACKUP_DIR='.backup'
    node scripts/backup-media.mjs

The script recursively downloads every object in project-media, preserving its relative object path (including {user_id}/{project_id}/...), computes SHA-256 and size, and writes .backup/media-manifest.json. The manifest links storage_path and poster_path to project_media_assets.id, project ID and media type. A valid backup requires zero missing referenced objects and an offline copy of the entire .backup directory.

## 6. Restore order on the new project

1. Create the new Supabase project and apply the reviewed schema/migrations.
2. Recreate Auth identities securely with matching UUIDs, or complete a deliberate ID remap before importing dependent rows.
3. Restore application data after Auth identities exist:

    pg_restore --exit-on-error --no-owner --no-privileges --data-only --dbname="$SUPABASE_DB_URL" .backup/database/public-data-TIMESTAMP.dump

4. Restore media objects to the same bucket and same paths:

    export NEXT_PUBLIC_SUPABASE_URL='https://TARGET_REF.supabase.co'
    export SUPABASE_SERVICE_ROLE_KEY='TARGET_SERVICE_ROLE_KEY'
    export SUPABASE_STORAGE_BUCKET='project-media'
    node scripts/restore-media.mjs

The restore script validates each file's size and SHA-256 before upload. Original paths are preserved, so cover, gallery, video and poster references do not need rewriting.
5. Run scripts/verify-restore.sql with psql. Compare counts to row-counts JSON, verify RLS on every public table, inspect public and Storage policies, and confirm project-media exists.

## 7. Deploy to a new Vercel project

1. Import the GitHub repository into a new Vercel project; set production branch to main.
2. Add only NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to Vercel Production (and Preview if needed).
3. Never add SUPABASE_SERVICE_ROLE_KEY or database passwords to browser environment variables. Normal application SSR uses the anon/publishable key with supabase/ssr.
4. Select Node.js 22.x or newer; build command: npm run build (next build).
5. In Supabase Authentication → URL Configuration, set the new Site URL and add callback/redirect URLs for the new Vercel domain and required preview/local origins.
6. Test login/logout, admin access, public category pages, image covers, videos and poster thumbnails.

## 8. Free-tier and data-loss boundaries

GitHub, Supabase CLI, PostgreSQL client tools and these Node scripts are free/open-source to use. Provider Free plans have changing quotas, pause/retention/egress limits; verify current limits before relying on them. Keep at least one encrypted offline backup and another copy in an independent account/location.

This pack exports public application data and Storage objects. Auth credentials and sessions are intentionally excluded; accounts require secure recreation/reset. Payment provider data, balances, subscriptions, invoices and webhook secrets are not in this repository/export unless an integration is later added. Any paid provider migration or account-level payment action requires the account owner.

This is a recovery toolkit, not yet a certified zero-loss backup: run a real backup, verify its files and restore test, and resolve the migration-history mismatch and missing dependency lockfile before declaring disaster recovery ready.


## 9. Source project inventory captured during preparation

The connected production database was inspected read-only. At inspection time it contained:
- 5 public tables, all with RLS enabled: projects (4 rows), profiles (1), site_settings (1), project_media_assets (16), and site_visitors_presence (0).
- 34 objects in the project-media Storage bucket.
- Storage RLS policies for public read and authenticated owner insert/update/delete.
- The project media metadata table is named project_media_assets (not project_media); the manifest script uses the actual schema and preserves both storage_path and poster_path references.

The SECURITY DEFINER audit found is_admin and handle_new_user pinned to an empty search_path, but gh_visitor_heartbeat, gh_active_visitors and gh_total_visitors currently use search_path=public (and the database also reports an rls_auto_enable function with pg_catalog/pg_temp). Do not claim the SECURITY DEFINER search-path requirement is fully satisfied until each application-owned function is reviewed and safely hardened in a separate migration. The verification SQL surfaces these settings for review.

These are live inventory observations, not a completed backup: no production dump or Storage download was run in this preparation session, and no independent restore drill has been completed.
