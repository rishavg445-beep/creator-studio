from __future__ import annotations

import os
import subprocess
import sys
import time
import traceback
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parent
CLOUD_URL = os.environ.get("CREATOR_REMOTE_MCP_URL", "").rstrip("/")
TOKEN = os.environ.get("CREATOR_MCP_TOKEN", "")
ENGINE_URL = os.environ.get("CREATOR_STUDIO_URL", "http://127.0.0.1:8765").rstrip("/")
AGENT_ID = os.environ.get("CREATOR_AGENT_ID", "creator-studio-desktop")


def headers() -> dict[str, str]:
    return {"Authorization": f"Bearer {TOKEN}", "X-Agent-Id": AGENT_ID}


def engine_request(method: str, path: str, **kwargs: Any) -> dict:
    response = requests.request(method, ENGINE_URL + path, timeout=kwargs.pop("timeout", 90), **kwargs)
    response.raise_for_status()
    return response.json()


def ensure_engine() -> None:
    try:
        if requests.get(ENGINE_URL + "/api/health", timeout=2).ok:
            return
    except requests.RequestException:
        pass
    log = open(ROOT / "engine.log", "a", encoding="utf-8")
    subprocess.Popen([sys.executable, str(ROOT / "server.py")], cwd=str(ROOT),
                     stdin=subprocess.DEVNULL, stdout=log, stderr=subprocess.STDOUT,
                     creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    for _ in range(30):
        time.sleep(1)
        try:
            if requests.get(ENGINE_URL + "/api/health", timeout=2).ok:
                return
        except requests.RequestException:
            pass
    raise RuntimeError("Could not start the local video engine. Check desktop_engine/engine.log.")


def wait_local(job_id: str, timeout: int = 1800) -> dict:
    end = time.time() + timeout
    while time.time() < end:
        job = engine_request("GET", f"/api/jobs/{job_id}", timeout=30)
        if job.get("status") in ("completed", "failed"):
            return job
        time.sleep(3)
    return engine_request("GET", f"/api/jobs/{job_id}", timeout=30)


def run_task(task: dict) -> dict:
    kind, payload = task["kind"], task["payload"]
    if kind == "create_project":
        created = engine_request("POST", "/api/projects", json=payload)
        job_id = created.get("job_id")
        if not job_id:
            return created
        final = wait_local(job_id)
        if final.get("status") == "failed":
            raise RuntimeError(final.get("error") or final.get("message") or "Local research job failed.")
        return {"local_job": final, "project_id": final.get("project_id"),
                "project": engine_request("GET", f"/api/projects/{final['project_id']}")
                if final.get("project_id") else None}
    if kind == "render_project":
        started = engine_request("POST", "/api/render", json={"project_id": payload["project_id"]})
        job_id = started.get("job_id")
        final = wait_local(job_id) if job_id else started
        if final.get("status") == "failed":
            raise RuntimeError(final.get("error") or final.get("message") or "Local render job failed.")
        return final
    raise ValueError(f"Unsupported task kind: {kind}")


def main() -> None:
    if not CLOUD_URL.startswith("https://") or not TOKEN:
        raise SystemExit("Set CREATOR_REMOTE_MCP_URL (https://...) and CREATOR_MCP_TOKEN first.")
    ensure_engine()
    print("Creator Studio remote worker is running. Keep this window open while you want renders to run.")
    while True:
        try:
            response = requests.post(CLOUD_URL + "/agent/claim", headers=headers(), timeout=30)
            response.raise_for_status()
            task = response.json().get("task")
            if not task:
                time.sleep(5)
                continue
            print(f"Running {task['kind']} task {task['task_id']}...")
            try:
                result = run_task(task)
                body = {"status": "completed", "result": result}
            except Exception as exc:
                traceback.print_exc()
                body = {"status": "failed", "error": str(exc)}
            done = requests.post(CLOUD_URL + f"/agent/result/{task['task_id']}",
                                 headers=headers(), json=body, timeout=30)
            done.raise_for_status()
            print(f"Task {task['task_id']}: {body['status']}")
        except KeyboardInterrupt:
            break
        except Exception as exc:
            print(f"Worker connection issue: {exc}. Retrying in 15 seconds.")
            time.sleep(15)


if __name__ == "__main__":
    main()
