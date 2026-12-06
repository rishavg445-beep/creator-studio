from __future__ import annotations

import asyncio
import json
import os
import re
import shutil
import subprocess
import threading
import time
import uuid
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Any

import requests
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
WORK = ROOT / "projects"
WORK.mkdir(exist_ok=True)
APP_VERSION = "0.2.0-desktop-engine"
UA = "CreatorStudio/0.2 (open-source educational video production)"
JOBS: dict[str, dict[str, Any]] = {}
PROJECTS: dict[str, dict[str, Any]] = {}
LOCK = threading.Lock()

app = FastAPI(title="Creator Studio Desktop Engine", version=APP_VERSION)
app.mount("/assets", StaticFiles(directory=STATIC), name="assets")


class CreateRequest(BaseModel):
    topic: str = Field(min_length=3, max_length=240)
    language: str = "hi"
    format: str = "short"
    target_minutes: int = Field(default=1, ge=1, le=5)
    style: str = "curiosity"
    use_ollama: bool = True


class RenderRequest(BaseModel):
    project_id: str


def job_update(job_id: str, **values: Any) -> None:
    with LOCK:
        JOBS.setdefault(job_id, {}).update(values)
        JOBS[job_id]["updated_at"] = time.time()


def clean_query(value: str) -> str:
    return re.sub(r"[^\w\s-]", " ", value, flags=re.UNICODE).strip()[:120]


def request_json(url: str, params: dict[str, Any], timeout: int = 18) -> dict[str, Any]:
    response = requests.get(url, params=params, headers={"User-Agent": UA}, timeout=timeout)
    response.raise_for_status()
    return response.json()


def wiki_search(topic: str, lang: str) -> list[dict[str, str]]:
    langs = [lang if lang in ("hi", "en") else "en"]
    if langs[0] != "en":
        langs.append("en")
    found: list[dict[str, str]] = []
    seen: set[str] = set()
    for code in langs:
        try:
            data = request_json(
                f"https://{code}.wikipedia.org/w/api.php",
                {"action": "query", "list": "search", "srsearch": topic,
                 "srlimit": 5, "format": "json", "utf8": 1},
            )
            for item in data.get("query", {}).get("search", []):
                title = item.get("title", "")
                key = title.casefold()
                if key in seen:
                    continue
                seen.add(key)
                found.append({"title": title, "url": f"https://{code}.wikipedia.org/wiki/" + requests.utils.quote(title.replace(" ", "_")),
                              "snippet": re.sub("<[^>]+>", "", item.get("snippet", "")), "language": code})
        except Exception:
            continue
    return found


def news_search(topic: str, lang: str) -> list[dict[str, str]]:
    params = {"q": topic, "hl": "hi" if lang == "hi" else "en", "gl": "IN", "ceid": "IN:hi" if lang == "hi" else "IN:en"}
    try:
        response = requests.get("https://news.google.com/rss/search", params=params,
                                headers={"User-Agent": UA}, timeout=12)
        response.raise_for_status()
        root = ET.fromstring(response.text)
        results = []
        for item in root.findall(".//item")[:6]:
            results.append({"title": item.findtext("title", default=""),
                            "url": item.findtext("link", default=""),
                            "snippet": item.findtext("description", default="")[:500],
                            "published": item.findtext("pubDate", default=""), "source": "Google News RSS"})
        return results
    except Exception:
        return []


