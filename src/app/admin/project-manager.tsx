"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Project = { id: string; title: string; category: string | null; description: string; published: boolean; image_path: string | null; gallery_paths: string[] | null; video_path: string | null; thumbnail_path: string | null };

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE_SIZE = 25 * 1024 * 1024;

export function ProjectManager({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [selectedId, setSelectedId] = useState(projects[0]?.id ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const selected = projects.find(project => project.id === selectedId);

  function chooseProject(id: string) {
    setSelectedId(id);
    setFile(null);
    setMessage("");
  }

  async function saveCover(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !file || busy) return;
    if (!IMAGE_TYPES[file.type] || file.size > MAX_IMAGE_SIZE) {
      setMessage("استخدم صورة JPG أو PNG أو WebP بحجم لا يتجاوز 25 ميجابايت.");
      return;
    }
    setBusy(true);
    setMessage("جارٍ رفع الصورة الرئيسية...");
    let newPath: string | null = null;
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      newPath = user.id + "/" + crypto.randomUUID() + "." + IMAGE_TYPES[file.type];
      const { error: uploadError } = await supabase.storage.from("project-media").upload(newPath, file, {
        contentType: file.type, cacheControl: "31536000", upsert: false
      });
      if (uploadError) throw new Error("تعذر رفع الصورة: " + uploadError.message);

      const response = await fetch("/api/admin/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id,
          title: selected.title,
          description: selected.description,
          category: selected.category,
          published: selected.published,
          imagePath: newPath,
          galleryPaths: selected.gallery_paths ?? [],
          videoPath: selected.video_path,
          thumbnailPath: selected.thumbnail_path
        })
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "تعذر حفظ الصورة الرئيسية.");
      newPath = null;
      setFile(null);
      setMessage("تم تحديث الصورة الرئيسية بنجاح.");
      router.refresh();
    } catch (error) {
      if (newPath) await supabase.storage.from("project-media").remove([newPath]);
      setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء تحديث الصورة.");
    } finally {
      setBusy(false);
    }
  }

  if (!projects.length) return <p className="muted">أضف مشروعًا أولًا، ثم يمكنك تعيين صورته الرئيسية من هنا.</p>;

  return <div className="form">
    <p className="muted">هذا القسم مخصص للصورة الرئيسية فقط. إدارة جميع الصور والفيديوهات والترتيب والأغلفة تتم من استوديو الصور والفيديوهات.</p>
    <label htmlFor="project-cover-select">اختر المشروع</label>
    <select id="project-cover-select" value={selectedId} onChange={event => chooseProject(event.target.value)}>
      {projects.map(project => <option key={project.id} value={project.id}>{project.title}</option>)}
    </select>
    {selected && <>
      <label>الصورة الرئيسية الحالية</label>
      {selected.image_path
        ? <div className="admin-media"><img src={supabase.storage.from("project-media").getPublicUrl(selected.image_path).data.publicUrl} alt={"الصورة الرئيسية لمشروع " + selected.title} /></div>
        : <p className="muted">لا توجد صورة رئيسية معيّنة لهذا المشروع.</p>}
      <form className="form" onSubmit={saveCover}>
        <label htmlFor="project-main-cover">استبدال الصورة الرئيسية</label>
        <input id="project-main-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => setFile(event.target.files?.[0] ?? null)} />
        {file && <p className="muted">الصورة المختارة: {file.name}</p>}
        <button className="button" type="submit" disabled={busy || !file}>{busy ? "جارٍ الحفظ..." : "حفظ الصورة الرئيسية"}</button>
        {message && <p className="muted" role="status" aria-live="polite">{message}</p>}
      </form>
    </>}
  </div>;
}
