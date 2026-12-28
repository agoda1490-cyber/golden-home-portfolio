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
    let candidateIndex = 0;
    const source = document.createElement("video");
    source.crossOrigin = "anonymous";
    source.muted = true;
    source.playsInline = true;
    source.preload = "auto";
    source.src = videoSrc;

    const seekCandidates = () => {
      const duration = source.duration;
      if (!Number.isFinite(duration) || duration <= 0) return;
      const candidates = [0.12, 0.25, 0.4, 0.6].map((ratio) =>
        Math.min(Math.max(0.35, duration * ratio), Math.max(0.1, duration - 0.1))
      );
      const seekNext = () => {
        if (cancelled || candidateIndex >= candidates.length) return;
        const target = candidates[candidateIndex++];
        try {
          source.currentTime = target;
        } catch {
          seekNext();
        }
      };
      source.addEventListener("seeked", () => {
        if (cancelled || !source.videoWidth || !source.videoHeight) {
          seekNext();
          return;
        }
        try {
          const canvas = document.createElement("canvas");
          canvas.width = source.videoWidth;
          canvas.height = source.videoHeight;
          const context = canvas.getContext("2d", { willReadFrequently: true });
          if (!context) {
            seekNext();
            return;
          }
          context.drawImage(source, 0, 0, canvas.width, canvas.height);
          const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
          let brightness = 0;
          const sampleCount = Math.min(120, Math.floor(pixels.length / 16));
          for (let i = 0; i < sampleCount; i++) {
            const offset = i * 16;
            brightness += (pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / 3;
          }
          const averageBrightness = brightness / Math.max(1, sampleCount);
          if (averageBrightness < 9) {
            seekNext();
            return;
          }
          const image = canvas.toDataURL("image/jpeg", 0.9);
          if (!cancelled) setFrame(image);
        } catch {
          // If canvas access is blocked, keep the visual fallback instead.
        }
      });
      seekNext();
    };

    source.addEventListener("loadedmetadata", seekCandidates, { once: true });
    source.load();

    return () => {
      cancelled = true;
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
  if (!src) return <div className={`video-frame-placeholder ${className || ""}`} role="img" aria-label={alt}><span>GOLDEN HOME</span><small>PROJECT FILM</small></div>;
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
