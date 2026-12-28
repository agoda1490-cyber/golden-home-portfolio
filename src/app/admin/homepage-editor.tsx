"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Content = {
  heroTitle?: string; heroAccent?: string; heroEyebrow?: string; heroNote?: string;
  introTitle?: string; introAccent?: string; introText?: string;
  designsTitle?: string; designsAccent?: string; designsIntro?: string;
  loungeTitle?: string; loungeText?: string; bedroomTitle?: string; bedroomText?: string; kitchenTitle?: string; kitchenText?: string;
  heroImage?: string; loungeImage?: string; bedroomImage?: string; kitchenImage?: string;
  showHero?: boolean; showIntro?: boolean; showDesigns?: boolean;
};
const defaults: Content = {
 heroTitle:"مساحتك تستحق",heroAccent:"تفاصيل استثنائية.",heroEyebrow:"تشطيبات بمعايير مختلفة",heroNote:"تنفيذ متقن. رؤية عصرية. قيمة تدوم.",
 introTitle:"نؤمن أن التميز يسكن في",introAccent:"التفاصيل.",introText:"في Golden Home نعتني بكل مرحلة من مراحل المشروع؛ من الفكرة والتخطيط إلى اختيار الخامات والتنفيذ النهائي، لنقدم نتيجة تعكس ذوقك وتناسب أسلوب حياتك.",
 designsTitle:"ذوقك يبدأ من",designsAccent:"الرؤية.",designsIntro:"ثلاث رؤى عصرية تلهم شكل بيتك القادم، وتوضح كيف تصنع التفاصيل فرقًا.",
 loungeTitle:"ريسبشن مودرن دافئ",loungeText:"درجات البيج والخشب الطبيعي مع إضاءة مخفية وخطوط هادئة تمنح المكان إحساسًا راقيًا.",
 bedroomTitle:"غرفة نوم بطابع فندقي",bedroomText:"ألواح خشبية ممتدة، أقمشة ناعمة، وإضاءة محيطية لراحة بصرية وأناقة بسيطة.",
 kitchenTitle:"مطبخ مفتوح أنيق",kitchenText:"جزيرة رخامية وخزائن بخطوط مستقيمة وتوزيع عملي يجمع الجمال بالاستخدام اليومي.",
 showHero:true,showIntro:true,showDesigns:true
};
const fields: {key:keyof Content;label:string;multiline?:boolean}[]=[
 {key:"heroEyebrow",label:"الجملة الصغيرة أعلى العنوان"},{key:"heroTitle",label:"عنوان الواجهة - السطر الأول"},{key:"heroAccent",label:"عنوان الواجهة - السطر المميز"},{key:"heroNote",label:"الجملة أسفل أزرار الواجهة"},
 {key:"introTitle",label:"عنوان قسم من نحن"},{key:"introAccent",label:"الكلمة المميزة في عنوان من نحن"},{key:"introText",label:"وصف من نحن",multiline:true},
 {key:"designsTitle",label:"عنوان قسم أفكار التصميم"},{key:"designsAccent",label:"الكلمة المميزة في العنوان"},{key:"designsIntro",label:"وصف قسم التصميمات",multiline:true},
 {key:"loungeTitle",label:"عنوان صورة الريسبشن"},{key:"loungeText",label:"وصف الريسبشن",multiline:true},
 {key:"bedroomTitle",label:"عنوان صورة غرفة النوم"},{key:"bedroomText",label:"وصف غرفة النوم",multiline:true},
 {key:"kitchenTitle",label:"عنوان صورة المطبخ"},{key:"kitchenText",label:"وصف المطبخ",multiline:true}
];
const imageSlots:[keyof Content,string][]=[["heroImage","الصورة الرئيسية داخل الإطار الأزرق"],["loungeImage","صورة الريسبشن"],["bedroomImage","صورة غرفة النوم"],["kitchenImage","صورة المطبخ"]];
export function HomepageEditor({ initialContent }: { initialContent: Content }) {
 const [content,setContent]=useState<Content>({...defaults,...initialContent});
 const [busy,setBusy]=useState(false); const [message,setMessage]=useState("");
 const supabase=createClient();
 function patch(key:keyof Content,value:string|boolean){setContent(c=>({...c,[key]:value}));}
 async function chooseImage(key:keyof Content,file?:File){
  if(!file)return; if(!file.type.startsWith("image/")){setMessage("اختار ملف صورة صالح.");return;}
  if(file.size>20*1024*1024){setMessage("حجم الصورة لازم يكون أقل من 20 ميجابايت.");return;}
  setBusy(true);setMessage("جارٍ رفع الصورة...");
  try{
   const {data:{user},error}=await supabase.auth.getUser();if(error||!user)throw new Error("انتهت جلسة الدخول.");
   const ext=(file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"")||"jpg";
   const path=`${user.id}/homepage-${key}-${crypto.randomUUID()}.${ext}`;
   const {error:uploadError}=await supabase.storage.from("project-media").upload(path,file,{contentType:file.type,upsert:false});
   if(uploadError)throw uploadError;
   patch(key,path);setMessage("تم رفع الصورة. اضغط حفظ التعديلات لنشرها على الموقع.");
  }catch(e){setMessage(e instanceof Error?e.message:"تعذر رفع الصورة.");}finally{setBusy(false);}
 }
 async function save(){
  setBusy(true);setMessage("");
  try{const response=await fetch("/api/admin/homepage",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({content})});const result=await response.json();if(!response.ok)throw new Error(result.error||"تعذر حفظ التعديلات.");setMessage("تم حفظ التعديلات بنجاح.");}
  catch(e){setMessage(e instanceof Error?e.message:"حدث خطأ.");}finally{setBusy(false);}
 }
 function imageUrl(path?:string){return path?supabase.storage.from("project-media").getPublicUrl(path).data.publicUrl:"";}
 return <section className="section homepage-editor">
  <div className="homepage-editor-head"><div><h2>التحكم في واجهة الموقع</h2><p>عدّل النصوص والصور وأخفِ الأقسام التي لا تريد عرضها. التغييرات تظهر بعد الحفظ.</p></div></div>
  <div className="homepage-visibility">{([["showHero","إظهار الواجهة الرئيسية"],["showIntro","إظهار قسم من نحن"],["showDesigns","إظهار أفكار التصميم"]] as [keyof Content,string][]).map(([key,label])=><label key={key}><input type="checkbox" checked={content[key]!==false} onChange={e=>patch(key,e.target.checked)}/>{label}</label>)}</div>
  <div className="homepage-fields">{fields.map(field=><label key={field.key}>{field.label}{field.multiline?<textarea rows={3} value={String(content[field.key]??"")} onChange={e=>patch(field.key,e.target.value)}/>:<input value={String(content[field.key]??"")} onChange={e=>patch(field.key,e.target.value)}/>}</label>)}</div>
  <h3>الصور الرئيسية</h3>
  <div className="homepage-images">{imageSlots.map(([key,label])=>{const path=String(content[key]??"");return <article key={key}><strong>{label}</strong>{path?<img src={imageUrl(path)} alt={label}/>:<div className="homepage-no-image">لا توجد صورة مخصصة — سيتم استخدام التصميم الافتراضي</div>}<label className="button button-secondary">اختيار صورة<input type="file" accept="image/*" hidden onChange={e=>chooseImage(key,e.target.files?.[0])}/></label>{path?<button type="button" className="button button-danger" onClick={()=>patch(key,"")}>حذف الصورة</button>:null}</article>})}</div>
  <button className="button" type="button" disabled={busy} onClick={save}>{busy?"جارٍ التنفيذ...":"حفظ كل التعديلات"}</button><p role="status" aria-live="polite">{message}</p>
 </section>;
}
