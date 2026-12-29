alter table public.project_media_assets
  add column if not exists is_cover boolean not null default false,
  add column if not exists duration_seconds numeric(10,2),
  add column if not exists mime_type text,
  add column if not exists file_size bigint,
  add column if not exists poster_path text;

create index if not exists project_media_assets_project_order_idx
  on public.project_media_assets(project_id, sort_order, created_at);

create unique index if not exists project_media_assets_one_cover_per_project
  on public.project_media_assets(project_id) where is_cover = true and media_type in ('image','video');

create or replace function public.set_project_media_cover(p_asset_id uuid)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_project_id uuid;
begin
  if (select auth.uid()) is null or not (select public.is_admin()) then
    raise exception 'not authorized' using errcode = '42501';
  end if;

  select project_id into v_project_id
  from public.project_media_assets
  where id = p_asset_id and owner_id = (select auth.uid());

  if v_project_id is null then
    raise exception 'media not found' using errcode = 'P0002';
  end if;

  update public.project_media_assets
  set is_cover = false, updated_at = now()
  where project_id = v_project_id and is_cover = true;

  update public.project_media_assets
  set is_cover = true, updated_at = now()
  where id = p_asset_id and project_id = v_project_id;
end;
$$;

revoke all on function public.set_project_media_cover(uuid) from public, anon;
grant execute on function public.set_project_media_cover(uuid) to authenticated;

comment on column public.project_media_assets.is_cover is 'The selected primary project media cover.';
comment on column public.project_media_assets.duration_seconds is 'Optional media duration in seconds.';
comment on column public.project_media_assets.mime_type is 'Original or optimized MIME type.';
comment on column public.project_media_assets.file_size is 'Stored object size in bytes.';
comment on column public.project_media_assets.poster_path is 'Independent poster object path for video media.';