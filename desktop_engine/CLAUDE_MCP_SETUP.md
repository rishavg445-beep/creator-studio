# Claude Video Studio — Windows local MCP setup

This adds a local Model Context Protocol (MCP) server to Creator Studio. Claude Desktop starts the MCP process; the MCP process starts the private FastAPI video engine on demand. FFmpeg and Edge TTS run from this Windows computer.

## Connected capabilities

- Topic research and storyboard generation through the existing Creator Studio engine.
- Wikimedia Commons image/video discovery. Check each asset's licence and attribution.
- Edge TTS narration and FFmpeg MP4 rendering through the existing producer.
- Local media inspection with ffprobe.
- Local video trimming and soundtrack replacement with FFmpeg.
- Project listing, job progress and saved project retrieval.

The MCP server uses standard input/output (stdio). Claude Desktop launches it. Do not double-click mcp_server.py. Its stdout is reserved for MCP messages; engine diagnostics are written to engine.log.

## Requirements

- Windows 10/11.
- Python 3.11 or newer.
- FFmpeg installed and available on PATH (both ffmpeg and ffprobe).
- Claude Desktop.
- Internet for research, Commons downloads and Edge TTS.
- Optional: Ollama and a local model for stronger storyboard writing. Without Ollama, the existing fallback storyboard is used.

## Install

1. Download the branch ZIP from:
   https://github.com/rishavg445-beep/creator-studio/tree/feature/claude-mcp-video-studio
2. Extract it to a permanent folder, for example C:\CreatorStudio. Do not move the folder after connecting Claude.
3. Install Python 3.11+ and FFmpeg. During Python installation, enable Add Python to PATH.
4. Open the desktop_engine folder.
5. Right-click install_claude_mcp.ps1 and choose Run with PowerShell. If blocked, open PowerShell in this folder and run:
   powershell -ExecutionPolicy Bypass -File .\install_claude_mcp.ps1
6. Completely quit Claude Desktop, then reopen it.
7. In Claude Desktop, open Settings → Developer. Confirm creator-studio appears and is running. If not, inspect Claude's MCP logs and desktop_engine\engine.log.

The installer adds only the creator-studio entry to Claude's existing mcpServers configuration and makes a timestamped backup first.

## First test in Claude

Ask Claude:

"Check Creator Studio engine status. Then create a one-minute English short about how deep-sea creatures produce light. Show me the storyboard and visual assets before rendering."

Claude should call engine_status, create_video_project and get_video_project. Review the storyboard and ask Claude to render when ready by calling render_video_project.

The MP4 is saved under:
desktop_engine\projects\<project-id>\creator-studio-final.mp4

Claude can also call inspect_video_file, trim_video_file and add_audio_to_video for files you provide by full local path.

## MCP tools exposed

- engine_status
- create_video_project
- get_job_status
- wait_for_job
- get_video_project
- render_video_project
- search_media
- inspect_video_file
- trim_video_file
- add_audio_to_video
- list_saved_projects

## Important boundaries in this first integration

This is a real local MCP connection and real local FFmpeg rendering, not a cloud mock-up. It is not yet a full non-linear editor with arbitrary multi-track timeline manipulation. The existing automatic producer uses its current research/storyboard/Commons/Edge-TTS/FFmpeg pipeline. The new MCP editing tools inspect, trim and replace a soundtrack; richer timeline operations and Remotion composition tools are the next implementation stage.

Media search is not a blanket licence. Claude should return source URLs and licence metadata and must not imply every Commons item is cleared for commercial use. Edge TTS is a network service and requires internet; it is not an offline voice model. FFmpeg runs locally. Hardware acceleration is used only if the existing renderer detects supported NVIDIA NVENC; otherwise CPU encoding is used.

## Troubleshooting

- creator-studio is not listed: check %APPDATA%\Claude\claude_desktop_config.json for the creator-studio entry, then fully restart Claude Desktop.
- MCP process fails: verify .venv\Scripts\python.exe and mcp_server.py exist. Re-run the installer.
- FFmpeg missing: open a new PowerShell window and run ffmpeg -version and ffprobe -version.
- Engine will not start: inspect desktop_engine\engine.log; make sure port 8765 is not already occupied.
- Narration missing: Edge TTS needs internet. Check the render job result before assuming a voice track was created.
- Claude cannot access a file: use its full Windows path, such as C:\Users\YourName\Videos\clip.mp4.

## Security

The HTTP engine remains bound to 127.0.0.1 and should not be exposed to the public internet. The editing tools accept local file paths for the explicit editing operations; only provide paths to files you want Claude to inspect or modify. Output files are written to the path you specify.
