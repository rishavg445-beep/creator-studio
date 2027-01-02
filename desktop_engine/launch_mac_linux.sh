#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "CREATOR STUDIO - DESKTOP ENGINE"
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "FFmpeg is required. Install it with your system package manager: https://ffmpeg.org/download.html"
  exit 1
fi
python server.py
