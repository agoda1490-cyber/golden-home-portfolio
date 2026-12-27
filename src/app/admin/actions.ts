"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function saveProject(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");

  const title = String(formData.get("title") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();
  const videoUrl = String(formData.get("video_url") ?? "").trim();
  const image = formData.get("image");
  if (!title) throw new Error("اسم المشروع مطلوب.");
  if (videoUrl && !/^https:\/\//i.test(videoUrl)) throw new Error("رابط الفيديو يجب أن يبدأ بـ https://");
  if (image instanceof File && image.size > 5 * 1024 * 1024) throw new Error("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");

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
    owner_id: user.id, title, description, image_path: imagePath, video_url: videoUrl || null, published: true
  });
  if (error) {
    if (imagePath) await supabase.storage.from("project-media").remove([imagePath]);
    throw new Error("تعذر حفظ المشروع. تحقق من صلاحيات الحساب.");
  }
  revalidatePath("/");
  revalidatePath("/admin");
}

export async function deleteProject(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const id = String(formData.get("id") ?? "");
  const { data: project } = await supabase.from("projects").select("image_path").eq("id", id).maybeSingle();
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw new Error("تعذر حذف المشروع أو لا تملك الصلاحية.");
  if (project?.image_path) await supabase.storage.from("project-media").remove([project.image_path]);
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
