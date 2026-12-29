"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { extractVideoPoster } from "@/lib/video-poster";
import * as tus from "tus-js-client";

type Project = { id: string; title: string; category: string | null };
type Media = { id: string; project_id: string; storage_path: string; media_type: "image" | "video" | "poster"; title: string; alt_text: string; sort_order: number; is_cover: boolean; duration_seconds: number | null; mime_type: string | null; file_size: number | null; poster_path: string | null; posterState?: "ready" | "local-preview" | "uploading" | "fallback" | "failed"; posterUrl?: string | null; localPosterUrl?: string | null; videoSrc?: string | null };
type QueueItem = { id: string; file: File; progress: number; status: "queued" | "uploading" | "error" | "done"; error?: string; localPosterUrl?: string; posterState?: "ready" | "local-preview" | "uploading" | "fallback" | "failed" };
const IMAGE = new Set(["image/jpeg", "image/png", "image/webp"]);
const VIDEO = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const MAX_IMAGE = 20 * 1024 * 1024;
const MAX_VIDEO = 50 * 1024 * 1024;

async function optimizeImage(file: File): Promise<{ blob: Blob; width: number; height: number; ext: string }> {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر تجهيز الصورة.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const webp = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.84));
    if (webp?.type === "image/webp") return { blob: webp, width: canvas.width, height: canvas.height, ext: "webp" };
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!jpeg) throw new Error("تعذر ضغط الصورة.");
    return { blob: jpeg, width: canvas.width, height: canvas.height, ext: "jpg" };
  } finally { bitmap.close(); }
}

async function tusUpload(file: File, path: string, token: string, onProgress: (n: number) => void, signal: AbortSignal) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("إعدادات التخزين غير مكتملة.");
  await new Promise<void>((resolve, reject) => {
    const upload = new tus.Upload(file, {
      endpoint: url + "/storage/v1/upload/resumable", chunkSize: 6 * 1024 * 1024,
      retryDelays: [0, 1000, 3000, 5000, 10000], headers: { apikey: key, Authorization: "Bearer " + token },
      metadata: { bucketName: "project-media", objectName: path, contentType: file.type, cacheControl: "31536000" },
      onError: reject, onProgress: (sent, total) => onProgress(Math.round(sent / total * 100)), onSuccess: () => resolve()
    });
    const abort = () => { upload.abort(true); reject(new DOMException("تم إلغاء الرفع", "AbortError")); };
    signal.addEventListener("abort", abort, { once: true });
    void upload.findPreviousUploads().then(previous => { if (previous[0]) upload.resumeFromPreviousUpload(previous[0]); upload.start(); }).catch(reject);
  });
}

