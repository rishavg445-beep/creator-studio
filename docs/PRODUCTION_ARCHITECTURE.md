# Creator Studio — Production Architecture

Status: architecture baseline approved for mixed-topic, vertical videos under 60 seconds. Stage 1 mobile timeline foundation implemented on branch `stage-1-mobile-editor`.

## Product target

A mobile-first workflow that turns a topic into a researched, narrated, visually coherent 9:16 short video. Supported editorial modes: documentary, news explainer, and educational. Topic entry must support both automatic suggestions and manual input.

Default finished-video target: 45–55 seconds (hard maximum 59 seconds), 1080 × 1920 where the renderer supports it.

## Core production pipeline

1. **Discover** — Offer automatic topic leads and manual topic entry. Topic suggestions are ranked by timeliness, audience interest, source availability, visual potential, and originality. If a trend service is unavailable, show cached/editorial fallback ideas and keep manual entry working.
2. **Research** — Gather multiple independent sources. Prefer primary sources (official statements, research papers, datasets, filings) and reputable reporting. Separate verified facts, disputed claims, and interpretation. Record title, publisher, publication date, URL, and the exact claim supported.
3. **Script** — Write a short hook, a clear narrative, and a memorable close. Target 90–125 spoken words for a typical 45–55 second narration; adjust for language and speaking pace. Do not invent quotes, statistics, or eyewitness details.
4. **Storyboard** — Break narration into 10–14 visual beats, usually 3–5 seconds each. Every beat has narration, visual intent, asset type, source/credit, and transition. Match visuals to the claim; never use generic footage as if it depicts the actual event.
5. **Asset collection** — Prefer real stock footage and authentic photographs. Candidate sources: vidIQ B-roll search, Pexels/Pixabay (with their API credentials and licence terms), Wikimedia Commons, and official public-domain/open-media libraries. Keep creator, source-page URL, licence, and attribution text for every asset. Use AI-generated footage only for illustrative scenes where real footage is unavailable, and label/avoid presenting it as documentary evidence.
6. **Audio** — Generate narration in the selected language, then add a restrained royalty-free music bed and optional sound design. Narration remains intelligible; music is ducked under speech.
7. **Edit and render** — Assemble footage, narration, music, captions, lower-thirds, and transitions into one vertical MP4. Change visuals every 3–4 seconds in Shorts unless a deliberate hold is justified. Avoid repeated stills, template-like slideshows, and excessive text.
8. **Quality control** — Check runtime, aspect ratio, audio clipping, subtitle spelling, factual claims, asset relevance, attribution, and opening-hook strength. Show a preview before publishing.
9. **Export** — Deliver MP4 plus a source/credit list and research references. Publishing is a separate user-approved action.

## Integration boundary (important)

The existing website is a static Vite app hosted on GitHub Pages. A static page cannot securely call ChatGPT's private vidIQ connector or hold secret API keys. The connected vidIQ tools are available to the ChatGPT assistant in this workflow, not automatically to JavaScript running on GitHub Pages.

Therefore the first production release uses a **ChatGPT-assisted production bridge**:
- Creator Studio collects topic, language, audience, story angle, and scene/asset preferences.
- It exports a structured production brief that can be handed to the assistant.
- The assistant uses available research, vidIQ B-roll, voiceover, music, and composition tools, then returns a rendered video and credits.
- The app remains the mobile-friendly planning and review surface; it must not display fake progress or claim an MP4 exists before a render is complete.

A future direct in-app renderer requires a secure server-side gateway (for example, a serverless worker) and provider APIs that explicitly support it. Secrets must live server-side, never in browser code or a public GitHub repository. vidIQ's ChatGPT connector must not be assumed to be a callable public API.

## Current integration facts and constraints

