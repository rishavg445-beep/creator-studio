# Creator Studio Desktop Engine

This is a local-computer production engine. It runs a private web interface on your own machine and performs the heavy work there. It is separate from GitHub Pages.

## Windows quick setup

1. Install Git if you want to clone the repository, or download the repository ZIP from GitHub.
2. Open the extracted repository folder, then open `desktop_engine`.
3. Right-click `setup_windows.ps1` and choose **Run with PowerShell**. If Windows blocks the script, open PowerShell in this folder and run:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\setup_windows.ps1
   ```
4. The setup script attempts to install Python 3.12 and FFmpeg using winget, creates a virtual environment, installs Python packages, and starts the local server.
5. Open `http://127.0.0.1:8765` if the browser does not open automatically.

If winget is unavailable, install Python 3.11+ and FFmpeg manually, then run `launch_windows.bat`.

## macOS / Linux

Install Python 3.11+ and FFmpeg using your system package manager. In Terminal:

```bash
cd desktop_engine
chmod +x launch_mac_linux.sh
./launch_mac_linux.sh
```

Open `http://127.0.0.1:8765`.

## Optional local AI model

For better story structure, install [Ollama](https://ollama.com/) and download a model:

```bash
ollama pull qwen2.5:7b
```

The engine checks the local Ollama service. By default it asks for `qwen2.5:7b`; set `CREATOR_OLLAMA_MODEL` to another installed model if needed. Model download can be several gigabytes. If Ollama is not running, the app still creates a basic fallback storyboard.

## What happens locally

- Research references and media are downloaded to `projects/<project-id>/`.
- Narration is generated through Edge TTS; this needs an internet connection but no API key.
- Background music is synthesised locally.
- FFmpeg encodes the MP4 on the computer.
- Nothing is uploaded to a Creator Studio cloud account.

## System requirements

There is no universal "unrestricted" mode. The computer still needs enough RAM, disk space, supported FFmpeg codecs and a stable network connection. As a practical target for experimenting with a 7B Ollama model, use a modern 8-core CPU, 16–32 GB RAM, SSD storage and ideally a dedicated GPU with 8 GB+ VRAM. The renderer can still encode without a GPU, but it will be slower.

## Current known limitations

- Research sources are Wikipedia search and Google News RSS, not a paid news database.
- Story generation without Ollama is a structured outline, not a fact-checked finished script.
- Media discovery uses Wikimedia Commons; availability depends on topic. Licences and attribution must be checked before publishing.
- The renderer requires at least three distinct assets. It does not duplicate one image to fake a multi-scene video.
- Scene visuals may be a mixture of actual Commons video clips and still images with slow motion.
- The current UI is a first desktop engine, not a full timeline editor. Fine-grained clip editing, captions/subtitle styling, advanced sound design, YouTube analytics integration, and batch production are future stages.
- Do not expose port 8765 to the public internet. It is intentionally bound to localhost.

## Troubleshooting

**FFmpeg missing:** install FFmpeg and ensure `ffmpeg` is on PATH, then restart the server.

**No Ollama model:** install Ollama, run `ollama pull qwen2.5:7b`, and restart the server.

**No article found:** the engine no longer stops just because there is no exact Wikipedia title. It can still make an outline, but verify facts independently.

**Not enough visuals:** use a narrower topic with visible physical subjects, or wait for the next stage that supports user-supplied media and additional stock libraries.

**Voice missing:** Edge TTS requires internet access. The export will still attempt to render with the generated music and report whether narration was available.


## Claude Desktop MCP connection

To connect this local production engine to Claude Desktop, follow [CLAUDE_MCP_SETUP.md](./CLAUDE_MCP_SETUP.md). Run `install_claude_mcp.ps1` from this folder. It installs the MCP SDK, safely backs up and updates Claude Desktop's configuration, and registers the `creator-studio` local MCP server. Claude can then create storyboards, start local MP4 renders, inspect local video files, trim footage and replace a soundtrack. The MCP server starts the local engine automatically when Claude first calls a tool.
