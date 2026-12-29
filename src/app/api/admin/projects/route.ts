import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const UUID_FILE = /^[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm|mov)$/i;

function isOwnedFile(path: unknown, userId: string, extensions: string[]): path is string {
  if (typeof path !== "string" || !path.startsWith(`${userId}/`)) return false;
  const fileName = path.slice(userId.length + 1);
  return !fileName.includes("/") && UUID_FILE.test(fileName) &&
    extensions.some((extension) => fileName.toLowerCase().endsWith(`.${extension}`));
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "انتهت جلسة الدخول. سجّل الدخول مرة أخرى." }, { status: 401 });
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError || !isAdmin) return NextResponse.json({ error: "الحساب غير مصرح له بإضافة مشروعات." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "بيانات الطلب غير صالحة." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "بيانات المشروع غير صالحة." }, { status: 400 });
  const payload = body as Record<string, unknown>;
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const description = typeof payload.description === "string" ? payload.description.trim() : "";
  const category = typeof payload.category === "string" ? payload.category : "interior";
  const imagePath = typeof payload.imagePath === "string" && payload.imagePath ? payload.imagePath : null;
  const galleryPaths = Array.isArray(payload.galleryPaths) && payload.galleryPaths.every((path): path is string => typeof path === "string") ? payload.galleryPaths : null;
  const videoPath = typeof payload.videoPath === "string" && payload.videoPath ? payload.videoPath : null;
  const thumbnailPath = typeof payload.thumbnailPath === "string" && payload.thumbnailPath ? payload.thumbnailPath : null;
  if (!title || title.length > 120 || description.length > 1000 || !["interior","exterior","landscape"].includes(category) || (videoPath !== null && (thumbnailPath === null || !/\.(jpg|png|webp)$/i.test(thumbnailPath)))) return NextResponse.json({ error: "تأكد من اسم المشروع والوصف." }, { status: 400 });
  const validGallery = galleryPaths !== null && galleryPaths.length <= 29 && new Set(galleryPaths).size === galleryPaths.length && galleryPaths.every((path) => isOwnedFile(path,user.id,["jpg","png","webp"]));
  if ((imagePath && !isOwnedFile(imagePath,user.id,["jpg","png","webp"])) || !validGallery || (videoPath && !isOwnedFile(videoPath,user.id,["mp4","webm","mov"])) || (thumbnailPath && !isOwnedFile(thumbnailPath,user.id,["jpg","png","webp"]))) {
    return NextResponse.json({ error: "مسار أحد ملفات المشروع غير صالح." }, { status: 400 });
  }
  const { data: project, error: insertError } = await supabase.from("projects").insert({
    owner_id: user.id, title, category, description, image_path: imagePath, gallery_paths: galleryPaths ?? [], thumbnail_path: thumbnailPath, video_path: videoPath, video_url: null, published: true
  }).select("id").single();
  if (insertError) {
    const paths = [imagePath, ...(galleryPaths ?? []), videoPath, thumbnailPath].filter((path): path is string => Boolean(path));
    if (paths.length) await supabase.storage.from("project-media").remove(paths);
    console.error("Project insert failed:", insertError);
    return NextResponse.json({ error: "تعذر حفظ المشروع في قاعدة البيانات." }, { status: 400 });
  }
  revalidatePath("/"); revalidatePath("/admin");
  return NextResponse.json({ success: true, projectId: project.id }, { status: 201 });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "انتهت جلسة الدخول. سجّل الدخول مرة أخرى." }, { status: 401 });
  const { data: isAdmin, error: adminError } = await supabase.rpc("is_admin");
  if (adminError || !isAdmin) return NextResponse.json({ error: "الحساب غير مصرح له بتعديل المشروعات." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "بيانات الطلب غير صالحة." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "بيانات المشروع غير صالحة." }, { status: 400 });
  const payload = body as Record<string, unknown>;
  const id = typeof payload.id === "string" ? payload.id : "";
  const title = typeof payload.title === "string" ? payload.title.trim() : "";
  const description = typeof payload.description === "string" ? payload.description.trim() : "";
  const category = typeof payload.category === "string" ? payload.category : "interior";
  const published = payload.published;
  const imagePath = payload.imagePath === null || typeof payload.imagePath === "string" ? payload.imagePath : undefined;
  const galleryPaths = Array.isArray(payload.galleryPaths) && payload.galleryPaths.every((path): path is string => typeof path === "string") ? payload.galleryPaths : null;
  const videoPath = payload.videoPath === null || typeof payload.videoPath === "string" ? payload.videoPath : undefined;
  const thumbnailPath = payload.thumbnailPath === null || typeof payload.thumbnailPath === "string" ? payload.thumbnailPath : undefined;
  const validGallery = galleryPaths !== null && galleryPaths.length <= 30 &&
    new Set(galleryPaths).size === galleryPaths.length &&
    galleryPaths.every((path) => isOwnedFile(path,user.id,["jpg","png","webp"]));
  if (!id || !title || title.length > 120 || description.length > 1000 || !["interior","exterior","landscape"].includes(category) || typeof published !== "boolean" || (published && typeof videoPath === "string" && (typeof thumbnailPath !== "string" || !thumbnailPath.toLowerCase().endsWith(".webp")) ) ||
      !validGallery || !(imagePath === null || (typeof imagePath === "string" && isOwnedFile(imagePath,user.id,["jpg","png","webp"]))) || !(videoPath === null || (typeof videoPath === "string" && isOwnedFile(videoPath,user.id,["mp4","webm","mov"]))) ||
      !(thumbnailPath === null || (typeof thumbnailPath === "string" && isOwnedFile(thumbnailPath,user.id,["jpg","png","webp"])))) {
    return NextResponse.json({ error: "تأكد من بيانات المشروع قبل الحفظ." }, { status: 400 });
  }
  const { data: existing, error: lookupError } = await supabase.from("projects")
    .select("id,image_path,gallery_paths,video_path,thumbnail_path").eq("id",id).maybeSingle();
  if (lookupError || !existing) return NextResponse.json({ error: "المشروع المطلوب غير موجود." }, { status: 404 });
  const { error: updateError } = await supabase.from("projects")
    .update({ title, category, description, published, image_path: imagePath as string | null, gallery_paths: galleryPaths ?? [], video_path: videoPath as string | null, thumbnail_path: thumbnailPath as string | null }).eq("id",id);
  if (updateError) {
    console.error("Project update failed:",updateError);
    return NextResponse.json({ error: "تعذر تحديث المشروع في قاعدة البيانات." }, { status: 400 });
  }
  const retained = new Set([...(imagePath ? [imagePath as string] : []), ...(galleryPaths ?? []), ...(videoPath ? [videoPath as string] : []), ...(thumbnailPath ? [thumbnailPath as string] : [])]);
  const obsolete = [...(existing.image_path ? [existing.image_path] : []), ...(existing.gallery_paths ?? []), ...(existing.video_path ? [existing.video_path] : []), ...(existing.thumbnail_path ? [existing.thumbnail_path] : [])]
    .filter((path) => !retained.has(path));
  if (obsolete.length) await supabase.storage.from("project-media").remove(obsolete);
  revalidatePath("/"); revalidatePath("/admin");
  return NextResponse.json({ success: true });
}
