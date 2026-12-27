alter table public.projects
  add column if not exists gallery_paths text[] not null default '{}'::text[];

comment on column public.projects.gallery_paths is
  'Additional project image paths stored in the project-media bucket; image_path remains the primary cover.';
