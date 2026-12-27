"use client";

import { useRef,useState,type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const MAX_VIDEO_SIZE=50*1024*1024;
const MAX_IMAGE_SIZE=5*1024*1024;
const VIDEO_TYPES:Record<string,string>={"video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov"};
const IMAGE_TYPES:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};

async function makeVideoPoster(file:File):Promise<Blob>{
  const objectUrl=URL.createObjectURL(file);const video=document.createElement("video");
  video.preload="metadata";video.muted=true;video.playsInline=true;
  try{
    await new Promise<void>((resolve,reject)=>{
      const timeout=window.setTimeout(()=>reject(new Error("تعذر تجهيز صورة معاينة الفيديو. جرّب فيديو بصيغة MP4.")),15000);
      video.onloadedmetadata=()=>{video.currentTime=Math.min(.5,Math.max(0,video.duration/2));};
      video.onseeked=()=>{window.clearTimeout(timeout);resolve();};
      video.onerror=()=>{window.clearTimeout(timeout);reject(new Error("تعذر قراءة الفيديو لاستخراج صورة المعاينة."));};
      video.src=objectUrl;
    });
    const scale=Math.min(1,1280/video.videoWidth);const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
    const context=canvas.getContext("2d");if(!context)throw new Error("تعذر إنشاء صورة معاينة الفيديو.");
    context.drawImage(video,0,0,canvas.width,canvas.height);
    return await new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error("تعذر حفظ صورة المعاينة.")),"image/jpeg",.84));
  }finally{video.removeAttribute("src");video.load();URL.revokeObjectURL(objectUrl);}
}

export function ProjectForm(){
  const router=useRouter();const formRef=useRef<HTMLFormElement>(null);
  const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");
  async function handleSubmit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();if(busy)return;const form=formRef.current;if(!form)return;
    setMessage("");const data=new FormData(form);
    const title=String(data.get("title")??"").trim();const description=String(data.get("description")??"").trim();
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
      for(const file of images){
        const path=`${user.id}/${crypto.randomUUID()}.${IMAGE_TYPES[file.type]}`;
        const {error}=await supabase.storage.from("project-media").upload(path,file,{contentType:file.type,upsert:false});
        if(error)throw new Error(`تعذر رفع الصورة: ${error.message}`);
        uploaded.push(path);imagePaths.push(path);
      }
      let videoPath:string|null=null;let thumbnailPath:string|null=null;
      if(video instanceof File&&video.size>0){
        setMessage("جارٍ تجهيز صورة معاينة الفيديو...");
        const poster=await makeVideoPoster(video);
        thumbnailPath=`${user.id}/${crypto.randomUUID()}.jpg`;
        const {error:posterError}=await supabase.storage.from("project-media").upload(thumbnailPath,poster,{contentType:"image/jpeg",upsert:false});
        if(posterError)throw new Error(`تعذر رفع صورة المعاينة: ${posterError.message}`);
        uploaded.push(thumbnailPath);
        setMessage("جارٍ رفع الفيديو...");
        videoPath=`${user.id}/${crypto.randomUUID()}.${VIDEO_TYPES[video.type]}`;
        const {error}=await supabase.storage.from("project-media").upload(videoPath,video,{contentType:video.type,upsert:false});
        if(error)throw new Error(`تعذر رفع الفيديو: ${error.message}`);
        uploaded.push(videoPath);
      }
      setMessage("جارٍ حفظ بيانات المشروع...");requestStarted=true;
      const response=await fetch("/api/admin/projects",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,description,imagePath:imagePaths[0]??null,galleryPaths:imagePaths.slice(1),videoPath,thumbnailPath}),signal:AbortSignal.timeout(30000)});
      const result:{success?:boolean;error?:string}=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error||`فشل حفظ المشروع (HTTP ${response.status}).`);
      form.reset();setMessage("تم حفظ المشروع بنجاح. يمكنك إضافة مشروع آخر الآن.");router.refresh();
    }catch(error){
      if(!requestStarted&&uploaded.length)await supabase.storage.from("project-media").remove(uploaded);
      setMessage(error instanceof Error?error.message:"حدث خطأ غير متوقع أثناء حفظ المشروع.");
    }finally{setBusy(false);}
  }
  return <form ref={formRef} className="form" onSubmit={handleSubmit}>
    <input name="title" placeholder="اسم المشروع" required maxLength={120}/>
    <textarea name="description" placeholder="وصف المشروع" rows={4} maxLength={1000}/>
    <label>صور المشروع (يمكن اختيار أكثر من صورة)</label><input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple/>
    <label>فيديو المشروع من جهازك (اختياري)</label><input name="video" type="file" accept="video/mp4,video/webm,video/quicktime"/>
    <button className="button" type="submit" disabled={busy}>{busy?"جارٍ رفع وحفظ المشروع...":"حفظ المشروع"}</button>
    <p className="muted">حتى 30 صورة للمشروع، كل صورة بحد أقصى 5 ميجابايت. الفيديو MP4 أو WebM أو MOV حتى 50 ميجابايت. سيتم استخراج صورة غلاف تلقائيًا من الفيديو.</p>
    {message?<p role="status" aria-live="polite" className="muted">{message}</p>:null}
  </form>;
}
