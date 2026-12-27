import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";

export const revalidate = 0;

export default async function HomePage() {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ? await createClient()
    : null;
  const [{ data: settings }, { data: projects }] = supabase
    ? await Promise.all([
        supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
        supabase.from("projects").select("id,title,description,image_path,video_path,video_url").eq("published", true).order("created_at", { ascending: false })
      ])
    : [{ data: null }, { data: [] }];
  const company = settings ?? {
    company_name: "Golden Home",
    about: "نحوّل المساحات إلى أماكن عملية وأنيقة بتنفيذ دقيق واهتمام بكل تفصيلة.",
    service_areas: "القاهرة والجيزة",
    phone: "01092121548",
    whatsapp_url: "https://wa.me/201092121548"
  };
  return <main className="container">
    <header className="topbar"><Link className="brand" href="/">GOLDEN <span className="gold">HOME</span></Link><span className="muted">{company.service_areas}</span></header>
    <section className="hero"><h1>نصنع التفاصيل<br/><span className="gold">التي تصنع الفرق.</span></h1><p className="muted">{company.about}</p><Link className="button" href={company.whatsapp_url} target="_blank">تواصل معنا عبر واتساب</Link></section>
    <section className="section"><h2>خدماتنا</h2><div className="grid">{["التشطيبات الداخلية","الواجهات الخارجية","أعمال اللاندسكيب"].map((service) => <article className="card" key={service}><h3 className="gold">{service}</h3><p className="muted">تنفيذ باهتمام بالتفاصيل وجودة الخامات.</p></article>)}</div></section>
    <section className="section"><h2>سابقة الأعمال</h2>{projects?.length ? <div className="grid">{projects.map((project) => {
      const imageUrl = project.image_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.image_path).data.publicUrl : null;
      const videoUrl = project.video_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.video_path).data.publicUrl : project.video_url;
      return <article className="card" key={project.id}>
        {imageUrl ? <Image unoptimized className="project-image" src={imageUrl} alt={project.title} width={1200} height={800}/> : null}
        <h3>{project.title}</h3><p className="muted">{project.description}</p>
        {videoUrl ? <video className="project-video" src={videoUrl} controls playsInline preload="metadata"/> : null}
      </article>;
    })}</div> : <p className="muted">سيتم إضافة صور ومشروعات Golden Home الفعلية قريبًا.</p>}</section>
    <footer className="footer">للتواصل: <Link className="gold" href={`tel:${company.phone}`}>{company.phone}</Link> · {company.service_areas} · <Link href="/admin" className="gold">إدارة الموقع</Link></footer>
  </main>;
}
