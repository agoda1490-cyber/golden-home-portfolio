"use client";

type FrameProps = { videoSrc: string; fallbackSrc?: string | null; alt: string; className?: string };
type VideoProps = { src: string; poster?: string; title: string };

// Posters are pre-generated during upload. Never fetch/decode a video just to paint its cover.
const DEFAULT_POSTER = "/project-film-poster.svg";

export function VideoFrameImage({ fallbackSrc, alt, className }: FrameProps) {
  return <img src={fallbackSrc || DEFAULT_POSTER} alt={alt} className={className} loading="eager" decoding="async" />;
}

export function VideoWithFramePoster({ src, poster, title }: VideoProps) {
  return <video src={src} poster={poster || DEFAULT_POSTER} controls playsInline preload="none" aria-label={title} />;
}
