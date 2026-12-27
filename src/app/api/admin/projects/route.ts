import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const UUID_FILE = /^[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm|mov)$/i;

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
  const imagePath = typeof payload.imagePath === "string" && payload.imagePath ? payload.imagePath : null;
  const videoPath = typeof payload.videoPath === "string" && payload.videoPath ? payload.videoPath : null;
  const thumbnailPath = typeof payload.thumbnailPath === "string" && payload.thumbnailPath ? payload.thumbnailPath : null;
  if (!title || title.length > 120 || description.length > 1000) return NextResponse.json({ error: "تأكد من اسم المشروع والوصف." }, { status: 400 });
  const validOwnedPath = (path: string | null, extensions: string) => path === null || (path.startsWith(`${user.id}/`) && UUID_FILE.test(path.split("/").at(-1) ?? "") && new RegExp(`\\.(${extensions})$`, "i").test(path));
  if (!validOwnedPath(imagePath, "jpg|png|webp") || !validOwnedPath(videoPath, "mp4|webm|mov") || !validOwnedPath(thumbnailPath, "jpg")) return NextResponse.json({ error: "مسار أحد ملفات المشروع غير صالح." }, { status: 400 });
  const { data: project, error: insertError } = await supabase.from("projects").insert({
    owner_id: user.id, title, description, image_path: imagePath, thumbnail_path: thumbnailPath, video_path: videoPath, video_url: null, published: true
  }).select("id").single();
  if (insertError) {
    const paths = [imagePath, videoPath, thumbnailPath].filter((path): path is string => Boolean(path));
    if (paths.length) await supabase.storage.from("project-media").remove(paths);
    console.error("Project insert failed:", insertError);
    return NextResponse.json({ error: `تعذر حفظ المشروع في قاعدة البيانات: ${insertError.message}` }, { status: 400 });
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
  const published = payload.published;
  const galleryPaths = payload.galleryPaths;
  const videoPath = payload.videoPath;
  const thumbnailPath = payload.thumbnailPath;
  const validUserFile = (path: unknown, extensions: string) => typeof path === "string" && path.startsWith(`${user.id}/`) && !path.slice(user.id.length + 1).includes("/") && UUID_FILE.test(path.slice(user.id.length + 1)) && new RegExp(`\\\\.(${extensions})import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const UUID_FILE = /^[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm|mov)$/i;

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
  const imagePath = typeof payload.imagePath === "string" && payload.imagePath ? payload.imagePath : null;
  const videoPath = typeof payload.videoPath === "string" && payload.videoPath ? payload.videoPath : null;
  const thumbnailPath = typeof payload.thumbnailPath === "string" && payload.thumbnailPath ? payload.thumbnailPath : null;
  if (!title || title.length > 120 || description.length > 1000) return NextResponse.json({ error: "تأكد من اسم المشروع والوصف." }, { status: 400 });
  const validOwnedPath = (path: string | null, extensions: string) => path === null || (path.startsWith(`${user.id}/`) && UUID_FILE.test(path.split("/").at(-1) ?? "") && new RegExp(`\\.(${extensions})$`, "i").test(path));
  if (!validOwnedPath(imagePath, "jpg|png|webp") || !validOwnedPath(videoPath, "mp4|webm|mov") || !validOwnedPath(thumbnailPath, "jpg")) return NextResponse.json({ error: "مسار أحد ملفات المشروع غير صالح." }, { status: 400 });
  const { data: project, error: insertError } = await supabase.from("projects").insert({
    owner_id: user.id, title, description, image_path: imagePath, thumbnail_path: thumbnailPath, video_path: videoPath, video_url: null, published: true
  }).select("id").single();
  if (insertError) {
    const paths = [imagePath, videoPath, thumbnailPath].filter((path): path is string => Boolean(path));
    if (paths.length) await supabase.storage.from("project-media").remove(paths);
    console.error("Project insert failed:", insertError);
    return NextResponse.json({ error: `تعذر حفظ المشروع في قاعدة البيانات: ${insertError.message}` }, { status: 400 });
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
  const published = payload.published;
  const galleryPaths = payload.galleryPaths;
  const videoPath = payload.videoPath;
  const thumbnailPath = payload.thumbnailPath;
, "i").test(path);
  if (!id || !title || title.length > 120 || description.length > 1000 || typeof published !== "boolean" || !Array.isArray(galleryPaths) || galleryPaths.length > 30 || new Set(galleryPaths).size !== galleryPaths.length || !galleryPaths.every((path) => validUserFile(path, "jpg|png|webp")) || !(videoPath === null || validUserFile(videoPath, "mp4|webm|mov")) || !(thumbnailPath === null || validUserFile(thumbnailPath, "jpg"))) {
    return NextResponse.json({ error: "تأكد من بيانات المشروع قبل الحفظ." }, { status: 400 });
  }
  const { data: existing, error: lookupError } = await supabase.from("projects").select("id,gallery_paths,video_path,thumbnail_path").eq("id", id).maybeSingle();
  if (lookupError || !existing) return NextResponse.json({ error: "المشروع المطلوب غير موجود." }, { status: 404 });
  const { error: updateError } = await supabase.from("projects").update({ title, description, published, gallery_paths: galleryPaths, video_path: videoPath, thumbnail_path: thumbnailPath }).eq("id", id);
  if (updateError) {
    console.error("Project update failed:", updateError);
    return NextResponse.json({ error: "تعذر تحديث المشروع في قاعدة البيانات." }, { status: 400 });
  }
  const retained = new Set([...galleryPaths, ...(videoPath ? [videoPath] : []), ...(thumbnailPath ? [thumbnailPath] : [])]);
  const obsolete = [...(existing.gallery_paths ?? []), ...(existing.video_path ? [existing.video_path] : []), ...(existing.thumbnail_path ? [existing.thumbnail_path] : [])].filter((path) => !retained.has(path));
  if (obsolete.length) await supabase.storage.from("project-media").remove(obsolete);
  revalidatePath("/");
  revalidatePath("/admin");
  return NextResponse.json({ success: true });
}
