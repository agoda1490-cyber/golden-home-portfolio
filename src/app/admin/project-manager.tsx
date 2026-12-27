"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Project = { id: string; title: string; description: string; published: boolean };

export function ProjectManager({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState(projects[0]?.id ?? "");
  const selected = projects.find((project) => project.id === selectedId);
  const [title, setTitle] = useState(selected?.title ?? "");
  const [description, setDescription] = useState(selected?.description ?? "");
  const [published, setPublished] = useState(selected?.published ?? true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function chooseProject(id: string) {
    const project = projects.find((item) => item.id === id);
    setSelectedId(id);
    setTitle(project?.title ?? "");
    setDescription(project?.description ?? "");
    setPublished(project?.published ?? true);
    setMessage("");
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    if (!title.trim()) { setMessage("اسم المشروع مطلوب."); return; }
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/admin/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, title: title.trim(), description: description.trim(), published })
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "تعذر حفظ التعديلات.");
      setMessage("تم تحديث المشروع بنجاح.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء التحديث.");
    } finally {
      setBusy(false);
    }
  }

  if (!projects.length) return <p className="muted">لا توجد مشروعات لتعديلها حاليًا.</p>;

  return <div className="form">
    <label htmlFor="project-to-edit">اختر المشروع</label>
    <select id="project-to-edit" value={selectedId} onChange={(event) => chooseProject(event.target.value)}>
      {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
    </select>
    {selected ? <form className="form" onSubmit={save}>
      <label htmlFor="edit-project-title">اسم المشروع</label>
      <input id="edit-project-title" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required />
      <label htmlFor="edit-project-description">وصف المشروع</label>
      <textarea id="edit-project-description" value={description} onChange={(event) => setDescription(event.target.value)} rows={4} maxLength={1000} />
      <label className="inline-check"><input type="checkbox" checked={published} onChange={(event) => setPublished(event.target.checked)} /> عرض المشروع على الموقع</label>
      <button className="button" type="submit" disabled={busy}>{busy ? "جارٍ حفظ التعديلات..." : "حفظ التعديلات"}</button>
      {message ? <p className="muted" role="status" aria-live="polite">{message}</p> : null}
    </form> : null}
  </div>;
}
