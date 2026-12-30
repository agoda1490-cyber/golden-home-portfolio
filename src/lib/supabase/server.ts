import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import type { Database } from "./database.types";

export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are missing.");
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() { return cookieStore.getAll(); },
      setAll(cookiesToSet) {
        try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)); }
        catch { /* Server Components cannot write cookies; middleware refreshes sessions. */ }
      }
    }
  });
}

// Public pages only: use the anon client without request cookies so public reads
// can be cached safely and do not depend on a visitor's auth session.
export function createPublicReadClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are missing.");
  return createSupabaseClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

export const getCachedHomeSettings = unstable_cache(
  async () => {
    const supabase = createPublicReadClient();
    const { data, error } = await supabase.from("site_settings").select("*").eq("id", 1).maybeSingle();
    if (error) throw error;
    return data;
  },
  ["gh-public-home-settings"],
  { revalidate: 15, tags: ["gh-public-home-settings"] },
);

export const getCachedCategoryData = unstable_cache(
  async (category: string) => {
    const supabase = createPublicReadClient();
    const [{ data: settings, error: settingsError }, { data: projects, error: projectsError }] = await Promise.all([
      supabase.from("site_settings").select("company_name,service_areas,phone,whatsapp_url").eq("id", 1).maybeSingle(),
      supabase.from("projects").select("id,title,category,description,image_path,gallery_paths,thumbnail_path,video_path,published,created_at").eq("published", true).eq("category", category).order("created_at", { ascending: false }),
    ]);
    if (settingsError) throw settingsError;
    if (projectsError) throw projectsError;
    const ids = (projects ?? []).map((project) => project.id);
    const { data: assets, error: assetsError } = ids.length
      ? await supabase.from("project_media_assets").select("project_id,storage_path,media_type,sort_order").in("project_id", ids).eq("media_type", "poster").like("storage_path", "%.webp")
      : { data: [], error: null };
    if (assetsError) throw assetsError;
    return { settings, projects: projects ?? [], assets: assets ?? [] };
  },
  ["gh-public-category-data"],
  { revalidate: 15, tags: ["gh-public-category-data"] },
);

export const getCachedProjectData = unstable_cache(
  async (category: string, projectId: string) => {
    const supabase = createPublicReadClient();
    const [{ data: project, error: projectError }, { data: assets, error: assetsError }, { data: settings, error: settingsError }] = await Promise.all([
      supabase.from("projects").select("id,title,category,description,image_path,gallery_paths,thumbnail_path,video_path,video_url,published").eq("id", projectId).eq("category", category).eq("published", true).maybeSingle(),
      supabase.from("project_media_assets").select("id,storage_path,media_type,title,alt_text,sort_order,poster_path").eq("project_id", projectId).order("sort_order", { ascending: true }),
      supabase.from("site_settings").select("service_areas,phone,whatsapp_url").eq("id", 1).maybeSingle(),
    ]);
    if (projectError) throw projectError;
    if (assetsError) throw assetsError;
    if (settingsError) throw settingsError;
    return { project, assets: assets ?? [], settings };
  },
  ["gh-public-project-data"],
  { revalidate: 15, tags: ["gh-public-project-data"] },
);
