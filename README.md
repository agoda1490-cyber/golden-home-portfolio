# Golden Home — Next.js + Supabase

Arabic RTL company portfolio built with Next.js App Router, TypeScript, Supabase SSR Auth, Postgres and Storage.

## Local verification

```bash
npm install
cp .env.example .env.local
# Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run typecheck
npm run lint
npm run build
```

## Supabase setup

1. Create a free Supabase project.
2. Run `supabase/migrations/202612270001_initial_schema.sql` in the Supabase SQL Editor.
3. Create an Auth user for the site administrator (disable public signups).
4. Promote that account once in the SQL Editor:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'YOUR_ADMIN_EMAIL');
```

5. Add the Supabase project URL and anon/publishable key as Vercel environment variables. Never add a service-role key to this application.

## Vercel

Import this repository into a free Vercel project, set the two environment variables above for Production and Preview, and deploy. Set the Supabase Auth Site URL and redirect URL to the deployed domain, including `https://YOUR_DOMAIN/auth/callback`.

## Admin and content

- Public site: `/`
- Admin: `/admin`
- Login: `/login`
- Admin accounts are provisioned in Supabase Auth and promoted with SQL; public sign-up is intentionally absent.
- Project photos upload to the public `project-media` bucket under a folder named with the authenticated user's UUID. The database stores only the object path.

## Security notes

RLS is enabled on every application table and on `storage.objects`. Profile role cannot be changed by a client. Project ownership cannot be changed by an update. No service-role credential is used. See the migration for policies and grants.
