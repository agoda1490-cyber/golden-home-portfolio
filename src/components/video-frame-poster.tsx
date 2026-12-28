"use client";

type FrameProps = { videoSrc: string; fallbackSrc?: string | null; alt: string; className?: string };
type VideoProps = { src: string; poster?: string | null; title: string };

// A video cover is always a persisted frame extracted from that exact video.
export function VideoFrameImage({ fallbackSrc, alt, className }: FrameProps) {
  if (!fallbackSrc) return null;
  return <img src={fallbackSrc} alt={alt} className={className} loading="eager" decoding="async" fetchPriority="high" />;
}

export function VideoWithFramePoster({ src, poster, title }: VideoProps) {
  return <video src={src} poster={poster || undefined} controls playsInline preload="none" aria-label={title} />;
}
