"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { saveProject } from "./actions";

const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov"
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
    const video = data.get("video");
    let videoPath: string | null = null;
    if (video instanceof File && video.size > 0) {
      const extension = VIDEO_TYPES[video.type];
      if (!extension) {
        setMessage("صيغة الفيديو غير مدعومة. استخدم MP4 أو WebM أو MOV.");
        return;
      }
      if (video.size > MAX_VIDEO_SIZE) {
        setMessage("حجم الفيديو يجب ألا يتجاوز 50 ميجابايت.");
        return;
      }
      setBusy(true);
      try {
        const supabase = createClient();
        const { data: { user }, error: userError } = await supabase.auth.getUser();
        if (userError || !user) throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
        videoPath = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await supabase.storage.from("project-media").upload(videoPath, video, {
          contentType: video.type,
          upsert: false
        });
        if (uploadError) throw new Error("تعذر رفع الفيديو. حاول مرة أخرى.");
        data.delete("video");
        data.set("video_path", videoPath);
        await saveProject(data);
        form.reset();
        setMessage("تم حفظ المشروع بنجاح. يمكنك إضافة مشروع آخر الآن.");
        router.refresh();
      } catch (error) {
        if (videoPath) {
          const supabase = createClient();
          await supabase.storage.from("project-media").remove([videoPath]);
        }
        setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء حفظ المشروع.");
      } finally {
        setBusy(false);
      }
      return;
    }
    setBusy(true);
    try {
      data.delete("video");
      await saveProject(data);
      form.reset();
      setMessage("تم حفظ المشروع بنجاح. يمكنك إضافة مشروع آخر الآن.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء حفظ المشروع.");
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
