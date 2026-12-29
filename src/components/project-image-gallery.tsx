"use client";

import { useCallback, useEffect, useState } from "react";

type GalleryImage = {
  id: string;
  url: string;
  title: string;
  alt: string;
};

const controlStyle: React.CSSProperties = {
  position: "absolute",
  zIndex: 2,
  display: "grid",
  placeItems: "center",
  border: "1px solid #ffffff55",
  borderRadius: 8,
  background: "#18232ddd",
  color: "#fff",
  cursor: "pointer",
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
          <figure key={image.id} style={{ margin: 0, minWidth: 0, padding: 7, background: "#fff", border: "1px solid #e2ddd4" }}>
            <button
              type="button"
              onClick={() => setActiveIndex(index)}
              aria-label={`عرض الصورة بالحجم الكامل: ${image.alt || image.title}`}
              style={{ display: "block", position: "relative", width: "100%", padding: 0, border: 0, background: "#e8e3da", cursor: "zoom-in" }}
            >
              <img
                src={image.url}
                alt={image.alt}
                loading={index < 4 ? "eager" : "lazy"}
                decoding="async"
                style={{ display: "block", width: "100%", height: "auto", maxHeight: 480, objectFit: "contain" }}
              />
              <span style={{ display: "block", padding: "8px 4px", color: "#a18757", fontSize: 11, textAlign: "center" }}>اضغط لعرض الصورة كاملة</span>
            </button>
            <figcaption style={{ padding: "9px 7px 5px", color: "#727b81", fontSize: 11 }}>{image.title}</figcaption>
          </figure>
        ))}
      </div>

      {activeImage && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="عرض صور المشروع"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close();
          }}
          style={{ position: "fixed", inset: 0, zIndex: 2000, display: "flex", alignItems: "center", justifyContent: "center", padding: "64px 72px 78px", background: "rgba(5, 10, 16, .96)", backdropFilter: "blur(8px)" }}
        >
          <button type="button" onClick={close} aria-label="إغلاق" style={{ ...controlStyle, top: 16, right: 16, width: 46, height: 46, borderRadius: "50%", fontSize: 28 }}>×</button>
          {images.length > 1 && (
            <>
              <button type="button" onClick={showPrevious} aria-label="الصورة السابقة" style={{ ...controlStyle, right: 14, top: "50%", width: 46, height: 54, fontSize: 34 }}>›</button>
              <button type="button" onClick={showNext} aria-label="الصورة التالية" style={{ ...controlStyle, left: 14, top: "50%", width: 46, height: 54, fontSize: 34 }}>‹</button>
            </>
          )}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", height: "100%", gap: 14 }}>
            <img src={activeImage.url} alt={activeImage.alt} style={{ display: "block", maxWidth: "100%", maxHeight: "100%", width: "auto", height: "auto", objectFit: "contain" }} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, color: "#f1eee8", fontSize: 12, textAlign: "center" }}>
              <span>{activeImage.title}</span>
              <small style={{ color: "#d7bd82" }}>{activeIndex + 1} / {images.length}</small>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
