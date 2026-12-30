from __future__ import annotations

import json
import os
from contextlib import asynccontextmanager
import secrets
import sqlite3
import time
import uuid
from pathlib import Path
from typing import Any

from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import JSONResponse
from mcp.server.fastmcp import FastMCP

ROOT = Path(__file__).resolve().parent
DB_PATH = Path(os.environ.get("CREATOR_CLOUD_DB", str(ROOT / "queue.sqlite3")))
TOKEN = os.environ.get("CREATOR_MCP_TOKEN", "")
AGENT_ID = os.environ.get("CREATOR_AGENT_ID", "desktop-worker")
mcp = FastMCP("Creator Studio Remote Video Studio")


@asynccontextmanager
async def lifespan(application: FastAPI):
    # Mounted FastMCP apps need the parent ASGI application's lifespan to start sessions.
    async with mcp.session_manager.run():
        yield


app = FastAPI(title="Creator Studio Remote MCP", version="0.1.0", lifespan=lifespan)


def db() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH, timeout=20)
    con.row_factory = sqlite3.Row
    con.execute("""CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, payload TEXT NOT NULL,
      status TEXT NOT NULL, created REAL NOT NULL, updated REAL NOT NULL,
      result TEXT, error TEXT, worker TEXT
    )""")
    con.execute("""CREATE TABLE IF NOT EXISTS workers (
      id TEXT PRIMARY KEY, last_seen REAL NOT NULL
    )""")
    return con


def check_token(value: str | None) -> None:
    if not TOKEN:
        raise HTTPException(503, "Server is not configured: CREATOR_MCP_TOKEN is missing.")
    supplied = (value or "").removeprefix("Bearer ").strip()
    if not secrets.compare_digest(supplied, TOKEN):
        raise HTTPException(401, "Invalid Creator Studio connector key.")


def enqueue(kind: str, payload: dict[str, Any]) -> dict[str, Any]:
    task_id = str(uuid.uuid4())
    now = time.time()
    with db() as con:
        con.execute("INSERT INTO tasks(id,kind,payload,status,created,updated) VALUES(?,?,?,?,?,?)",
                    (task_id, kind, json.dumps(payload), "queued", now, now))
    return {"task_id": task_id, "status": "queued",
            "message": "Saved in the cloud queue. Your Creator Studio desktop worker must be online to run it."}


def read_task(task_id: str) -> dict[str, Any]:
    with db() as con:
        row = con.execute("SELECT * FROM tasks WHERE id=?", (task_id,)).fetchone()
    if not row:
        raise ValueError("Task not found.")
    return {"task_id": row["id"], "kind": row["kind"], "status": row["status"],
            "created_at": row["created"], "updated_at": row["updated"],
            "result": json.loads(row["result"]) if row["result"] else None,
            "error": row["error"]}


@mcp.tool()
def creator_studio_status() -> dict:
    """Check the remote MCP service and whether a desktop rendering worker has checked in recently."""
    with db() as con:
        latest = con.execute("SELECT MAX(last_seen) AS seen FROM workers").fetchone()
        queued = con.execute("SELECT COUNT(*) AS n FROM tasks WHERE status='queued'").fetchone()["n"]
        active = con.execute("SELECT COUNT(*) AS n FROM tasks WHERE status='running'").fetchone()["n"]
    last = latest["seen"] if latest else None
    return {"service": "online", "worker_last_seen": last,
            "worker_recent": bool(last and time.time() - last < 120),
            "queued_tasks": queued, "running_tasks": active,
            "rendering": "hybrid: local desktop worker"}


@mcp.tool()
def create_video_project(topic: str, language: str = "en", video_format: str = "short",
                         target_minutes: int = 1, style: str = "auto",
                         use_ollama: bool = True) -> dict:
    """Queue topic research, storyboard creation and media matching on the connected desktop engine."""
    if len(topic.strip()) < 3 or len(topic) > 240:
        raise ValueError("Topic must be 3 to 240 characters.")
    if language not in ("en", "hi"):
        raise ValueError("language must be en or hi.")
    if video_format not in ("short", "youtube", "square"):
        raise ValueError("video_format must be short, youtube or square.")
    if not 1 <= target_minutes <= 5:
        raise ValueError("target_minutes must be 1 to 5.")
    return enqueue("create_project", {"topic": topic, "language": language, "format": video_format,
                                      "target_minutes": target_minutes, "style": style,
                                      "use_ollama": use_ollama})


@mcp.tool()
def render_video_project(project_id: str) -> dict:
    """Queue an MP4 render on the connected desktop computer. The computer must be online."""
    if not project_id.strip():
        raise ValueError("project_id is required.")
    return enqueue("render_project", {"project_id": project_id})


@mcp.tool()
def get_task_status(task_id: str) -> dict:
    """Get cloud queue status and the result returned by the desktop rendering worker."""
    return read_task(task_id)


@app.middleware("http")
async def auth_middleware(request: Request, call_next):
    if request.url.path == "/health":
        return await call_next(request)
    # Claude's remote MCP requests and desktop worker API calls are both authenticated.
    try:
        check_token(request.headers.get("authorization"))
    except HTTPException as exc:
        return JSONResponse({"detail": exc.detail}, status_code=exc.status_code)
    return await call_next(request)


@app.get("/health")
def health():
    return {"ok": True, "service": "Creator Studio Remote MCP", "mcp_path": "/mcp"}


@app.post("/agent/claim")
def claim_task(x_agent_id: str = Header(default=AGENT_ID)):
    now = time.time()
    with db() as con:
        con.execute("BEGIN IMMEDIATE")
        con.execute("INSERT INTO workers(id,last_seen) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET last_seen=excluded.last_seen",
                    (x_agent_id, now))
        row = con.execute("SELECT * FROM tasks WHERE status='queued' ORDER BY created LIMIT 1").fetchone()
        if not row:
            con.commit()
            return {"task": None, "server_time": now}
        con.execute("UPDATE tasks SET status='running',worker=?,updated=? WHERE id=?",
                    (x_agent_id, now, row["id"]))
        con.commit()
    return {"task": {"task_id": row["id"], "kind": row["kind"],
                     "payload": json.loads(row["payload"])}, "server_time": now}


@app.post("/agent/result/{task_id}")
async def finish_task(task_id: str, request: Request):
    # The worker sends a small JSON result; no media files are uploaded to the free cloud service.
    body = await request.json()
    now = time.time()
    status = body.get("status", "completed")
    if status not in ("completed", "failed"):
        raise HTTPException(400, "status must be completed or failed")
    result = json.dumps(body.get("result")) if body.get("result") is not None else None
    error = str(body.get("error", ""))[:3000] if status == "failed" else None
    with db() as con:
        cur = con.execute("UPDATE tasks SET status=?,result=?,error=?,updated=? WHERE id=?",
                          (status, result, error, now, task_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Task not found.")
    return {"ok": True, "task_id": task_id, "status": status}


# FastMCP exposes the standard Streamable HTTP transport at /mcp.
app.mount("/mcp", mcp.streamable_http_app())
