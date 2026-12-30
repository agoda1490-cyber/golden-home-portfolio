-- Keep SECURITY DEFINER RPCs callable only by the roles that use them.
REVOKE EXECUTE ON FUNCTION public.gh_visitor_heartbeat(uuid) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.gh_visitor_heartbeat(uuid) TO anon;
REVOKE EXECUTE ON FUNCTION public.gh_active_visitors() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gh_active_visitors() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.gh_total_visitors() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.gh_total_visitors() TO authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

DROP POLICY IF EXISTS project_media_assets_delete_admin_owner ON public.project_media_assets;
CREATE POLICY project_media_assets_delete_admin_owner ON public.project_media_assets
FOR DELETE TO authenticated
USING (owner_id = (SELECT auth.uid()) AND (SELECT public.is_admin()));

DROP POLICY IF EXISTS project_media_assets_insert_admin_owner ON public.project_media_assets;
CREATE POLICY project_media_assets_insert_admin_owner ON public.project_media_assets
FOR INSERT TO authenticated
WITH CHECK (
  owner_id = (SELECT auth.uid())
  AND (SELECT public.is_admin())
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = project_media_assets.project_id
      AND p.owner_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS project_media_assets_read_published_or_owner ON public.project_media_assets;
CREATE POLICY project_media_assets_read_published_or_owner ON public.project_media_assets
FOR SELECT TO anon, authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = project_media_assets.project_id
      AND (p.published = true OR p.owner_id = (SELECT auth.uid()))
  )
);

DROP POLICY IF EXISTS project_media_assets_update_admin_owner ON public.project_media_assets;
CREATE POLICY project_media_assets_update_admin_owner ON public.project_media_assets
FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()) AND (SELECT public.is_admin()))
WITH CHECK (
  owner_id = (SELECT auth.uid())
  AND (SELECT public.is_admin())
  AND EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = project_media_assets.project_id
      AND p.owner_id = (SELECT auth.uid())
  )
);

DROP POLICY IF EXISTS settings_public_read ON public.site_settings;
