"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type MediaImage = { src: string; alt: string };
type Props = { title: string; images: MediaImage[]; videoUrl: string | null; poster: string | null };

export function ProjectMedia({ title, images, videoUrl, poster }: Props) {
  const [activeImage, setActiveImage] = useState<number | null>(null);
  const [videoLoaded, setVideoLoaded] = useState(false);
  const [posterFailure, setPosterFailure] = useState<{ src: string | null; failed: boolean }>({ src: null, failed: false });
  const posterFailed = posterFailure.src === poster && posterFailure.failed;

  useEffect(() => {
    if (activeImage === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveImage(null);
      if (event.key === "ArrowRight") setActiveImage((current) => current === null ? null : (current + 1) % images.length);
      if (event.key === "ArrowLeft") setActiveImage((current) => current === null ? null : (current - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeImage, images.length]);

  return <>
    <div className="project-media-frame">
      {images.length ? <div className="project-gallery">
        {images.map((image, index) => <button className="project-image-trigger" type="button" key={image.src} onClick={() => setActiveImage(index)} aria-label={`عرض الصورة: ${image.alt}`}>
          <Image className="project-image" src={image.src} alt={image.alt} fill sizes="(max-width: 700px) 100vw, 50vw" />
        </button>)}
      </div> : <div className="project-placeholder"><span>G</span><small>GOLDEN HOME</small></div>}
      {videoUrl ? <div className="project-video-shell">
        {videoLoaded ? <video className="project-video" src={videoUrl} poster={poster ?? undefined} controls playsInline preload="metadata" autoPlay aria-label={`فيديو ${title}`} onError={(event) => { const video = event.currentTarget; console.error("Project video failed to load", video.error?.code, video.error?.message); }} /> :
          <button className="video-load-button" type="button" onClick={() => setVideoLoaded(true)} aria-label={`تشغيل فيديو ${title}`}>
            {poster && !posterFailed ? <img className="video-poster-image" src={poster} alt={`غلاف فيديو ${title}`} loading="eager" fetchPriority="high" decoding="async" onError={() => setPosterFailure({ src: poster, failed: true })} /> : <span className="video-poster-fallback" aria-hidden="true">GOLDEN HOME</span>}
            <span className="video-play-icon" aria-hidden="true">▶</span>
            <span className="video-load-label">مشاهدة الفيديو</span>
          </button>}
      </div> : null}
    </div>
    {activeImage !== null && images[activeImage] ? <div className="media-lightbox" role="dialog" aria-modal="true" aria-label={`معرض صور ${title}`} onClick={() => setActiveImage(null)}>
      <button className="lightbox-close" type="button" onClick={() => setActiveImage(null)} aria-label="إغلاق">×</button>
      {images.length > 1 ? <button className="lightbox-arrow lightbox-prev" type="button" aria-label="الصورة السابقة" onClick={(event) => { event.stopPropagation(); setActiveImage((activeImage - 1 + images.length) % images.length); }}>‹</button> : null}
      <div className="lightbox-image-wrap" onClick={(event) => event.stopPropagation()}>
        <Image src={images[activeImage].src} alt={images[activeImage].alt} fill sizes="100vw" priority />
      </div>
      {images.length > 1 ? <button className="lightbox-arrow lightbox-next" type="button" aria-label="الصورة التالية" onClick={(event) => { event.stopPropagation(); setActiveImage((activeImage + 1) % images.length); }}>›</button> : null}
      <p className="lightbox-caption">{images[activeImage].alt} · {activeImage + 1} / {images.length}</p>
    </div> : null}
  </>;
}
