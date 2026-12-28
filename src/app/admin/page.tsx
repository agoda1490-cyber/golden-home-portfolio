import { redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { saveSettings, deleteProject } from "./actions";
import { ProjectForm } from "./project-form";
import { ProjectManager } from "./project-manager";
import { MediaManager } from "./media-manager";
import { HomepageEditor } from "./homepage-editor";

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
  return <main className="container"><header className="topbar"><h1>إدارة Golden Home</h1><Link className="gold" href="/">عرض الموقع</Link></header>
    <section className="section"><h2>بيانات الشركة</h2><form className="form" action={saveSettings}><input name="company_name" aria-label="اسم الشركة" defaultValue={settings?.company_name ?? "Golden Home"} required maxLength={120}/><textarea name="about" aria-label="نبذة الشركة" defaultValue={settings?.about ?? ""} rows={4} maxLength={3000}/><input name="service_areas" aria-label="مناطق العمل" defaultValue={settings?.service_areas ?? "القاهرة والجيزة"} maxLength={200}/><input name="phone" aria-label="رقم الهاتف" defaultValue={settings?.phone ?? "01092121548"} maxLength={30}/><input name="whatsapp_url" aria-label="رابط واتساب" type="url" defaultValue={settings?.whatsapp_url ?? "https://wa.me/201092121548"} required/><button className="button" type="submit">حفظ بيانات الشركة</button></form></section>
    <HomepageEditor initialContent={(settings?.page_content ?? {}) as Record<string, string | boolean>} />
    <section className="section"><h2>إنشاء مجلد مشروع جديد</h2><p className="muted">كل مشروع له اسم وغلاف مستقل وصفحة خاصة للصور والفيديوهات.</p><ProjectForm /></section>
    <section className="section"><h2>تعديل مشروع منشور</h2><ProjectManager projects={projects ?? []} /></section>
    <section className="section"><h2>إدارة ملفات المشاريع — الصور والفيديوهات</h2><MediaManager projects={(projects ?? []).map(project=>({id:project.id,title:project.title,video_path:project.video_path}))} /></section>
    <section className="section"><h2>المشروعات</h2><div className="grid">{projects?.map((project) => <article className="card" key={project.id}><h3>{project.title}</h3><p className="muted">{project.description}</p><form action={deleteProject}><input type="hidden" name="id" value={project.id}/><button className="button" type="submit">حذف</button></form></article>)}</div></section>
  </main>;
}
