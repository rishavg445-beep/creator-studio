# Creator Studio

Creator Studio is evolving into a **local-first, desktop-class video production workstation**. The GitHub Pages site remains a lightweight preview; heavy research, media handling, voice generation and MP4 encoding are moving to a local computer engine.

## Start the desktop engine

The new local engine lives in [desktop_engine](desktop_engine/README.md).

**Windows:** download/clone the repository, open `desktop_engine`, and run `setup_windows.ps1` (PowerShell). It installs the Python environment and attempts to install FFmpeg with winget, then starts the local studio.

**macOS / Linux:** install Python 3.11+ and FFmpeg, then run `./launch_mac_linux.sh`.

The studio opens at `http://127.0.0.1:8765`. Project files and rendered MP4s are stored locally in `desktop_engine/projects/`.

## Current desktop engine capabilities

- Multi-source topic research: Wikipedia search plus current Google News RSS results.
- No hard failure when a topic does not exactly match an encyclopedia article; it returns a clearly labelled outline if sources are unavailable.
- Optional local Ollama story generation (default model setting: `qwen2.5:7b`).
- Scene-by-scene searches for distinct open-licence Wikimedia images and video clips.
- Hindi / English neural narration using Edge TTS (internet connection required; no API key).
- Original ambient music generated locally.
- FFmpeg MP4 rendering with 1080p portrait, landscape or square output.
- A local browser interface and background job progress.

## Important status and limitations

This is the first desktop-engine foundation, not a finished commercial-grade editor. The current storyboard fallback is structured but not equivalent to a research-grounded LLM script. Ollama is optional and requires a capable computer and model download. Neural narration uses a free online TTS endpoint. Wikimedia availability and licences vary by topic; every asset's source and licence should be checked before publishing. If fewer than three distinct assets can be found, export stops rather than silently repeating one image.

The desktop engine has not yet been verified on a range of Windows/macOS/Linux machines. Treat the first release as a test build. It does not remove hardware, network, copyright, or operating-system constraints.

## Existing browser editor

The original GitHub Pages browser editor remains available at:

https://rishavg445-beep.github.io/creator-studio/

It is intended as a lightweight preview/editor. It is not the heavy rendering engine.

## Development

```bash
cd desktop_engine
python -m venv .venv
# Activate the environment, then:
pip install -r requirements.txt
python server.py
```

FFmpeg must be installed separately and available on PATH. For optional local AI scripting, install Ollama, then run:

```bash
ollama pull qwen2.5:7b
```

See [desktop engine setup and troubleshooting](desktop_engine/README.md).