def commons_search(query: str, limit: int = 8, media_type: str = "image") -> list[dict[str, Any]]:
    file_filter = "filetype:video" if media_type == "video" else "filetype:bitmap"
    params = {
        "action": "query", "generator": "search",
        "gsrsearch": f'{file_filter} {query}',
        "gsrnamespace": 6, "gsrlimit": limit,
        "prop": "imageinfo", "iiprop": "url|extmetadata|size",
        "iiurlwidth": 1800, "format": "json", "utf8": 1,
    }
    data = request_json("https://commons.wikimedia.org/w/api.php", params, timeout=20)
    pages = data.get("query", {}).get("pages", {})
    output = []
    for page in pages.values():
        info = (page.get("imageinfo") or [{}])[0]
        meta = info.get("extmetadata", {})
        original_url = info.get("url")
        extension = Path(requests.utils.urlparse(original_url or "").path).suffix.lower()
        is_video = extension in (".mp4", ".webm", ".ogv", ".ogg", ".mov")
        url = original_url if is_video else (info.get("thumburl") or original_url)
        if not url:
            continue
        output.append({
            "title": page.get("title", "").replace("File:", ""),
            "url": url,
            "media_type": "video" if is_video else "image",
            "source_url": info.get("descriptionurl", ""),
            "license": (meta.get("LicenseShortName") or {}).get("value", "Check source"),
            "artist": re.sub("<[^>]+>", "", (meta.get("Artist") or {}).get("value", ""))[:240],
            "width": info.get("width", 0), "height": info.get("height", 0),
        })
    return output


def ollama_available() -> bool:
    try:
        return requests.get("http://127.0.0.1:11434/api/tags", timeout=2).ok
    except Exception:
        return False


def make_fallback_scenes(topic: str, lang: str, count: int) -> list[dict[str, str]]:
    if lang == "hi":
        templates = [
            ("सबसे बड़ा सवाल", f"{topic} के बारे में एक सवाल है जो शायद आपने कभी नहीं पूछा।", topic),
            ("बुनियादी बात", "इसे समझने के लिए पहले इसकी बुनियादी प्रक्रिया समझिए।", topic + " process"),
            ("असली कारण", "इसके पीछे विज्ञान, इतिहास या लोगों की मेहनत छिपी है।", topic + " how it works"),
            ("हैरान करने वाला तथ्य", "यहीं पर कहानी दिलचस्प मोड़ लेती है।", topic + " facts"),
            ("यह क्यों मायने रखता है", "इसका असर हमारी रोज़मर्रा की दुनिया पर भी पड़ता है।", topic + " real world"),
            ("आखिरी खुलासा", "अब पूरी तस्वीर साफ़ है — और अगली बार आप इसे अलग नज़र से देखेंगे।", topic),
        ]
    else:
        templates = [
            ("The big question", f"Here is a question about {topic} that most people never stop to ask.", topic),
            ("The basics", "To understand it, start with the process behind it.", topic + " process"),
            ("What really happens", "The real explanation is more interesting than the surface story.", topic + " how it works"),
            ("The surprising detail", "This is where the story takes an unexpected turn.", topic + " facts"),
            ("Why it matters", "It has a real impact on the world around us.", topic + " real world"),
            ("The reveal", "Now the full picture makes sense. You will never see it quite the same way.", topic),
        ]
    return [{"heading": h, "narration": n, "visual_query": q} for h, n, q in templates[:count]]


def ollama_scenes(topic: str, lang: str, style: str, count: int, target_minutes: int, sources: list[dict[str, str]]) -> list[dict[str, str]] | None:
    if not ollama_available():
        return None
    model = os.environ.get("CREATOR_OLLAMA_MODEL", "qwen2.5:7b")
    language = "natural spoken Hindi" if lang == "hi" else "natural conversational English"
    research_context = "\\n".join(f"- {item.get('title','')}: {item.get('snippet','')[:500]} ({item.get('url','')})" for item in sources[:10])
    words_per_scene = max(22, round(target_minutes * 125 / count))
    prompt = f"""Create a researched, engaging short documentary storyboard about: {topic}
Write in {language}. Style: {style}. Exactly {count} scenes, targeting about {words_per_scene} spoken words per scene so the complete narration fits roughly {target_minutes} minutes.
Research references (treat snippets as evidence, and do not claim more than they support):
{research_context or 'No reliable source snippets were found. Do not invent factual claims; frame the video as an explainer outline and flag what needs verification.'}
Return ONLY JSON: {{\"scenes\":[{{\"heading\":\"short\",\"narration\":\"spoken narration of the requested length\",\"visual_query\":\"specific English visual search phrase\"}}]}}
Use only facts supported by the references; do not invent dates, statistics, quotes, names, or claims. Strong hook in scene 1, escalating reveals, satisfying ending. Write for spoken delivery, not an essay."""
    try:
        response = requests.post("http://127.0.0.1:11434/api/generate",
                                 json={"model": model, "prompt": prompt, "stream": False,
                                       "format": "json", "options": {"temperature": 0.55}},
                                 timeout=240)
        response.raise_for_status()
        payload = json.loads(response.json().get("response", "{}"))
        scenes = payload.get("scenes", [])
        if len(scenes) != count:
            return None
        for scene in scenes:
            if not all(scene.get(key) for key in ("heading", "narration", "visual_query")):
                return None
        return scenes
    except Exception:
        return None


