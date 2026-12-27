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
  if (!title) throw new Error("اسم المشروع مطلوب.");
  if (videoUrl && !/^https:\/\//i.test(videoUrl)) throw new Error("رابط الفيديو يجب أن يبدأ بـ https://");

  const { error } = await supabase.from("projects").insert({
    owner_id: user.id, title, description, video_url: videoUrl || null, published: true
  });
  if (error) throw new Error("تعذر حفظ المشروع. تحقق من صلاحيات الحساب.");
  revalidatePath("/");
  revalidatePath("/admin");
}

export async function deleteProject(formData: FormData) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const id = String(formData.get("id") ?? "");
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) throw new Error("تعذر حذف المشروع أو لا تملك الصلاحية.");
  revalidatePath("/");
  revalidatePath("/admin");
}