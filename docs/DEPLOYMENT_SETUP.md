# Deployment and production services

## What GitHub Pages can do

GitHub Pages hosts the static Creator Studio interface. It cannot safely store provider secrets, receive private uploads as a durable media store, run FFmpeg, or execute a persistent render queue.

## Current free/local path

- Use topic research and public Wikimedia image search in the browser.
- Upload media from the phone.
- Record narration with the phone microphone.
- Preview narration using the browser speech engine.
- Export the current storyboard as WebM and download an edit-plan JSON.
- Keep original media files alongside the edit plan; JSON does not contain the actual media.

## Full MP4 path (requires a backend)

1. A server-side API validates a project and creates a private render job.
2. The browser uploads selected media to private object storage using short-lived signed upload URLs.
3. The worker checks file types, size limits and ownership, then sends a render manifest to FFmpeg or a cloud render provider.
4. The worker stores job status and logs; the browser polls for completion.
5. The finished MP4 is placed in private object storage and returned through a time-limited download URL.
6. The app offers deletion and retention controls for uploaded media.

Possible hosting: Cloudflare Workers + R2 for a small API/storage layer, or a Node service plus object storage. GitHub Actions can run controlled batch jobs but is not a user-facing media server.

## Hosted renderer secrets and cost

No secrets are committed in this repository. If a hosted renderer such as Shotstack is selected, the owner must create an account, review current pricing/limits, and add the API key to server-side secret storage. Never put it in Vite client variables, source files or public GitHub Actions logs.

Shotstack documentation:
- Studio SDK: https://shotstack.io/docs/guide/studio-sdk/
- Edit API: https://shotstack.io/docs/api/

The same edit model can be used in Studio and submitted to the cloud Edit API. Rendering is a hosted service and may incur charges.

## Release gate

Do not call the product a complete MP4 editor until all of these are tested on a real Android phone:
- Import and preview video/audio/photo assets.
- Trim and arrange at least three video clips.
- Narration audio is present and synchronized in final output.
- Music ducking and subtitle timing are correct.
- MP4 opens in Android Gallery and common social apps.
- Failed renders can be retried without duplicate charges.
- Source/asset credits are included.
- Uploaded files can be deleted and retention is documented.

## Optional cloud MP4 renderer

A Cloudflare Worker gateway is included under `worker/`. It keeps the Shotstack API key server-side and exposes signed media upload, source status, render creation and render status routes. The editor can use it to upload video/photo/audio files, build a timeline edit, and retrieve an MP4.

To activate it:
1. Create a Shotstack account and review its current pricing, free sandbox limits and data-processing terms. Use the stage key for testing.
2. Deploy `worker/` as a Cloudflare Worker using its `wrangler.toml`.
3. Configure the Worker secrets `SHOTSTACK_API_KEY` and `APP_ACCESS_TOKEN`.
4. Keep `SHOTSTACK_ENV=stage` initially and set `ALLOWED_ORIGIN` to the exact Creator Studio origin.
5. In Creator Studio, enter the Worker URL and the app access token in Cloud MP4 export.
6. Test with non-sensitive sample media first. Shotstack's Ingest API source files are publicly accessible to anyone with their direct URL until deleted; the app asks for confirmation and attempts to delete uploaded sources after a successful render.

The app access token is visible to the person using their own browser. This Worker is a personal/private deployment starter, not a public multi-user authentication system. Before launching a public service, add proper user authentication, rate limits, per-user quotas, abuse protection, and private asset storage.

The Worker does not make Shotstack free or remove its service dependency. The local editor and microphone recording continue to work without it; cloud MP4 export is optional.


## On-device MP4 option

The editor includes a no-key local MP4 export path powered by Mediabunny/WebCodecs. It runs on the phone and does not upload media. It is limited to short edits (60 seconds) and requires a browser with compatible video/audio encoders. If the browser cannot encode MP4 or the device runs out of memory, use the optional cloud renderer or shorten the edit. This is an experimental mobile path and should be tested on the target Android device before relying on it for production.
