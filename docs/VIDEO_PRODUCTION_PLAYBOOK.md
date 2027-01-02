# Creator Studio production playbook

This playbook defines the quality gates for a complete video. The goal is a finished, watchable MP4—not merely a storyboard.

## 1. Topic discovery and research
- Start from a clear viewer question, curiosity gap or practical problem.
- Treat built-in suggestions as prompts, not proof of current virality.
- Gather at least three independent, credible sources when the topic requires factual claims.
- Prefer primary sources, official reports, original research and current reporting over unsourced summaries.
- Record the source URL and the exact claim it supports.
- Mark uncertain, disputed or dated information instead of presenting it as fact.
- No-key default: Wikipedia/MediaWiki, Wikidata, Commons, OpenAlex and Crossref public endpoints where relevant.
- DeepQuery (https://github.com/krishhlogan/deepQuery) is a useful self-hosted research-agent reference, but its Ollama/Docker setup is not suitable as a required phone-browser dependency.

## 2. Script and story
- Write for speech, not for an essay.
- Open with a concrete hook in the first two seconds.
- Each scene should express one idea, use short spoken sentences and connect naturally to the next.
- Include a factual payoff, a useful explanation and a memorable ending.
- Attach sources to factual scenes. Never invent statistics, quotes, dates or causal claims.
- Keep the script editable and allow a human review before voice recording.
- Target roughly 120–140 spoken words per minute for an explainer; adapt to the language and delivery.

## 3. Visual research and rights
- Search for specific visual evidence, not generic decoration.
- Prefer relevant real footage over repeated still images.
- Show source, creator and licence details in the asset picker.
- Preserve attribution and the original source page in the project.
- Wikimedia Commons is the default no-key source. Pixabay is optional and must follow its API caching, attribution, rate-limit and hotlinking rules.
- Do not assume that a public URL or a free download automatically grants every commercial or editorial right.

## 4. Narration and audio
- Offer three clear choices: record a voice, upload an audio file, or use a local TTS engine if a compatible model is available.
- Browser speechSynthesis is only a preview unless it is explicitly captured into an audio file.
- Evaluate Kokoro and Piper models per language and voice; code licences do not automatically cover every voice model.
- Keep music quieter than speech, avoid clipping, and use fades at the beginning/end.
- TTS references: https://github.com/opengptloop/tts-studio, https://github.com/muteebdeva/free-tts, https://github.com/rhasspy/piper.

## 5. Editing and export
- Keep the preview simple and responsive on mid-range Android devices.
- The project should preserve the script, clip order, trims, captions, media URLs and credits.
- Final output must match the selected aspect ratio and include narration audio.
- Local MP4 export is the default; it should not require a paid cloud account or a secret in the frontend.
- Use Mediabunny/WebCodecs for supported short projects. Use FFmpeg for more advanced server-side renders only when a suitable host exists.
- Editor UX references: https://github.com/S07K/cutaway and https://github.com/swimmingbrain/braincut.
- Render references: https://github.com/Vanilagy/mediabunny and https://github.com/FFmpeg/FFmpeg.

## 6. Final quality-control checklist
- [ ] Correct facts and source links
- [ ] Hook appears immediately
- [ ] No scene is too text-heavy
- [ ] Visuals match the narration
- [ ] Credits and licences are retained
- [ ] Voice is audible and music does not overpower it
- [ ] No clipping, accidental silence or black frames
- [ ] Captions are readable on a phone
- [ ] Aspect ratio, duration and export file are correct
- [ ] Final MP4 opens and plays on a separate device

## 7. No-paid-key principle
The default workflow should remain useful without paid API keys. External providers such as Pixabay may offer free keys but still impose usage terms. Paid cloud render services are optional enhancements, never the only way to finish a project. Do not put API secrets in GitHub source code, static frontend bundles or public logs.
