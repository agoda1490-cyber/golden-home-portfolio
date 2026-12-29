"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { extractVideoPoster } from "@/lib/video-poster";

type Project = { id: string; title: string; category: string | null; description: string; published: boolean; image_path: string | null; gallery_paths: string[] | null; video_path: string | null; thumbnail_path: string | null };
const imageTypes: Record<string,string> = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp" };
const videoTypes: Record<string,string> = { "video/mp4":"mp4", "video/webm":"webm", "video/quicktime":"mov" };
const maxImage = 5 * 1024 * 1024;
const maxVideo = 50 * 1024 * 1024;

export function ProjectManager({ projects }: { projects: Project[] }) {
  const router = useRouter();
  const [selectedId,setSelectedId] = useState(projects[0]?.id ?? "");
  const selected = projects.find(project => project.id === selectedId);
  const [title,setTitle] = useState(selected?.title ?? "");
  const [description,setDescription] = useState(selected?.description ?? "");
  const [category,setCategory] = useState(selected?.category ?? "interior");
  const [published,setPublished] = useState(selected?.published ?? true);
  const [removed,setRemoved] = useState<string[]>([]);
  const [images,setImages] = useState<File[]>([]);
  const [coverImage,setCoverImage] = useState<File | null>(null);
  const [removeCover,setRemoveCover] = useState(false);
  const [video,setVideo] = useState<File | null>(null);
  const [removeVideo,setRemoveVideo] = useState(false);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const supabase = createClient();

  function chooseProject(id:string) {
    const project = projects.find(item => item.id === id);
    setSelectedId(id); setTitle(project?.title ?? ""); setDescription(project?.description ?? ""); setCategory(project?.category ?? "interior");
    setPublished(project?.published ?? true); setRemoved([]); setImages([]); setCoverImage(null); setRemoveCover(false); setVideo(null); setRemoveVideo(false); setMessage("");
  }
  const currentImages = selected ? [...(selected.gallery_paths ?? [])] : [];
  function toggleRemove(path:string) { setRemoved(current => current.includes(path) ? current.filter(item => item !== path) : [...current,path]); }

  async function regeneratePoster() {
    if (!selected?.video_path || busy) return;
    setBusy(true); setMessage("جارٍ استخراج غلاف جديد من الفيديو الحالي...");
    let newPath: string | null = null;
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      const videoUrl = supabase.storage.from("project-media").getPublicUrl(selected.video_path).data.publicUrl;
      const poster = await extractVideoPoster(videoUrl);
      const posterExtension = poster.type === "image/webp" ? "webp" : "jpg";
      newPath = `${user.id}/${crypto.randomUUID()}.${posterExtension}`;
      const { error: uploadError } = await supabase.storage.from("project-media").upload(newPath, poster, { contentType: poster.type, cacheControl: "31536000", upsert: false });
      if (uploadError) throw new Error(`تعذر رفع غلاف الفيديو: ${uploadError.message}`);
      setMessage("تم استخراج الصورة، جارٍ ربطها بالمشروع...");
      const response = await fetch("/api/admin/projects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selected.id, title: title.trim(), description: description.trim(), category, published,
          imagePath: selected.image_path, galleryPaths: selected.gallery_paths ?? [],
          videoPath: selected.video_path, thumbnailPath: newPath
        })
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "تعذر ربط غلاف الفيديو بالمشروع.");
      newPath = null;
      setMessage("تم إنشاء غلاف جديد وربطه بالفيديو بنجاح.");
      router.refresh();
    } catch (error) {
      if (newPath) await supabase.storage.from("project-media").remove([newPath]);
      setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء إنشاء غلاف الفيديو.");
    } finally { setBusy(false); }
  }

  async function save(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    if (!title.trim()) { setMessage("اسم المشروع مطلوب."); return; }
    if (images.length + currentImages.filter(path => !removed.includes(path)).length + (coverImage || (selected.image_path && !removeCover) ? 1 : 0) > 30) { setMessage("الحد الأقصى 30 صورة للمشروع."); return; }
    if (coverImage && (!imageTypes[coverImage.type] || coverImage.size > maxImage)) { setMessage("الصورة الرئيسية يجب أن تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت."); return; }
    if (images.some(file => !imageTypes[file.type] || file.size > maxImage)) { setMessage("كل صورة يجب أن تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت."); return; }
    if (video && (!videoTypes[video.type] || video.size > maxVideo)) { setMessage("الفيديو يجب أن يكون MP4 أو WebM أو MOV وبحد أقصى 50 ميجابايت."); return; }
    setBusy(true); setMessage("");
    const uploaded:string[] = [];
    try {
      const {data:{user},error:userError} = await supabase.auth.getUser();
      if (userError || !user) throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      const galleryPaths = currentImages.filter(path => !removed.includes(path));
      let imagePath = removeCover ? null : selected.image_path;
      if (coverImage) {
        imagePath = `${user.id}/${crypto.randomUUID()}.${imageTypes[coverImage.type]}`;
        const {error:coverError} = await supabase.storage.from("project-media").upload(imagePath,coverImage,{contentType:coverImage.type,upsert:false});
        if (coverError) throw new Error(`تعذر رفع الصورة الرئيسية: ${coverError.message}`);
        uploaded.push(imagePath);
      }
      for (const file of images) {
        const path = `${user.id}/${crypto.randomUUID()}.${imageTypes[file.type]}`;
        const {error} = await supabase.storage.from("project-media").upload(path,file,{contentType:file.type,upsert:false});
        if (error) throw new Error(`تعذر رفع إحدى الصور: ${error.message}`);
        uploaded.push(path); galleryPaths.push(path);
      }
      let videoPath = removeVideo ? null : selected.video_path;
      let thumbnailPath = removeVideo ? null : selected.thumbnail_path;
      if (video) {
        setMessage("جارٍ تجهيز غلاف الفيديو...");
        const poster = await extractVideoPoster(video);
        // Keep the file extension and Storage MIME type aligned with the encoded bytes.
        const posterExtension = poster.type === "image/webp" ? "webp" : "jpg";
        thumbnailPath = `${user.id}/${crypto.randomUUID()}.${posterExtension}`;
        const {error:posterError} = await supabase.storage.from("project-media").upload(thumbnailPath,poster,{contentType:poster.type,cacheControl:"31536000",upsert:false});
        if (posterError) throw new Error(`تعذر رفع غلاف الفيديو: ${posterError.message}`);
        uploaded.push(thumbnailPath);
        videoPath = `${user.id}/${crypto.randomUUID()}.${videoTypes[video.type]}`;
        setMessage("جارٍ رفع الفيديو...");
        const {error:videoError} = await supabase.storage.from("project-media").upload(videoPath,video,{contentType:video.type,upsert:false});
        if (videoError) throw new Error(`تعذر رفع الفيديو: ${videoError.message}`);
        uploaded.push(videoPath);
      }
      setMessage("جارٍ حفظ التعديلات...");
      const response = await fetch("/api/admin/projects",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:selected.id,title:title.trim(),description:description.trim(),category,published,imagePath,galleryPaths,videoPath,thumbnailPath})});
      const result:{error?:string} = await response.json().catch(()=>({}));
      if (!response.ok) throw new Error(result.error || "تعذر حفظ التعديلات.");
      setImages([]); setCoverImage(null); setRemoveCover(false); setVideo(null); setRemoved([]); setRemoveVideo(false);
      setMessage("تم تحديث المشروع والصور والفيديو بنجاح.");
      router.refresh();
    } catch(error) {
      if (uploaded.length) await supabase.storage.from("project-media").remove(uploaded);
      setMessage(error instanceof Error ? error.message : "حدث خطأ أثناء حفظ التعديلات.");
    } finally { setBusy(false); }
  }

  if (!projects.length) return <p className="muted">لا توجد مشروعات لتعديلها حاليًا.</p>;
  return <div className="form">
    <label htmlFor="project-to-edit">اختر المشروع</label>
    <select id="project-to-edit" value={selectedId} onChange={event=>chooseProject(event.target.value)}>{projects.map(project=><option key={project.id} value={project.id}>{project.title}</option>)}</select>
    {selected ? <form className="form" onSubmit={save}>
      <label htmlFor="edit-project-category">القسم</label><select id="edit-project-category" value={category} onChange={event=>setCategory(event.target.value)}><option value="interior">التشطيبات الداخلية</option><option value="exterior">الواجهات الخارجية</option><option value="landscape">اللاندسكيب</option></select><label htmlFor="edit-project-title">اسم المشروع</label><input id="edit-project-title" value={title} onChange={event=>setTitle(event.target.value)} maxLength={120} required/>
      <label htmlFor="edit-project-description">وصف المشروع</label><textarea id="edit-project-description" value={description} onChange={event=>setDescription(event.target.value)} rows={4} maxLength={1000}/>
      <label>الصورة الرئيسية الحالية</label>
      {selected.image_path && !removeCover ? <label className="admin-media"><img src={supabase.storage.from("project-media").getPublicUrl(selected.image_path).data.publicUrl} alt="الصورة الرئيسية الحالية"/><span><input type="checkbox" checked={removeCover} onChange={event=>setRemoveCover(event.target.checked)}/> حذف الصورة الرئيسية</span></label> : <p className="muted">لا توجد صورة رئيسية حالية.</p>}
      <label htmlFor="edit-project-cover">إضافة أو استبدال الصورة الرئيسية</label>
      <input id="edit-project-cover" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{setCoverImage(event.target.files?.[0] ?? null);if(event.target.files?.[0])setRemoveCover(false);}}/>
      {coverImage ? <p className="muted">تم اختيار صورة رئيسية جديدة: {coverImage.name}</p> : null}
      <label>الصور الإضافية الحالية (حدد الصور التي تريد حذفها)</label>
      <div className="admin-media-grid">{currentImages.map(path=>{const url=supabase.storage.from("project-media").getPublicUrl(path).data.publicUrl;return <label className={removed.includes(path)?"admin-media removed":"admin-media"} key={path}><img src={url} alt="صورة المشروع"/><span><input type="checkbox" checked={removed.includes(path)} onChange={()=>toggleRemove(path)}/> حذف الصورة</span></label>;})}
      </div>
      <label htmlFor="edit-project-images">إضافة صور جديدة للمعرض (يمكن اختيار أكثر من صورة)</label>
      <input id="edit-project-images" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event=>setImages(Array.from(event.target.files ?? []))}/>
      {images.length ? <p className="muted">تم اختيار {images.length} صورة جديدة.</p> : null}
      <label>فيديو المشروع الحالي</label>
      {selected.video_path && !removeVideo ? <p className="muted">يوجد فيديو مرفوع بالفعل. يمكنك استبداله أو حذفه.</p> : <p className="muted">لا يوجد فيديو حالي.</p>}
      {selected.video_path && !removeVideo ? <button type="button" className="button button-secondary" onClick={regeneratePoster} disabled={busy}>إعادة إنشاء صورة غلاف الفيديو</button> : null}
      <label htmlFor="edit-project-video">رفع فيديو جديد أو استبدال الحالي</label><input id="edit-project-video" type="file" accept="video/mp4,video/webm,video/quicktime" onChange={event=>{setVideo(event.target.files?.[0] ?? null);setRemoveVideo(false);}}/>
      {selected.video_path ? <label className="inline-check"><input type="checkbox" checked={removeVideo} onChange={event=>{setRemoveVideo(event.target.checked);if(event.target.checked)setVideo(null);}}/> حذف الفيديو الحالي</label> : null}
      <label className="inline-check"><input type="checkbox" checked={published} onChange={event=>setPublished(event.target.checked)}/> عرض المشروع على الموقع</label>
      <button className="button" type="submit" disabled={busy}>{busy?"جارٍ رفع وحفظ التعديلات...":"حفظ التعديلات"}</button>
      <p className="muted">كل صورة حتى 5 ميجابايت، وبحد أقصى 30 صورة للمشروع. الفيديو MP4 أو WebM أو MOV حتى 50 ميجابايت.</p>
      {message?<p className="muted" role="status" aria-live="polite">{message}</p>:null}
    </form>:null}
  </div>;
}
