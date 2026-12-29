"use client";

import { useCallback, useEffect, useState } from "react";

type GalleryImage = {
  id: string;
  url: string;
  title: string;
  alt: string;
};

export function ProjectImageGallery({ images }: { images: GalleryImage[] }) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const close = useCallback(() => setActiveIndex(null), []);
  const showPrevious = useCallback(() => {
    setActiveIndex((current) =>
      current === null ? null : (current - 1 + images.length) % images.length
    );
  }, [images.length]);
  const showNext = useCallback(() => {
    setActiveIndex((current) =>
      current === null ? null : (current + 1) % images.length
    );
  }, [images.length]);

  useEffect(() => {
    if (activeIndex === null) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
      if (event.key === "ArrowLeft") showNext();
      if (event.key === "ArrowRight") showPrevious();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, close, showNext, showPrevious]);

  if (!images.length) return null;

  const activeImage = activeIndex === null ? null : images[activeIndex];

  return (
    <>
      <div className="project-detail-image-grid">
        {images.map((image, index) => (
          <figure className="project-detail-image-card" key={image.id}>
            <button
              className="project-detail-image-button"
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`عرض الصورة بالحجم الكامل: ${image.alt || image.title}`}
            >
              <img
                src={image.url}
                alt={image.alt}
                loading={index < 4 ? "eager" : "lazy"}
                decoding="async"
              />
              <span className="project-detail-image-zoom" aria-hidden="true">تكبير الصورة</span>
            </button>
            <figcaption>{image.title}</figcaption>
          </figure>
        ))}
      </div>

      {activeImage && activeIndex !== null && (
        <div
          className="project-image-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="عرض صور المشروع"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
        >
          <button className="project-image-viewer-close" type="button" onClick={close} aria-label="إغلاق">×</button>
          {images.length > 1 && (
            <>
              <button className="project-image-viewer-arrow project-image-viewer-prev" type="button" onClick={showPrevious} aria-label="الصورة السابقة">‹</button>
              <button className="project-image-viewer-arrow project-image-viewer-next" type="button" onClick={showNext} aria-label="الصورة التالية">›</button>
            </>
          )}
          <div className="project-image-viewer-content">
            <img src={activeImage.url} alt={activeImage.alt} />
            <div className="project-image-viewer-caption">
              <span>{activeImage.title}</span>
              <small>{activeIndex + 1} / {images.length}</small>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
