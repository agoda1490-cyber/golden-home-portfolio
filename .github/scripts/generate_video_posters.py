#!/usr/bin/env python3
import os, sys, uuid, subprocess, tempfile
from pathlib import Path
from urllib.parse import quote
import requests
from PIL import Image, ImageStat, ImageFilter

BASE = os.environ["SUPABASE_URL"].rstrip("/")
KEY = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
BUCKET = "project-media"
HEADERS = {"apikey": KEY, "Authorization": f"Bearer {KEY}"}
REST = f"{BASE}/rest/v1"
STORAGE = f"{BASE}/storage/v1"

def api(method, url, **kwargs):
    response = requests.request(method, url, headers={**HEADERS, **kwargs.pop("headers", {})}, timeout=180, **kwargs)
    if not response.ok:
        raise RuntimeError(f"Supabase request failed ({response.status_code}): {response.text[:500]}")
    return response

def object_headers(path):
    url = f"{STORAGE}/object/authenticated/{BUCKET}/{quote(path, safe='/')}"
    response = requests.head(url, headers=HEADERS, timeout=60)
    return response.headers if response.status_code == 200 else None

def score_image(path):
    with Image.open(path) as source:
        image = source.convert("RGB")
        image.thumbnail((640, 640))
        stats = ImageStat.Stat(image)
        mean = sum(stats.mean) / 3 / 255
        contrast = sum(stats.stddev) / 3 / 255
        edge = ImageStat.Stat(image.filter(ImageFilter.FIND_EDGES))
        sharpness = sum(edge.mean) / 3 / 255
        if mean < 0.045:
            return -1
        return mean * 0.35 + contrast * 0.9 + sharpness * 1.8

def make_poster(video_file, output_file):
    probe = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(video_file)],
        check=True, capture_output=True, text=True
    )
    duration = float(probe.stdout.strip())
    if duration <= 0:
        raise RuntimeError("Video duration is invalid")
    fractions = [0.04, 0.09, 0.15, 0.23, 0.32, 0.43, 0.56, 0.70, 0.84]
    timestamps = sorted(set(max(0.15, min(duration - 0.08, duration * f)) for f in fractions))
    best_score, best_frame = -1, None
    with tempfile.TemporaryDirectory() as temp:
        for index, stamp in enumerate(timestamps):
            frame = Path(temp) / f"frame-{index}.jpg"
            result = subprocess.run(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-ss", str(stamp), "-i", str(video_file),
                 "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2", "-q:v", "2", "-y", str(frame)],
                capture_output=True
            )
            if result.returncode != 0 or not frame.exists():
                continue
            score = score_image(frame)
            if score > best_score:
                best_score, best_frame = score, frame
        if best_frame is None or best_score < 0:
            raise RuntimeError("No usable non-black video frame found")
        subprocess.run(
            ["ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(best_frame),
             "-frames:v", "1", "-c:v", "libwebp", "-quality", "82", "-compression_level", "6", "-y", str(output_file)],
            check=True, capture_output=True
        )
    with Image.open(output_file) as image:
        if image.format != "WEBP":
            raise RuntimeError("FFmpeg output is not a real WebP")
        return image.width, image.height

def main():
    projects = api("GET", f"{REST}/projects", params={
        "select": "id,title,owner_id,video_path,thumbnail_path,published",
        "published": "eq.true", "video_path": "not.is.null", "limit": "500"
    }).json()
    print(f"Found {len(projects)} published projects with videos")
    processed = 0
    for project in projects:
        pid, video_path, owner = project["id"], project["video_path"], project.get("owner_id")
        if not owner:
            print(f"Skip {pid}: missing owner_id")
            continue
        existing_assets = api("GET", f"{REST}/project_media_assets", params={
            "select": "id,storage_path,media_type", "project_id": f"eq.{pid}",
            "media_type": "eq.poster", "limit": "20"
        }).json()
        thumb = project.get("thumbnail_path")
        if thumb and thumb.lower().endswith(".webp"):
            meta = object_headers(thumb)
            if meta and meta.get("Content-Type", "").split(";")[0].lower() == "image/webp" and any(a["storage_path"] == thumb for a in existing_assets):
                print(f"Skip {pid}: valid WebP poster already exists")
                continue

        with tempfile.TemporaryDirectory() as temp:
            video_file = Path(temp) / "source-video"
            poster_file = Path(temp) / "poster.webp"
            download_url = f"{STORAGE}/object/authenticated/{BUCKET}/{quote(video_path, safe='/')}"
            response = api("GET", download_url, stream=True)
            with video_file.open("wb") as handle:
                for chunk in response.iter_content(chunk_size=1024 * 1024):
                    if chunk:
                        handle.write(chunk)
            width, height = make_poster(video_file, poster_file)
            new_path = f"{owner}/{pid}/{uuid.uuid4()}.webp"
            with poster_file.open("rb") as handle:
                api("POST", f"{STORAGE}/object/{BUCKET}/{quote(new_path, safe='/')}",
                    data=handle, headers={"Content-Type": "image/webp", "x-upsert": "false", "cache-control": "31536000"})

        api("PATCH", f"{REST}/projects", params={"id": f"eq.{pid}"},
            json={"thumbnail_path": new_path})
        asset_payload = {
            "project_id": pid, "owner_id": owner, "storage_path": new_path,
            "media_type": "poster", "title": f"غلاف {project.get('title') or 'المشروع'}",
            "alt_text": f"صورة معاينة فيديو {project.get('title') or 'المشروع'}",
            "sort_order": 0, "width": width, "height": height
        }
        if existing_assets:
            first = existing_assets[0]["id"]
            api("PATCH", f"{REST}/project_media_assets", params={"id": f"eq.{first}"}, json=asset_payload)
            for duplicate in existing_assets[1:]:
                api("DELETE", f"{REST}/project_media_assets", params={"id": f"eq.{duplicate['id']}"})
        else:
            api("POST", f"{REST}/project_media_assets", json=asset_payload,
                headers={"Prefer": "return=minimal"})
        # Verify the stored object MIME and the project/asset references before reporting success.
        meta = object_headers(new_path)
        if not meta or meta.get("Content-Type", "").split(";")[0].lower() != "image/webp":
            raise RuntimeError(f"Uploaded poster MIME verification failed for project {pid}")
        check = api("GET", f"{REST}/projects", params={"select": "thumbnail_path", "id": f"eq.{pid}"}).json()
        if not check or check[0]["thumbnail_path"] != new_path:
            raise RuntimeError(f"Project thumbnail_path verification failed for {pid}")
        print(f"Processed {pid}: {width}x{height} WebP")
        processed += 1
    print(f"Completed. Newly processed projects: {processed}")

if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        sys.exit(1)
