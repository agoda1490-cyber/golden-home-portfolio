-- One-time, idempotent backfill of legacy project-media Storage objects.
-- No Storage objects are deleted or moved by this migration.

-- Older code occasionally registered ordinary gallery images as "poster".
update public.project_media_assets a
set media_type = 'image'
from public.projects p
where p.id = a.project_id
  and a.media_type = 'poster'
  and a.storage_path is distinct from p.thumbnail_path
  and lower(a.storage_path) ~ '\.(jpg|jpeg|png|webp)$';

-- Import all existing project-scoped files and legacy project path fields.
insert into public.project_media_assets
  (project_id, owner_id, storage_path, media_type, title, alt_text, sort_order,
   is_cover, mime_type, file_size, poster_path)
select
  p.id,
  p.owner_id,
  o.name,
  case
    when o.name = p.thumbnail_path then 'poster'
    when lower(o.name) ~ '\.(mp4|mov|webm)$' then 'video'
    else 'image'
  end,
  case
    when o.name = p.thumbnail_path then 'غلاف ' || p.title
    else p.title || ' - ' || split_part(o.name, '/', 3)
  end,
  '',
  coalesce((select max(a.sort_order) + 1 from public.project_media_assets a where a.project_id = p.id), 0)
    + row_number() over (partition by p.id order by o.created_at, o.name)::integer - 1,
  false,
  coalesce(o.metadata->>'mimetype',
    case
      when lower(o.name) like '%.mp4' then 'video/mp4'
      when lower(o.name) like '%.mov' then 'video/quicktime'
      when lower(o.name) like '%.webm' then 'video/webm'
      when lower(o.name) like '%.png' then 'image/png'
      when lower(o.name) like '%.jpg' or lower(o.name) like '%.jpeg' then 'image/jpeg'
      else 'image/webp'
    end),
  nullif(o.metadata->>'size', '')::bigint,
  case when lower(o.name) ~ '\.(mp4|mov|webm)$' then p.thumbnail_path else null end
from public.projects p
join storage.objects o
  on o.bucket_id = 'project-media'
 and (
   o.name like p.owner_id::text || '/' || p.id::text || '/%'
   or o.name = p.image_path
   or o.name = p.video_path
   or o.name = p.thumbnail_path
   or o.name = any(coalesce(p.gallery_paths, '{}'::text[]))
 )
where lower(o.name) ~ '\.(jpg|jpeg|png|webp|mp4|mov|webm)$'
  and not exists (
    select 1 from public.project_media_assets existing
    where existing.storage_path = o.name
  );

-- Restore a missing legacy cover pointer from the first available project image.
with first_image as (
  select distinct on (a.project_id) a.project_id, a.storage_path
  from public.project_media_assets a
  join public.projects p on p.id = a.project_id
  where a.media_type = 'image' and p.image_path is null
  order by a.project_id, a.sort_order, a.created_at
)
update public.projects p
set image_path = first_image.storage_path
from first_image
where p.id = first_image.project_id and p.image_path is null;

-- Mark the legacy project cover in the new media library without overriding an existing cover.
update public.project_media_assets a
set is_cover = true
from public.projects p
where p.id = a.project_id
  and a.storage_path = p.image_path
  and a.media_type = 'image'
  and not exists (
    select 1 from public.project_media_assets current_cover
    where current_cover.project_id = a.project_id and current_cover.is_cover
  );
