import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { VideoFrameImage, VideoWithFramePoster } from "@/components/video-frame-poster";
import { ProjectCoverImage, ProjectImageGallery } from "@/components/project-image-gallery";

export const revalidate=0;
const categories={interior:"التشطيبات الداخلية",exterior:"الواجهات المعمارية",landscape:"اللاندسكيب"} as const;
type Category=keyof typeof categories;
export default async function ProjectFolderPage({params}:{params:Promise<{category:string;projectId:string}>}){
 const {category:raw,projectId}=await params;if(!(raw in categories))notFound();const category=raw as Category;const supabase=await createClient();
 const [{data:project},{data:assets},{data:settings}]=await Promise.all([
  supabase.from("projects").select("id,title,category,description,image_path,gallery_paths,thumbnail_path,video_path,video_url,published").eq("id",projectId).eq("category",category).eq("published",true).maybeSingle(),
  supabase.from("project_media_assets").select("id,storage_path,media_type,title,alt_text,sort_order,poster_path").eq("project_id",projectId).order("sort_order",{ascending:true}),
  supabase.from("site_settings").select("service_areas,phone,whatsapp_url").eq("id",1).maybeSingle()
 ]);
 if(!project)notFound();
 const publicUrl=(path:string)=>supabase.storage.from("project-media").getPublicUrl(path).data.publicUrl;
 const media=(assets??[]).map(a=>({...a,url:publicUrl(a.storage_path)}));
 const isImagePath=(path:string)=>/\.(jpg|png|webp)$/i.test(path);
 const posterByOrder=new Map(media.filter(a=>a.media_type==="poster"&&isImagePath(a.storage_path)).map(a=>[a.sort_order,a.url]));
 const firstPoster=media.find(a=>a.media_type==="poster"&&isImagePath(a.storage_path))?.url ?? (project.thumbnail_path&&isImagePath(project.thumbnail_path) ? publicUrl(project.thumbnail_path) : undefined);
 const images=[...(project.image_path?[project.image_path]:[]),...(project.gallery_paths??[])].map((path,index)=>({id:`legacy-image-${index}`,url:publicUrl(path),title:project.title,alt:project.title}));
 const videoCandidates=[...(project.video_path?[{id:"legacy-video",url:publicUrl(project.video_path),title:"فيديو المشروع",poster:firstPoster}]:[]),...(project.video_url?[{id:"legacy-video-url",url:project.video_url,title:"فيديو المشروع",poster:firstPoster}]:[]),...media.filter(a=>a.media_type==="video").map(a=>({id:a.id,url:a.url,title:a.title||"فيديو المشروع",poster:a.poster_path ? publicUrl(a.poster_path) : posterByOrder.get(a.sort_order)||firstPoster}))];
 const videos=[...new Map(videoCandidates.map(video=>[video.url,video])).values()];
 const imageCandidates=[...images,...media.filter(a=>a.media_type==="image").map(a=>({id:a.id,url:a.url,title:a.title||project.title,alt:a.alt_text||a.title||project.title}))];
 const uniqueImages=[...new Map(imageCandidates.map(image=>[image.url,image])).values()];
 // The main cover is rendered above the gallery; keep it out of the gallery even
 // when the same storage path also exists in gallery_paths or media assets.
 const cover=project.image_path?publicUrl(project.image_path):uniqueImages[0]?.url;
 const allImages=uniqueImages.filter(image=>image.url!==cover);
 const company=settings??{service_areas:"القاهرة والجيزة",phone:"01092121548",whatsapp_url:"https://wa.me/201092121548"};
 return <main>
  <header className="topbar container"><Link className="brand" href="/" aria-label="Golden Home"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><nav className="nav-links"><Link href="/#services">خدماتنا</Link><Link href="/#designs">أفكار التصميم</Link><Link href="/#about">عن الشركة</Link></nav><Link className="nav-cta" href={company.whatsapp_url} target="_blank">اطلب استشارتك <span className="cta-arrow">→</span></Link></header>
  <section className="project-detail container">
   <Link className="back-link" href={`/portfolio/${category}`}>← العودة إلى {categories[category]}</Link>
   <div className="project-detail-heading"><div className="section-kicker">GOLDEN HOME / PROJECT FILE</div><h1>{project.title}</h1><p>{project.description||"تفاصيل تنفيذ المشروع من Golden Home."}</p></div>
   {cover?<div className="project-detail-cover"><ProjectCoverImage url={cover} alt={`مشروع ${project.title}`} title={project.title}/><span>GOLDEN HOME · {categories[category]}</span></div>:videos[0]?.url?<div className="project-detail-cover"><VideoFrameImage videoSrc={videos[0].url} fallbackSrc={firstPoster} alt={`مشروع ${project.title}`}/><span>GOLDEN HOME · {categories[category]}</span></div>:null}
   <div className="project-detail-section-head"><div><div className="section-kicker">PROJECT GALLERY</div><h2>صور المشروع</h2></div><span>{allImages.length} صورة</span></div>
   <ProjectImageGallery images={allImages}/>
   <div className="project-detail-section-head"><div><div className="section-kicker">PROJECT FILMS</div><h2>فيديوهات المشروع</h2></div><span>{videos.length} فيديو</span></div>
   {videos.length?<div className="project-detail-video-grid">{videos.map(video=><article key={video.id}><VideoWithFramePoster src={video.url} poster={video.poster} title={video.title}/><h3>{video.title}</h3></article>)}</div>:<p className="project-detail-empty">لم تتم إضافة فيديوهات لهذا المشروع بعد.</p>}
  </section>
  <section className="contact-band"><div className="container contact-inner"><div className="section-kicker">لنبدأ معًا</div><h2>هل لديك مشروع<br/><em>مشابه؟</em></h2><p>يسعدنا مساعدتك في تحويل فكرتك إلى واقع.</p><Link className="button button-light" href={company.whatsapp_url} target="_blank">تواصل عبر واتساب <span className="cta-arrow">→</span></Link></div></section>
  <footer className="footer container"><Link className="brand footer-brand" href="/"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><span>{company.service_areas}</span><span><Link href={`tel:${company.phone}`}>{company.phone}</Link></span><Link className="admin-link" href="/admin">إدارة الموقع</Link><small>© {new Date().getFullYear()} GOLDEN HOME. ALL RIGHTS RESERVED.</small></footer>
 </main>;
}
