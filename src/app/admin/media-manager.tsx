"use client";

import { useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Draft = { id: string; file: File; preview: string; title: string; altText: string };
type Ratio = "original" | "1:1" | "16:9" | "4:5";

async function optimizeImage(file: File, ratio: Ratio, rotation: number): Promise<{ blob: Blob; width: number; height: number }> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve,reject) => {
      const element = new window.Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("تعذر قراءة إحدى الصور."));
      element.src = url;
    });
    const swap = Math.abs(rotation) % 180 === 90;
    const sourceWidth = swap ? image.naturalHeight : image.naturalWidth;
    const sourceHeight = swap ? image.naturalWidth : image.naturalHeight;
    const targetRatio = ratio === "1:1" ? 1 : ratio === "16:9" ? 16/9 : ratio === "4:5" ? 4/5 : sourceWidth/sourceHeight;
    let cropWidth = sourceWidth, cropHeight = sourceHeight;
    if (sourceWidth/sourceHeight > targetRatio) cropWidth = sourceHeight*targetRatio;
    else cropHeight = sourceWidth/targetRatio;
    const scale = Math.min(1,2000/Math.max(cropWidth,cropHeight));
    const width = Math.max(1,Math.round(cropWidth*scale)), height = Math.max(1,Math.round(cropHeight*scale));
    const canvas = document.createElement("canvas"); canvas.width=width; canvas.height=height;
    const context = canvas.getContext("2d"); if(!context) throw new Error("تعذر تجهيز الصورة.");
    context.translate(width/2,height/2); context.rotate(rotation*Math.PI/180);
    const drawWidth = swap ? height : width, drawHeight = swap ? width : height;
    context.drawImage(image,-drawWidth/2,-drawHeight/2,drawWidth,drawHeight);
    const blob = await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("تعذر ضغط الصورة.")),"image/webp",.82));
    return {blob,width,height};
  } finally { URL.revokeObjectURL(url); }
}

