# Creator Studio — Remote Claude MCP (Hybrid / Free)

This adds a remote Streamable HTTP MCP endpoint while retaining the existing local stdio MCP server. The website remains the existing GitHub Pages app. The remote MCP gateway is deployed separately because GitHub Pages only serves static files.

## Architecture

- **Website:** existing GitHub Pages deployment.
- **Remote MCP:** FastAPI + FastMCP service in `remote_mcp/`, deployed to Render's free web service.
- **Local worker:** `desktop_engine/remote_worker.py` polls the remote queue over HTTPS.
- **Rendering:** the existing desktop engine, Edge TTS and FFmpeg run on your computer. Your computer must be on and the worker window must remain open.
- **Local MCP:** `desktop_engine/mcp_server.py` and its Claude Desktop installer remain unchanged.

The free web service may sleep when idle and wake slowly. Free hosting is not a permanent render server and does not supply a GPU. The queue database is SQLite on the host filesystem; free instances may have ephemeral storage/restarts, so treat queued tasks as temporary. Completed MP4 files remain on your computer; they are not uploaded to the cloud.

## Deploy

1. Push this branch to GitHub.
2. Open Render and choose **New > Blueprint**. Connect this repository and select the branch `feature/claude-mcp-video-studio`.
3. Render reads `remote_mcp/render.yaml` and creates `creator-studio-remote-mcp`.
4. In the Render service's Environment page, copy the generated `CREATOR_MCP_TOKEN` value. Keep it private.
5. Wait for the service to become Live. Its service URL will look like `https://YOUR-SERVICE.onrender.com`.
6. Test `https://YOUR-SERVICE.onrender.com/health`. The Claude connector URL is that same origin plus `/mcp`.

## Connect Claude

In Claude, open **Customize > Connectors > Add custom connector**. Give it the name **Creator Studio** and enter:

`https://YOUR-SERVICE.onrender.com/mcp`

Choose **API key** authentication and **Authorization: Bearer**. Paste the generated `CREATOR_MCP_TOKEN`, then save/connect. Claude's remote connector must be publicly reachable over HTTPS port 443. A remote connector is separate from the local stdio server. See Anthropic's current instructions: https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp

## Start the local rendering worker (Windows)

1. Install Creator Studio and its existing local engine using the instructions in `desktop_engine/README.md`.
2. Open PowerShell in the `desktop_engine` folder.
3. Run `./start_remote_worker.ps1`.
4. Paste the Render service base URL (without `/mcp`) and the secret token when asked.
5. Keep this PowerShell window open. It starts the local engine automatically, checks the cloud queue every few seconds and runs research/render jobs on your computer.

For the first local MCP connection, keep using `install_claude_mcp.ps1`. Both local and remote MCP entries can coexist in Claude; on Claude Free, the account may allow only one custom remote connector, but the local stdio entry is separate.

## Available remote tools

- `creator_studio_status`
- `create_video_project`
- `render_video_project`
- `get_task_status`

The remote tools enqueue work. They do not claim a job is finished until the desktop worker reports its result.

## Security and limitations

- Never commit the connector token to GitHub or paste it into public issues.
- The remote service accepts authenticated MCP and worker calls only; `/health` is public for host health checks.
- Do not expose the local engine's port 8765 to the internet.
- Only one personal worker is assumed in this initial build; it is not a multi-user hosted SaaS.
- This is an integration foundation, not a complete multi-track NLE. Existing engine limitations (source availability, Edge TTS network dependence, FFmpeg codecs, optional Ollama) still apply.
- Render free services may sleep and free filesystem data may be lost. Do not use this as permanent storage or a guaranteed always-on queue.
- The endpoint is not live until you deploy the blueprint and set its generated secret. A repository commit alone cannot create a Render account/service or publish a domain.
