# Open-source video and voiceover stack

This is a curated integration shortlist, not a request to copy entire repositories into Creator Studio. Pin versions, test on Android Chrome, and review code, model, font, music and asset licences separately.

## Recommended building blocks

| Project | GitHub | Role | Decision |
|---|---|---|---|
| FFmpeg | https://github.com/FFmpeg/FFmpeg | Encoding, muxing, transcoding, audio mixing and subtitle burn-in | Core server-side render engine. LGPL/GPL obligations depend on build configuration and enabled components. |
| Mediabunny | https://github.com/Vanilagy/mediabunny | Browser media demuxing/muxing and WebCodecs workflows | Evaluate for browser-side media tasks; mobile codec support varies. MPL-2.0. |
| ffmpeg.wasm | https://github.com/ffmpegwasm/ffmpeg.wasm | FFmpeg in the browser | Optional fallback only; high memory and CPU use on phones. Check the FFmpeg build licence. |
| Remotion | https://github.com/remotion-dev/remotion | Programmatic React video compositions and server rendering | Strong for templated explainers, not the manual timeline core. Review current company/team licence before use. |
| Motion Canvas | https://github.com/motion-canvas/motion-canvas | Animated diagrams, charts and motion graphics | Good for animated explainers; MIT. |
| HyperFrames | https://github.com/heygen-com/hyperframes | HTML/CSS/GSAP-driven motion graphics | Use for designed scenes and kinetic typography, not as a full timeline editor. Verify upstream licence/version. |
| MoviePy | https://github.com/Zulko/moviepy | Python editing and composition | Useful for simple server-side assembly; MIT. FFmpeg performs the encoding. |
| OpenScript | https://github.com/ishan-parihar/openscript | Agentic editing pipeline with timeline, TTS, FFmpeg and transcription | Study its architecture and adapters; early-stage, not a drop-in dependency. Repository licence is MIT. |
| OpenScene | https://github.com/Theorvane/OpenScene | Local-first AI-assisted desktop editor | Useful feature reference, but desktop-first rather than mobile web core. Check upstream branch and licence before reuse. |
| OpenMontage | https://github.com/OpenMontageInc/OpenMontage | Agentic production pipelines, narration and open media | Architecture reference only unless AGPL-3.0 obligations are deliberately accepted. Do not copy into the MIT app by default. |

## Narration and speech tools

| Project | GitHub | Role | Notes |
|---|---|---|---|
| Piper | https://github.com/rhasspy/piper | Fast local neural text-to-speech | Engine is MIT; each voice model has its own model card/licence. Check Hindi voice availability and commercial terms per voice. |
| Kokoro | https://github.com/hexgrad/Kokoro-82M | Lightweight neural TTS model | Model is Apache-2.0; browser use requires a compatible runtime and a sizeable model download. Check language and voice support. |
| Kokoro.js | https://github.com/hexgrad/kokoro | Run Kokoro from JavaScript | Browser-side local TTS candidate; benchmark memory and Hindi/Hinglish support on mid-range Android. |
| Transformers.js | https://github.com/huggingface/transformers.js | Run supported ML models in browser | Apache-2.0; check model weights and model licences separately. |
| whisper.cpp | https://github.com/ggml-org/whisper.cpp | Speech recognition and transcription | MIT; can produce transcript/caption data. Model files are separate downloads. |
| Whisper | https://github.com/openai/whisper | Speech recognition and transcription | MIT code; server-side transcription candidate. Model/runtime size makes phone-only execution less attractive. |
| TTS Studio | https://github.com/clowerweb/tts-studio | Browser UI for Piper/Kokoro/Kitten engines | Reference for local voice selection; inspect dependency and model licences before adopting. |

## Media discovery and reusable assets

- Wikimedia Commons API: https://commons.wikimedia.org/wiki/Commons:API — retain file page, creator, licence and attribution.
- Pexels API: https://www.pexels.com/api/ — API key and provider terms apply.
- Pixabay API: https://pixabay.com/api/docs/ — API key and provider terms apply.
- NASA media: https://images.nasa.gov/ — check each asset's usage notes and third-party credits.
- Internet Archive: https://archive.org/developers/ — verify rights at item/file level; public access is not proof of reuse rights.
- vidIQ analytics are not automatically callable from a static website. Use the connected ChatGPT vidIQ workflow or an authorised API; never scrape private creator analytics.

## Integration order

