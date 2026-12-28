import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { saveSettings } from "./actions";
import { AdminShell } from "./admin-shell";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) redirect("/");
  const { data: settings } = await supabase.from("site_settings").select("*").eq("id", 1).maybeSingle();
  const { data: projects, error } = await supabase.from("projects").select("id,title,category,description,published,image_path,gallery_paths,video_path,thumbnail_path").order("created_at", { ascending: false });
  if (error) throw new Error("تعذر تحميل المشروعات.");
  return <AdminShell settings={settings} projects={projects??[]} saveSettings={saveSettings}/>;
}