export function MediaManager({ projects }: { projects: { id: string; title: string }[] }) {\n  const [projectId,setProjectId] = useState(projects[0]?.id ?? "");
  const inputRef = useRef<HTMLInputElement>(null);
  const [drafts,setDrafts] = useState<Draft[]>([]);
  const [ratio,setRatio] = useState<Ratio>("original");
  const [rotation,setRotation] = useState(0);
  const [progress,setProgress] = useState(0);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const supabase = createClient();

  function addFiles(files: FileList | File[]) {
    const accepted = Array.from(files).filter(file => ["image/jpeg","image/png","image/webp"].includes(file.type) && file.size <= 20*1024*1024);
    const next = accepted.slice(0,30-drafts.length).map(file => ({id:crypto.randomUUID(),file,preview:URL.createObjectURL(file),title:file.name.replace(/\.[^.]+$/,"").slice(0,120),altText:""}));
    setDrafts(current=>[...current,...next]);
    if (accepted.length !== files.length) setMessage("تم تجاهل الملفات غير الصورية أو الأكبر من 20 ميجابايت.");
  }
  function updateDraft(id:string,patch:Partial<Pick<Draft,"title"|"altText">>) {
    setDrafts(current=>current.map(item=>item.id===id?{...item,...patch}:item));
  }
  function removeDraft(id:string) {
    setDrafts(current=>{const item=current.find(draft=>draft.id===id);if(item)URL.revokeObjectURL(item.preview);return current.filter(draft=>draft.id!==id);});
  }
  async function upload() {
    if(busy||!drafts.length||!projectId)return;
    setBusy(true);setProgress(0);setMessage("");
    const uploaded:string[]=[];
    try {
      const {data:{user},error}=await supabase.auth.getUser();
      if(error||!user)throw new Error("انتهت جلسة الدخول.");
      const rows:{path:string;title:string;altText:string;sortOrder:number;width:number;height:number}[]=[];
      for(let index=0;index<drafts.length;index++){
        const draft=drafts[index];
        const optimized=await optimizeImage(draft.file,ratio,rotation);
        const path=`${user.id}/${crypto.randomUUID()}.webp`;
        const {error:uploadError}=await supabase.storage.from("project-media").upload(path,optimized.blob,{contentType:"image/webp",upsert:false});
        if(uploadError)throw new Error(`تعذر رفع ${draft.file.name}: ${uploadError.message}`);
        uploaded.push(path);
        rows.push({path,title:draft.title,altText:draft.altText,sortOrder:index,width:optimized.width,height:optimized.height});
        setProgress(Math.round((index+1)/drafts.length*90));
      }
      const response=await fetch("/api/admin/media",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({projectId,assets:rows})});
      const result:{error?:string} = await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(result.error??"تعذر حفظ بيانات الصور.");
      setProgress(100);setMessage(`تم رفع وحفظ ${rows.length} صورة بصيغة WebP.`);
      drafts.forEach(draft=>URL.revokeObjectURL(draft.preview));setDrafts([]);
    } catch(error) {
      if(uploaded.length)await supabase.storage.from("project-media").remove(uploaded);
      setMessage(error instanceof Error?error.message:"حدث خطأ أثناء رفع الصور.");
    } finally {setBusy(false);}
  }

  return <section className="media-manager">
    <label className="media-project-select">المشروع المستهدف<select value={projectId} onChange={event=>setProjectId(event.target.value)}>{projects.map(project=><option key={project.id} value={project.id}>{project.title}</option>)}</select></label>\n    <div className="media-manager-heading"><div><h3>مدير الوسائط</h3><p>ارفع صور المشروع، حسّن حجمها، واضبط بياناتها قبل الحفظ.</p></div><span className="media-count">{drafts.length}/30</span></div>
    <div className="media-dropzone" role="button" tabIndex={0} onClick={()=>inputRef.current?.click()} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();inputRef.current?.click();}}} onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();addFiles(event.dataTransfer.files);}}>
      <span className="media-drop-icon">＋</span><strong>اسحب الصور هنا أو اضغط للاختيار</strong><small>JPG / PNG / WebP / HEIC حسب دعم المتصفح · حتى 20MB للصورة قبل الضغط</small>
      <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={event=>{if(event.target.files)addFiles(event.target.files);event.target.value="";}}/>
    </div>
    <div className="media-edit-tools"><label>نسبة القص <select value={ratio} onChange={event=>setRatio(event.target.value as Ratio)}><option value="original">الأصلية</option><option value="1:1">1:1 مربع</option><option value="16:9">16:9 عريضة</option><option value="4:5">4:5 طولية</option></select></label><button type="button" className="button button-secondary" onClick={()=>setRotation(value=>(value+90)%360)}>تدوير 90°</button><span>التعديلات تطبق على كل الصور المحددة</span></div>
    {drafts.length?<div className="media-draft-grid">{drafts.map((draft,index)=><article className="media-draft" key={draft.id}><div className="media-draft-preview"><img src={draft.preview} alt="معاينة قبل الرفع" style={{transform:`rotate(${rotation}deg)`}}/><button type="button" onClick={()=>removeDraft(draft.id)} aria-label="إزالة الصورة">×</button></div><label>العنوان<input value={draft.title} maxLength={120} onChange={event=>updateDraft(draft.id,{title:event.target.value})}/></label><label>النص البديل Alt Text<input value={draft.altText} maxLength={250} placeholder="وصف الصورة لبرامج قراءة الشاشة ومحركات البحث" onChange={event=>updateDraft(draft.id,{altText:event.target.value})}/></label><small>{(draft.file.size/1024/1024).toFixed(1)} MB قبل الضغط · ترتيب {index+1}</small></article>)}</div>:null}
    {busy?<div className="media-progress" role="status"><div><span>جارٍ ضغط ورفع الصور</span><b>{progress}%</b></div><progress max="100" value={progress}/></div>:null}
    <div className="media-manager-actions"><button type="button" className="button" disabled={busy||!drafts.length} onClick={upload}>{busy?"جارٍ الرفع...":"ضغط الصور ورفعها"}</button><span role="status" aria-live="polite">{message}</span></div>
  </section>;
}
