alter table public.projects add column if not exists thumbnail_path text;
comment on column public.projects.thumbnail_path is 'Storage path for the generated JPEG poster frame of the project video.';

update storage.buckets
set file_size_limit = 52428800,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','video/mp4','video/webm','video/quicktime']
where id = 'project-media';
