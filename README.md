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

1. Use the existing Supabase project connected to this repository.
2. Apply the SQL migrations in `supabase/migrations/` in order.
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
- Project photos upload to the public `project-media` bucket under a folder named with the authenticated user's UUID.
- Project videos upload directly from the admin browser to Supabase Storage (no YouTube/Vimeo link required). Supported formats: MP4, WebM and MOV; maximum 50 MB per video.
- The database stores only object paths; public project pages play uploaded videos using the HTML video player.

## Security notes

RLS is enabled on every application table and on `storage.objects`. Profile role cannot be changed by a client. Project ownership cannot be changed by an update. No service-role credential is used. See the migrations for policies and grants.

## Video poster engineering invariant

- Every video upload flow must generate a real frame with `src/lib/video-poster.ts` before the video can be published.
- Prefer WebP poster encoding; when the browser cannot encode WebP (notably some Safari versions), fall back to JPEG. The storage path extension and `contentType` must always match the actual blob MIME type. Never label JPEG bytes as WebP or vice versa.
- A published project with a video must have a valid image poster (WebP or JPEG). Public portfolio pages must never render a video card with an empty or legacy black poster.
- Keep this invariant in every future upload/edit/media-management flow; centralize new upload paths through the poster helper rather than implementing a separate extractor.
- Legacy video backfill currently runs in the authenticated admin media manager because frame extraction uses browser video decoding and Storage writes obey the owner's RLS session. It retries on a later admin media-manager visit, but it is not a server-side background worker. Do not describe legacy backfill as fully unattended until a supported server-side video decoder/worker is provisioned.