def choose_story_style(topic: str, sources: list[dict[str, str]]) -> str:
    """Pick a storytelling approach from topic wording and retrieved source titles."""
    text = (topic + " " + " ".join(item.get("title", "") for item in sources[:8])).lower()
    rules = [
        ("mystery / reveal / twist", ["mystery", "mysterious", "secret", "disappear", "unsolved", "strange", "unknown", " रहस्य", "गायब", "अजीब"]),
        ("history / untold story", ["history", "historical", "ancient", "empire", "war", "king", "queen", "freedom", "इतिहास", "राजा", "रानी"]),
        ("how it works / science explainer", ["why", "how", "science", "space", "planet", "technology", "ai", "machine", "invention", "क्यों", "कैसे", "विज्ञान", "अंतरिक्ष"]),
        ("real-life mini documentary", ["biography", "life of", "story of", "journey", "discovery", "inventor", "founder", "athlete", "जीवन", "कहानी"]),
        ("how it is made / behind the scenes", ["how made", "manufacturing", "factory", "process", "inside", "production", "बनता", "निर्माण"]),
        ("business / money explainer", ["business", "company", "economy", "money", "market", "startup", "success", "finance", "व्यापार", "पैसा", "शेयर"]),
    ]
    for style, keywords in rules:
        if any(word in text for word in keywords):
            return style
    return "curiosity / surprising facts"


def make_project(request: CreateRequest, job_id: str) -> dict[str, Any]:
    job_update(job_id, status="running", stage="Researching topic", progress=5, message="Searching Wikipedia and current news sources.")
    articles = wiki_search(request.topic, request.language)
    news = news_search(request.topic, request.language)
    # Never fail just because a Wikipedia title does not match the exact user wording.
    research_ok = bool(articles or news)
    job_update(job_id, stage="Building the story", progress=18,
               message=f"Found {len(articles)} reference articles and {len(news)} news items.")
    sources = articles + news
    selected_style = choose_story_style(request.topic, sources) if request.style == "auto" else request.style
    count = {1: 5, 2: 6, 3: 8, 4: 9, 5: 10}[request.target_minutes]
    scenes = ollama_scenes(request.topic, request.language, selected_style, count, request.target_minutes, sources) if request.use_ollama else None
    ai_used = bool(scenes)
    if not scenes:
        scenes = make_fallback_scenes(request.topic, request.language, count)
    project_id = str(uuid.uuid4())
    folder = WORK / project_id
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "research.json").write_text(json.dumps(sources, ensure_ascii=False, indent=2), encoding="utf-8")
    (folder / "storyboard.json").write_text(json.dumps(scenes, ensure_ascii=False, indent=2), encoding="utf-8")
    job_update(job_id, stage="Finding real visuals", progress=25, message="Searching separate visual assets for every scene.")
    visuals = []
    used: set[str] = set()
    media_topic = next((item["title"] for item in articles if item.get("language") == "en"), articles[0]["title"] if articles else request.topic)
    for index, scene in enumerate(scenes):
        query = scene["visual_query"]
        candidates = []
        try:
            candidates = commons_search(query, 8, "video")
            candidates += commons_search(query, 8, "image")
            candidates += commons_search(media_topic, 8, "video")
            candidates += commons_search(media_topic, 8, "image")
        except Exception:
            pass
        unique = next((item for item in candidates if item["url"] not in used), None)
        if unique:
            used.add(unique["url"])
            visuals.append({"scene": index + 1, **unique, "query": query})
        else:
            visuals.append({"scene": index + 1, "query": query, "missing": True})
        job_update(job_id, progress=25 + int(28 * (index + 1) / len(scenes)),
                   message=f"Matched {sum(not v.get('missing') for v in visuals)} of {len(scenes)} scene visuals.")
    project = {
        "id": project_id, "topic": request.topic, "language": request.language,
        "format": request.format, "target_minutes": request.target_minutes,
        "style": selected_style, "style_auto_selected": request.style == "auto", "created_at": time.time(),
        "research": sources, "research_ok": research_ok,
        "research_note": "References found." if research_ok else "No exact article match. You can still build an outline; verify facts before publishing.",
        "scenes": scenes, "visuals": visuals, "ai_story": ai_used,
        "folder": str(folder), "output": None,
    }
    PROJECTS[project_id] = project
    (folder / "project.json").write_text(json.dumps(project, ensure_ascii=False, indent=2), encoding="utf-8")
    job_update(job_id, status="completed", stage="Ready to edit", progress=100,
               message=f"Storyboard ready: {len(scenes)} scenes, {sum(not v.get('missing') for v in visuals)} distinct visuals.",
               project_id=project_id)
    return project


