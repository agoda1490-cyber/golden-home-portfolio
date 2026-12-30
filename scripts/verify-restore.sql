-- Run against the target project after migrations and data restore.
select 'projects' as table_name, count(*) as row_count from public.projects
union all select 'profiles', count(*) from public.profiles
union all select 'site_settings', count(*) from public.site_settings
union all select 'project_media_assets', count(*) from public.project_media_assets
union all select 'site_visitors_presence', count(*) from public.site_visitors_presence;

select n.nspname as schema_name, c.relname as table_name, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r' order by c.relname;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' or (schemaname = 'storage' and tablename = 'objects')
order by schemaname, tablename, policyname;

select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets where id = 'project-media';

select n.nspname, p.proname, p.prosecdef, coalesce(array_to_string(p.proconfig, ','), '') as function_settings
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prosecdef order by p.proname;
