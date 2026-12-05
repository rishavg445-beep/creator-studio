# Creator Studio

A mobile-first browser studio for researching topics, writing short-video storyboards, collecting open media, recording narration and preparing edits.

## Live app

https://rishavg445-beep.github.io/creator-studio/

## Current capabilities

- Automatic starter topic ideas and manual topic entry.
- Wikipedia research and Wikimedia Commons image discovery.
- Editable five-scene storyboards and browser speech preview.
- Mobile timeline for uploaded videos, photos, audio and text cards.
- Clip selection, ordering, deletion, trim-in/trim-out, captions and aspect-ratio settings.
- Record a voiceover from the phone microphone and add it to the edit timeline.
- Attach recorded narration to the storyboard WebM export where browser audio capture is supported.
- Download recorded voiceover and JSON edit plan.
- Render the manual timeline locally to MP4 with Mediabunny/WebCodecs on supported modern browsers (short projects; no upload or API key).
- Optional Shotstack cloud MP4 rendering through the included Cloudflare Worker gateway.

## Honest export limitations

The storyboard exporter creates a browser-rendered WebM video. The manual timeline now has an experimental local MP4 export using Mediabunny/WebCodecs, designed for short clips on supported phones. Hardware, codec and memory support varies by browser; the 60-second local limit is deliberate. Browser speech synthesis is a preview only; the downloadable voiceover is made by recording the user's microphone. AI-generated narration from a local TTS model, stock-video API integration, persistent cloud projects and a self-hosted FFmpeg renderer are not enabled by default. An optional Shotstack cloud-render gateway is included under worker/; it requires your own Shotstack account/key and a deployed Cloudflare Worker. The editor can upload timeline assets and request MP4 output through that gateway.

A production cloud renderer needs a server-side service and credentials. Do not put API keys in this public repository or browser JavaScript. See [Open-source stack and licence review](docs/OPEN_SOURCE_STACK.md) and [Deployment setup](docs/DEPLOYMENT_SETUP.md). The optional [Cloudflare render gateway](worker/README.md) keeps the Shotstack key server-side.

## Recommended architecture

- Frontend: Vite + vanilla JavaScript, hosted on GitHub Pages.
- Media/edit model: portable JSON timeline.
- Local narration: browser microphone recording; optional local TTS engines are evaluated in the stack guide.
- Rendering: FFmpeg on a controlled server or a hosted render API behind a secure server-side gateway.
- Research and discovery: public sources, with human review and source references.
- Media: Wikimedia Commons and licensed stock providers; retain creator, licence and source URL.

## Local development

Requires Node.js 22 or later:

    npm install
    npm run dev
    npm run build

## Hosting

GitHub Pages deploys the static browser app. It is not a backend or video-rendering server.

## License

The Creator Studio code is MIT. Third-party tools and models retain their own licences; see the stack guide before bundling or redistributing them.

## Guided production workflow

Creator Studio is organised as a five-step mobile-first journey: **Topic → Research → Visuals → Story → Finish**. Research uses public Wikipedia endpoints; visual discovery uses Wikimedia Commons and the selected images are passed into the editor timeline with credit information. The quick storyboard preview is WebM. For the final MP4, use the local Mediabunny/WebCodecs renderer in the Finish step. Record your own narration in the voiceover studio to include an actual audio track. Browser speech synthesis is preview-only; it is not presented as a downloadable voice track.

Pixabay is documented as an optional source, not a required dependency. A free API key can be requested from Pixabay, but its documented caching, rate and attribution rules apply. No Pixabay key is committed to this repository.
