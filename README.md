# Creator Studio

A free, open-source, mobile-first browser studio for researching topics, writing short-video storyboards, and editing your own media.

## Live app

https://rishavg445-beep.github.io/creator-studio/

## Current status — Stage 1

The app now includes:
- Automatic starter topic ideas and manual topic entry.
- Wikipedia research and Wikimedia Commons image discovery.
- Editable five-scene storyboards and browser voice preview.
- A mobile-friendly editing timeline for uploaded videos, photos, audio and text cards.
- Clip selection, ordering, deletion, trim-in/trim-out values, captions and aspect-ratio settings.
- Storyboard-to-timeline import.
- Downloadable JSON edit plans.

**Important:** Stage 1 does not yet render a finished MP4 from the new timeline. The older canvas recorder remains a separate basic WebM slideshow export. Stage 2 will add reliable rendering, embedded narration, audio mixing, stock video and export quality checks.

## Architecture direction

- Frontend: Vite + vanilla JavaScript, hosted on GitHub Pages.
- Editing model: portable timeline JSON, designed to map to a cloud renderer.
- Planned renderer: Shotstack cloud rendering behind a secure server-side gateway; evaluate FFmpeg as a self-hosted rendering option.
- Browser-side FFmpeg/WASM is not the default export path because encoding long/high-resolution videos on mobile devices can be slow and memory intensive.
- Hyperframes can be used for motion-graphics scenes, titles and animated explainers rather than as the core timeline editor.
- Voice generation and media providers will be selected in Stage 2 after licensing, reliability, language support and pricing checks.

## Local development

Requires Node.js 22 or later:

```sh
npm install
npm run dev
npm run build
```

## Hosting

GitHub Pages deployment is configured through GitHub Actions. No Vercel account is required.

## License

MIT. See [LICENSE](LICENSE).
