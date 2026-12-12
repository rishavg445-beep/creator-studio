from __future__ import annotations
import json, os, shutil, subprocess, sys, time
from pathlib import Path
from typing import Any
import requests
from mcp.server.fastmcp import FastMCP

ROOT = Path(__file__).resolve().parent
WORK = ROOT / "projects"
WORK.mkdir(exist_ok=True)
BASE_URL = os.environ.get("CREATOR_STUDIO_URL", "http://127.0.0.1:8765")
UA = "CreatorStudio-Claude-MCP/1.0"
mcp = FastMCP("Creator Studio Video Engine")

def _engine() -> None:
    try:
        if requests.get(f"{BASE_URL}/api/health", timeout=1.5).ok:
            return
    except requests.RequestException:
        pass
    if os.environ.get("CREATOR_STUDIO_NO_AUTOSTART") == "1":
        raise RuntimeError("Creator Studio engine is not running. Start desktop_engine/server.py first.")
    handle = open(ROOT / "engine.log", "a", encoding="utf-8")
    subprocess.Popen([sys.executable, str(ROOT / "server.py")], cwd=str(ROOT),
        stdin=subprocess.DEVNULL, stdout=handle, stderr=subprocess.STDOUT,
        creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    for _ in range(30):
        time.sleep(1)
        try:
            if requests.get(f"{BASE_URL}/api/health", timeout=1).ok:
                return
        except requests.RequestException:
            pass
    raise RuntimeError(f"Could not start local engine. Check {ROOT / 'engine.log'}")

def _request(method: str, path: str, **kwargs: Any) -> Any:
    _engine()
    response = requests.request(method, f"{BASE_URL}{path}", timeout=kwargs.pop("timeout", 60), **kwargs)
    if not response.ok:
        try: detail = response.json()
        except ValueError: detail = response.text[:1500]
        raise RuntimeError(f"Creator Studio API error ({response.status_code}): {detail}")
    return response.json() if response.headers.get("content-type", "").startswith("application/json") else response

def _ffmpeg() -> str:
    path = shutil.which("ffmpeg")
    if not path: raise RuntimeError("FFmpeg not found on PATH. Install FFmpeg and restart Claude Desktop.")
    return path

def _safe_path(value: str) -> Path:
    path = Path(value).expanduser().resolve()
    if not path.exists() or not path.is_file(): raise ValueError(f"File does not exist: {path}")
    return path

@mcp.tool()
def engine_status() -> dict:
    """Check local Creator Studio, FFmpeg and optional Ollama availability."""
    return _request("GET", "/api/health")

@mcp.tool()
def create_video_project(topic: str, language: str = "en", format: str = "short",
                         target_minutes: int = 1, style: str = "auto",
                         use_ollama: bool = True) -> dict:
    """Research a topic and create a storyboard with distinct candidate visuals. language: en or hi; format: short, youtube or square."""
    if format not in ("short", "youtube", "square"): raise ValueError("format must be short, youtube or square")
    if language not in ("en", "hi"): raise ValueError("language must be en or hi")
    if not 1 <= target_minutes <= 5: raise ValueError("target_minutes must be between 1 and 5")
    return _request("POST", "/api/projects", json={"topic":topic,"language":language,"format":format,
        "target_minutes":target_minutes,"style":style,"use_ollama":use_ollama})

@mcp.tool()
def get_job_status(job_id: str) -> dict:
    """Read progress and result/error for a research or rendering job."""
    return _request("GET", f"/api/jobs/{job_id}")

@mcp.tool()
def wait_for_job(job_id: str, max_wait_seconds: int = 900) -> dict:
    """Wait for a background job and return its final status. Maximum wait is 30 minutes."""
    deadline = time.time() + max(1, min(int(max_wait_seconds), 1800))
    while time.time() < deadline:
        job = get_job_status(job_id)
        if job.get("status") in ("completed", "failed"): return job
        time.sleep(3)
    return get_job_status(job_id)

@mcp.tool()
def get_video_project(project_id: str) -> dict:
    """Get saved storyboard, research references, visual matches and render metadata."""
    return _request("GET", f"/api/projects/{project_id}")

@mcp.tool()
def render_video_project(project_id: str, wait_until_finished: bool = True) -> dict:
    """Render a saved storyboard to MP4 with local FFmpeg and Edge TTS."""
    result = _request("POST", "/api/render", json={"project_id":project_id})
    return wait_for_job(result["job_id"]) if wait_until_finished else result

@mcp.tool()
def search_media(query: str, media_type: str = "any", limit: int = 8) -> list[dict]:
    """Search Wikimedia Commons for image/video candidates. Verify licence and attribution on every source page."""
    if media_type not in ("any","image","video"): raise ValueError("media_type must be any, image or video")
    limit = max(1, min(int(limit), 20)); results = []
    for kind in (("video","image") if media_type == "any" else (media_type,)):
        params = {"action":"query","generator":"search","gsrsearch":f'{"filetype:video" if kind=="video" else "filetype:bitmap"} {query}',
            "gsrnamespace":6,"gsrlimit":limit,"prop":"imageinfo","iiprop":"url|extmetadata|size",
            "iiurlwidth":1600,"format":"json","utf8":1}
        response = requests.get("https://commons.wikimedia.org/w/api.php",params=params,headers={"User-Agent":UA},timeout=25)
        response.raise_for_status()
        for page in response.json().get("query",{}).get("pages",{}).values():
            info=(page.get("imageinfo") or [{}])[0]; meta=info.get("extmetadata",{}); url=info.get("url")
            if url: results.append({"title":page.get("title","").replace("File:",""),"media_url":url,
                "source_page":info.get("descriptionurl",""),"media_type":kind,
                "license":(meta.get("LicenseShortName") or {}).get("value","Check source"),
                "artist":(meta.get("Artist") or {}).get("value","")[:300],
                "width":info.get("width",0),"height":info.get("height",0)})
    return results[:limit* (2 if media_type=="any" else 1)]

@mcp.tool()
def inspect_video_file(file_path: str) -> dict:
    """Inspect a local media file using ffprobe: duration, streams, dimensions and codecs."""
    path=_safe_path(file_path); ffprobe=shutil.which("ffprobe")
    if not ffprobe: raise RuntimeError("ffprobe not found. Install FFmpeg and add its bin folder to PATH.")
    proc=subprocess.run([ffprobe,"-v","error","-show_format","-show_streams","-of","json",str(path)],
        capture_output=True,text=True,timeout=60)
    if proc.returncode: raise RuntimeError(proc.stderr[-2000:])
    data=json.loads(proc.stdout)
    return {"file":str(path),"format":data.get("format",{}),"streams":data.get("streams",[])}

@mcp.tool()
def trim_video_file(input_path: str, output_path: str, start_seconds: float,
                    end_seconds: float, reencode: bool = True) -> dict:
    """Cut a local video section. Re-encoding is accurate; stream-copy is faster but keyframe-limited."""
    source=_safe_path(input_path); output=Path(output_path).expanduser().resolve()
    if output==source or output.suffix.lower() not in (".mp4",".mov",".mkv",".webm"):
        raise ValueError("Choose a different output file with a supported video extension.")
    if start_seconds<0 or end_seconds<=start_seconds: raise ValueError("Invalid trim time range.")
    output.parent.mkdir(parents=True,exist_ok=True)
    cmd=[_ffmpeg(),"-y","-ss",str(start_seconds),"-to",str(end_seconds),"-i",str(source),"-map","0","-c:v"]
    cmd += ["libx264","-preset","medium","-crf","19","-c:a","aac"] if reencode else ["copy"]
    cmd.append(str(output))
    proc=subprocess.run(cmd,capture_output=True,text=True,timeout=1800)
    if proc.returncode: raise RuntimeError(proc.stderr[-3000:])
    return {"output_path":str(output),"bytes":output.stat().st_size}

@mcp.tool()
def add_audio_to_video(input_video: str, audio_file: str, output_path: str,
                       audio_volume: float = 1.0) -> dict:
    """Replace a video's audio with a local soundtrack, looping/trimming it to video duration."""
    video=_safe_path(input_video); audio=_safe_path(audio_file); output=Path(output_path).expanduser().resolve()
    if output in (video,audio) or not 0<=audio_volume<=2: raise ValueError("Use a new output path and volume from 0 to 2.")
    output.parent.mkdir(parents=True,exist_ok=True)
    cmd=[_ffmpeg(),"-y","-i",str(video),"-stream_loop","-1","-i",str(audio),"-map","0:v:0","-map","1:a:0",
         "-c:v","copy","-af",f"volume={audio_volume}","-shortest","-c:a","aac","-b:a","192k",str(output)]
    proc=subprocess.run(cmd,capture_output=True,text=True,timeout=1800)
    if proc.returncode: raise RuntimeError(proc.stderr[-3000:])
    return {"output_path":str(output),"bytes":output.stat().st_size}

@mcp.tool()
def list_saved_projects() -> list[dict]:
    """List saved projects and any finished MP4 exports on this computer."""
    items=[]
    for file in WORK.glob("*/project.json"):
        try:
            p=json.loads(file.read_text(encoding="utf-8")); out=p.get("output")
            items.append({"project_id":p.get("id",file.parent.name),"topic":p.get("topic",""),
                "created_at":p.get("created_at"),"output":out if out and Path(out).exists() else None})
        except (OSError,ValueError): pass
    return sorted(items,key=lambda x:x.get("created_at") or 0,reverse=True)

if __name__ == "__main__":
    mcp.run(transport="stdio")
