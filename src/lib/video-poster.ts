export async function extractVideoPoster(source: File | string): Promise<Blob> {
  const objectUrl = source instanceof File ? URL.createObjectURL(source) : null;
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.crossOrigin = objectUrl ? null : "anonymous";
  const src: string = source instanceof File ? objectUrl! : source;

  const waitFor = (eventName: "loadeddata" | "seeked") =>
    new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        cleanup();
        reject(new Error("انتهت مهلة تجهيز إطار الفيديو."));
      }, 30000);
      const cleanup = () => {
        window.clearTimeout(timeout);
        video.removeEventListener(eventName, onReady);
        video.removeEventListener("error", onError);
      };
      const onReady = () => { cleanup(); resolve(); };
      const onError = () => { cleanup(); reject(new Error("تعذر قراءة الفيديو. تأكد أن الملف MP4 بترميز H.264 وأن رابط التخزين متاح.")); };
      video.addEventListener(eventName, onReady, { once: true });
      video.addEventListener("error", onError, { once: true });
    });

  try {
    const loaded = waitFor("loadeddata");
    video.src = src;
    video.load();
    await loaded;
    if (!video.videoWidth || !video.videoHeight) throw new Error("الفيديو لا يحتوي على إطار قابل للمعاينة.");

    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const target = duration > 1 ? Math.min(2, Math.max(0.5, duration * 0.08)) : 0;
    if (target > 0) {
      const seeked = waitFor("seeked");
      video.currentTime = target;
      await seeked;
    }

    const scale = Math.min(1, 1600 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("تعذر تجهيز صورة الغلاف.");
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("تعذر حفظ صورة الغلاف.")), "image/jpeg", 0.9)
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "SecurityError") {
      throw new Error("المتصفح منع استخراج صورة المعاينة من الفيديو بسبب إعدادات الوصول.");
    }
    throw error;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    if (objectUrl) URL.revokeObjectURL(objectUrl);
  }
}
