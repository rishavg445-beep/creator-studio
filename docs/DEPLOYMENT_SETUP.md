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