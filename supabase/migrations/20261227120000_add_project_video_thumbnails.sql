alter table public.projects add column if not exists thumbnail_path text;
comment on column public.projects.thumbnail_path is 'Storage path for the generated JPEG poster frame of the project video.';
