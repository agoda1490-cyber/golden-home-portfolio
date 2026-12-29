const CANDIDATE_FRAME_TIMES = [0.35, 0.75, 1.1, 1.6, 2.2, 3.2, 4.5];

function waitForMediaEvent(video: HTMLVideoElement, event: "loadeddata" | "seeked"): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = window.setTimeout(() => { cleanup(); reject(new Error("انتهت مهلة قراءة الفيديو.")); }, 15000);
    const cleanup = () => { window.clearTimeout(timeout); video.removeEventListener(event, ready); video.removeEventListener("error", failed); };
    const ready = () => { cleanup(); resolve(); };
    const failed = () => { cleanup(); reject(new Error("تعذر فك ترميز الفيديو أو قراءة الإطار.")); };
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", failed, { once: true });
  });
}

function scoreFrame(context: CanvasRenderingContext2D, width: number, height: number): number {
  const sample = document.createElement("canvas");
  sample.width = 48;
  sample.height = Math.max(1, Math.round(48 * height / width));
  const sampleContext = sample.getContext("2d", { willReadFrequently: true });
  if (!sampleContext) return -1;
  sampleContext.drawImage(context.canvas, 0, 0, sample.width, sample.height);
  const pixels = sampleContext.getImageData(0, 0, sample.width, sample.height).data;
  let sum = 0, variance = 0, count = 0;
  const values: number[] = [];
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 230) continue;
    const value = (pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722) / 255;
    values.push(value); sum += value; count++;
  }
  if (!count) return -1;
  const mean = sum / count;
  for (const value of values) variance += (value - mean) ** 2;
  if (mean < 0.055) return -1;
  return mean * 0.65 + Math.sqrt(variance / count) * 1.8;
}

async function extractVideoPosterOnce(source: File | string): Promise<Blob> {
  const objectUrl = source instanceof File ? URL.createObjectURL(source) : null;
  const video = document.createElement("video");
  video.muted = true; video.playsInline = true; video.preload = "auto";
  if (!objectUrl) video.crossOrigin = "anonymous";
  try {
    const loaded = waitForMediaEvent(video, "loadeddata");
    const src: string = source instanceof File ? objectUrl! : source;
    video.src = src; video.load(); await loaded;
    if (!video.videoWidth || !video.videoHeight) throw new Error("الفيديو لا يحتوي على إطار قابل للمعاينة.");
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const candidates = [...new Set(CANDIDATE_FRAME_TIMES.filter(time => time < duration - 0.08))];
    if (duration > 0.4) candidates.push(Math.min(duration * 0.12, Math.max(0.2, duration - 0.1)));
    if (!candidates.length) candidates.push(0);
    const scale = Math.min(1, 1280 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("تعذر تجهيز صورة الغلاف.");
    let bestScore = -1, bestFrame: ImageData | null = null;
    for (const time of candidates) {
      if (Math.abs(video.currentTime - time) > 0.01) {
        const seeked = waitForMediaEvent(video, "seeked"); video.currentTime = time; await seeked;
      }
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const score = scoreFrame(context, canvas.width, canvas.height);
      if (score > bestScore) { bestScore = score; bestFrame = context.getImageData(0, 0, canvas.width, canvas.height); }
      if (score >= 0.45) break;
    }
    if (!bestFrame || bestScore < 0) throw new Error("لم نعثر على إطار واضح غير أسود داخل الفيديو. جرّب فيديو آخر.");
    context.putImageData(bestFrame, 0, 0);
    // Some Safari versions can decode WebP but cannot encode it from canvas.
    // Prefer WebP, then fall back to a correctly labelled JPEG instead of failing.
    const webp = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.82));
    if (webp?.type === "image/webp") return webp;
    const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (jpeg?.type === "image/jpeg") return jpeg;
    throw new Error("تعذر ترميز صورة الغلاف في هذا المتصفح. جرّب تحديث المتصفح أو استخدام Chrome.");

  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") throw new Error("المتصفح منع قراءة الفيديو بسبب إعدادات الوصول إلى الملف.");
    throw error;
  } finally {
    video.pause(); video.removeAttribute("src"); video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}

export async function extractVideoPoster(source: File | string): Promise<Blob> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try { return await extractVideoPosterOnce(source); }
    catch (error) {
      lastError = error;
      if (attempt < 3) await new Promise(resolve => window.setTimeout(resolve, attempt * 450));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("تعذر إنشاء صورة الغلاف بعد عدة محاولات.");
}
