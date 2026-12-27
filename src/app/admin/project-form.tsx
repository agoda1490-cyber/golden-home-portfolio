"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov"
};
const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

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

    if (!title) {
      setMessage("اسم المشروع مطلوب.");
      return;
    }
    if (image instanceof File && image.size > MAX_IMAGE_SIZE) {
      setMessage("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");
      return;
    }
    if (image instanceof File && image.size > 0 && !IMAGE_TYPES[image.type]) {
      setMessage("صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WebP.");
      return;
    }
    if (video instanceof File && video.size > 0 && !VIDEO_TYPES[video.type]) {
      setMessage("صيغة الفيديو غير مدعومة. استخدم MP4 أو WebM أو MOV.");
      return;
    }
    if (video instanceof File && video.size > MAX_VIDEO_SIZE) {
      setMessage("حجم الفيديو يجب ألا يتجاوز 50 ميجابايت.");
      return;
    }

    setBusy(true);
    const supabase = createClient();
    const uploadedPaths: string[] = [];
    let requestStarted = false;

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");

      let imagePath: string | null = null;
      let videoPath: string | null = null;

      if (image instanceof File && image.size > 0) {
        const extension = IMAGE_TYPES[image.type];
        imagePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("project-media").upload(imagePath, image, {
          contentType: image.type,
          upsert: false
        });
        if (error) throw new Error(`تعذر رفع الصورة: ${error.message}`);
        uploadedPaths.push(imagePath);
      }

      if (video instanceof File && video.size > 0) {
        const extension = VIDEO_TYPES[video.type];
        videoPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error } = await supabase.storage.from("project-media").upload(videoPath, video, {
          contentType: video.type,
          upsert: false
        });
        if (error) throw new Error(`تعذر رفع الفيديو: ${error.message}`);
        uploadedPaths.push(videoPath);
      }

      requestStarted = true;
      const response = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, imagePath, videoPath }),
        signal: AbortSignal.timeout(30000)
      });

      const result: { success?: boolean; error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || `فشل حفظ المشروع (HTTP ${response.status}).`);

      form.reset();
      setMessage("تم حفظ المشروع بنجاح. يمكنك إضافة مشروع آخر الآن.");
      router.refresh();
    } catch (error) {
      if (!requestStarted && uploadedPaths.length) {
        await supabase.storage.from("project-media").remove(uploadedPaths);
      }
      setMessage(error instanceof Error ? error.message : "حدث خطأ غير متوقع أثناء حفظ المشروع.");
    } finally {
      setBusy(false);
    }
  }

  return <form ref={formRef} className="form" onSubmit={handleSubmit}>
    <input name="title" placeholder="اسم المشروع" required maxLength={120}/>
    <textarea name="description" placeholder="وصف المشروع" rows={4} maxLength={1000}/>
    <label>صورة المشروع (اختياري)</label>
    <input name="image" type="file" accept="image/jpeg,image/png,image/webp"/>
    <label>فيديو المشروع من جهازك (اختياري)</label>
    <input name="video" type="file" accept="video/mp4,video/webm,video/quicktime"/>
    <button className="button" type="submit" disabled={busy}>{busy ? "جارٍ رفع وحفظ المشروع..." : "حفظ المشروع"}</button>
    <p className="muted">الصور: JPG أو PNG أو WebP حتى 5 ميجابايت. الفيديو: MP4 أو WebM أو MOV حتى 50 ميجابايت.</p>
    {message ? <p role="status" aria-live="polite" className="muted">{message}</p> : null}
  </form>;
}