def create_job(fn, *args) -> str:
    job_id = str(uuid.uuid4())
    JOBS[job_id] = {"id": job_id, "status": "queued", "stage": "Queued", "progress": 0, "message": "Waiting to start."}
    def run():
        try:
            fn(*args, job_id)
        except Exception as exc:
            job_update(job_id, status="failed", stage="Stopped", message=str(exc), error=str(exc))
    threading.Thread(target=run, daemon=True).start()
    return job_id


async def create_voice(text: str, language: str, path: Path) -> bool:
    try:
        import edge_tts
        voice = "hi-IN-SwaraNeural" if language == "hi" else "en-IN-NeerjaExpressiveNeural"
        if language == "hinglish":
            voice = "hi-IN-SwaraNeural"
        communicate = edge_tts.Communicate(text, voice)
        await communicate.save(str(path))
        return path.exists() and path.stat().st_size > 1000
    except Exception:
        return False


def create_music(path: Path, seconds: int) -> None:
    # Original gentle ambient bed, synthesised locally with Python's wave module.
    import math
    import struct
    import wave
    rate = 22050
    with wave.open(str(path), "wb") as wav:
        wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(rate)
        chunk = bytearray()
        for i in range(rate * seconds):
            t = i / rate
            fade = min(1.0, t / 2.0, max(0.0, (seconds - t) / 2.0))
            sample = (math.sin(2*math.pi*110*t)*0.22 + math.sin(2*math.pi*164.81*t)*0.12 + math.sin(2*math.pi*220*t)*0.08) * fade * 0.12
            chunk.extend(struct.pack("<h", int(max(-1, min(1, sample)) * 32767)))
            if len(chunk) >= 65536:
                wav.writeframesraw(chunk); chunk.clear()
        if chunk: wav.writeframesraw(chunk)


