"use client";

import { useEffect, useRef, useState } from "react";

type FrameProps = {
  videoSrc: string;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
};

function useVideoFrame(videoSrc: string) {
  const [frame, setFrame] = useState<string | null>(null);

  useEffect(() => {
    if (!videoSrc) return;
    let cancelled = false;
    const source = document.createElement("video");
    source.crossOrigin = "anonymous";
    source.muted = true;
    source.playsInline = true;
    source.preload = "auto";
    source.src = videoSrc;

    const capture = () => {
      if (cancelled || !source.videoWidth || !source.videoHeight) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = source.videoWidth;
        canvas.height = source.videoHeight;
        const context = canvas.getContext("2d");
        if (!context) return;
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        const image = canvas.toDataURL("image/jpeg", 0.88);
        if (!cancelled) setFrame(image);
      } catch {
        // Keep the saved poster as a fallback if the browser blocks canvas access.
      }
    };

    const seekToFrame = () => {
      if (cancelled || !Number.isFinite(source.duration)) return;
      const target = Math.min(1.5, Math.max(0.15, source.duration * 0.12));
      try {
        source.currentTime = target;
      } catch {
        capture();
      }
    };

    source.addEventListener("loadedmetadata", seekToFrame);
    source.addEventListener("seeked", capture);
    source.addEventListener("loadeddata", capture);
    source.load();

    return () => {
      cancelled = true;
      source.removeEventListener("loadedmetadata", seekToFrame);
      source.removeEventListener("seeked", capture);
      source.removeEventListener("loadeddata", capture);
      source.pause();
      source.removeAttribute("src");
      source.load();
    };
  }, [videoSrc]);

  return frame;
}

export function VideoFrameImage({ videoSrc, fallbackSrc, alt, className }: FrameProps) {
  const frame = useVideoFrame(videoSrc);
  const src = frame || fallbackSrc;
  if (!src) return null;
  return <img src={src} alt={alt} className={className} />;
}

type VideoProps = {
  src: string;
  poster?: string;
  title: string;
};

export function VideoWithFramePoster({ src, poster, title }: VideoProps) {
  const frame = useVideoFrame(src);
  const videoRef = useRef<HTMLVideoElement>(null);
  return (
    <video
      ref={videoRef}
      src={src}
      poster={frame || poster}
      controls
      playsInline
      preload="metadata"
      aria-label={title}
    />
  );
}
