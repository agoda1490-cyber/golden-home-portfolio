import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
type MediaInput = { path?: unknown; title?: unknown; altText?: unknown; sortOrder?: unknown; width?: unknown; height?: unknown };

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ error: "انتهت جلسة الدخول." }, { status: 401 });
  const { data: admin } = await supabase.rpc("is_admin");
  if (!admin) return NextResponse.json({ error: "غير مصرح." }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "طلب غير صالح." }, { status: 400 }); }
  if (!body || typeof body !== "object") return NextResponse.json({ error: "بيانات غير صالحة." }, { status: 400 });
  const payload = body as { projectId?: unknown; assets?: unknown };
  if (typeof payload.projectId !== "string" || !Array.isArray(payload.assets) || payload.assets.length < 1 || payload.assets.length > 30) {
    return NextResponse.json({ error: "بيانات الوسائط غير مكتملة." }, { status: 400 });
  }
  const { data: project } = await supabase.from("projects").select("id,gallery_paths").eq("id",payload.projectId).eq("owner_id",user.id).maybeSingle();
  if (!project) return NextResponse.json({ error: "المشروع غير موجود أو لا تملك صلاحية تعديله." }, { status: 404 });
  const assets = payload.assets as MediaInput[];
  const rows = assets.map((asset,index) => {
    const path = typeof asset.path === "string" ? asset.path : "";
    const file = path.split("/").at(-1) ?? "";
    const valid = path.startsWith(`${user.id}/`) && !path.slice(user.id.length+1).includes("/") && /^[a-f0-9-]{36}\.webp$/i.test(file);
    if (!valid || typeof asset.title !== "string" || asset.title.length > 120 || typeof asset.altText !== "string" || asset.altText.length > 250 ||
        !Number.isInteger(asset.sortOrder) || Number(asset.sortOrder) < 0 ||
        !Number.isInteger(asset.width) || !Number.isInteger(asset.height) || Number(asset.width) < 1 || Number(asset.height) < 1) return null;
    return { project_id: project.id, owner_id: user.id, storage_path: path, media_type: "image", title: asset.title, alt_text: asset.altText, sort_order: Number(asset.sortOrder ?? index) + (project.gallery_paths?.length ?? 0), width: Number(asset.width), height: Number(asset.height), updated_at: new Date().toISOString() };
  });
  const validRows = rows.filter((row): row is NonNullable<typeof row> => row !== null);
  if (validRows.length !== rows.length) return NextResponse.json({ error: "بيانات إحدى الصور غير صالحة." }, { status: 400 });
  const { error: saveError } = await supabase.from("project_media_assets").upsert(validRows,{onConflict:"storage_path"});
  if (saveError) {
    console.error("Media metadata save failed:",saveError);
    return NextResponse.json({ error: "تم رفع الصور لكن تعذر حفظ بياناتها." }, { status: 400 });
  }
  revalidatePath("/"); revalidatePath("/admin");
  return NextResponse.json({ success: true, count: validRows.length });
}
