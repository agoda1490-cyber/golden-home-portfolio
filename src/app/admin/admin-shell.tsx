"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { ProjectForm } from "./project-form";
import { ProjectManager } from "./project-manager";
import { MediaManager } from "./media-manager";
import { ProjectMediaStudio } from "./project-media-studio";
import { HomepageEditor } from "./homepage-editor";

type Project = { id:string; title:string; category:string|null; description:string; published:boolean; image_path:string|null; gallery_paths:string[]|null; video_path:string|null; thumbnail_path:string|null };
type Settings = { company_name?:string|null; about?:string|null; service_areas?:string|null; phone?:string|null; whatsapp_url?:string|null; page_content?:unknown };
type Props = { settings:Settings|null; projects:Project[]; saveSettings:(data:FormData)=>void|Promise<void> };

const sections = [
  {id:"overview",label:"الرئيسية",icon:"⌂"},
  {id:"projects",label:"المشروعات",icon:"▦"},
  {id:"media",label:"الصور والفيديوهات",icon:"▧"},
  {id:"content",label:"محتوى الموقع",icon:"✎"},
  {id:"company",label:"بيانات الشركة",icon:"◇"}
] as const;

export function AdminShell({settings,projects,saveSettings}:Props) {
  const [active,setActive]=useState<(typeof sections)[number]["id"]>("overview");
  const [menuOpen,setMenuOpen]=useState(false);
  const [activeVisitors,setActiveVisitors]=useState<number|null>(null);
  const [totalVisitors,setTotalVisitors]=useState<number|null>(null);
  useEffect(()=>{
    let alive=true;
    const key="gh_visitor_session";
    let visitorId=window.localStorage.getItem(key);
    if(!visitorId){
      visitorId=window.crypto.randomUUID();
      window.localStorage.setItem(key,visitorId);
    }
    const supabase=createClient();
    const refreshTotal=async()=>{
      const {data,error}=await supabase.rpc("gh_total_visitors");
      if(alive&&!error)setTotalVisitors(data??0);
    };
    void refreshTotal();
    const channel=supabase.channel("gh-live-visitors",{
      config:{presence:{key:visitorId}},
    }).on("presence",{event:"sync"},()=>{
      if(!alive)return;
      const state=channel.presenceState();
      setActiveVisitors(Object.keys(state).length);
    }).subscribe(async(status)=>{
      if(status==="SUBSCRIBED"){
        await channel.track({online_at:new Date().toISOString(),source:"admin"});
      }
    });
    return ()=>{
      alive=false;
      void supabase.removeChannel(channel);
    };
  },[]);
  const published=projects.filter(p=>p.published).length;
  const drafts=projects.length-published;
  const mediaProjects=projects.map(p=>({id:p.id,title:p.title,category:p.category,video_path:p.video_path}));
  const current=sections.find(s=>s.id===active) ?? sections[0];

  function navigate(id:(typeof sections)[number]["id"]) { setActive(id); setMenuOpen(false); }

  return <main className="gh-admin" dir="rtl">
    <aside className={menuOpen?"gh-sidebar is-open":"gh-sidebar"}>
      <div className="gh-brand"><span className="gh-brand-mark">G</span><span><strong>GOLDEN HOME</strong><small>لوحة التحكم</small></span></div>
      <div className="gh-side-caption">القائمة الرئيسية</div>
      <nav className="gh-nav" aria-label="أقسام لوحة الإدارة">
        {sections.map(item=><button key={item.id} type="button" className={active===item.id?"gh-nav-item active":"gh-nav-item"} onClick={()=>navigate(item.id)}><span className="gh-nav-icon">{item.icon}</span><span>{item.label}</span>{active===item.id?<i/>:null}</button>)}
      </nav>
      <div className="gh-sidebar-bottom"><span className="gh-status-dot"/> الموقع متصل بلوحة الإدارة<Link href="/" target="_blank">فتح الموقع ↗</Link></div>
    </aside>
    {menuOpen?<button type="button" className="gh-backdrop" aria-label="إغلاق القائمة" onClick={()=>setMenuOpen(false)}/>:null}
    <section className="gh-main">
      <header className="gh-topbar">
        <button type="button" className="gh-menu-toggle" onClick={()=>setMenuOpen(v=>!v)} aria-label="فتح القائمة">☰</button>
        <div><span className="gh-top-kicker">GOLDEN HOME / ADMIN</span><h1>{current.label}</h1></div>
        <Link href="/" target="_blank" className="gh-preview">معاينة الموقع <span>↗</span></Link>
      </header>

      {active==="overview"?<div className="gh-page">
        <div className="gh-welcome"><div><span className="gh-eyebrow">مساحة إدارة الموقع</span><h2>أهلاً بك في لوحة تحكم Golden Home</h2><p>من هنا تقدر تدير مشروعاتك ومحتوى الموقع وملفات الصور والفيديوهات بسهولة.</p></div><div className="gh-welcome-mark">GH</div></div>
        <div className="gh-stats">
          <article><span className="gh-stat-icon">▦</span><small>إجمالي المشروعات</small><strong>{projects.length}</strong><em>كل المشروعات المسجلة</em></article>
          <article><span className="gh-stat-icon">✓</span><small>مشروعات منشورة</small><strong>{published}</strong><em>ظاهرة على الموقع</em></article>
          <article><span className="gh-stat-icon">◷</span><small>مسودات</small><strong>{drafts}</strong><em>غير منشورة حاليًا</em></article>
          <article><span className="gh-stat-icon">◉</span><small>إجمالي الزوار</small><strong>{totalVisitors===null?"—":totalVisitors}</strong><em>زوار تم رصدهم منذ تفعيل العداد</em></article>
          <article><span className="gh-stat-icon">◎</span><small>الزوار المتصلون الآن</small><strong>{activeVisitors===null?"—":activeVisitors}</strong><em>تحديث فوري عبر الاتصال المباشر</em></article>
        </div>
        <div className="gh-section-heading"><div><h3>إدارة سريعة</h3><p>انتقل مباشرة إلى القسم الذي تريد تعديله.</p></div></div>
        <div className="gh-quick-grid">
          <button type="button" onClick={()=>navigate("projects")}><span>▦</span><strong>إدارة المشروعات</strong><small>إضافة وتعديل ونشر المشروعات</small><b>فتح القسم ←</b></button>
          <button type="button" onClick={()=>navigate("media")}><span>▧</span><strong>الصور والفيديوهات</strong><small>رفع وتنظيم ملفات كل مشروع</small><b>فتح القسم ←</b></button>
          <button type="button" onClick={()=>navigate("content")}><span>✎</span><strong>محتوى الموقع</strong><small>تعديل العناوين والنصوص والصور</small><b>فتح القسم ←</b></button>
          <button type="button" onClick={()=>navigate("company")}><span>◇</span><strong>بيانات الشركة</strong><small>تحديث التواصل ومعلومات النشاط</small><b>فتح القسم ←</b></button>
        </div>
        <div className="gh-section-heading"><div><h3>أحدث المشروعات</h3><p>آخر المشروعات المضافة إلى لوحة الإدارة.</p></div><button type="button" className="gh-text-action" onClick={()=>navigate("projects")}>عرض الكل ←</button></div>
        <div className="gh-recent-list">{projects.slice(0,5).map(project=><div className="gh-recent-row" key={project.id}><span className="gh-project-symbol">GH</span><div><strong>{project.title}</strong><small>{project.category==="interior"?"التشطيبات الداخلية":project.category==="exterior"?"الواجهات الخارجية":project.category==="landscape"?"اللاندسكيب":"مشروع"}</small></div><span className={project.published?"gh-pill published":"gh-pill"}>{project.published?"منشور":"مسودة"}</span></div>)}{projects.length===0?<p className="gh-empty">لا توجد مشروعات حتى الآن. يمكنك إضافة أول مشروع من قسم المشروعات.</p>:null}</div>
      </div>:null}

      {active==="projects"?<div className="gh-page"><div className="gh-page-intro"><h2>إدارة المشروعات</h2><p>أضف مشروعًا جديدًا أو اختر مشروعًا موجودًا لتعديل بياناته وحالة نشره.</p></div><section className="gh-panel"><div className="gh-panel-title"><div><h3>إضافة مشروع جديد</h3><p>أنشئ مجلدًا مستقلًا لكل مشروع.</p></div><span>01</span></div><ProjectForm/></section><section className="gh-panel"><div className="gh-panel-title"><div><h3>تعديل المشروعات الحالية</h3><p>تعديل التفاصيل والصور الرئيسية وحالة النشر.</p></div><span>{projects.length.toString().padStart(2,"0")}</span></div><ProjectManager projects={projects}/></section><section className="gh-panel"><div className="gh-panel-title"><div><h3>إدارة فيديوهات المشروعات</h3><p>اختر أي مشروع لإضافة عدة فيديوهات، أو استبدال فيديو محدد أو حذفه دون التأثير على بقية فيديوهات المشروع.</p></div><span>▶</span></div><ProjectMediaStudio projects={mediaProjects}/></section></div>:null}

      {active==="media"?<div className="gh-page"><div className="gh-page-intro"><h2>مكتبة الصور والفيديوهات</h2><p>اختر المشروع ثم أضف الصور والفيديوهات أو احذف الملفات غير المطلوبة. يتم تجهيز غلاف ثابت لكل فيديو تلقائيًا.</p></div><ProjectMediaStudio projects={mediaProjects}/></div>:null}

      {active==="content"?<div className="gh-page"><div className="gh-page-intro"><h2>محتوى صفحات الموقع</h2><p>تحكم في العناوين والوصف والأقسام والصور الظاهرة في الصفحة الرئيسية.</p></div><HomepageEditor initialContent={(settings?.page_content??{}) as Record<string,string|boolean>}/></div>:null}

      {active==="company"?<div className="gh-page"><div className="gh-page-intro"><h2>بيانات الشركة</h2><p>حدّث بيانات Golden Home التي تظهر للعملاء على الموقع.</p></div><section className="gh-panel"><div className="gh-panel-title"><div><h3>المعلومات الأساسية ووسائل التواصل</h3><p>تأكد من صحة البيانات قبل حفظها.</p></div><span>GH</span></div><form className="form gh-company-form" action={saveSettings}>
        <label htmlFor="gh-company-name">اسم الشركة</label><input id="gh-company-name" name="company_name" defaultValue={settings?.company_name??"Golden Home"} required maxLength={120}/>
        <label htmlFor="gh-company-about">نبذة عن الشركة</label><textarea id="gh-company-about" name="about" defaultValue={settings?.about??""} rows={5} maxLength={3000}/>
        <label htmlFor="gh-company-areas">مناطق العمل</label><input id="gh-company-areas" name="service_areas" defaultValue={settings?.service_areas??"القاهرة والجيزة"} maxLength={200}/>
        <label htmlFor="gh-company-phone">رقم الهاتف</label><input id="gh-company-phone" name="phone" defaultValue={settings?.phone??"01092121548"} maxLength={30}/>
        <label htmlFor="gh-company-whatsapp">رابط واتساب</label><input id="gh-company-whatsapp" name="whatsapp_url" type="url" defaultValue={settings?.whatsapp_url??"https://wa.me/201092121548"} required/>
        <button className="button" type="submit">حفظ بيانات الشركة</button>
      </form></section></div>:null}
      <footer className="gh-footer"><span>GOLDEN HOME</span><span>لوحة إدارة الموقع · {new Date().getFullYear()}</span></footer>
    </section>
  </main>;
}