1. Keep the web app lightweight: media bin, timeline, script, voiceover, captions and project JSON.
2. Use browser microphone recording and local preview as no-key fallbacks.
3. Evaluate Piper/Kokoro local TTS only after measuring first-load size, Hindi/Hinglish quality, Android RAM and each voice model's licence.
4. Use FFmpeg server-side for final MP4, audio ducking, subtitles and compatibility.
5. Add a secure upload/render gateway only after choosing hosting, storage, retention and cost limits.
6. Use Motion Canvas/HyperFrames for animated scenes; use Remotion only after its licence terms are acceptable.
7. Run render validation: dimensions, duration, audio peaks, subtitle timing, black frames, missing assets and attribution.

## Licence and safety rules

- Do not copy third-party repositories wholesale merely because they are public on GitHub.
- Keep upstream licence and copyright notices with copied or modified code.
- Check model weights and individual TTS voice licences, not just the engine's code licence.
- Check each music track, stock clip and photograph at the asset level.
- Never expose provider secrets in browser code, GitHub Pages or public workflow logs.
- Ask before uploading private media to a third-party render service.

## Production workflow: recommended upstream inspiration

These repositories are selected as references for each stage. Creator Studio should borrow focused components and design patterns, not blindly import entire apps. Every dependency and asset needs a licence review before copying or shipping.

| Production stage | GitHub project | What to learn or reuse | Fit for this project |
|---|---|---|---|
| Topic research | [DeepQuery](https://github.com/krishhlogan/deepQuery) | Planner → search → analyst → writer pipeline, cited research and reflection loops; can run with Ollama and DuckDuckGo without cloud LLM keys | Architecture reference only. Docker + local LLM setup is too heavy to run inside the phone browser. Keep the lightweight public-source research path as default. |
| Script/story | [OpenScript](https://github.com/ishan-parihar/openscript) | Storyboard and agentic script-to-timeline concepts | Study the schema and workflow; keep human-editable scripts and source citations in this app. |
| Media discovery | [Pixabay API](https://pixabay.com/api/docs/) + [Wikimedia Commons API](https://commons.wikimedia.org/wiki/Commons:API) | Real photos and video clips with creator/source metadata | Commons is the no-key default. Pixabay key is free to request, but the API has rate limits, caching and attribution requirements. Keep it optional. |
| Narration | [TTS Studio](https://github.com/opengptloop/tts-studio), [Free TTS](https://github.com/muteebdeva/free-tts), [Kokoro](https://github.com/hexgrad/Kokoro-82M), [Piper](https://github.com/rhasspy/piper) | Local voice generation, voice catalogue, model download/caching and chunked speech | Evaluate Kokoro/Piper models per language and voice licence. The browser should not download a large model until the user chooses it. Recorded voice and browser speech preview remain fallbacks. |
| Timeline/editor | [Cutaway](https://github.com/S07K/cutaway), [brainCUT](https://github.com/swimmingbrain/braincut) | Local-first editing UX, multi-track timeline, WebGL preview, undo/redo, captioning, project persistence and export | Strongest design/architecture references. Both are much larger apps; don't transplant their whole frameworks into the current mobile-first Vite app. |
| Browser media/export | [Mediabunny](https://github.com/Vanilagy/mediabunny), [FFmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm) | WebCodecs MP4 muxing and browser-side conversion | Mediabunny is the primary local export path. FFmpeg.wasm is a heavy fallback and should not be the default on mid-range phones. |
| Motion graphics | [Motion Canvas](https://github.com/motion-canvas/motion-canvas), [elah](https://github.com/elahlabs/elah) | Animated typography, diagrams, scene composition and editable motion | Use selectively for branded scenes and explainer graphics. |
| Final render validation | [FFmpeg](https://github.com/FFmpeg/FFmpeg) | Audio mixing, loudness checks, subtitle burn-in, codec compatibility, black-frame and duration checks | Use when a self-hosted render environment is available. Do not make a paid cloud render service mandatory. |

### Pixabay API: cost and restrictions

Pixabay documents a default allowance of 100 requests per 60 seconds. Results must be cached for 24 hours, and search UI must credit Pixabay. Image URLs may be used temporarily for displaying results but cannot be permanently hotlinked; videos can be embedded, though storing them is recommended. A key is required for both image and video search. See the official [Pixabay API documentation](https://pixabay.com/api/docs/).

Never put a shared API key in the public Vite frontend or GitHub. The preferred no-key default remains Wikimedia Commons. If a personal Pixabay key is added later, keep it optional and route it through a server-side proxy for any public multi-user deployment.

### Design principle

The production flow is a single five-step guided journey: Topic → Research → Visuals → Story → Finish. Show one active step at a time, preserve progress when moving backwards, and make the final MP4 export the primary action. Advanced cloud rendering belongs behind an optional disclosure, not in the main workflow.
