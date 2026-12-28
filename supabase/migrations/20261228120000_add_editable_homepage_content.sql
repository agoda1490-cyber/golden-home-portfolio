alter table public.site_settings
  add column if not exists page_content jsonb not null default '{}'::jsonb;

comment on column public.site_settings.page_content is
  'Editable homepage text, section visibility, and image storage paths managed from the admin dashboard.';
