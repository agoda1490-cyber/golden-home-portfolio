"use client";
import Image from "next/image";
type FrameProps = { videoSrc: string; fallbackSrc?: string | null; alt: string; className?: string; priority?: boolean };
type VideoProps = { src: string; poster?: string | null; title: string };
export function VideoFrameImage({ fallbackSrc, alt, className, priority = false }: FrameProps) {
  if (!fallbackSrc) return null;
  return <Image src={fallbackSrc} alt={alt} className={className} fill sizes="(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw" priority={priority} loading={priority ? undefined : "lazy"} quality={78} />;
}
export function VideoWithFramePoster({ src, poster, title }: VideoProps) {
  if (!poster) return <div className="video-poster-unavailable" role="status">صورة معاينة الفيديو قيد التجهيز</div>;
  return <video src={src} poster={poster} controls playsInline preload="metadata" aria-label={title} />;
}
