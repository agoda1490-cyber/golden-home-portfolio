create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  image_path text,
  video_url text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'Golden Home',
  about text not null default 'نحوّل المساحات إلى أماكن عملية وأنيقة بتنفيذ دقيق واهتمام بكل تفصيلة.',
  service_areas text not null default 'القاهرة والجيزة',
  phone text not null default '01092121548',
  whatsapp_url text not null default 'https://wa.me/201092121548',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id) values (1) on conflict (id) do nothing;

create index if not exists projects_owner_id_idx on public.projects(owner_id);
create index if not exists projects_published_created_idx on public.projects(published, created_at desc);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated, anon;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''), 'user')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.site_settings enable row level security;

create policy "profiles_select_self_or_admin" on public.profiles
for select to authenticated
using (id = (select auth.uid()) or (select public.is_admin()));

create policy "profiles_insert_self_user" on public.profiles
for insert to authenticated
with check (id = (select auth.uid()) and role = 'user');

create policy "projects_read_published_or_owner" on public.projects
for select to anon, authenticated
using (published = true or owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "projects_insert_owner_or_admin" on public.projects
for insert to authenticated
with check (owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "projects_update_owner_or_admin" on public.projects
for update to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()))
with check (owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "projects_delete_owner_or_admin" on public.projects
for delete to authenticated
using (owner_id = (select auth.uid()) or (select public.is_admin()));

create policy "settings_public_read" on public.site_settings
for select to anon, authenticated using (true);

create policy "settings_admin_insert" on public.site_settings
for insert to authenticated with check ((select public.is_admin()));

create policy "settings_admin_update" on public.site_settings
for update to authenticated
using ((select public.is_admin()))
with check ((select public.is_admin()));

revoke update on public.profiles from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant select on public.projects to anon, authenticated;
grant insert, delete on public.projects to authenticated;
revoke update on public.projects from anon, authenticated;
grant update (title, description, image_path, video_url, published, updated_at) on public.projects to authenticated;
grant select on public.site_settings to anon, authenticated;
grant insert on public.site_settings to authenticated;
revoke update on public.site_settings from anon, authenticated;
grant update (company_name, about, service_areas, phone, whatsapp_url, updated_at) on public.site_settings to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('project-media', 'project-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

alter table storage.objects enable row level security;

create policy "project_media_public_read" on storage.objects
for select to anon, authenticated
using (bucket_id = 'project-media');

create policy "project_media_owner_insert" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'project-media'
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "project_media_owner_update" on storage.objects
for update to authenticated
using (
  bucket_id = 'project-media'
  and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
)
with check (
  bucket_id = 'project-media'
  and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
);

create policy "project_media_owner_delete" on storage.objects
for delete to authenticated
using (
  bucket_id = 'project-media'
  and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
);

create index if not exists storage_objects_bucket_name_idx on storage.objects(bucket_id, name);
