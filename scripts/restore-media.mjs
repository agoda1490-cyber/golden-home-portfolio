import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const backupDir = path.resolve(process.env.BACKUP_DIR || ".backup");
if (!url || !key) throw new Error("Set the NEW project's NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY locally.");
const manifest = JSON.parse(await readFile(path.join(backupDir, "media-manifest.json"), "utf8"));
const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const bucket = process.env.SUPABASE_STORAGE_BUCKET || manifest.bucket;
if (bucket !== manifest.bucket) throw new Error(`Bucket mismatch: manifest=${manifest.bucket}, target=${bucket}`);
const { data: buckets, error: bucketError } = await supabase.storage.listBuckets();
if (bucketError) throw bucketError;
if (!(buckets ?? []).some(b => b.name === bucket)) {
  const { error } = await supabase.storage.createBucket(bucket, { public: true, fileSizeLimit: 52428800 });
  if (error) throw error;
}
let restored = 0;
for (const item of manifest.objects) {
  const filePath = path.resolve(backupDir, item.local_path);
  const info = await stat(filePath);
  if (info.size !== item.size) throw new Error(`Size mismatch for ${item.storage_path}`);
  const body = await readFile(filePath);
  if (createHash("sha256").update(body).digest("hex") !== item.sha256) throw new Error(`SHA-256 mismatch for ${item.storage_path}`);
  const { error } = await supabase.storage.from(bucket).upload(item.storage_path, body, { upsert: true, contentType: item.content_type ?? "application/octet-stream" });
  if (error) throw new Error(`Upload failed for ${item.storage_path}: ${error.message}`);
  restored++;
}
console.log(JSON.stringify({ bucket, restored, expected: manifest.file_count, verified: true }, null, 2));
