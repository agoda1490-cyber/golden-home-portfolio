"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const VIDEO_TYPES: Record<string, string> = { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function makeVideoPoster(file: File): Promise<Blob> {
  const objectUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.playsInline = true;
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error("تعذر تجهيز صورة معاينة الفيديو. جرّب فيديو بصيغة MP4.")), 15000);
      video.onloadedmetadata = () => {
        const target = Math.min(0.5, Math.max(0, video.duration / 2));
        video.currentTime = target;
      };
      video.onseeked = () => { window.clearTimeout(timeout); resolve(); };
      video.onerror = () => { window.clearTimeout(timeout); reject(new Error("تعذر قراءة الفيديو لاستخراج صورة المعاينة.")); };
      video.src = objectUrl;
    });
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) throw new Error("الفيديو لا يحتوي على إطار صالح للمعاينة.");
    const scale = Math.min(1, 1280 / width);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر إنشاء صورة معاينة الفيديو.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error("تعذر حفظ صورة معاينة الفيديو.")), "image/jpeg", 0.84));
    if (blob.size > MAX_IMAGE_SIZE) throw new Error("صورة معاينة الفيديو أكبر من الحد المسموح.");
    return blob;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProjectForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = formRef.current;
    if (!form) return;
    setMessage("");
    const data = new FormData(form);
    const title = String(data.get("title") ?? "").trim();
    const description = String(data.get("description") ?? "").trim();
    const image = data.get("image");
    const video = data.get("video");
    if (!title) return setMessage("اسم المشروع مطلوب.");
    if (image instanceof File && image.size > MAX_IMAGE_SIZE) return setMessage("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");
    if (image instanceof File && image.size > 0 && !IMAGE_TYPES[image.type]) return setMessage("صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP.");
    if (video instanceof File && video.size > 0 && !VIDEO_TYPES[video.type]) return setMessage("صيغة الفيديو غير مدعومة. استخدم MP4 أو WebM أو MOV.");
    if (video instanceof File && video.size > MAX_VIDEO_SIZE) return setMessage("حجم الفيديو يجب ألا يتجاوز 50 ميجابايت.");

    setBusy(true);
    const supabase = createClient();
    const uploadedPaths: string[] = [];
    let requestStarted = false;
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      let imagePath: string | null = null;
      let videoPath: string | null = null;
      let thumbnailPath: string | null = null;

      if (image instanceof File && image.size > 0) {
        imagePath = `${user.id}/${crypto.randomUUID()}.${IMAGE_TYPES[image.type]}`;
        const { error } = await supabase.storage.from("project-media").upload(imagePath, image, { contentType: image.type, upsert: false });
        if (error) throw new Error(`تعذر رفع الصورة: ${error.message}`);
        uploadedPaths.push(imagePath);
      }
      if (video instanceof File && video.size > 0) {
        setMessage("جارٍ تجهيز صورة معاينة الفيديو...");
        const poster = await makeVideoPoster(video);
        thumbnailPath = `${user.id}/${crypto.randomUUID()}.jpg`;
        const { error: posterError } = await supabase.storage.from("project-media").upload(thumbnailPath, poster, { contentType: "image/jpeg", upsert: false });
        if (posterError) throw new Error(`تعذر رفع صورة معاينة الفيديو: ${posterError.message}`);
        uploadedPaths.push(thumbnailPath);

        setMessage("جارٍ رفع الفيديو...");
        videoPath = `${user.id}/${crypto.randomUUID()}.${VIDEO_TYPES[video.type]}`;
        const { error } = await supabase.storage.from("project-media").upload(videoPath, video, { contentType: video.type, upsert: false });
        if (error) throw new Error(`تعذر رفع الفيديو: ${error.message}`);
        uploadedPaths.push(videoPath);
      }

      setMessage("جارٍ حفظ بيانات المشروع...");
      requestStarted = true;
      const response = await fetch("/api/admin/projects", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, imagePath, videoPath, thumbnailPath }),
        signal: AbortSignal.timeout(30000)
      });
      const result: { success?: boolean; error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `فشل حفظ المشروع (HTTP ${response.status}).`);
      form.reset();
      setMessage("تم حفظ المشروع بنجاح. يمكنك إضافة مشروع آخر الآن.");
      router.refresh();
    } catch (error) {
      if (!requestStarted && uploadedPaths.length) await supabase.storage.from("project-media").remove(uploadedPaths);
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع أثناء حفظ المشروع.");
    } finally {
      setBusy(false);
    }
  }

  return <form ref={formRef} className="form" onSubmit={handleSubmit}>
    <input name="title" placeholder="اسم المشروع" required maxLength={120}/>
    <textarea name="description" placeholder="وصف المشروع" rows={4} maxLength={1000}/>
    <label>صورة المشروع (اختياري)</label><input name="image" type="file" accept="image/jpeg,image/png,image/webp"/>
    <label>فيديو المشروع من جهازك (اختياري)</label><input name="video" type="file" accept="video/mp4,video/webm,video/quicktime"/>
    <button className="button" type="submit" disabled={busy}>{busy ? "جارٍ رفع وحفظ المشروع..." : "حفظ المشروع"}</button>
    <p className="muted">الصور: JPG أو PNG أو WebP حتى 5 ميجابايت. الفيديو: MP4 أو WebM أو MOV حتى 50 ميجابايت. سيتم استخراج صورة غلاف تلقائيًا من الفيديو.</p>
    {message ? <p role="status" aria-live="polite" className="muted">{message}</p> : null}
  </form>;
}
