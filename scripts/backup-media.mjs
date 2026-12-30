import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const bucket = process.env.SUPABASE_STORAGE_BUCKET || "project-media";
const outDir = process.env.BACKUP_DIR || ".backup";
if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your local environment.");
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const root = path.resolve(outDir, "media", bucket);
await mkdir(root, { recursive: true });
const { data: rows, error: rowsError } = await supabase.from("project_media_assets")
  .select("id,project_id,owner_id,storage_path,media_type,poster_path,title,alt_text,sort_order,is_cover,mime_type,file_size,duration_seconds,created_at,updated_at")
  .order("project_id").order("sort_order");
if (rowsError) throw rowsError;
const files = [];
async function walk(prefix = "") {
  let offset = 0;
  const limit = 100;
  while (true) {
    const { data, error } = await supabase.storage.from(bucket).list(prefix, { limit, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`Storage list failed at "${prefix}": ${error.message}`);
    for (const item of data ?? []) {
      const objectPath = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id == null && !item.metadata) { await walk(objectPath); continue; }
      const { data: blob, error: downloadError } = await supabase.storage.from(bucket).download(objectPath);
      if (downloadError) throw new Error(`Download failed for "${objectPath}": ${downloadError.message}`);
      const bytes = Buffer.from(await blob.arrayBuffer());
      const target = path.join(root, ...objectPath.split("/"));
      await mkdir(path.dirname(target), { recursive: true });
      await writeFile(target, bytes);
      files.push({ bucket, storage_path: objectPath, local_path: path.relative(path.resolve(outDir), target).split(path.sep).join("/"),
        size: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex"),
        content_type: item.metadata?.mimetype ?? item.metadata?.contentType ?? null });
    }
    if (!data || data.length < limit) break;
    offset += limit;
  }
}
await walk();
const referenced = new Map();
for (const row of rows ?? []) for (const field of ["storage_path", "poster_path"]) {
  const value = row[field];
  if (value) { if (!referenced.has(value)) referenced.set(value, []); referenced.get(value).push({ project_media_id: row.id, project_id: row.project_id, field, media_type: row.media_type }); }
}
const missing = [...referenced.keys()].filter(p => !files.some(f => f.storage_path === p));
const manifest = { version: 1, created_at: new Date().toISOString(), bucket, source_project_url: url,
  file_count: files.length, media_rows: rows ?? [],
  objects: files.map(f => ({ ...f, references: referenced.get(f.storage_path) ?? [] })),
  unreferenced_objects: files.filter(f => !referenced.has(f.storage_path)).map(f => f.storage_path),
  missing_referenced_paths: missing };
await writeFile(path.resolve(outDir, "media-manifest.json"), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({ bucket, objects: files.length, media_rows: rows?.length ?? 0, missing_referenced_paths: missing.length,
  manifest: path.resolve(outDir, "media-manifest.json") }, null, 2));
if (missing.length) process.exitCode = 2;
