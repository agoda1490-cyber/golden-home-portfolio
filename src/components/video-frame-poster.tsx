"use client";

import { useEffect, useState } from "react";

type FrameProps = {
  videoSrc: string;
  fallbackSrc?: string | null;
  alt: string;
  className?: string;
};

type VideoProps = {
  src: string;
  poster?: string;
  title: string;
};

// Share one extraction between the project cover and its video player.
const frameCache = new Map<string, Promise<string | null>>();

function extractFrame(videoSrc: string): Promise<string | null> {
  const cached = frameCache.get(videoSrc);
  if (cached) return cached;

  const task = new Promise<string | null>((resolve) => {
    const video = document.createElement("video");
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      video.pause();
      video.removeAttribute("src");
      video.load();
      resolve(value);
    };

    video.crossOrigin = "anonymous";
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.addEventListener("error", () => finish(null), { once: true });
    video.addEventListener("loadedmetadata", () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) {
        finish(null);
        return;
      }
      // A single early seek avoids downloading/decoding the whole video.
      const target = Math.min(0.8, Math.max(0.15, video.duration * 0.08));
      try {
        video.currentTime = target;
      } catch {
        finish(null);
      }
    }, { once: true });
    video.addEventListener("seeked", () => {
      try {
        if (!video.videoWidth || !video.videoHeight) {
          finish(null);
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext("2d");
        if (!context) {
          finish(null);
          return;
        }
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
        let brightness = 0;
        const count = Math.min(96, Math.floor(pixels.length / 16));
        for (let i = 0; i < count; i++) {
          const offset = i * 16;
          brightness += (pixels[offset] + pixels[offset + 1] + pixels[offset + 2]) / 3;
        }
        if (brightness / Math.max(1, count) < 9) {
          finish(null);
          return;
        }
        finish(canvas.toDataURL("image/jpeg", 0.86));
      } catch {
        finish(null);
      }
    }, { once: true });

    video.src = videoSrc;
    video.load();
  });

  frameCache.set(videoSrc, task);
  return task;
}

function useVideoFrame(videoSrc: string) {
  const [frame, setFrame] = useState<string | null>(() => null);
  useEffect(() => {
    let active = true;
    extractFrame(videoSrc).then((value) => {
      if (active) setFrame(value);
    });
    return () => {
      active = false;
    };
  }, [videoSrc]);
  return frame;
}

export function VideoFrameImage({ videoSrc, fallbackSrc, alt, className }: FrameProps) {
  const frame = useVideoFrame(videoSrc);
  const src = frame || fallbackSrc;
  if (!src) {
    return (
      <div className={`video-frame-placeholder ${className || ""}`} role="img" aria-label={alt}>
        <span>GOLDEN HOME</span>
        <small>PROJECT FILM</small>
      </div>
    );
  }
  return <img src={src} alt={alt} className={className} />;
}

export function VideoWithFramePoster({ src, poster, title }: VideoProps) {
  const frame = useVideoFrame(src);
  return (
    <video
      src={src}
      poster={frame || poster}
      controls
      playsInline
      preload="metadata"
      aria-label={title}
    />
  );
}
