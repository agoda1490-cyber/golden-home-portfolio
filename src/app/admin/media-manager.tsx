"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { extractVideoPoster } from "@/lib/video-poster";
import * as tus from "tus-js-client";

type Project = { id:string; title:string; category:string|null; video_path?:string|null };
type Asset = { id:string; project_id:string; storage_path:string; media_type:string; title:string; alt_text:string; sort_order:number; created_at:string };
const IMAGE_TYPES:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
const VIDEO_TYPES:Record<string,string>={"video/mp4":"mp4","video/webm":"webm","video/quicktime":"mov"};
const MAX_IMAGE=20*1024*1024, MAX_VIDEO=500*1024*1024;
const posterExtension=(poster:Blob)=>poster.type==="image/webp"?"webp":"jpg";

async function uploadVideoResumable(file:File,path:string,token:string,onProgress:(percent:number)=>void):Promise<void>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL;const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)throw new Error("إعدادات التخزين غير مكتملة.");
 await new Promise<void>((resolve,reject)=>{
  const upload=new tus.Upload(file,{
   endpoint:`${url}/storage/v1/upload/resumable`,chunkSize:6*1024*1024,retryDelays:[0,1000,3000,5000,10000,20000],
   headers:{apikey:key,Authorization:`Bearer ${token}`},
   metadata:{bucketName:"project-media",objectName:path,contentType:file.type,cacheControl:"31536000"},
   uploadDataDuringCreation:true,removeFingerprintOnSuccess:true,
   onError:error=>reject(error),
   onProgress:(sent,total)=>onProgress(Math.round(sent/total*100)),
   onSuccess:()=>resolve(),
  });
  upload.findPreviousUploads().then(previous=>{if(previous.length)upload.resumeFromPreviousUpload(previous[0]);upload.start();}).catch(reject);
 });
}


