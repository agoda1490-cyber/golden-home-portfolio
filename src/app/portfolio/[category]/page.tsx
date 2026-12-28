import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectMedia } from "../../project-media";
import { createClient } from "@/lib/supabase/server";

export const revalidate = 0;

const categories = {
  interior: { number: "01", title: "التشطيبات الداخلية", description: "تصميم وتنفيذ مساحات داخلية تجمع بين الراحة والفخامة وجودة التفاصيل." },
  exterior: { number: "02", title: "الواجهات الخارجية", description: "واجهات عصرية بخامات مدروسة وتفاصيل معمارية تمنح المبنى حضورًا مميزًا." },
  landscape: { number: "03", title: "اللاندسكيب", description: "تنسيق مساحات خارجية متوازنة تحول المساحات المفتوحة إلى تجربة أجمل." }
} as const;

type Category = keyof typeof categories;

export default async function PortfolioCategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category: rawCategory } = await params;
  if (!(rawCategory in categories)) notFound();
  const category = rawCategory as Category;
  const service = categories[category];
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? await createClient() : null;
  const [settingsResult, projectsResult, mediaAssetsResult] = await Promise.all([
    supabase ? supabase.from("site_settings").select("*").eq("id", 1).maybeSingle() : Promise.resolve({ data: null }),
    supabase ? supabase.from("projects").select("id,title,category,description,image_path,gallery_paths,thumbnail_path,video_path,video_url").eq("published", true).eq("category", category).order("created_at", { ascending: false }) : Promise.resolve({ data: [] }),
    supabase ? supabase.from("project_media_assets").select("storage_path,alt_text,sort_order").order("sort_order", { ascending: true }) : Promise.resolve({ data: [] })
  ]);
  const company = settingsResult.data ?? { company_name: "Golden Home", service_areas: "القاهرة والجيزة", phone: "01092121548", whatsapp_url: "https://wa.me/201092121548" };
  const projects = projectsResult.data ?? [];
  const mediaAssets = mediaAssetsResult.data ?? [];

  return <main>
    <header className="topbar container">
      <Link className="brand" href="/" aria-label="Golden Home"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link>
      <nav className="nav-links" aria-label="التنقل"><Link href="/#services">خدماتنا</Link><Link href="/#designs">أفكار التصميم</Link><Link href="/#about">عن الشركة</Link></nav>
      <Link className="nav-cta" href={company.whatsapp_url} target="_blank">اطلب استشارتك <span className="cta-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></Link>
    </header>
    <section className="projects-section container">
      <div className="section-kicker">GOLDEN HOME / PORTFOLIO</div>
      <div className="section-head" style={{marginTop: "18px"}}>
        <div><div className="section-kicker">{service.number} / معرض الأعمال</div><h2>{service.title}</h2></div>
        <p>{service.description}</p>
      </div>
      <Link className="text-link" href="/#services">← العودة إلى الخدمات</Link>
      <div style={{marginTop: "34px"}}>
        {projects.length ? <div className="project-grid">{projects.map((project, index) => {
          const imageUrl = project.image_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.image_path).data.publicUrl : null;
          const thumbnailUrl = project.thumbnail_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.thumbnail_path).data.publicUrl : null;
          const videoUrl = project.video_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.video_path).data.publicUrl : project.video_url;
          const galleryUrls = [imageUrl, ...(project.gallery_paths ?? []).map((path) => supabase!.storage.from("project-media").getPublicUrl(path).data.publicUrl)].filter((url): url is string => Boolean(url));
          const mediaImages = galleryUrls.map((src, photoIndex) => {
            const path = [project.image_path, ...(project.gallery_paths ?? [])][photoIndex];
            const metadata = mediaAssets.find(asset => asset.storage_path === path);
            return { src, alt: metadata?.alt_text || project.title + " - صورة " + (photoIndex + 1) };
          });
          return <article className="project-card" key={project.id}><ProjectMedia title={project.title} images={mediaImages} videoUrl={videoUrl} poster={thumbnailUrl || imageUrl}/><div className="project-meta"><div><span className="project-number">PROJECT / {String(index + 1).padStart(2,"0")}</span><h3>{project.title}</h3><p>{project.description}</p></div><span className="project-mark" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></div></article>;
        })}</div> : <div className="empty-projects"><span>G</span><p>لا توجد أعمال مضافة في هذا القسم حتى الآن.</p><small>يمكنك إضافة الصور والفيديوهات من لوحة إدارة الموقع.</small></div>}
      </div>
    </section>
    <section className="contact-band"><div className="container contact-inner"><div className="section-kicker">لنبدأ معًا</div><h2>مشروعك القادم يبدأ<br/><em>بخطوة واحدة.</em></h2><p>تواصل معنا لمناقشة فكرتك والحصول على استشارة أولية.</p><Link className="button button-light" href={company.whatsapp_url} target="_blank">تواصل عبر واتساب <span className="cta-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></Link></div></section>
    <footer className="footer container"><Link className="brand footer-brand" href="/"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><span>{company.service_areas}</span><span><Link href={"tel:" + company.phone}>{company.phone}</Link></span><Link className="admin-link" href="/admin">إدارة الموقع</Link><small>© {new Date().getFullYear()} GOLDEN HOME. ALL RIGHTS RESERVED.</small></footer>
  </main>;
}
