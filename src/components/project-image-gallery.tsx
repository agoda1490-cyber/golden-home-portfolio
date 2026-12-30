"use client";

import { useEffect, useState } from "react";

type GalleryImage = { id: string; url: string; title: string; alt: string };

export function ProjectImageGallery({ images }: { images: GalleryImage[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const active = activeIndex === null ? null : images[activeIndex];

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowRight") setActiveIndex((i) => i === null ? 0 : (i + 1) % images.length);
      if (event.key === "ArrowLeft") setActiveIndex((i) => i === null ? 0 : (i - 1 + images.length) % images.length);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [activeIndex, images.length]);

  if (!images.length) return <p className="project-detail-empty">لم تتم إضافة صور لهذا المشروع بعد.</p>;

  return <>
    <div className="project-detail-image-grid">
      {images.map((item, index) => (
        <button className="project-gallery-image-button" type="button" key={item.id}
          onClick={() => setActiveIndex(index)} aria-label={`عرض الصورة ${index + 1} بحجم أكبر`}>
          <img src={item.url} alt={item.alt} loading={index < 4 ? "eager" : "lazy"} />
          <span className="project-gallery-zoom" aria-hidden="true">⌕</span>
          <span className="sr-only">فتح الصورة بالحجم الكامل</span>
        </button>
      ))}
    </div>
    {active && activeIndex !== null && (
      <div className="project-lightbox" role="dialog" aria-modal="true" aria-label="عارض صور المشروع" onClick={() => setActiveIndex(null)}>
        <button className="project-lightbox-close" type="button" onClick={() => setActiveIndex(null)} aria-label="إغلاق">×</button>
        {images.length > 1 && <>
          <button className="project-lightbox-nav project-lightbox-prev" type="button" aria-label="الصورة السابقة"
            onClick={(event) => { event.stopPropagation(); setActiveIndex((activeIndex - 1 + images.length) % images.length); }}>‹</button>
          <button className="project-lightbox-nav project-lightbox-next" type="button" aria-label="الصورة التالية"
            onClick={(event) => { event.stopPropagation(); setActiveIndex((activeIndex + 1) % images.length); }}>›</button>
        </>}
        <figure className="project-lightbox-content" onClick={(event) => event.stopPropagation()}>
          <img src={active.url} alt={active.alt} />
          <figcaption>{active.title} · {activeIndex + 1} / {images.length}</figcaption>
        </figure>
      </div>
    )}
  </>;
}


export function ProjectCoverImage({ url, alt, title }: { url: string; alt: string; title: string }) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  return <>
    <button className="project-cover-open-button" type="button"
      onClick={() => setIsOpen(true)} aria-label="فتح الصورة الرئيسية بالحجم الكامل">
      <img src={url} alt={alt} loading="eager" decoding="async" />
      <span className="project-cover-open-hint">اضغط لعرض الصورة بالحجم الكامل</span>
    </button>
    {isOpen && <div className="project-lightbox" role="dialog" aria-modal="true"
      aria-label="الصورة الرئيسية للمشروع" onClick={() => setIsOpen(false)}>
      <button className="project-lightbox-close" type="button" onClick={() => setIsOpen(false)} aria-label="إغلاق">×</button>
      <figure className="project-lightbox-content" onClick={(event) => event.stopPropagation()}>
        <img src={url} alt={alt} />
        <figcaption>{title} · الصورة الرئيسية</figcaption>
      </figure>
    </div>}
  </>;
}