export function ProjectMediaStudio({ projects }: { projects: Project[] }) {
  const supabase = useMemo(() => createClient(), []);
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [items, setItems] = useState<Media[]>([]);
  const [filter, setFilter] = useState<"all" | "image" | "video">("all");
  const [view, setView] = useState<"grid" | "list">("grid");
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("Saved");
  const [preview, setPreview] = useState<Media | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ item: Media; expires: number; project: { image_path: string | null; video_path: string | null; thumbnail_path: string | null; gallery_paths: string[] | null } | null } | null>(null);
  const controllers = useRef(new Map<string, AbortController>());
  const restoredDeletes = useRef(new Set<string>());
  const selected = projects.find(p => p.id === projectId);
  const ordered = useMemo(() => items.filter(x => x.media_type !== "poster").sort((a,b) => a.sort_order-b.sort_order), [items]);
  const visible = filter === "all" ? ordered : ordered.filter(x => x.media_type === filter);
  const url = useCallback((path: string) => supabase.storage.from("project-media").getPublicUrl(path).data.publicUrl, [supabase]);
  const refresh = useCallback(async () => {
    if (!projectId) { setItems([]); return; }
    const [{ data: project, error: projectError }, { data: existing, error }] = await Promise.all([
      supabase.from("projects").select("id,title,image_path,gallery_paths,video_path,thumbnail_path").eq("id", projectId).maybeSingle(),
      supabase.from("project_media_assets").select("id,project_id,storage_path,media_type,title,alt_text,sort_order,is_cover,duration_seconds,mime_type,file_size,poster_path").eq("project_id", projectId).order("sort_order")
    ]);
    if (error || projectError) { setStatus("تعذر تحميل مكتبة المشروع"); return; }
    if (!project) { setItems([]); return; }

    // Import legacy project references into the unified media library, without duplicating paths.
    const known = new Set((existing ?? []).map(item => item.storage_path));
    const legacy: Array<{ path: string; type: Media["media_type"]; title: string }> = [];
    if (project.image_path) legacy.push({ path: project.image_path, type: "image", title: project.title + " - الصورة الرئيسية" });
    for (const path of project.gallery_paths ?? []) legacy.push({ path, type: "image", title: project.title + " - صورة من المعرض" });
    if (project.video_path) legacy.push({ path: project.video_path, type: "video", title: project.title + " - فيديو المشروع" });
    if (project.thumbnail_path) legacy.push({ path: project.thumbnail_path, type: "poster", title: project.title + " - غلاف الفيديو" });
    const missing = legacy.filter(item => !known.has(item.path));
    if (missing.length) {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const start = Math.max(-1, ...(existing ?? []).map(item => item.sort_order)) + 1;
        const rows = missing.map((item, index) => ({
          project_id: projectId, owner_id: user.id, storage_path: item.path, media_type: item.type,
          title: item.title, alt_text: item.type === "image" ? project.title : "",
          sort_order: start + index, is_cover: item.type === "image" && item.path === project.image_path,
          mime_type: item.type === "video" ? (item.path.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4") :
            item.type === "poster" ? (item.path.toLowerCase().endsWith(".webp") ? "image/webp" : "image/jpeg") :
            (item.path.toLowerCase().endsWith(".png") ? "image/png" : item.path.toLowerCase().endsWith(".webp") ? "image/webp" : "image/jpeg"),
          poster_path: null
        }));
        const { error: importError } = await supabase.from("project_media_assets").insert(rows);
        if (importError) { setStatus("تعذر ربط بعض ملفات المشروع بالاستوديو."); }
      }
    }
    const { data: synced, error: syncError } = await supabase.from("project_media_assets")
      .select("id,project_id,storage_path,media_type,title,alt_text,sort_order,is_cover,duration_seconds,mime_type,file_size,poster_path")
      .eq("project_id", projectId).order("sort_order");
    if (syncError) { setStatus("تعذر تحميل المكتبة"); return; }
    setItems((synced ?? []) as Media[]);
    setStatus(missing.length ? "تمت مزامنة ملفات المشروع مع الاستوديو." : "Saved");
  }, [projectId, supabase]);
  useEffect(() => { void refresh(); }, [refresh]);
  useEffect(() => () => { controllers.current.forEach(c => c.abort()); }, []);

  function addFiles(files: FileList | File[]) {
    const picked = Array.from(files);
    const accepted = picked.filter(f => (IMAGE.has(f.type) && f.size <= MAX_IMAGE) || (VIDEO.has(f.type) && f.size <= MAX_VIDEO));
    if (accepted.length !== picked.length) setStatus("بعض الملفات غير مدعومة أو تجاوزت الحد المسموح.");
    const entries = accepted.map(file => ({ id: crypto.randomUUID(), file, progress: 0, status: "queued" as const, posterState: VIDEO.has(file.type) ? "fallback" as const : undefined }));
    setQueue(q => [...q, ...entries]);
    for (const entry of entries) if (VIDEO.has(entry.file.type)) void extractVideoPoster(entry.file).then(blob => {
      const localPosterUrl = URL.createObjectURL(blob);
      setQueue(q => q.map(x => x.id === entry.id ? { ...x, localPosterUrl, posterState: "local-preview" } : x));
    }).catch(() => setQueue(q => q.map(x => x.id === entry.id ? { ...x, posterState: "fallback" } : x)));
  }

  async function uploadQueue() {
    if (!selected || saving) return;
    setSaving(true); setStatus("Saving...");
    const { data: { user } } = await supabase.auth.getUser();
    const { data: session } = await supabase.auth.getSession();
    if (!user || !session.session?.access_token) { setStatus("انتهت جلسة الدخول."); setSaving(false); return; }
    let next = ordered.length ? Math.max(...ordered.map(x => x.sort_order)) + 1 : 0;
    for (const entry of queue.filter(q => q.status !== "done")) {
      const controller = new AbortController(); controllers.current.set(entry.id, controller);
      let stored: string | null = null;
      try {
        setQueue(q => q.map(x => x.id === entry.id ? { ...x, status: "uploading", progress: 0 } : x));
        let body: Blob | File = entry.file; let mime = entry.file.type; let width: number | null = null; let height: number | null = null; let ext = entry.file.name.split(".").pop() || "bin";
        if (IMAGE.has(mime)) { const optimized = await optimizeImage(entry.file); body = optimized.blob; mime = body.type; width = optimized.width; height = optimized.height; ext = optimized.ext; }
        const path = user.id + "/" + projectId + "/" + crypto.randomUUID() + "." + ext;
        if (VIDEO.has(mime)) {
          await tusUpload(entry.file, path, session.session.access_token, n => setQueue(q => q.map(x => x.id === entry.id ? { ...x, progress: n } : x)), controller.signal);
        } else {
          const { error } = await supabase.storage.from("project-media").upload(path, body, { contentType: mime, cacheControl: "31536000", upsert: false });
          if (error) throw error;
        }
        stored = path;
        const isVideo = VIDEO.has(mime);
        const { data: inserted, error: insertError } = await supabase.from("project_media_assets").insert({
          project_id: projectId, owner_id: user.id, storage_path: stored, media_type: isVideo ? "video" : "image",
          title: entry.file.name.replace(/\.[^.]+$/, "").slice(0, 120), alt_text: "", sort_order: next++,
          mime_type: mime, file_size: body.size, width, height, poster_path: null
        }).select("id,project_id,storage_path,media_type,title,alt_text,sort_order,is_cover,duration_seconds,mime_type,file_size,poster_path").single();
        if (insertError || !inserted) { await supabase.storage.from("project-media").remove([stored]); throw insertError ?? new Error("تعذر تسجيل الملف."); }
        if (isVideo) {
          setItems(old => [...old, inserted as Media]);
          setQueue(q => q.map(x => x.id === entry.id ? { ...x, status: "done", progress: 100 } : x));
          void (async () => {
            try {
              setQueue(q => q.map(x => x.id === entry.id ? { ...x, posterState: "uploading" } : x));
              const poster = await extractVideoPoster(entry.file);
              const finalPosterPath = user.id + "/" + projectId + "/" + crypto.randomUUID() + (poster.type === "image/webp" ? ".webp" : ".jpg");
              const { error: posterError } = await supabase.storage.from("project-media").upload(finalPosterPath, poster, { contentType: poster.type, cacheControl: "31536000", upsert: false });
              if (posterError) throw posterError;
              const { error: updateError } = await supabase.from("project_media_assets").update({ poster_path: finalPosterPath }).eq("id", inserted.id);
              if (updateError) { await supabase.storage.from("project-media").remove([finalPosterPath]); throw updateError; }
              setItems(old => old.map(item => item.id === inserted.id ? { ...item, poster_path: finalPosterPath } : item));
              setQueue(q => q.map(x => x.id === entry.id ? { ...x, posterState: "ready" } : x));
            } catch { setQueue(q => q.map(x => x.id === entry.id ? { ...x, posterState: x.localPosterUrl ? "local-preview" : "failed" } : x)); }
          })();
        } else setQueue(q => q.map(x => x.id === entry.id ? { ...x, status: "done", progress: 100 } : x));
      } catch (error) {
        setQueue(q => q.map(x => x.id === entry.id ? { ...x, status: "error", error: error instanceof Error ? error.message : "فشل الرفع" } : x));
      } finally { controllers.current.delete(entry.id); }
    }
    await refresh(); setSaving(false); setStatus("Saved");
  }

  async function reorder(sourceId: string, targetId: string) {
    if (sourceId === targetId) return;
    const previous = items;
    const next = [...ordered];
    const from = next.findIndex(x => x.id === sourceId); const to = next.findIndex(x => x.id === targetId);
    if (from < 0 || to < 0) return;
    const [moved] = next.splice(from, 1); next.splice(to, 0, moved);
    const optimistic = next.map((x, i) => ({ ...x, sort_order: i }));
    setItems(old => old.map(x => optimistic.find(n => n.id === x.id) ?? x));
    setStatus("Saving...");
    const updates = await Promise.all(optimistic.map(x => supabase.from("project_media_assets").update({ sort_order: x.sort_order }).eq("id", x.id)));
    if (updates.some(x => x.error)) { setItems(previous); setStatus("تعذر حفظ الترتيب — تم التراجع عن التغيير."); }
    else setStatus("Saved");
  }

  async function makeCover(item: Media) {
    setStatus("Saving...");
    const { error } = await supabase.rpc("set_project_media_cover", { p_asset_id: item.id });
    if (error) { setStatus("تعذر تحديث الغلاف."); return; }
    const projectUpdate = item.media_type === "image"
      ? await supabase.from("projects").update({ image_path: item.storage_path }).eq("id", projectId)
      : await supabase.from("projects").update({ video_path: item.storage_path, thumbnail_path: item.poster_path }).eq("id", projectId);
    if (projectUpdate.error) { setStatus("تم تحديد الغلاف في المكتبة لكن تعذر تحديث غلاف المشروع."); return; }
    setItems(old => old.map(x => ({ ...x, is_cover: x.id === item.id }))); setStatus("Saved");
  }

  async function editMeta(item: Media, field: "title" | "alt_text") {
    const value = window.prompt(field === "title" ? "عنوان العنصر" : "النص البديل للصورة", item[field]);
    if (value === null) return;
    const update = field === "title" ? { title: value.slice(0, 180) } : { alt_text: value.slice(0, 180) };
    const { error } = await supabase.from("project_media_assets").update(update).eq("id", item.id);
    if (error) { setStatus("تعذر حفظ البيانات."); return; }
    setItems(old => old.map(x => x.id === item.id ? { ...x, [field]: value } : x)); setStatus("Saved");
  }

  async function remove(item: Media) {
    const { data: project, error: projectReadError } = await supabase.from("projects")
      .select("image_path,video_path,thumbnail_path,gallery_paths").eq("id", projectId).single();
    if (projectReadError || !project) { setStatus("تعذر قراءة بيانات المشروع؛ لم يتم حذف العنصر."); return; }
    const remaining = ordered.filter(x => x.id !== item.id);
    const nextImage = remaining.find(x => x.media_type === "image");
    const nextVideo = remaining.find(x => x.media_type === "video");
    const patch: { image_path?: string | null; video_path?: string | null; thumbnail_path?: string | null; gallery_paths?: string[] } = {};
    const gallery = Array.isArray(project.gallery_paths) ? project.gallery_paths.filter((p: string) => p !== item.storage_path && p !== item.poster_path) : [];
    if (gallery.length !== (project.gallery_paths ?? []).length) patch.gallery_paths = gallery;
    if (item.media_type === "image" && project.image_path === item.storage_path) patch.image_path = nextImage?.storage_path ?? null;
    if (item.media_type === "video" && project.video_path === item.storage_path) {
      patch.video_path = nextVideo?.storage_path ?? null;
      patch.thumbnail_path = nextVideo?.poster_path ?? null;
    }
    const { error: deleteError } = await supabase.from("project_media_assets").delete().eq("id", item.id);
    if (deleteError) { setStatus("تعذر حذف العنصر."); return; }
    if (Object.keys(patch).length) {
      const { error } = await supabase.from("projects").update(patch).eq("id", projectId);
      if (error) {
        await supabase.from("project_media_assets").insert({
          id: item.id, project_id: item.project_id, owner_id: (await supabase.auth.getUser()).data.user?.id ?? "",
          storage_path: item.storage_path, media_type: item.media_type, title: item.title, alt_text: item.alt_text,
          sort_order: item.sort_order, is_cover: item.is_cover, duration_seconds: item.duration_seconds,
          mime_type: item.mime_type, file_size: item.file_size, poster_path: item.poster_path
        });
        setStatus("تعذر تحديث مراجع المشروع؛ تم إلغاء الحذف."); return;
      }
    }
    setItems(old => old.filter(x => x.id !== item.id));
    setUndo({ item, expires: Date.now() + 7000, project });
    window.setTimeout(() => {
      setUndo(current => current?.item.id === item.id ? null : current);
      if (!restoredDeletes.current.has(item.id)) void supabase.storage.from("project-media").remove([item.storage_path, ...(item.poster_path ? [item.poster_path] : [])]);
    }, 7000);
    setStatus("تم حذف العنصر من الاستوديو والمشروع. يمكنك التراجع خلال 7 ثوانٍ.");
  }

  async function undoDelete() {
    if (!undo || undo.expires < Date.now()) return;
    const { item } = undo;
    const { error } = await supabase.from("project_media_assets").insert({
      id: item.id, project_id: item.project_id, owner_id: (await supabase.auth.getUser()).data.user?.id ?? "",
      storage_path: item.storage_path, media_type: item.media_type, title: item.title, alt_text: item.alt_text, sort_order: item.sort_order,
      is_cover: item.is_cover, duration_seconds: item.duration_seconds, mime_type: item.mime_type, file_size: item.file_size, poster_path: item.poster_path
    });
    if (error) { restoredDeletes.current.delete(item.id); setStatus("انتهت مهلة التراجع أو تعذر استعادة العنصر."); return; }
    if (undo.project) {
      const { error: projectError } = await supabase.from("projects").update({
        image_path: undo.project.image_path, video_path: undo.project.video_path,
        thumbnail_path: undo.project.thumbnail_path, gallery_paths: undo.project.gallery_paths ?? []
      }).eq("id", projectId);
      if (projectError) { setStatus("تمت استعادة العنصر لكن تعذر استعادة مراجع المشروع."); await refresh(); return; }
    }
    setUndo(null); await refresh(); setStatus("تم التراجع عن الحذف.");
  }

  async function replace(item: Media, file: File) {
    if (saving) return;
    if ((item.media_type === "image" && !IMAGE.has(file.type)) || (item.media_type === "video" && !VIDEO.has(file.type))) { setStatus("نوع الملف غير متوافق."); return; }
    const { data: { user } } = await supabase.auth.getUser(); const { data: session } = await supabase.auth.getSession();
    if (!user || !session.session?.access_token) { setStatus("انتهت جلسة الدخول."); return; }
    setSaving(true); setStatus("Saving...");
    let newPath: string | null = null; let posterPath: string | null = null;
    try {
      let body: Blob | File = file; let mime = file.type; let ext = file.name.split(".").pop() || "bin"; let width: number | null = null; let height: number | null = null;
      if (item.media_type === "image") { const opt = await optimizeImage(file); body = opt.blob; mime = body.type; ext = opt.ext; width = opt.width; height = opt.height; }
      newPath = user.id + "/" + projectId + "/" + crypto.randomUUID() + "." + ext;
      if (item.media_type === "video") {
        await tusUpload(file, newPath, session.session.access_token, () => undefined, new AbortController().signal);
      } else {
        const { error } = await supabase.storage.from("project-media").upload(newPath, body, { contentType: mime, cacheControl: "31536000" }); if (error) throw error;
      }
      const { data: project, error: projectReadError } = await supabase.from("projects")
        .select("image_path,gallery_paths,video_path,thumbnail_path").eq("id", projectId).single();
      if (projectReadError || !project) throw new Error("تعذر قراءة مراجع المشروع قبل الاستبدال.");
      const { error } = await supabase.from("project_media_assets").update({ storage_path: newPath, title: file.name.replace(/\.[^.]+$/, ""), mime_type: mime, file_size: body.size, width, height, poster_path: null }).eq("id", item.id);
      if (error) throw error;
      const patch: { image_path?: string | null; gallery_paths?: string[]; video_path?: string | null; thumbnail_path?: string | null } = {};
      if (project.image_path === item.storage_path) patch.image_path = newPath;
      if ((project.gallery_paths ?? []).includes(item.storage_path)) patch.gallery_paths = (project.gallery_paths ?? []).map((path: string) => path === item.storage_path ? newPath! : path);
      if (project.video_path === item.storage_path) { patch.video_path = newPath; patch.thumbnail_path = posterPath; }
      if (project.thumbnail_path === item.storage_path) patch.thumbnail_path = newPath;
      if (Object.keys(patch).length) {
        const { error: refError } = await supabase.from("projects").update(patch).eq("id", projectId);
        if (refError) {
          await supabase.from("project_media_assets").update({ storage_path: item.storage_path, poster_path: item.poster_path }).eq("id", item.id);
          throw new Error("تعذر تحديث صفحة المشروع؛ تم إلغاء الاستبدال.");
        }
      }
      await supabase.storage.from("project-media").remove([item.storage_path, ...(item.poster_path ? [item.poster_path] : [])]);
      await refresh(); setStatus("تم الاستبدال مع الاحتفاظ بمكان العنصر.");
      if (item.media_type === "video") void (async () => {
        try {
          const poster = await extractVideoPoster(file);
          const finalPosterPath = user.id + "/" + projectId + "/" + crypto.randomUUID() + (poster.type === "image/webp" ? ".webp" : ".jpg");
          const { error: uploadError } = await supabase.storage.from("project-media").upload(finalPosterPath, poster, { contentType: poster.type, cacheControl: "31536000", upsert: false });
          if (uploadError) throw uploadError;
          const { error: saveError } = await supabase.from("project_media_assets").update({ poster_path: finalPosterPath }).eq("id", item.id);
          if (saveError) { await supabase.storage.from("project-media").remove([finalPosterPath]); throw saveError; }
          await refresh();
        } catch { setStatus("تم استبدال الفيديو؛ تعذر إنشاء غلافه، والتشغيل متاح."); }
      })();
    } catch (error) { if (newPath) await supabase.storage.from("project-media").remove([newPath]); if (posterPath) await supabase.storage.from("project-media").remove([posterPath]); setStatus(error instanceof Error ? error.message : "فشل الاستبدال."); }
    finally { setSaving(false); }
  }

  return <section className="project-media-studio" aria-label="Project Media Studio" onDragOver={e => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }} onDrop={e => { if (Array.from(e.dataTransfer.types).includes("Files")) { e.preventDefault(); addFiles(e.dataTransfer.files); } }}>
    <header className="pms-toolbar">
      <label>المشروع<select value={projectId} onChange={e => { setProjectId(e.target.value); setQueue([]); }}><option value="">اختر المشروع</option>{projects.map(p => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
      <div className="pms-count">{ordered.length} عنصر · {ordered.filter(x => x.media_type === "image").length} صور · {ordered.filter(x => x.media_type === "video").length} فيديو</div>
      <label className="pms-upload"><input type="file" multiple accept="image/*,video/mp4,video/webm,video/quicktime" onChange={e => { if (e.target.files) addFiles(e.target.files); e.currentTarget.value = ""; }} />＋ رفع ملفات</label>
      <button type="button" onClick={() => setView(view === "grid" ? "list" : "grid")}>عرض {view === "grid" ? "قائمة" : "شبكي"}</button>
      <span className={status === "Saved" ? "pms-saved" : "pms-saving"}>{status}</span>
    </header>
    {queue.length > 0 && <div className="pms-queue">{queue.map(q => <div key={q.id}><span>{q.file.name}</span><progress max="100" value={q.progress} /><small>{q.status === "error" ? q.error : q.status === "done" ? "تم الرفع" : q.status === "uploading" ? q.progress + "%" : "في الانتظار"}</small><button type="button" disabled={q.status !== "uploading"} onClick={() => controllers.current.get(q.id)?.abort()}>إلغاء</button></div>)}<button type="button" disabled={saving} onClick={() => void uploadQueue()}>بدء الرفع / إعادة المحاولة</button></div>}
    <nav className="pms-filters">{(["all","image","video"] as const).map(f => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "الكل" : f === "image" ? "الصور" : "الفيديوهات"}</button>)}</nav>
    <div className={view === "grid" ? "pms-grid" : "pms-list"} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (dragId) { const target = (e.target as HTMLElement).closest<HTMLElement>("[data-media-id]")?.dataset.mediaId; if (target) void reorder(dragId, target); } }}>
      {visible.map(item => <article key={item.id} data-media-id={item.id} draggable onDragStart={() => setDragId(item.id)} onDragEnd={() => setDragId(null)} className="pms-card">
        <button type="button" className="pms-preview" onClick={() => setPreview(item)}>{item.media_type === "image" ? <img src={url(item.storage_path)} alt={item.alt_text || item.title} loading="lazy" /> : <video src={url(item.storage_path)} preload="metadata" muted playsInline poster={item.poster_path ? url(item.poster_path) : undefined} />}</button>
        <div className="pms-card-info"><strong>{item.title || "بدون عنوان"}</strong>{item.is_cover && <b className="pms-cover-tag">الغلاف الرئيسي</b>}<small>{item.mime_type || item.media_type} {item.file_size ? "· " + (item.file_size / 1048576).toFixed(1) + " MB" : ""}</small></div>
        <div className="pms-actions"><button type="button" onClick={() => void makeCover(item)}>تعيين غلاف</button><button type="button" onClick={() => editMeta(item, "title")}>العنوان</button><button type="button" onClick={() => editMeta(item, "alt_text")}>Alt</button><label>استبدال<input type="file" accept={item.media_type === "image" ? "image/*" : "video/*"} onChange={e => { const file = e.target.files?.[0]; if (file) void replace(item, file); e.currentTarget.value = ""; }} /></label><button type="button" onClick={() => void reorder(item.id, ordered[Math.max(0, ordered.findIndex(x => x.id === item.id) - 1)]?.id ?? item.id)} aria-label="تحريك لأعلى">↑</button><button type="button" onClick={() => void reorder(item.id, ordered[Math.min(ordered.length - 1, ordered.findIndex(x => x.id === item.id) + 1)]?.id ?? item.id)} aria-label="تحريك لأسفل">↓</button><button type="button" onClick={() => void remove(item)}>حذف</button></div>
      </article>)}
    </div>
    {visible.length === 0 && <div className="pms-empty">لا توجد وسائط في هذا القسم. ارفع الصور أو الفيديوهات للبدء.</div>}
    {undo && <div className="pms-undo" role="status">تم حذف {undo.item.title || "العنصر"} <button type="button" onClick={() => void undoDelete()}>تراجع</button></div>}
    {preview && <div className="pms-modal" role="dialog" aria-modal="true" onClick={() => setPreview(null)}><button type="button" onClick={() => setPreview(null)}>إغلاق ×</button>{preview.media_type === "image" ? <img src={url(preview.storage_path)} alt={preview.alt_text || preview.title} /> : <video src={url(preview.storage_path)} poster={preview.poster_path ? url(preview.poster_path) : undefined} controls playsInline preload="metadata" />}</div>}
  </section>;
}
