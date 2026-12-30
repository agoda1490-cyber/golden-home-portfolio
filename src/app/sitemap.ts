import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

const siteUrl = "https://golden-home-portfolio-live.vercel.app";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const staticRoutes: MetadataRoute.Sitemap = [
    { url: siteUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${siteUrl}/portfolio/interior`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/portfolio/exterior`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/portfolio/landscape`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
  ];

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("projects")
      .select("id,category,created_at")
      .eq("published", true);
    const projectRoutes = (data ?? [])
      .filter((project) => ["interior", "exterior", "landscape"].includes(project.category))
      .map((project) => ({
        url: `${siteUrl}/portfolio/${project.category}/${project.id}`,
        lastModified: project.created_at ? new Date(project.created_at) : now,
        changeFrequency: "monthly" as const,
        priority: 0.6,
      }));
    return [...staticRoutes, ...projectRoutes];
  } catch {
    return staticRoutes;
  }
}