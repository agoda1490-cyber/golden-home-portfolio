-- Compatibility migration for the pre-existing Golden Home Supabase project.
-- Preserves legacy project rows and fields while adding the current app schema.

create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text, role text not null default 'user' check(role in ('user','admin')),
 created_at timestamptz not null default now()
);
create table if not exists public.site_settings (
 id integer primary key default 1 check(id=1),
 company_name text not null default 'Golden Home',
 about text not null default 'نحوّل المساحات إلى أماكن عملية وأنيقة بتنفيذ دقيق واهتمام بكل تفصيلة.',
 service_areas text not null default 'القاهرة والجيزة',
 phone text not null default '01092121548',
 whatsapp_url text not null default 'https://wa.me/201092121548',
 updated_at timestamptz not null default now()
);
insert into public.site_settings(id) values(1) on conflict(id) do nothing;
alter table public.projects
 alter column category drop not null, alter column image_url drop not null,
 add column if not exists owner_id uuid references public.profiles(id) on delete cascade,
 add column if not exists image_path text,
 add column if not exists published boolean not null default false,
 add column if not exists updated_at timestamptz not null default now();
create index if not exists projects_owner_id_idx on public.projects(owner_id);
create index if not exists projects_published_created_idx on public.projects(published,created_at desc);
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'); $$;
revoke all on function public.is_admin() from public;
revoke execute on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=''
as $$ begin
 insert into public.profiles(id,display_name,role) values(new.id,coalesce(new.raw_user_meta_data->>'name',''),'user')
 on conflict(id) do nothing; return new; end; $$;
revoke all on function public.handle_new_user() from public,anon,authenticated;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
insert into public.profiles(id,display_name,role)
select id,coalesce(raw_user_meta_data->>'name',''),'admin' from auth.users
where lower(email)=lower('agoda1490@gmail.com')
on conflict(id) do update set role='admin';
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.site_settings enable row level security;
do $$ declare p record; begin
 for p in select schemaname,tablename,policyname from pg_policies
 where (schemaname='public' and tablename in ('profiles','projects','site_settings')) or (schemaname='storage' and tablename='objects')
 loop execute format('drop policy if exists %I on %I.%I',p.policyname,p.schemaname,p.tablename); end loop;
end $$;
create policy profiles_select_self on public.profiles for select to authenticated
using(id=(select auth.uid()) or (select public.is_admin()));
create policy profiles_insert_self_user on public.profiles for insert to authenticated
with check(id=(select auth.uid()) and role='user');
create policy projects_read_published_or_owner on public.projects for select to anon,authenticated
using(published=true or owner_id=(select auth.uid()));
create policy projects_insert_owner_admin on public.projects for insert to authenticated
with check(owner_id=(select auth.uid()) and (select public.is_admin()));
create policy projects_update_owner_admin on public.projects for update to authenticated
using(owner_id=(select auth.uid()) and (select public.is_admin()))
with check(owner_id=(select auth.uid()) and (select public.is_admin()));
create policy projects_delete_owner_admin on public.projects for delete to authenticated
using(owner_id=(select auth.uid()) and (select public.is_admin()));
create policy settings_public_read on public.site_settings for select to anon,authenticated using(true);
create policy settings_admin_insert on public.site_settings for insert to authenticated with check((select public.is_admin()));
create policy settings_admin_update on public.site_settings for update to authenticated
using((select public.is_admin())) with check((select public.is_admin()));
grant select,insert on public.profiles to authenticated;
revoke update,delete on public.profiles from anon,authenticated;
grant select on public.projects to anon,authenticated;
grant insert,delete on public.projects to authenticated;
revoke update on public.projects from anon,authenticated;
grant update(title,description,image_path,video_url,published,updated_at) on public.projects to authenticated;
grant select on public.site_settings to anon,authenticated;
grant insert on public.site_settings to authenticated;
revoke update on public.site_settings from anon,authenticated;
grant update(company_name,about,service_areas,phone,whatsapp_url,updated_at) on public.site_settings to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('project-media','project-media',true,5242880,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=true,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
create policy project_media_public_read on storage.objects for select to anon,authenticated using(bucket_id='project-media');
create policy project_media_owner_insert on storage.objects for insert to authenticated
with check(bucket_id='project-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy project_media_owner_update on storage.objects for update to authenticated
using(bucket_id='project-media' and (storage.foldername(name))[1]=(select auth.uid())::text)
with check(bucket_id='project-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy project_media_owner_delete on storage.objects for delete to authenticated
using(bucket_id='project-media' and (storage.foldername(name))[1]=(select auth.uid())::text);
revoke execute on function public.rls_auto_enable() from public,anon,authenticated;
