"use client";

import { useRef,useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { extractVideoPoster } from "@/lib/video-poster";

const MAX_VIDEO_SIZE=50*1024*1024;
const MAX_IMAGE_SIZE=5*1024*1024;
const VIDEO_TYPES:Record<string,string>={"video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov"};
const IMAGE_TYPES:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
async function withUploadTimeout<T>(task:Promise<T>,label:string):Promise<T>{let timer:ReturnType<typeof setTimeout>|undefined;try{return await Promise.race([task,new Promise<T>((_,reject)=>{timer=setTimeout(()=>reject(new Error(`استغرق رفع ${label} وقتًا أطول من اللازم. تحقق من الاتصال وحاول مرة أخرى.`)),60000);})]);}finally{if(timer)clearTimeout(timer);}}

export function ProjectForm(){
  const router=useRouter();const formRef=useRef<HTMLFormElement>(null);
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
  async function handleSubmit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;const form=formRef.current;if(!form)return;
    setMessage("");const data=new FormData(form);
    const title=String(data.get("title")??"").trim();const description=String(data.get("description")??"").trim();const category=String(data.get("category")??"interior");
    const images=data.getAll("images").filter((file):file is File=>file instanceof File&&file.size>0);
    const video=data.get("video");
    if(!title)return setMessage("اسم المشروع مطلوب.");
    if(images.length>30)return setMessage("الحد الأقصى 30 صورة للمشروع.");
    if(images.some(file=>file.size>MAX_IMAGE_SIZE||!IMAGE_TYPES[file.type]))return setMessage("كل صورة يجب أن تكون JPG أو PNG أو WebP وبحد أقصى 5 ميجابايت.");
    if(video instanceof File&&video.size>0&&!VIDEO_TYPES[video.type])return setMessage("صيغة الفيديو غير مدعومة. استخدم MP4 أو WebM أو MOV.");
    if(video instanceof File&&video.size>MAX_VIDEO_SIZE)return setMessage("حجم الفيديو يجب ألا يتجاوز 50 ميجابايت.");
    setBusy(true);const supabase=createClient();const uploaded:string[]=[];let requestStarted=false;
    try{
      const {data:{user},error:userError}=await supabase.auth.getUser();
      if(userError||!user)throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      const imagePaths:string[]=[];
      for(let i=0;i<images.length;i++){
        const file=images[i];
        setMessage(`جارٍ رفع الصورة ${i+1} من ${images.length}...`);
        const path=`${user.id}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
        const {error}=await withUploadTimeout(supabase.storage.from("project-media").upload(path,file,{contentType:file.type,upsert:false}),`الصورة ${i+1}`);
        if(error)throw new Error(`تعذر رفع الصورة: ${error.message}`);
        uploaded.push(path);imagePaths.push(path);
      }
      let videoPath:string|null=null;let thumbnailPath:string|null=null;
      if(video instanceof File&&video.size>0){
        setMessage("جارٍ تجهيز صورة معاينة الفيديو...");
        try {
          const poster=await extractVideoPoster(video);
          thumbnailPath=`${user.id}/${crypto.randomUUID()}.webp`;
          const {error:posterError}=await withUploadTimeout(supabase.storage.from("project-media").upload(thumbnailPath,poster,{contentType:"image/webp",cacheControl:"31536000",upsert:false}),"صورة معاينة الفيديو");
          if(posterError)throw new Error(posterError.message);
          uploaded.push(thumbnailPath);
        } catch (posterError) {
          if (!imagePaths[0]) throw new Error("تعذر تجهيز غلاف الفيديو. أضف صورة للمشروع ثم حاول مرة أخرى.");
          thumbnailPath=imagePaths[0];
          setMessage("تعذر استخراج غلاف الفيديو؛ سيتم استخدام أول صورة للمشروع كغلاف مؤقت...");
        }
        setMessage("جارٍ رفع الفيديو...");
        videoPath=`${user.id}/${crypto.randomUUID()}.${VIDEO_TYPES[video.type]}`;
        const {error}=await withUploadTimeout(supabase.storage.from("project-media").upload(videoPath,video,{contentType:video.type,upsert:false}),"الفيديو");
        if(error)throw new Error(`تعذر رفع الفيديو: ${error.message}`);
        uploaded.push(videoPath);
      }
      setMessage("جارٍ حفظ بيانات المشروع...");requestStarted=true;
      const response=await fetch("/api/admin/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,description,category,imagePath:imagePaths[0]??null,galleryPaths:imagePaths.slice(1),videoPath,thumbnailPath}),signal:AbortSignal.timeout(30000)});
      const result:{success?:boolean;error?:string}=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||`فشل حفظ المشروع (HTTP ${response.status}).`);
      form.reset();setMessage("تم حفظ المشروع بنجاح. يمكنك إضافة مشروع آخر الآن.");router.refresh();
    }catch(error){
      if(!requestStarted&&uploaded.length)await supabase.storage.from("project-media").remove(uploaded);
      setMessage(error instanceof Error?error.message:"حدث خطأ غير متوقع أثناء حفظ المشروع.");
    }finally{setBusy(false);}
  }
  return <form ref={formRef} className="form" onSubmit={handleSubmit}>
    <label htmlFor="project-category">القسم</label><select id="project-category" name="category" defaultValue="interior"><option value="interior">التشطيبات الداخلية</option><option value="exterior">الواجهات الخارجية</option><option value="landscape">اللاندسكيب</option></select><input name="title" placeholder="اسم المشروع" required maxLength={120}/>
    <textarea name="description" placeholder="وصف المشروع" rows={4} maxLength={1000}/>
    <label>صورة غلاف المشروع وباقي الصور (أول صورة تختارها ستكون غلاف المجلد)</label><input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple/>
    <label>فيديو أولي للمشروع (يمكنك إضافة فيديوهات أخرى لاحقًا من إدارة ملفات المشروع)</label><input name="video" type="file" accept="video/mp4,video/webm,video/quicktime"/>
    <button className="button" type="submit" disabled={busy}>{busy?"جارٍ رفع وحفظ المشروع...":"حفظ المشروع"}</button>
    <p className="muted">حتى 30 صورة للمشروع، كل صورة بحد أقصى 5 ميجابايت. الفيديو MP4 أو WebM أو MOV حتى 50 ميجابايت. سيتم استخراج صورة غلاف تلقائيًا من الفيديو إذا لم تضف صورة غلاف. ويمكنك إضافة عدد أكبر من الصور والفيديوهات بعد إنشاء المشروع من قسم إدارة ملفات المشاريع.</p>
    {message?<p role="status" aria-live="polite" className="muted">{message}</p>:null}
  </form>;
}
