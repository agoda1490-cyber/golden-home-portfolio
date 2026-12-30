import Link from "next/link";
import { notFound } from "next/navigation";
import { createPublicReadClient, getCachedCategoryData } from "@/lib/supabase/server";
import { VideoFrameImage } from "@/components/video-frame-poster";

const categories={
 interior:{number:"01",title:"التشطيبات الداخلية",description:"تصميم وتنفيذ مساحات داخلية تجمع بين الراحة والفخامة وجودة التفاصيل."},
 exterior:{number:"02",title:"الواجهات المعمارية",description:"واجهات عصرية بخامات مدروسة وتفاصيل معمارية تمنح المبنى حضورًا مميزًا."},
 landscape:{number:"03",title:"اللاندسكيب",description:"تنسيق مساحات خارجية متوازنة تحول المساحات المفتوحة إلى تجربة أجمل."}
} as const;
type Category=keyof typeof categories;

// Pre-render the three public service categories so card navigation is served as static HTML/RSC.
export const dynamic = "force-static";
export const dynamicParams = false;
export const revalidate = 15;
export function generateStaticParams() {
 return Object.keys(categories).map((category) => ({ category }));
}
export async function generateMetadata({params}:{params:Promise<{category:string}>}) {
 const {category:raw}=await params;
 if(!(raw in categories)) return {title:"معرض الأعمال"};
 const category=raw as Category;
 const service=categories[category];
 return {
  title:`${service.title} في القاهرة والجيزة`,
  description:`${service.description} شاهد مشروعات Golden Home في ${service.title} بالقاهرة والجيزة، وتواصل معنا لمناقشة مشروعك.`,
  alternates:{canonical:`/portfolio/${category}`},
 };
}
export default async function PortfolioCategoryPage({params}:{params:Promise<{category:string}>}){
 const {category:raw}=await params;if(!(raw in categories))notFound();const category=raw as Category;const service=categories[category];
 const supabase=createPublicReadClient();
 const {settings,projects,assets}=await getCachedCategoryData(category);
 const posterByProject=new Map<string,string>();for(const a of assets??[])if(!posterByProject.has(a.project_id))posterByProject.set(a.project_id,a.storage_path);for(const project of projects??[])if(project.thumbnail_path?.toLowerCase().endsWith(".webp")&&!posterByProject.has(project.id))posterByProject.set(project.id,project.thumbnail_path);
 const company=settings??{company_name:"Golden Home",service_areas:"القاهرة والجيزة",phone:"01092121548",whatsapp_url:"https://wa.me/201092121548"};
 const url=(path:string|null|undefined)=>path?supabase.storage.from("project-media").getPublicUrl(path).data.publicUrl:null;
 return <main>
  <header className="topbar container"><Link className="brand" href="/" aria-label="Golden Home"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><nav className="nav-links"><Link href="/#services">خدماتنا</Link><Link href="/#designs">أفكار التصميم</Link><Link href="/#about">عن الشركة</Link></nav><Link className="nav-cta" href={company.whatsapp_url} target="_blank">اطلب استشارتك <span className="cta-arrow" aria-hidden="true">→</span></Link></header>
  <section className="projects-section container">
   <div className="section-kicker">GOLDEN HOME / PORTFOLIO</div>
   <div className="section-head" style={{marginTop:"18px"}}><div><div className="section-kicker">{service.number} / معرض الأعمال</div><h2>{service.title}</h2></div><p>{service.description}</p></div>
   <Link className="back-link" href="/#services">← العودة إلى الخدمات</Link>
   {projects?.length?<div className="project-folder-grid">{projects.map((project,index)=>{const poster=url(posterByProject.get(project.id));const cover=url(project.image_path)||url(project.gallery_paths?.[0]);const video=project.video_path?url(project.video_path):null;return <Link className="project-folder-card" href={`/portfolio/${category}/${project.id}`} key={project.id}><div className="project-folder-cover">{cover?<img src={cover} alt={`غلاف مشروع ${project.title}`} loading="lazy" decoding="async"/>:video?<VideoFrameImage videoSrc={video} fallbackSrc={poster} alt={`غلاف مشروع ${project.title}`} priority={index===0}/>:<div className="project-folder-placeholder"><span>GH</span><small>GOLDEN HOME</small></div>}<span className="folder-open">استكشف المشروع <b>←</b></span><span className="folder-index">PROJECT / {String(index+1).padStart(2,"0")}</span></div><div className="project-folder-info"><div><h3>{project.title}</h3><p>{project.description||"مجموعة مختارة من الصور والفيديوهات الخاصة بالمشروع."}</p></div><span className="folder-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></div></Link>;})}</div>:<div className="empty-projects"><span>G</span><p>لا توجد مشروعات مضافة في هذا القسم حتى الآن.</p><small>يمكنك إضافة المشروعات ووسائطها من لوحة إدارة الموقع.</small></div>}
  </section>
  <section className="contact-band"><div className="container contact-inner"><div className="section-kicker">لنبدأ معًا</div><h2>مشروعك القادم يبدأ<br/><em>بخطوة واحدة.</em></h2><p>تواصل معنا لمناقشة فكرتك والحصول على استشارة أولية.</p><Link className="button button-light" href={company.whatsapp_url} target="_blank">تواصل عبر واتساب <span className="cta-arrow">→</span></Link></div></section>
  <footer className="footer container"><Link className="brand footer-brand" href="/"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><span>{company.service_areas}</span><span><Link href={`tel:${company.phone}`}>{company.phone}</Link></span><Link className="admin-link" href="/admin">إدارة الموقع</Link><small>© {new Date().getFullYear()} GOLDEN HOME. ALL RIGHTS RESERVED.</small></footer>
 </main>;
}
