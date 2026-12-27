import Link from "next/link";
import Image from "next/image";
import { createClient } from "@/lib/supabase/server";

export const revalidate = 0;

const services = [
  { number: "01", title: "التشطيبات الداخلية", description: "تصميم وتنفيذ مساحات داخلية تجمع بين الراحة والفخامة وجودة التفاصيل.", detail: "سكني · إداري · تجاري" },
  { number: "02", title: "الواجهات الخارجية", description: "واجهات عصرية بخامات مدروسة وتفاصيل معمارية تمنح المبنى حضورًا مميزًا.", detail: "واجهات · حجر · دهانات" },
  { number: "03", title: "اللاندسكيب", description: "تنسيق مساحات خارجية متوازنة تحول المساحات المفتوحة إلى تجربة أجمل.", detail: "حدائق · ممرات · إضاءة" }
];

export default async function HomePage() {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? await createClient() : null;
  const [{ data: settings }, { data: projects }] = supabase ? await Promise.all([
    supabase.from("site_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("projects").select("id,title,description,image_path,gallery_paths,thumbnail_path,video_path,video_url").eq("published", true).order("created_at", { ascending: false })
  ]) : [{ data: null }, { data: [] }];
  const company = settings ?? { company_name: "Golden Home", about: "نحوّل المساحات إلى أماكن عملية وأنيقة بتنفيذ دقيق واهتمام بكل تفصيلة.", service_areas: "القاهرة والجيزة", phone: "01092121548", whatsapp_url: "https://wa.me/201092121548" };

  return <main>
    <header className="topbar container">
      <Link className="brand" href="/" aria-label="Golden Home"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link>
      <nav className="nav-links" aria-label="التنقل"><a href="#services">خدماتنا</a><a href="#designs">أفكار التصميم</a><a href="#projects">سابقة الأعمال</a><a href="#about">عن الشركة</a></nav>
      <Link className="nav-cta" href={company.whatsapp_url} target="_blank">اطلب استشارتك <span>↗</span></Link>
    </header>
    <section className="hero"><div className="hero-grid container">
      <div className="hero-copy"><div className="eyebrow"><span/> تشطيبات بمعايير مختلفة</div><h1>مساحتك تستحق<br/><em>تفاصيل استثنائية.</em></h1><p>{company.about}</p>
        <div className="hero-actions"><Link className="button" href={company.whatsapp_url} target="_blank">ابدأ مشروعك معنا <span>↗</span></Link><a className="text-link" href="#designs">شاهد أفكار التصميم <span>↓</span></a></div>
        <div className="hero-note"><span className="note-line"/> تنفيذ متقن. رؤية عصرية. قيمة تدوم.</div></div>
      <div className="hero-art" aria-label="تصميم معماري عصري"><div className="art-frame"><div className="art-ceiling"/><div className="art-wall"><div className="art-panel panel-one"/><div className="art-panel panel-two"/><div className="art-opening"/><div className="art-console"/><div className="art-vase"/></div><div className="art-floor"/></div><div className="art-caption"><span>GOLDEN HOME</span><small>CRAFTED WITH CARE</small></div><div className="art-index">01 <i/> 03</div></div>
    </div><div className="hero-bottom container"><span>القاهرة والجيزة</span><span>تصميم وتنفيذ وتشطيب</span><span>جودة تبدأ من التفاصيل</span></div></section>
    <section className="intro container" id="about"><div className="section-kicker">01 / من نحن</div><div><h2>نؤمن أن التميز<br/>يسكن في <em>التفاصيل.</em></h2></div><p>في Golden Home نعتني بكل مرحلة من مراحل المشروع؛ من الفكرة والتخطيط إلى اختيار الخامات والتنفيذ النهائي، لنقدم نتيجة تعكس ذوقك وتناسب أسلوب حياتك.</p></section>
    <section className="services-section" id="services"><div className="container"><div className="section-head"><div><div className="section-kicker">02 / ماذا نقدم</div><h2>حلول متكاملة <em>لمساحتك</em></h2></div><p>خدمات مدروسة، وتنفيذ يهتم بما تراه<br/>وبكل تفصيلة قد لا تراها.</p></div>
      <div className="service-grid">{services.map((service) => <article className="service-card" key={service.number}><div className="service-top"><span>{service.number}</span><span className="service-arrow">↗</span></div><div className="service-symbol">{service.number === "01" ? "⌂" : service.number === "02" ? "▥" : "✳"}</div><h3>{service.title}</h3><p>{service.description}</p><small>{service.detail}</small></article>)}</div>
    </div></section>
    <section className="design-inspiration" id="designs">
      <div className="container">
        <div className="section-head"><div><div className="section-kicker">03 / أفكار وتصميمات</div><h2>ذوقك يبدأ من <em>الرؤية.</em></h2></div><p>ثلاث رؤى عصرية تلهم شكل بيتك القادم،<br/>وتوضح كيف تصنع التفاصيل فرقًا.</p></div>
        <div className="design-grid">
          <article className="design-card"><div className="design-visual design-lounge" role="img" aria-label="تصور ريسبشن مودرن بألوان البيج والخشب"><div className="lounge-window"/><div className="lounge-wall"/><div className="lounge-art"/><div className="lounge-sofa"><i/><i/><i/></div><div className="lounge-table"/><div className="lounge-rug"/></div><div className="design-info"><span>CONCEPT / 01</span><h3>ريسبشن مودرن دافئ</h3><p>درجات البيج والخشب الطبيعي مع إضاءة مخفية وخطوط هادئة تمنح المكان إحساسًا راقيًا.</p></div></article>
          <article className="design-card"><div className="design-visual design-bedroom" role="img" aria-label="تصور غرفة نوم مودرن هادئة بألوان محايدة"><div className="bedroom-ceiling"/><div className="bedroom-wall"><i/><i/><i/></div><div className="bedroom-headboard"/><div className="bedroom-bed"><i/><b/></div><div className="bedroom-side side-left"/><div className="bedroom-side side-right"/><div className="bedroom-rug"/></div><div className="design-info"><span>CONCEPT / 02</span><h3>غرفة نوم بطابع فندقي</h3><p>ألواح خشبية ممتدة، أقمشة ناعمة، وإضاءة محيطية لراحة بصرية وأناقة بسيطة.</p></div></article>
          <article className="design-card"><div className="design-visual design-kitchen" role="img" aria-label="تصور مطبخ مودرن مفتوح بجزيرة رخامية"><div className="kitchen-cabinets"/><div className="kitchen-window"/><div className="kitchen-counter"/><div className="kitchen-island"/><div className="kitchen-stool stool-one"/><div className="kitchen-stool stool-two"/><div className="kitchen-pendant pendant-one"/><div className="kitchen-pendant pendant-two"/></div><div className="design-info"><span>CONCEPT / 03</span><h3>مطبخ مفتوح أنيق</h3><p>جزيرة رخامية وخزائن بخطوط مستقيمة وتوزيع عملي يجمع الجمال بالاستخدام اليومي.</p></div></article>
        </div>
        <div className="design-note"><span/> هذه تصورات إلهامية وليست صورًا لمشروعات منفذة. يمكننا تطوير تصور يناسب مساحة وذوق كل عميل.</div>
      </div>
    </section>
    <section className="projects-section container" id="projects"><div className="section-head"><div><div className="section-kicker">04 / مختارات من أعمالنا</div><h2>مساحات تحكي <em>حكايتها.</em></h2></div><p>كل مشروع بداية جديدة<br/>لتفاصيل تستحق أن تُرى.</p></div>
      {projects?.length ? <div className="project-grid">{projects.map((project, index) => {
        const imageUrl = project.image_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.image_path).data.publicUrl : null;
        const thumbnailUrl = project.thumbnail_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.thumbnail_path).data.publicUrl : null;
        const videoUrl = project.video_path && supabase ? supabase.storage.from("project-media").getPublicUrl(project.video_path).data.publicUrl : project.video_url;
        const galleryUrls = [imageUrl, ...(project.gallery_paths ?? []).map((path) => supabase!.storage.from("project-media").getPublicUrl(path).data.publicUrl)].filter((url): url is string => Boolean(url));
        const coverUrl = galleryUrls[0] || thumbnailUrl;
        return <article className="project-card" key={project.id}><div className="project-media">
          {galleryUrls.length ? <div className="project-gallery">{galleryUrls.map((url, photoIndex) => <Image unoptimized className="project-image" key={url} src={url} alt={`${project.title} - صورة ${photoIndex + 1}`} width={1200} height={850}/>)}</div> : coverUrl ? <Image unoptimized className="project-image" src={coverUrl} alt={project.title} width={1200} height={850}/> : <div className="project-placeholder"><span>G</span><small>GOLDEN HOME / PROJECT {String(index + 1).padStart(2,"0")}</small></div>}
          {videoUrl ? <video className="project-video" src={videoUrl} poster={thumbnailUrl || imageUrl || undefined} controls playsInline preload="none" aria-label={`فيديو ${project.title}`}/> : null}
        </div><div className="project-meta"><div><span className="project-number">PROJECT / {String(index + 1).padStart(2,"0")}</span><h3>{project.title}</h3><p>{project.description}</p></div><span className="project-mark">↗</span></div></article>;
      })}</div> : <div className="empty-projects"><span>G</span><p>نعمل على تجهيز معرض أعمال Golden Home.</p><small>سيتم عرض مشروعاتنا الفعلية هنا قريبًا.</small></div>}
    </section>
    <section className="contact-band"><div className="container contact-inner"><div className="section-kicker">05 / لنبدأ معًا</div><h2>مشروعك القادم يبدأ<br/><em>بخطوة واحدة.</em></h2><p>تواصل معنا لمناقشة فكرتك والحصول على استشارة أولية.</p><Link className="button button-light" href={company.whatsapp_url} target="_blank">تواصل عبر واتساب <span>↗</span></Link></div></section>
    <footer className="footer container"><Link className="brand footer-brand" href="/"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><span>{company.service_areas}</span><span><Link href={`tel:${company.phone}`}>{company.phone}</Link></span><Link className="admin-link" href="/admin">إدارة الموقع</Link><small>© {new Date().getFullYear()} GOLDEN HOME. ALL RIGHTS RESERVED.</small></footer>
  </main>;
}