export function MediaManager({projects,variant="library"}:{projects:Project[];variant?:"library"|"videos"}) {
 const supabase=useMemo(()=>createClient(),[]);
 const [projectId,setProjectId]=useState(projects[0]?.id??"");
 const [assets,setAssets]=useState<Asset[]>([]);
 const [files,setFiles]=useState<File[]>([]);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const [progress,setProgress]=useState(0);
 const migrationStarted=useRef(false);
 const selected=projects.find(p=>p.id===projectId);
 const current=useMemo(()=>assets.filter(a=>a.project_id===projectId).sort((a,b)=>a.sort_order-b.sort_order),[assets,projectId]);
 async function refresh(){
  if(!projectId){setAssets([]);return;}
  const {data,error}=await supabase.from("project_media_assets").select("id,project_id,storage_path,media_type,title,alt_text,sort_order,created_at").eq("project_id",projectId).order("sort_order",{ascending:true});
  if(error){setMessage("تعذر تحميل ملفات المشروع.");return;} setAssets(data??[]);
 }
 useEffect(()=>{
  if(!projectId)return;
  let cancelled=false;
  void (async()=>{
   const {data,error}=await supabase.from("project_media_assets").select("id,project_id,storage_path,media_type,title,alt_text,sort_order,created_at").eq("project_id",projectId).order("sort_order",{ascending:true});
   if(cancelled)return;
   if(error){setMessage("تعذر تحميل ملفات المشروع.");return;}
   setAssets(data??[]);
  })();
  return ()=>{cancelled=true;};
 },[projectId,supabase]);
 // Automatically backfill missing posters for legacy videos when the admin media manager loads.
 useEffect(()=>{
  if(migrationStarted.current)return;
  migrationStarted.current=true;
  async function backfillMissingPosters(){
   try{
    const {data:{user},error:authError}=await supabase.auth.getUser();
    if(authError||!user)return;
    const {data:allAssets,error}=await supabase.from("project_media_assets").select("id,project_id,storage_path,media_type,title,alt_text,sort_order");
    if(error)throw error;
    const existing=allAssets??[];
    const posterOrders=new Set(existing.filter(a=>a.media_type==="poster").map(a=>`${a.project_id}:${a.sort_order}`));
    const legacyPosterProjects=new Set(existing.filter(a=>a.media_type==="poster"&&a.alt_text==="legacy-video-poster").map(a=>a.project_id));
    const tasks:{projectId:string;title:string;url:string;sortOrder:number;legacy:boolean}[]=[];
    for(const project of projects){
     const projectAssets=existing.filter(a=>a.project_id===project.id);
     if(project.video_path&&!legacyPosterProjects.has(project.id)){
      const sortOrder=projectAssets.reduce((max,a)=>Math.max(max,a.sort_order),-1)+1;
      tasks.push({projectId:project.id,title:project.title,url:supabase.storage.from("project-media").getPublicUrl(project.video_path).data.publicUrl,sortOrder,legacy:true});
     }
     for(const video of projectAssets.filter(a=>a.media_type==="video")){
      if(posterOrders.has(`${project.id}:${video.sort_order}`))continue;
      tasks.push({projectId:project.id,title:video.title||video.storage_path.split("/").pop()||project.title,url:supabase.storage.from("project-media").getPublicUrl(video.storage_path).data.publicUrl,sortOrder:video.sort_order,legacy:false});
     }
    }
    if(!tasks.length){setMessage("כל הסרטונים שנבדקו כוללים أغلفة محفوظة بالفعل.");return;}
    setProgress(0);
    setMessage(`جارٍ إنشاء وحفظ أغلفة حقيقية من ${tasks.length} فيديو...`);
    let completed=0,failed=0;
    for(const task of tasks){
     let saved=false,lastError:unknown;
     for(let attempt=1;attempt<=3&&!saved;attempt++){
      let posterPath:string|undefined;
      try{
       const poster=await extractVideoPoster(task.url);
       posterPath=`${user.id}/${task.projectId}/${crypto.randomUUID()}.${posterExtension(poster)}`;
       const {error:uploadError}=await supabase.storage.from("project-media").upload(posterPath,poster,{contentType:poster.type,cacheControl:"31536000",upsert:false});
       if(uploadError)throw uploadError;
       const {error:insertError}=await supabase.from("project_media_assets").insert({project_id:task.projectId,owner_id:user.id,storage_path:posterPath,media_type:"poster",title:`غلاف ${task.title}`.slice(0,120),alt_text:task.legacy?"legacy-video-poster":"video-poster",sort_order:task.sortOrder});
       if(insertError){await supabase.storage.from("project-media").remove([posterPath]);throw insertError;}
       saved=true;
      }catch(error){lastError=error;if(posterPath)await supabase.storage.from("project-media").remove([posterPath]);if(attempt<3)await new Promise(resolve=>window.setTimeout(resolve,800*attempt));}
     }
     if(saved)completed++;else{failed++;console.error("Automatic video poster generation failed",task.projectId,lastError);}
     setProgress(Math.round(((completed+failed)/tasks.length)*100));
    }
    setMessage(failed? `تم حفظ ${completed} غلافًا، وتعذر إنشاء ${failed}. راجع صيغة الفيديو أو صلاحيات التخزين.` : `تم استخراج وحفظ ${completed} غلافًا حقيقيًا من الفيديوهات. ستظهر مباشرة في الزيارات القادمة.`);
    await refresh();
   }catch(error){console.error("Automatic poster backfill failed",error);setMessage("تعذر إكمال الفحص التلقائي للأغلفة. افتح لوحة الإدارة مرة أخرى لإعادة المحاولة.");}
  }
  void backfillMissingPosters();
 },[projects,supabase]);
 function selectFiles(list:FileList|null){
  if(!list)return;
  const picked=Array.from(list);
  if(files.length+picked.length>40){setMessage("يمكن رفع 40 ملفًا في الدفعة الواحدة كحد أقصى.");return;}
  for(const f of picked){
   if(IMAGE_TYPES[f.type]&&f.size<=MAX_IMAGE)continue;
   if(VIDEO_TYPES[f.type]&&f.size<=MAX_VIDEO)continue;
   setMessage("الصورة يجب أن تكون JPG أو PNG أو WebP حتى 20MB، والفيديو MP4 أو WebM أو MOV حتى 500MB.");return;
  }
  setFiles(previous=>[...previous,...picked]);setMessage("");
 }
 async function upload(){
  if(!selected||!files.length||busy)return;
  setBusy(true);setProgress(0);setMessage("");
  const uploaded:string[]=[];const rows:{project_id:string;owner_id:string;storage_path:string;media_type:"image"|"video"|"poster";title:string;alt_text:string;sort_order:number}[]=[];
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError||!user)throw new Error("انتهت جلسة الدخول.");
   const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
   if(sessionError||!sessionData.session?.access_token)throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
   const firstOrder=current.reduce((max,a)=>Math.max(max,a.sort_order),-1)+1;
   for(let i=0;i<files.length;i++){
    const file=files[i];const ext=IMAGE_TYPES[file.type]??VIDEO_TYPES[file.type];const sortOrder=firstOrder+i;
    if(VIDEO_TYPES[file.type]){
     try{
      setMessage(`جارٍ استخراج غلاف الفيديو: ${file.name}`);
      const poster=await extractVideoPoster(file);
      const posterPath=`${user.id}/${projectId}/${crypto.randomUUID()}.${posterExtension(poster)}`;
      const {error:posterError}=await supabase.storage.from("project-media").upload(posterPath,poster,{contentType:poster.type,cacheControl:"31536000",upsert:false});
      if(posterError)throw posterError;
      uploaded.push(posterPath);
      rows.push({project_id:projectId,owner_id:user.id,storage_path:posterPath,media_type:"poster",title:`غلاف ${file.name}`.slice(0,120),alt_text:"",sort_order:sortOrder});
     }catch(posterError){console.warn("Video poster extraction failed; continuing with video upload",posterError);}
    }
    const path=`${user.id}/${projectId}/${crypto.randomUUID()}.${ext}`;
    if(VIDEO_TYPES[file.type]){
     setMessage(`جارٍ رفع الفيديو ${i+1} من ${files.length}: ${file.name} — 0%`);
     await uploadVideoResumable(file,path,sessionData.session.access_token,percent=>{setProgress(Math.round(((i+percent/100)/files.length)*90));setMessage(`جارٍ رفع الفيديو ${i+1} من ${files.length}: ${file.name} — ${percent}%`);});
    }else{
     setMessage(`جارٍ رفع الصورة ${i+1} من ${files.length}: ${file.name}`);
     const {error}=await supabase.storage.from("project-media").upload(path,file,{contentType:file.type,cacheControl:"31536000",upsert:false});
     if(error)throw new Error(`تعذر رفع ${file.name}: ${error.message}`);
    }
    uploaded.push(path);
    rows.push({project_id:projectId,owner_id:user.id,storage_path:path,media_type:IMAGE_TYPES[file.type]?"image":"video",title:file.name.replace(/\.[^.]+$/,"").slice(0,120),alt_text:"",sort_order:sortOrder});
    setProgress(Math.round((i+1)/files.length*90));
   }
   const {error:saveError}=await supabase.from("project_media_assets").insert(rows);
   if(saveError)throw new Error("تم رفع الملفات لكن تعذر حفظ بياناتها: "+saveError.message);
   setProgress(100);setMessage(`تمت إضافة ${files.length} ملفًا بنجاح إلى المشروع.`);setFiles([]);await refresh();
  }catch(e){
   if(uploaded.length)await supabase.storage.from("project-media").remove(uploaded);
   setMessage(e instanceof Error?e.message:"حدث خطأ أثناء الرفع.");
  }finally{setBusy(false);}
 }
 async function replaceVideo(asset:Asset,file:File){
  if(busy)return;
  if(!VIDEO_TYPES[file.type]||file.size>MAX_VIDEO){setMessage("الفيديو يجب أن يكون MP4 أو WebM أو MOV وبحد أقصى 500MB.");return;}
  setBusy(true);setProgress(0);setMessage("جارٍ تجهيز استبدال الفيديو...");
  let newPath:string|undefined;let newPosterPath:string|undefined;
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError||!user)throw new Error("انتهت جلسة الدخول.");
   const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
   if(sessionError||!sessionData.session?.access_token)throw new Error("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
   newPath=`${user.id}/${projectId}/${crypto.randomUUID()}.${VIDEO_TYPES[file.type]}`;
   await uploadVideoResumable(file,newPath,sessionData.session.access_token,percent=>{setProgress(percent);setMessage(`جارٍ رفع الفيديو البديل... ${percent}%`);});
   try{
    const poster=await extractVideoPoster(file);
    newPosterPath=`${user.id}/${projectId}/${crypto.randomUUID()}.${posterExtension(poster)}`;
    const {error}=await supabase.storage.from("project-media").upload(newPosterPath,poster,{contentType:poster.type,cacheControl:"31536000",upsert:false});
    if(error)throw error;
   }catch(error){console.warn("Replacement poster extraction failed",error);newPosterPath=undefined;}
   const {error:updateError}=await supabase.from("project_media_assets").update({storage_path:newPath,title:file.name.replace(/\.[^.]+$/,"").slice(0,120)}).eq("id",asset.id);
   if(updateError)throw updateError;
   const oldPoster=current.find(item=>item.media_type==="poster"&&item.sort_order===asset.sort_order);
   if(oldPoster){
    if(newPosterPath){
     const {error:posterUpdateError}=await supabase.from("project_media_assets").update({storage_path:newPosterPath,title:`غلاف ${file.name}`.slice(0,120)}).eq("id",oldPoster.id);
     if(posterUpdateError)throw posterUpdateError;
    }else{
     await supabase.from("project_media_assets").delete().eq("id",oldPoster.id);
    }
   }else if(newPosterPath){
    const {error:posterInsertError}=await supabase.from("project_media_assets").insert({project_id:projectId,owner_id:user.id,storage_path:newPosterPath,media_type:"poster",title:`غلاف ${file.name}`.slice(0,120),alt_text:"",sort_order:asset.sort_order});
    if(posterInsertError)throw posterInsertError;
   }
   const oldPaths=[asset.storage_path,...(oldPoster?[oldPoster.storage_path]:[])];
   await supabase.storage.from("project-media").remove(oldPaths);
   setMessage("تم استبدال الفيديو بنجاح.");await refresh();
  }catch(error){
   if(newPath)await supabase.storage.from("project-media").remove([newPath]);
   if(newPosterPath)await supabase.storage.from("project-media").remove([newPosterPath]);
   setMessage(error instanceof Error?error.message:"تعذر استبدال الفيديو.");
  }finally{setBusy(false);setProgress(0);}
 }
 async function generateLegacyPoster(){
  if(!selected?.video_path||busy)return;
  setBusy(true);setMessage("جارٍ تجهيز صورة ثابتة من الفيديو الأصلي...");
  let uploaded:string|undefined;
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser();
   if(authError||!user)throw new Error("انتهت جلسة الدخول.");
   const videoUrl=supabase.storage.from("project-media").getPublicUrl(selected.video_path).data.publicUrl;
   const poster=await extractVideoPoster(videoUrl);
   const posterPath=`${user.id}/${projectId}/${crypto.randomUUID()}.${posterExtension(poster)}`;
   const {error:uploadError}=await supabase.storage.from("project-media").upload(posterPath,poster,{contentType:poster.type,cacheControl:"31536000",upsert:false});
   if(uploadError)throw new Error("تعذر حفظ صورة الغلاف: "+uploadError.message);
   uploaded=posterPath;
   const nextOrder=current.reduce((max,a)=>Math.max(max,a.sort_order),-1)+1;
   const {error:insertError}=await supabase.from("project_media_assets").insert({project_id:projectId,owner_id:user.id,storage_path:posterPath,media_type:"poster",title:`غلاف ${selected.title}`,alt_text:`صورة من فيديو ${selected.title}`,sort_order:nextOrder});
   if(insertError)throw new Error("تم رفع الصورة لكن تعذر ربطها بالمشروع: "+insertError.message);
   setMessage("تم استخراج صورة حقيقية من الفيديو وحفظها كغلاف ثابت. ستظهر مباشرة في كل زيارة.");await refresh();
  }catch(e){if(uploaded)await supabase.storage.from("project-media").remove([uploaded]);setMessage(e instanceof Error?e.message:"تعذر إنشاء صورة الغلاف.");}
  finally{setBusy(false);}
 }
 async function remove(asset:Asset){
  if(busy)return;
  const paired=asset.media_type==="video"?current.filter(item=>item.media_type==="poster"&&item.sort_order===asset.sort_order):[];
  const targets=[asset,...paired];
  setBusy(true);setMessage("");
  try{
   const ids=targets.map(item=>item.id);
   const {error}=await supabase.from("project_media_assets").delete().in("id",ids);
   if(error)throw error;
   const {error:storageError}=await supabase.storage.from("project-media").remove(targets.map(item=>item.storage_path));
   if(storageError)throw storageError;
   setAssets(a=>a.filter(x=>!ids.includes(x.id)));setMessage(asset.media_type==="video"?"تم حذف الفيديو والغلاف المرتبط به.":"تم حذف الملف من المشروع.");
  }catch(e){setMessage(e instanceof Error?e.message:"تعذر حذف الملف.");}
  finally{setBusy(false);}
 }
 async function move(asset:Asset,direction:-1|1){
  if(busy)return;
  const ordered=current.filter(item=>item.media_type!=="poster");
  const index=ordered.findIndex(item=>item.id===asset.id),target=index+direction;
  if(index<0||target<0||target>=ordered.length)return;
  const next=[...ordered];[next[index],next[target]]=[next[target],next[index]];
  const pairedOrder=(item:Asset)=>current.filter(x=>x.id===item.id||(item.media_type==="video"&&x.media_type==="poster"&&x.sort_order===item.sort_order));
  const updates=next.flatMap((item,position)=>pairedOrder(item).map(pair=>({id:pair.id,sort_order:position})));
  setBusy(true);setMessage("جارٍ حفظ ترتيب ملفات المشروع...");
  try{
   for(const update of updates){
    const {error}=await supabase.from("project_media_assets").update({sort_order:update.sort_order}).eq("id",update.id);
    if(error)throw error;
   }
   setAssets(old=>old.map(item=>{const update=updates.find(x=>x.id===item.id);return update?{...item,sort_order:update.sort_order}:item;}));
   setMessage("تم تحديث ترتيب الصور والفيديوهات.");
  }catch(e){setMessage(e instanceof Error?e.message:"تعذر حفظ الترتيب.");await refresh();}
  finally{setBusy(false);}
 }
 if(variant==="videos")return <section className="project-video-manager" aria-label="إدارة فيديوهات المشروع">
  <div className="pvm-toolbar">
   <label className="pvm-project-select"><span>المشروع المحدد</span><select value={projectId} onChange={e=>{setProjectId(e.target.value);setFiles([]);setMessage("");}}><option value="">اختر المشروع</option>{(["interior","exterior","landscape"] as const).map(category=>{const items=projects.filter(p=>p.category===category);return items.length?<optgroup key={category} label={category==="interior"?"التشطيبات الداخلية":category==="exterior"?"الواجهات المعمارية":"اللاندسكيب"}>{items.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</optgroup>:null;})}</select></label>
   <div className="pvm-stats"><span><b>{current.filter(a=>a.media_type==="video").length}</b> فيديو</span><span><b>{current.filter(a=>a.media_type==="poster").length}</b> غلاف</span></div>
  </div>
  {selected?<>
   <label className="pvm-upload-zone"><input type="file" accept="video/mp4,video/webm,video/quicktime" multiple disabled={busy} onChange={e=>{selectFiles(e.target.files);e.currentTarget.value="";}}/><span className="pvm-upload-icon">＋</span><strong>إضافة فيديوهات للمشروع</strong><small>اسحب تركيزك هنا أو اضغط لاختيار فيديوهات متعددة</small><em>MP4 · WebM · MOV — حتى 500MB للفيديو</em></label>
   {files.length?<div className="pvm-queue"><div><strong>جاهز للرفع ({files.length})</strong><button type="button" disabled={busy} onClick={()=>setFiles([])}>مسح القائمة</button></div>{files.map((file,index)=><div className="pvm-queue-item" key={index}><span>▶</span><span>{file.name}</span><small>{(file.size/1024/1024).toFixed(1)} MB</small><button type="button" disabled={busy} aria-label={"إزالة "+file.name} onClick={()=>setFiles(old=>old.filter((_,i)=>i!==index))}>×</button></div>)}<button className="button pvm-primary" type="button" disabled={busy} onClick={upload}>{busy?"جارٍ الرفع والحفظ...":"رفع الفيديوهات المحددة"}</button></div>:null}
   {busy?<div className="pvm-progress"><div><span>{message||"جارٍ تنفيذ العملية..."}</span><b>{progress}%</b></div><progress max="100" value={progress}/></div>:null}
   <div className="pvm-library-heading"><div><h4>فيديوهات المشروع</h4><p>إدارة كل فيديو بشكل مستقل. حذف الفيديو لا يؤثر على باقي ملفات المشروع.</p></div><span>{current.filter(a=>a.media_type==="video").length} عنصر</span></div>
   {current.filter(a=>a.media_type==="video").length?<div className="pvm-grid">{current.filter(a=>a.media_type==="video").map((asset,index)=>{const url=supabase.storage.from("project-media").getPublicUrl(asset.storage_path).data.publicUrl;const poster=current.find(item=>item.media_type==="poster"&&item.sort_order===asset.sort_order);const posterUrl=poster?supabase.storage.from("project-media").getPublicUrl(poster.storage_path).data.publicUrl:undefined;return <article className="pvm-card" key={asset.id}><div className="pvm-card-preview">{posterUrl?<img src={posterUrl} alt={asset.title||"غلاف الفيديو"}/>:<span>▶</span>}<span className="pvm-number">فيديو {index+1}</span></div><div className="pvm-card-body"><strong title={asset.title}>{asset.title||"فيديو المشروع"}</strong><small>{asset.storage_path.split("/").pop()}</small><video src={url} poster={posterUrl} controls playsInline preload="none"/></div><div className="pvm-card-actions"><label className="pvm-action pvm-replace">استبدال<input type="file" accept="video/mp4,video/webm,video/quicktime" disabled={busy} onChange={e=>{const file=e.currentTarget.files?.[0];if(file)void replaceVideo(asset,file);e.currentTarget.value="";}}/></label><button type="button" className="pvm-action" disabled={busy||index===0} onClick={()=>move(asset,-1)} aria-label="تحريك الفيديو لأعلى">↑</button><button type="button" className="pvm-action" disabled={busy||index===current.filter(a=>a.media_type==="video").length-1} onClick={()=>move(asset,1)} aria-label="تحريك الفيديو لأسفل">↓</button><button type="button" className="pvm-action pvm-delete" disabled={busy} onClick={()=>{if(window.confirm("هل تريد حذف هذا الفيديو نهائيًا من المشروع؟"))void remove(asset);}}>حذف الفيديو</button></div></article>;})}</div>:<div className="pvm-empty"><span>▶</span><strong>لا توجد فيديوهات في هذا المشروع حتى الآن</strong><p>ابدأ بإضافة أول فيديو، ويمكنك رفع أكثر من فيديو في نفس المرة.</p></div>}
  </>:<div className="pvm-empty"><strong>اختر مشروعًا للبدء</strong><p>حدد المشروع من القائمة بالأعلى لعرض فيديوهاته وإدارتها.</p></div>}
  <p className="pvm-status" role="status" aria-live="polite">{message}</p>
 </section>;
 return <section className="media-manager folder-admin">
  <div className="media-manager-heading"><div><h3>محتويات مجلد المشروع</h3><p>أضف صورًا وفيديوهات؛ وسيتم استخراج غلاف تلقائي من كل فيديو وإظهاره من نفس المقطع.</p></div><span className="media-count">{current.length} ملف</span></div>
  <label>اختر المشروع<select value={projectId} onChange={e=>{setProjectId(e.target.value);setFiles([]);setMessage("");}}><option value="">اختر مشروعًا</option>{(["interior","exterior","landscape"] as const).map(category=>{const items=projects.filter(p=>p.category===category);return items.length?<optgroup key={category} label={category==="interior"?"التشطيبات الداخلية":category==="exterior"?"الواجهات المعمارية":"اللاندسكيب"}>{items.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</optgroup>:null;})}</select></label>
  {selected?<><label className="media-dropzone"><span className="media-drop-icon">＋</span><strong>اختر صورًا أو فيديوهات لإضافتها إلى {selected.title}</strong><small>صور JPG / PNG / WebP حتى 20MB · فيديو MP4 / WebM / MOV حتى 500MB</small><input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" multiple onChange={e=>{selectFiles(e.target.files);e.currentTarget.value="";}}/></label>
  {files.length?<div className="folder-file-list"><strong>الملفات المختارة ({files.length})</strong>{files.map((f,i)=><span key={i}>{f.type.startsWith("video/")?"▶":"▧"} {f.name}</span>)}</div>:null}
  {busy?<progress max="100" value={progress}/>:null}
  <button className="button" type="button" disabled={busy||!files.length} onClick={upload}>{busy?"جارٍ الرفع والحفظ...":"إضافة الملفات إلى المشروع"}</button>
  <div className="folder-media-section"><div className="folder-media-heading"><h4>صور المشروع</h4><span>{current.filter(a=>a.media_type==="image").length} صورة</span></div><div className="folder-assets-grid">{current.filter(asset=>asset.media_type==="image").map(asset=>{const url=supabase.storage.from("project-media").getPublicUrl(asset.storage_path).data.publicUrl;return <article className="folder-asset" key={asset.id}><img src={url} alt={asset.title}/><div className="folder-asset-actions"><strong>{asset.title||"صورة"}</strong><span><button type="button" className="button button-secondary" disabled={busy||current.filter(a=>a.media_type!=="poster")[0]?.id===asset.id} onClick={()=>move(asset,-1)} aria-label="تحريك لأعلى">↑</button> <button type="button" className="button button-secondary" disabled={busy||current.filter(a=>a.media_type!=="poster").at(-1)?.id===asset.id} onClick={()=>move(asset,1)} aria-label="تحريك لأسفل">↓</button> <button type="button" className="button button-danger" disabled={busy} onClick={()=>remove(asset)}>حذف</button></span></div></article>;})}</div></div>
  <div className="folder-media-section"><div className="folder-media-heading"><h4>فيديوهات المشروع</h4><span>{current.filter(a=>a.media_type==="video").length} فيديو</span></div>{current.some(a=>a.media_type==="video")?<div className="folder-video-list">{current.filter(asset=>asset.media_type==="video").map(asset=>{const url=supabase.storage.from("project-media").getPublicUrl(asset.storage_path).data.publicUrl;const poster=current.find(item=>item.media_type==="poster"&&item.sort_order===asset.sort_order);const posterUrl=poster?supabase.storage.from("project-media").getPublicUrl(poster.storage_path).data.publicUrl:undefined;return <article className="folder-video-row" key={asset.id}><div className="folder-video-preview">{posterUrl?<img src={posterUrl} alt={asset.title}/>:<span>▶</span>}</div><div className="folder-video-info"><strong>{asset.title||"فيديو المشروع"}</strong><small>{asset.storage_path.split("/").pop()}</small><video src={url} poster={posterUrl} controls playsInline preload="metadata"/></div><div className="folder-video-actions"><label className="button button-secondary">استبدال الفيديو<input type="file" accept="video/mp4,video/webm,video/quicktime" disabled={busy} hidden onChange={e=>{const file=e.currentTarget.files?.[0];if(file)void replaceVideo(asset,file);e.currentTarget.value="";}}/></label><button type="button" className="button button-secondary" disabled={busy||current.filter(a=>a.media_type==="video")[0]?.id===asset.id} onClick={()=>move(asset,-1)} aria-label="تحريك الفيديو لأعلى">↑</button><button type="button" className="button button-secondary" disabled={busy||current.filter(a=>a.media_type==="video").at(-1)?.id===asset.id} onClick={()=>move(asset,1)} aria-label="تحريك الفيديو لأسفل">↓</button><button type="button" className="button button-danger" disabled={busy} onClick={()=>remove(asset)}>حذف الفيديو</button></div></article>;})}</div>:<p className="folder-video-empty">لم تتم إضافة فيديوهات لهذا المشروع بعد. يمكنك اختيار عدة فيديوهات مرة واحدة من مربع الإضافة بالأعلى.</p>}</div></>:<p className="muted">اختر مشروعًا لعرض ملفاته وإدارتها.</p>}
  <p role="status" aria-live="polite">{message}</p>
 </section>;
}
