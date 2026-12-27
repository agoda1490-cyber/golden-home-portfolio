"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function saveProject(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) throw new Error("غير مصرح.");

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const videoPath = String(formData.get("video_path") ?? "").trim();
  const image = formData.get("image");
  if (!title) throw new Error("اسم المشروع مطلوب.");
  if (videoPath && !new RegExp(`^${user.id}/[a-f0-9-]{36}\\.(mp4|webm|mov)$`, "i").test(videoPath)) {
    throw new Error("مسار ملف الفيديو غير صالح.");
  }
  if (image instanceof File && image.size > 5 * 1024 * 1024) throw new Error("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");

  if (videoPath) {
    const fileName = videoPath.split("/").at(-1) ?? "";
    const validVideoPath =
      videoPath.startsWith(`${user.id}/`) &&
      /^[a-f0-9-]{36}\.(mp4|webm|mov)$/i.test(fileName);
    if (!validVideoPath) throw new Error("مسار ملف الفيديو غير صالح.");
  }

  let imagePath: string | null = null;
  if (image instanceof File && image.size > 0) {
    const allowed = new Map([["image/jpeg", "jpg"], ["image/png", "png"], ["image/webp", "webp"]]);
    const extension = allowed.get(image.type);
    if (!extension) throw new Error("الصيغ المدعومة: JPG وPNG وWebP فقط.");
    imagePath = `${user.id}/${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("project-media").upload(imagePath, image, {
      contentType: image.type, upsert: false
    });
    if (uploadError) throw new Error("تعذر رفع الصورة. تحقق من صلاحيات التخزين.");
  }

  const { error } = await supabase.from("projects").insert({
    owner_id: user.id, title, description, image_path: imagePath, video_path: videoPath || null, video_url: null, published: true
  });
  if (error) {
    const paths = [imagePath, videoPath].filter((path): path is string => Boolean(path));
    if (paths.length) await supabase.storage.from("project-media").remove(paths);
    throw new Error("تعذر حفظ المشروع. تحقق من صلاحيات الحساب.");
  }
  revalidatePath("/");
  revalidatePath("/admin");
}

export async function deleteProject(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) throw new Error("غير مصرح.");
  const id = String(formData.get("id") ?? "");
  const { data: project } = await supabase.from("projects").select("image_path,gallery_paths,video_path,thumbnail_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw new Error("تعذر حذف المشروع أو لا تملك الصلاحية.");
  const paths = [project?.image_path, ...(project?.gallery_paths ?? []), project?.video_path, project?.thumbnail_path].filter((path): path is string => Boolean(path));
  if (paths.length) await supabase.storage.from("project-media").remove(paths);
  revalidatePath("/");
  revalidatePath("/admin");
}

export async function saveSettings(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) throw new Error("غير مصرح.");
  const companyName = String(formData.get("company_name") ?? "").trim().slice(0, 120);
  const about = String(formData.get("about") ?? "").trim().slice(0, 3000);
  const serviceAreas = String(formData.get("service_areas") ?? "").trim().slice(0, 200);
  const phone = String(formData.get("phone") ?? "").trim().slice(0, 30);
  const whatsappUrl = String(formData.get("whatsapp_url") ?? "").trim();
  if (!/^https:\/\//i.test(whatsappUrl)) throw new Error("رابط واتساب يجب أن يبدأ بـ https://");
  const { error } = await supabase.from("site_settings").update({
    company_name: companyName, about, service_areas: serviceAreas, phone, whatsapp_url: whatsappUrl
  }).eq("id", 1);
  if (error) throw new Error("تعذر حفظ بيانات الشركة.");
  revalidatePath("/");
  revalidatePath("/admin");
}