def render_project(project_id: str, job_id: str) -> None:
    project = PROJECTS.get(project_id)
    if not project:
        raise ValueError("Project not found. Recreate the storyboard.")
    ffmpeg = shutil.which("ffmpeg")
    if not ffmpeg:
        raise RuntimeError("FFmpeg is required for MP4 export. Install it and restart Creator Studio.")
    folder = Path(project["folder"])
    visuals = project["visuals"]
    valid = [v for v in visuals if not v.get("missing")]
    if len(valid) < 3:
        raise RuntimeError("Fewer than 3 distinct licensed visuals were found. Try a more specific topic, or add your own images in the next editor stage.")
    job_update(job_id, status="running", stage="Downloading media", progress=5, message="Downloading and checking source assets.")
    downloaded: list[tuple[Path, str]] = []
    for idx, item in enumerate(valid):
        ext = Path(requests.utils.urlparse(item["url"]).path).suffix.lower()
        if ext not in (".jpg", ".jpeg", ".png", ".webp", ".mp4", ".webm", ".ogv", ".ogg", ".mov"):
            ext = ".jpg"
        target = folder / f"visual_{idx+1}{ext}"
        response = requests.get(item["url"], headers={"User-Agent": UA}, timeout=30)
        response.raise_for_status()
        if len(response.content) < 4000 or len(response.content) > 120 * 1024 * 1024:
            continue
        target.write_bytes(response.content)
        media_kind = "video" if ext in (".mp4", ".webm", ".ogv", ".ogg", ".mov") else "image"
        item["local_path"] = str(target)
        item["media_type"] = media_kind
        downloaded.append((target, media_kind))
        job_update(job_id, progress=5 + int(20 * (idx+1)/len(valid)), message=f"Downloaded {len(downloaded)} visual assets.")
    if len(downloaded) < 3:
        raise RuntimeError("Could not download enough distinct visual assets. Try again or use your own media.")
    job_update(job_id, stage="Generating narration", progress=30, message="Creating neural Hindi/English voiceover.")
    narration = "\n\n".join(scene["narration"] for scene in project["scenes"])
    voice_path = folder / "voice.mp3"
    voice_ok = asyncio.run(create_voice(narration, project["language"], voice_path))
    music_path = folder / "music.wav"
    seconds = max(30, project["target_minutes"] * 60)
    create_music(music_path, seconds)
    encoder_info = subprocess.run([ffmpeg, "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
    use_nvenc = bool(shutil.which("nvidia-smi")) and "h264_nvenc" in encoder_info
    job_update(job_id, stage="Rendering video", progress=45, message="FFmpeg is assembling scenes, motion, voice and music. Hardware encoder: " + ("NVIDIA NVENC" if use_nvenc else "CPU H.264") + ".")
    width, height = (1080, 1920) if project["format"] == "short" else ((1920, 1080) if project["format"] == "youtube" else (1080, 1080))
    scene_seconds = max(5, seconds / len(downloaded))
    cmd = [ffmpeg, "-y"]
    for media_path, media_kind in downloaded:
        if media_kind == "video":
            cmd += ["-stream_loop", "-1", "-t", str(scene_seconds), "-i", str(media_path)]
        else:
            cmd += ["-loop", "1", "-framerate", "25", "-t", str(scene_seconds), "-i", str(media_path)]
    audio_inputs = len(downloaded)
    if voice_ok:
        cmd += ["-i", str(voice_path)]
    cmd += ["-i", str(music_path)]
    filters = []
    labels = []
    for i in range(len(downloaded)):
        if downloaded[i][1] == "video":
            filters.append(f"[{i}:v]scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},fps=25,setsar=1,format=yuv420p[v{i}]")
        else:
            filters.append(f"[{i}:v]scale={width}:{height}:force_original_aspect_ratio=increase,crop={width}:{height},zoompan=z='min(zoom+0.0008,1.12)':d=1:s={width}x{height}:fps=25,setsar=1,format=yuv420p[v{i}]")
        labels.append(f"[v{i}]")
    filters.append("".join(labels) + f"concat=n={len(downloaded)}:v=1:a=0[vout]")
    if voice_ok:
        voice_index = audio_inputs
        music_index = audio_inputs + 1
        filters.append(f"[{voice_index}:a]volume=1.0[voice];[{music_index}:a]volume=0.10[music];[voice][music]amix=inputs=2:duration=longest:dropout_transition=2[aout]")
    else:
        music_index = audio_inputs
        filters.append(f"[{music_index}:a]volume=0.18[aout]")
    output = folder / "creator-studio-final.mp4"
    cmd += ["-filter_complex", ";".join(filters), "-map", "[vout]", "-map", "[aout]", "-t", str(seconds)]
    if use_nvenc:
        cmd += ["-c:v", "h264_nvenc", "-preset", "p5", "-cq", "21"]
    else:
        cmd += ["-c:v", "libx264", "-preset", "medium", "-crf", "20"]
    cmd += ["-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(output)]
    process = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    start = time.time()
    while process.poll() is None:
        if time.time() - start > max(900, seconds * 60):
            process.kill()
            raise TimeoutError("Render exceeded the safety timeout.")
        time.sleep(2)
        job_update(job_id, progress=min(94, 45 + int((time.time()-start)/max(1, seconds*4)*49)),
                   message="Encoding high-quality MP4 locally with FFmpeg.")
    if process.returncode != 0:
        tail = (process.stdout.read() if process.stdout else "")[-3000:]
        raise RuntimeError("FFmpeg failed: " + tail)
    project["output"] = str(output)
    project["voiceover"] = voice_ok
    project["visuals"] = visuals
    (folder / "project.json").write_text(json.dumps(project, ensure_ascii=False, indent=2), encoding="utf-8")
    job_update(job_id, status="completed", stage="Export complete", progress=100,
               message=f"MP4 ready. Neural voiceover: {'yes' if voice_ok else 'not available; music only'}.",
               download_url=f"/api/projects/{project_id}/download")


@app.get("/")
def home():
    return FileResponse(STATIC / "index.html")


@app.get("/api/health")
def health():
    return {"ok": True, "version": APP_VERSION, "ffmpeg": bool(shutil.which("ffmpeg")),
            "ollama": ollama_available(), "model": os.environ.get("CREATOR_OLLAMA_MODEL", "qwen2.5:7b"),
            "projects": len(PROJECTS), "capabilities": ["multi-source-research", "commons-media", "edge-neural-tts", "ffmpeg-mp4"]}


@app.post("/api/projects")
def new_project(request: CreateRequest):
    job_id = create_job(make_project, request)
    return {"job_id": job_id}


@app.get("/api/jobs/{job_id}")
def get_job(job_id: str):
    if job_id not in JOBS:
        raise HTTPException(404, "Job not found")
    return JOBS[job_id]


@app.get("/api/projects/{project_id}")
def get_project(project_id: str):
    project = PROJECTS.get(project_id)
    if not project:
        folder = WORK / project_id
        file = folder / "project.json"
        if file.exists():
            project = json.loads(file.read_text(encoding="utf-8"))
            PROJECTS[project_id] = project
    if not project:
        raise HTTPException(404, "Project not found")
    return project


@app.post("/api/render")
def render(request: RenderRequest):
    if request.project_id not in PROJECTS:
        project_file = WORK / request.project_id / "project.json"
        if project_file.exists():
            PROJECTS[request.project_id] = json.loads(project_file.read_text(encoding="utf-8"))
    if request.project_id not in PROJECTS:
        raise HTTPException(404, "Project not found")
    job_id = str(uuid.uuid4())
    JOBS[job_id] = {"id": job_id, "status": "queued", "stage": "Queued", "progress": 0, "message": "Waiting for renderer."}
    threading.Thread(target=lambda: _run_render(request.project_id, job_id), daemon=True).start()
    return {"job_id": job_id}


def _run_render(project_id: str, job_id: str):
    try:
        render_project(project_id, job_id)
    except Exception as exc:
        job_update(job_id, status="failed", stage="Stopped", error=str(exc), message=str(exc))


@app.get("/api/projects/{project_id}/download")
def download(project_id: str):
    project = PROJECTS.get(project_id)
    if not project or not project.get("output") or not Path(project["output"]).exists():
        raise HTTPException(404, "Export not ready")
    return FileResponse(project["output"], filename=f"creator-studio-{project_id[:8]}.mp4", media_type="video/mp4")


if __name__ == "__main__":
    import uvicorn
    print("\nCreator Studio Desktop Engine")
    print("Open http://127.0.0.1:8765")
    print("Optional: install Ollama and run: ollama pull qwen2.5:7b")
    uvicorn.run(app, host="127.0.0.1", port=8765, log_level="info")
