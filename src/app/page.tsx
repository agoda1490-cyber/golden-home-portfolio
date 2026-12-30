import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LeadWhatsAppForm } from "@/components/lead-whatsapp-form";

export const revalidate = 0;

const services = [
  { number: "01", title: "التشطيبات الداخلية", description: "تصميم وتنفيذ مساحات داخلية تجمع بين الراحة والفخامة وجودة التفاصيل.", detail: "سكني · إداري · تجاري" },
  { number: "02", title: "الواجهات الخارجية", description: "واجهات عصرية بخامات مدروسة وتفاصيل معمارية تمنح المبنى حضورًا مميزًا.", detail: "واجهات · حجر · دهانات" },
  { number: "03", title: "اللاندسكيب", description: "تنسيق مساحات خارجية متوازنة تحول المساحات المفتوحة إلى تجربة أجمل.", detail: "حدائق · ممرات · إضاءة" }
];

export default async function HomePage() {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ? await createClient() : null;
  const settingsResult = supabase
    ? await supabase.from("site_settings").select("*").eq("id", 1).maybeSingle()
    : { data: null };
  const settings = settingsResult.data;
  const company = settings ?? { company_name: "Golden Home", about: "نحوّل المساحات إلى أماكن عملية وأنيقة بتنفيذ دقيق واهتمام بكل تفصيلة.", service_areas: "القاهرة والجيزة", phone: "01092121548", whatsapp_url: "https://wa.me/201092121548" };
  const content: Record<string, string | boolean> = { heroTitle: "مساحتك تستحق", heroAccent: "تفاصيل استثنائية.", heroEyebrow: "تشطيبات بمعايير مختلفة", heroNote: "تنفيذ متقن. رؤية عصرية. قيمة تدوم.", introTitle: "نؤمن أن التميز يسكن في", introAccent: "التفاصيل.", introText: "في Golden Home نعتني بكل مرحلة من مراحل المشروع؛ من الفكرة والتخطيط إلى اختيار الخامات والتنفيذ النهائي، لنقدم نتيجة تعكس ذوقك وتناسب أسلوب حياتك.", designsTitle: "ذوقك يبدأ من", designsAccent: "الرؤية.", designsIntro: "ثلاث رؤى عصرية تلهم شكل بيتك القادم، وتوضح كيف تصنع التفاصيل فرقًا.", loungeTitle: "ريسبشن مودرن دافئ", loungeText: "درجات البيج والخشب الطبيعي مع إضاءة مخفية وخطوط هادئة تمنح المكان إحساسًا راقيًا.", bedroomTitle: "غرفة نوم بطابع فندقي", bedroomText: "ألواح خشبية ممتدة، أقمشة ناعمة، وإضاءة محيطية لراحة بصرية وأناقة بسيطة.", kitchenTitle: "مطبخ مفتوح أنيق", kitchenText: "جزيرة رخامية وخزائن بخطوط مستقيمة وتوزيع عملي يجمع الجمال بالاستخدام اليومي.", showHero: true, showIntro: true, showDesigns: true, ...(settings?.page_content && typeof settings.page_content === "object" ? settings.page_content as Record<string, string | boolean> : {}) };
  const publicImage = (path: string | boolean | undefined) => typeof path === "string" && path && supabase ? supabase.storage.from("project-media").getPublicUrl(path).data.publicUrl : null;

  return <main>
    <header className="topbar container">
      <Link className="brand" href="/" aria-label="Golden Home"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link>
      <nav className="nav-links" aria-label="التنقل"><a href="#about">من نحن</a><a href="#designs">أفكار وتصميمات</a><a href="#services">ماذا نقدم</a><a href="#services">سابقة الأعمال</a></nav>
      <Link className="nav-cta" href={company.whatsapp_url} target="_blank">اطلب استشارتك <span className="cta-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></Link>
    </header>
    {content.showHero !== false && <section className="hero"><div className="hero-grid container">
      <div className="hero-copy"><div className="eyebrow"><span/> {content.heroEyebrow}</div><h1>{content.heroTitle}<br/><em>{content.heroAccent}</em></h1><p>{company.about}</p>
        <div className="hero-actions"><Link className="button" href={company.whatsapp_url} target="_blank">ابدأ مشروعك معنا <span className="cta-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></Link><a className="text-link" href="#designs">شاهد أفكار التصميم <span>↓</span></a></div>
        <div className="hero-note"><span className="note-line"/> {content.heroNote}</div></div>
      <div className="hero-art" aria-label="تصميم معماري عصري"><div className="art-frame">{publicImage(content.heroImage) ? <img className="hero-custom-image" src={publicImage(content.heroImage)!} alt="الصورة الرئيسية من Golden Home"/> : <div className="hero-image-placeholder" aria-hidden="true"/>}</div><div className="art-caption"><span>GOLDEN HOME</span><small>CRAFTED WITH CARE</small></div></div>
    </div><div className="hero-bottom container"><span>القاهرة والجيزة</span><span>تصميم وتنفيذ وتشطيب</span><span>جودة تبدأ من التفاصيل</span></div></section>}
    {content.showIntro !== false && <section className="intro container" id="about"><div className="section-kicker">01 / من نحن</div><div><h2>{content.introTitle}<br/><em>{content.introAccent}</em></h2></div><p>{content.introText}</p></section>}
    {content.showDesigns !== false && <section className="design-inspiration" id="designs">
      <div className="container">
        <div className="section-head"><div><div className="section-kicker">02 / أفكار وتصميمات</div><h2>{content.designsTitle} <em>{content.designsAccent}</em></h2></div><p>{content.designsIntro}</p></div>
        <div className="design-grid">
          <article className="design-card"><div className="design-visual design-lounge" role="img" aria-label="تصميم ريسبشن">{publicImage(content.loungeImage) && <img className="design-photo" src={publicImage(content.loungeImage)!} alt="تصميم ريسبشن"/>}<div className="lounge-window"/><div className="lounge-wall"/><div className="lounge-art"/><div className="lounge-sofa"><i/><i/><i/></div><div className="lounge-table"/><div className="lounge-rug"/></div><div className="design-info"><span>CONCEPT / 01</span><h3>{content.loungeTitle}</h3><p>{content.loungeText}</p></div></article>
          <article className="design-card"><div className="design-visual design-bedroom" role="img" aria-label="تصميم غرفة نوم">{publicImage(content.bedroomImage) && <img className="design-photo" src={publicImage(content.bedroomImage)!} alt="تصميم غرفة نوم"/>}<div className="bedroom-ceiling"/><div className="bedroom-wall"><i/><i/><i/></div><div className="bedroom-headboard"/><div className="bedroom-bed"><i/><b/></div><div className="bedroom-side side-left"/><div className="bedroom-side side-right"/><div className="bedroom-rug"/></div><div className="design-info"><span>CONCEPT / 02</span><h3>{content.bedroomTitle}</h3><p>{content.bedroomText}</p></div></article>
          <article className="design-card"><div className="design-visual design-kitchen" role="img" aria-label="تصميم مطبخ">{publicImage(content.kitchenImage) && <img className="design-photo" src={publicImage(content.kitchenImage)!} alt="تصميم مطبخ"/>}<div className="kitchen-cabinets"/><div className="kitchen-window"/><div className="kitchen-counter"/><div className="kitchen-island"/><div className="kitchen-stool stool-one"/><div className="kitchen-stool stool-two"/><div className="kitchen-pendant pendant-one"/><div className="kitchen-pendant pendant-two"/></div><div className="design-info"><span>CONCEPT / 03</span><h3>{content.kitchenTitle}</h3><p>{content.kitchenText}</p></div></article>
        </div>
      </div>
    </section>}
    <section className="services-section" id="services"><div className="container"><div className="section-head"><div><div className="section-kicker">03 / ماذا نقدم</div><h2>حلول متكاملة <em>لمساحتك</em></h2></div><p>خدمات مدروسة، وتنفيذ يهتم بما تراه<br/>وبكل تفصيلة قد لا تراها.</p></div>
      <div className="service-grid">{services.map((service) => <article className="service-card" key={service.number}><div className="service-top"><span>{service.number}</span></div><div className="service-symbol">{service.number === "01" ? "⌂" : service.number === "02" ? "▥" : "✳"}</div><h3>{service.title}</h3><p>{service.description}</p><small>{service.detail}</small><Link className="service-enter" href={`/portfolio/${["interior", "exterior", "landscape"][Number(service.number) - 1]}`} aria-label={`استكشف مشروعات ${service.title}`}><span className="service-enter-label">استكشف المشروعات</span><span className="service-enter-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M6 18 18 6M8 6h10v10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg></span></Link></article>)}</div>
    </div></section>
    <section className="why-section"><div className="container"><div className="section-head"><div><div className="section-kicker">04 / لماذا GOLDEN HOME</div><h2>قرار أوضح، وتنفيذ<br/><em>يهتم بالتفاصيل.</em></h2></div><p>نبدأ بفهم احتياجك، ونساعدك على تحديد الخطوات المناسبة لمشروعك قبل التنفيذ.</p></div><div className="why-grid"><article><span>01</span><h3>فهم احتياجك</h3><p>نناقش طبيعة المساحة واحتياجاتك والنتيجة التي تطمح إليها.</p></article><article><span>02</span><h3>وضوح في التفاصيل</h3><p>نوضح نطاق الأعمال والخامات والتفاصيل الأساسية قبل بدء التنفيذ.</p></article><article><span>03</span><h3>اهتمام بالتنفيذ</h3><p>نهتم بجودة التفاصيل وتناسق الأعمال في كل مرحلة من المشروع.</p></article></div></div></section>
    <section className="lead-section" id="contact"><div className="container lead-layout"><div><div className="section-kicker">05 / اطلب تواصلنا</div><h2>احكيلنا عن<br/><em>مشروعك القادم.</em></h2><p>املأ البيانات الأساسية، وسنجهز رسالة واتساب بتفاصيل طلبك لتبدأ التواصل معنا مباشرة.</p><div className="lead-contact-note">القاهرة والجيزة · تشطيبات داخلية · واجهات · لاندسكيب</div></div><LeadWhatsAppForm whatsappUrl={company.whatsapp_url}/></div></section>
    <section className="contact-band"><div className="container contact-inner"><div className="section-kicker">04 / لنبدأ معًا</div><h2>مشروعك القادم يبدأ<br/><em>بخطوة واحدة.</em></h2><p>تواصل معنا لمناقشة فكرتك والحصول على استشارة أولية.</p><Link className="button button-light" href={company.whatsapp_url} target="_blank">تواصل عبر واتساب <span className="cta-arrow" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 12h14M13 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg></span></Link></div></section>
    <footer className="footer container"><Link className="brand footer-brand" href="/"><span className="brand-mark">G</span><span>GOLDEN <b>HOME</b><small>FINISHING & DESIGN</small></span></Link><span>{company.service_areas}</span><span><Link href={`tel:${company.phone}`}>{company.phone}</Link></span><Link className="admin-link" href="/admin">إدارة الموقع</Link><small>© {new Date().getFullYear()} GOLDEN HOME. ALL RIGHTS RESERVED.</small></footer>
  </main>;
}