- GitHub repository: `rishavg445-beep/creator-studio`, default branch `main`, deployed through GitHub Pages.
- The current app is a small Vite/vanilla-JavaScript shell. It currently uses built-in topic leads, Wikipedia search, Wikimedia Commons images, browser speech synthesis, and a WebM canvas recorder. These are not equivalent to a verified news-research system or a finished MP4 production pipeline.
- The prior external topic-service failure must not be reintroduced as a hard dependency. Automatic ideas need a graceful fallback; manual topics must always remain usable.
- The vidIQ connection currently returns no authorized YouTube channels for the connected account. General research and available media-generation tools can still be used, but channel-specific private analytics and channel-fit recommendations require connecting the intended YouTube channel.
- Real stock clips found through vidIQ must retain photographer credit and a link to the source page. Asset links may be temporary; pass them to rendering tools promptly and do not reconstruct signed URLs.
- Do not scrape or reuse copyrighted news footage without a licence. Publicly viewable does not mean reusable.

## Delivery stages

### Stage 1 — Reliable brief, storyboard and editing foundation
- Preserve automatic + manual topic workflows.
- Add editorial mode, audience, language, duration, and vertical format controls.
- Produce a structured scene-by-scene brief with research references and asset requirements.
- Add a copy/export handoff for assistant-led production.
- Keep all claims about features honest; no fake MP4 export.\n- Implemented a mobile timeline foundation: local media import, clip ordering, clip removal, trim in/out values, captions, text cards, aspect-ratio selection, storyboard import and JSON edit-plan download. This is an edit-plan UI, not a rendered MP4.

### Stage 2 — Real-media production and cloud rendering
- Research and verify the chosen story.
- Find portrait B-roll and licensed stills for each visual beat.
- Generate narration and music.
- Add a secure server-side rendering gateway and cloud MP4 rendering (evaluate Shotstack first; keep FFmpeg as a self-hosted alternative).\n- Add real stock video search, embedded voiceover, music mixing, subtitle timing, clip-level transitions and a real rendered preview.\n- Compose and review the MP4; retain attribution and source notes.

### Stage 3 — Secure direct integration (only if justified)
- Select a supported server-side rendering/media API.
- Add serverless endpoints, secret storage, rate limits, job status, and failure recovery.
- Never put provider secrets or private connector credentials in client-side code.
- Keep a manual/assistant-assisted fallback if a provider is unavailable.

## Acceptance criteria for a publishable Short

- 9:16 vertical, under 60 seconds.
- Clear hook in the opening 1–2 seconds.
- Narration has a coherent beginning, middle, and end.
- Visuals are relevant to their individual scene, not generic filler.
- Real footage/photos are used wherever suitable and legally reusable.
- Captions are readable and synchronized.
- Music does not overpower narration.
- Research references and media credits are retained.
- Preview and export are real; failures are reported clearly.


## Open-source integration review

A curated code and licence shortlist is maintained in [OPEN_SOURCE_STACK.md](OPEN_SOURCE_STACK.md). The core design is not to copy every GitHub project into this small mobile app. Use FFmpeg for reliable server-side encoding, Mediabunny/WebCodecs for browser media tasks where supported, Piper or Kokoro for optional local TTS, Whisper/whisper.cpp for transcription, and Motion Canvas/HyperFrames for animated scenes. Remotion is conditional on its licence terms. OpenMontage is AGPL-3.0 and should be treated as an architecture reference unless a compatible licensing decision is made.

## Voiceover baseline

The editor now supports microphone recording, adding the recording as an audio clip, downloading the audio separately, and attaching it to the existing storyboard WebM export when the browser supports audio capture. Browser SpeechSynthesis remains a preview and is not itself a downloadable voice file. AI-generated narration from Piper/Kokoro is a separate model/runtime integration and must be tested for Hindi/Hinglish output, Android memory use, and each voice's licence.

## Full MP4 release gate

A complete MP4 timeline editor still requires a secure server-side renderer and media upload/storage. GitHub Pages is static hosting and cannot safely hold render API keys or run FFmpeg. See [DEPLOYMENT_SETUP.md](DEPLOYMENT_SETUP.md). A hosted provider such as Shotstack is optional and may incur charges; no provider account or paid service is silently enabled.


## Local MP4 rendering

The editor includes an on-device MP4 export path built on Mediabunny (MPL-2.0) and browser WebCodecs. It composes video, images, text cards and uploaded/recorded audio into an MP4 locally. This is intended for short edits on modern browsers and is constrained to 60 seconds to reduce mobile memory/thermal risk. Codec support and performance vary by device. It does not replace FFmpeg for large, long or professional batch renders.
