import './editor.css'
import { renderTimelineMp4 } from './local-renderer.js'

const host = document.createElement('section')
host.id = 'mobile-editor'
host.className = 'me-panel'
host.innerHTML = `
  <div class="me-heading">
    <div><p class="me-kicker">02 · EDITOR</p><h2>Your editing timeline</h2><p class="me-muted">Add your own footage or bring in your researched storyboard.</p></div>
    <span class="me-pill">Stage 1</span>
  </div>
  <div class="me-tabs"><button type="button" class="me-tab active" data-tab="manual">Edit my footage</button><button type="button" class="me-tab" data-tab="story">Use storyboard</button></div>
  <div class="me-toolbar">
    <label class="me-upload" for="me-files">＋ Add video, photo or audio</label>
    <input id="me-files" type="file" accept="video/*,image/*,audio/*" multiple hidden>
    <button id="me-add-text" type="button" class="me-quiet">＋ Text card</button>
  </div>
  <div class="me-voice-panel">
    <div><b>Voiceover studio</b><small>Write narration, preview it with your phone's voice, or record your own voice.</small></div>
    <textarea id="me-voice-script" rows="3" placeholder="Paste or write your narration here…"></textarea>
    <div class="me-voice-actions">
      <button id="me-voice-preview" type="button" class="me-quiet">▶ Preview narration</button>
      <button id="me-voice-stop" type="button" class="me-quiet">Stop</button>
      <button id="me-voice-record" type="button" class="me-record">● Record voiceover</button>
    </div>
    <p id="me-voice-status" role="status">Recording uses your phone microphone. Your audio stays in this browser until you export the edit plan or download it separately.</p>
  </div>
  <div class="me-stage">
    <div class="me-preview-wrap">
      <video id="me-video" controls playsinline class="me-preview" hidden></video>
      <audio id="me-audio" controls class="me-audio" hidden></audio>
      <img id="me-image" class="me-preview" alt="Selected image preview" hidden>
      <div id="me-empty" class="me-empty"><span>▶</span><b>Your preview appears here</b><small>Select a clip from your timeline</small></div>
      <div id="me-text-preview" class="me-text-preview" hidden></div>
    </div>
    <div class="me-selected">
      <div><b id="me-selected-name">No clip selected</b><small id="me-selected-meta">Upload media to begin</small></div>
      <button id="me-next" type="button" class="me-quiet" disabled>Next clip →</button>
    </div>
  </div>
  <div class="me-timeline-head"><b>Timeline</b><span id="me-total">0 clips · 0:00</span></div>
  <div id="me-timeline" class="me-timeline"><div class="me-timeline-empty">Your clips will appear here in order.</div></div>
  <div id="me-inspector" class="me-inspector">
    <div class="me-inspector-title">Clip settings <small>Select a clip to edit it</small></div>
    <div class="me-trim-grid">
      <label>Trim start (sec)<input id="me-in" type="number" min="0" step="0.1" value="0" disabled></label>
      <label>Trim end (sec)<input id="me-out" type="number" min="0.1" step="0.1" value="5" disabled></label>
    </div>
    <label class="me-caption-label">On-screen text<input id="me-caption" type="text" placeholder="Add a title or caption…" disabled></label>
    <div class="me-actions"><button id="me-move-left" type="button" class="me-quiet" disabled>← Move</button><button id="me-move-right" type="button" class="me-quiet" disabled>Move →</button><button id="me-delete" type="button" class="me-danger" disabled>Delete</button></div>
  </div>
  <div class="me-bottom">
    <div><b>Project settings</b><small>Choose the format for your final video.</small></div>
    <select id="me-format" aria-label="Video aspect ratio"><option value="9:16">Vertical · 9:16</option><option value="16:9">Landscape · 16:9</option><option value="1:1">Square · 1:1</option></select>
  </div>
  <div class="me-export-row"><button id="me-save" type="button">Export edit plan ↓</button><span id="me-message" role="status">Project stays in this browser session until you export it.</span></div>
  <div class="me-local-panel">
    <div><b>Free local MP4 export</b><small>Render your timeline on this phone. No API key or upload required. Best for short videos.</small></div>
    <button id="me-local-render" type="button">Render MP4 on this phone</button>
    <button id="me-local-stop" type="button" class="me-danger" hidden>■ Stop rendering</button>
    <p id="me-local-status" role="status">Requires a modern browser with WebCodecs. Keep this tab open while rendering.</p>
    <a id="me-local-download" class="me-local-download" hidden>Download MP4</a>
  </div>
  <details class="me-advanced"><summary>Advanced · optional cloud rendering</summary><div class="me-cloud-panel">
    <div><b>Cloud MP4 export</b><small>Connect your private render gateway to export the full timeline as MP4.</small></div>
    <label>Render gateway URL<input id="me-worker-url" type="url" placeholder="https://your-worker.workers.dev"></label>
    <label>Private access token<input id="me-worker-token" type="password" autocomplete="off" placeholder="Your gateway token"></label>
    <button id="me-cloud-render" type="button">Render timeline to MP4</button>
    <p id="me-cloud-status" role="status">Requires a deployed Cloudflare Worker and a Shotstack API key. Cloud uploads are visible to anyone with their direct asset URL until deleted.</p>
    <a id="me-cloud-download" class="me-cloud-download" hidden target="_blank" rel="noopener">Open finished MP4</a>
  </div></details>
  <p class="me-disclaimer">Stage 1: clip ordering, trim points, captions and storyboard import work in your browser. Final MP4 rendering, multi-track audio mixing and cloud project saving are Stage 2—not enabled yet.</p>
`
const app = document.querySelector('#app')
const footer = app?.querySelector('footer')
if (footer) footer.before(host)
else app?.append(host)
host.hidden = true

const $ = (selector) => host.querySelector(selector)
let clips = []
let selectedId = null
let nextId = 1
let objectUrls = []
let voiceRecorder = null
let voiceStream = null
let voiceChunks = []

const formatTime = (seconds) => {
  const s = Math.max(0, Math.floor(Number(seconds) || 0))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const selected = () => clips.find(c => c.id === selectedId)

function showMessage(message) { $('#me-message').textContent = message }

function previewClip(clip) {
  const video = $('#me-video'), audio = $('#me-audio'), image = $('#me-image'), empty = $('#me-empty'), text = $('#me-text-preview')
  video.hidden = true; audio.hidden = true; image.hidden = true; empty.hidden = true; text.hidden = true
  if (!clip) { empty.hidden = false; return }
  if (clip.kind === 'video') {
    video.src = clip.url
    video.hidden = false
    video.onloadedmetadata = () => {
      const start = Math.min(clip.trimStart || 0, Math.max(0, video.duration - .1))
      try { video.currentTime = start } catch {}
    }
    video.ontimeupdate = () => { if (video.currentTime >= clip.trimEnd) video.pause() }
  } else if (clip.kind === 'image') {
    image.src = clip.url
    image.hidden = false
  } else if (clip.kind === 'text') {
    text.textContent = clip.caption || clip.name
    text.hidden = false
  } else if (clip.kind === 'audio') {
    audio.src = clip.url
    audio.hidden = false
  }
  $('#me-selected-name').textContent = clip.name
  $('#me-selected-meta').textContent = clip.kind.toUpperCase() + ' · ' + formatTime(clip.duration) + ' · ' + formatTime(clip.trimEnd - clip.trimStart) + ' selected length'
}

function render() {
  const timeline = $('#me-timeline')
  if (!clips.length) timeline.innerHTML = '<div class="me-timeline-empty">Your clips will appear here in order.</div>'
  else {
    timeline.innerHTML = clips.map((clip, index) => {
      const duration = Math.max(.5, clip.trimEnd - clip.trimStart)
      const width = Math.max(92, Math.min(220, duration * 22))
      return `<button type="button" class="me-clip ${clip.id === selectedId ? 'is-selected' : ''}" data-id="${clip.id}" style="--clip-width:${width}px">
        <span class="me-clip-kind">${clip.kind === 'video' ? '▶ VIDEO' : clip.kind === 'image' ? '▧ PHOTO' : clip.kind === 'audio' ? '♫ AUDIO' : 'T TEXT'}</span>
        <b>${escapeHtml(clip.name)}</b><small>${formatTime(duration)}</small>
        <span class="me-clip-order">${index + 1}</span>
      </button>`
    }).join('')
    timeline.querySelectorAll('[data-id]').forEach(button => button.addEventListener('click', () => selectClip(Number(button.dataset.id))))
  }
  const total = clips.reduce((sum, clip) => sum + Math.max(0, clip.trimEnd - clip.trimStart), 0)
  $('#me-total').textContent = clips.length + ' clips · ' + formatTime(total)
  const clip = selected()
  const controls = ['#me-in','#me-out','#me-caption','#me-move-left','#me-move-right','#me-delete']
  controls.forEach(id => { $(id).disabled = !clip })
  if (clip) {
    $('#me-in').value = clip.trimStart
    $('#me-out').value = clip.trimEnd
    $('#me-in').max = Math.max(0, clip.duration - .1)
    $('#me-out').max = clip.duration
    $('#me-caption').value = clip.caption || ''
    $('#me-caption').disabled = false
    $('#me-move-left').disabled = clips.findIndex(c => c.id === clip.id) === 0
    $('#me-move-right').disabled = clips.findIndex(c => c.id === clip.id) === clips.length - 1
    previewClip(clip)
  } else {
    $('#me-selected-name').textContent = 'No clip selected'
    $('#me-selected-meta').textContent = 'Upload media to begin'
    previewClip(null)
  }
  $('#me-next').disabled = clips.length < 2
}

function selectClip(id) { selectedId = id; render() }

function addClip(data) {
  const clip = { id: nextId++, trimStart: 0, trimEnd: Math.max(.5, data.duration || 5), caption: '', ...data }
  clips.push(clip)
  selectedId = clip.id
  render()
}

function getMediaDuration(file) {
  return new Promise(resolve => {
    if (file.type.startsWith('image/')) return resolve(5)
    const url = URL.createObjectURL(file)
    objectUrls.push(url)
    const element = document.createElement(file.type.startsWith('audio/') ? 'audio' : 'video')
    element.preload = 'metadata'
    element.onloadedmetadata = () => resolve(Number.isFinite(element.duration) ? element.duration : 5)
    element.onerror = () => resolve(5)
    element.src = url
  })
}

$('#me-files').addEventListener('change', async event => {
  const files = [...(event.target.files || [])]
  if (!files.length) return
  showMessage('Reading ' + files.length + ' file(s)…')
  for (const file of files) {
    const kind = file.type.startsWith('video/') ? 'video' : file.type.startsWith('image/') ? 'image' : file.type.startsWith('audio/') ? 'audio' : null
    if (!kind) continue
    const duration = await getMediaDuration(file)
    const url = URL.createObjectURL(file)
    objectUrls.push(url)
    addClip({ name: file.name, kind, duration, trimEnd: Math.max(.5, duration), url, file, fileName: file.name, mimeType: file.type, size: file.size })
  }
  showMessage(files.length + ' file(s) added. Select any timeline clip to adjust it.')
  event.target.value = ''
})

$('#me-voice-preview').addEventListener('click', () => {
  const script = $('#me-voice-script').value.trim()
  if (!script) { $('#me-voice-status').textContent = 'Write or paste a narration script first.'; return }
  if (!('speechSynthesis' in window)) { $('#me-voice-status').textContent = 'Speech preview is not supported in this browser.'; return }
  speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(script)
  utterance.lang = document.documentElement.lang || 'en-IN'
  utterance.rate = 0.94
  utterance.onstart = () => { $('#me-voice-status').textContent = 'Playing a voice preview. This preview is not an exported audio file.' }
  utterance.onend = () => { $('#me-voice-status').textContent = 'Preview finished. Record your voice or add a generated audio file.' }
  speechSynthesis.speak(utterance)
})
$('#me-voice-stop').addEventListener('click', () => {
  if ('speechSynthesis' in window) speechSynthesis.cancel()
  if (voiceRecorder?.state === 'recording') voiceRecorder.stop()
})
$('#me-voice-record').addEventListener('click', async () => {
  const button = $('#me-voice-record')
  if (voiceRecorder?.state === 'recording') { voiceRecorder.stop(); return }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    $('#me-voice-status').textContent = 'Microphone recording is not supported here. Open Creator Studio over HTTPS in Chrome and try again.'
    return
  }
  try {
    voiceStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
    voiceChunks = []
    const preferred = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(type => MediaRecorder.isTypeSupported(type))
    voiceRecorder = new MediaRecorder(voiceStream, preferred ? { mimeType: preferred } : undefined)
    voiceRecorder.ondataavailable = event => { if (event.data?.size) voiceChunks.push(event.data) }
    voiceRecorder.onstop = async () => {
      voiceStream?.getTracks().forEach(track => track.stop())
      voiceStream = null
      const blob = new Blob(voiceChunks, { type: voiceRecorder.mimeType || 'audio/webm' })
      const url = URL.createObjectURL(blob)
      objectUrls.push(url)
      const audio = new Audio(url)
      const duration = await new Promise(resolve => {
        audio.onloadedmetadata = () => resolve(Number.isFinite(audio.duration) ? audio.duration : 5)
        audio.onerror = () => resolve(5)
      })
      const voiceFile = new File([blob], 'creator-studio-voiceover.' + (blob.type.includes('mp4') ? 'm4a' : 'webm'), { type: blob.type })
      addClip({ name: 'Recorded voiceover', kind: 'audio', duration, trimEnd: Math.max(.5, duration), url, file: voiceFile, fileName: voiceFile.name, mimeType: blob.type, size: blob.size })
      window.dispatchEvent(new CustomEvent('creator:voiceover-ready', { detail: { blob, mimeType: blob.type } }))
      button.textContent = '● Record voiceover'
      $('#me-voice-status').textContent = 'Voiceover recorded (' + formatTime(duration) + '). It has been added to your timeline and attached to the storyboard export.'
      const link = document.createElement('a')
      link.href = url
      link.download = 'creator-studio-voiceover.' + (blob.type.includes('mp4') ? 'm4a' : 'webm')
      link.textContent = 'Download voiceover audio'
      link.className = 'me-voice-download'
      host.querySelector('.me-voice-download')?.remove()
      $('#me-voice-status').append(' ')
      $('#me-voice-status').append(link)
    }
    voiceRecorder.start(250)
    button.textContent = '■ Stop recording'
    $('#me-voice-status').textContent = 'Recording… speak clearly and keep the browser open.'
  } catch (error) {
    voiceStream?.getTracks().forEach(track => track.stop())
    voiceStream = null
    $('#me-voice-status').textContent = 'Microphone could not start: ' + (error.message || 'permission denied') + '. Allow microphone access and retry.'
  }
})

$('#me-add-text').addEventListener('click', () => {
  const caption = prompt('Enter the text for this card:')
  if (caption?.trim()) addClip({ name: caption.trim().slice(0, 42), kind: 'text', duration: 4, trimEnd: 4, caption: caption.trim() })
})

$('#me-in').addEventListener('change', event => {
  const clip = selected(); if (!clip) return
  clip.trimStart = Math.max(0, Math.min(Number(event.target.value) || 0, clip.duration - .1))
  if (clip.trimEnd <= clip.trimStart) clip.trimEnd = Math.min(clip.duration, clip.trimStart + .5)
  render()
})
$('#me-out').addEventListener('change', event => {
  const clip = selected(); if (!clip) return
  clip.trimEnd = Math.max(clip.trimStart + .1, Math.min(Number(event.target.value) || clip.duration, clip.duration))
  render()
})
$('#me-caption').addEventListener('input', event => {
  const clip = selected(); if (!clip) return
  clip.caption = event.target.value
  if (clip.kind === 'text') { clip.name = event.target.value.slice(0, 42) || 'Text card'; $('#me-text-preview').textContent = event.target.value }
})
$('#me-move-left').addEventListener('click', () => moveSelected(-1))
$('#me-move-right').addEventListener('click', () => moveSelected(1))
function moveSelected(delta) {
  const index = clips.findIndex(c => c.id === selectedId), target = index + delta
  if (target < 0 || target >= clips.length) return
  ;[clips[index], clips[target]] = [clips[target], clips[index]]
  render()
}
$('#me-delete').addEventListener('click', () => {
  clips = clips.filter(c => c.id !== selectedId)
  selectedId = clips[0]?.id ?? null
  render()
  showMessage('Clip removed from the edit.')
})
$('#me-next').addEventListener('click', () => {
  if (!clips.length) return
  const index = clips.findIndex(c => c.id === selectedId)
  selectClip(clips[(index + 1) % clips.length].id)
})

host.querySelectorAll('[data-tab]').forEach(button => button.addEventListener('click', () => {
  host.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b === button))
  showMessage(button.dataset.tab === 'story' ? 'Use the “Send storyboard to editor” button in your researched scenes.' : 'Add your own footage and arrange it on the timeline.')
}))

window.addEventListener('creator:load-storyboard', event => {
  const scenes = Array.isArray(event.detail?.scenes) ? event.detail.scenes : []
  const visuals = Array.isArray(event.detail?.visuals) ? event.detail.visuals : []
  if (!scenes.length) { showMessage('Research a topic and create a storyboard first.'); return }
  clips = clips.filter(c => c.kind === 'audio')
  scenes.forEach((scene, index) => {
    const visual = visuals.length ? visuals[index % visuals.length] : null
    if (visual) addClip({ name: scene.title || 'Storyboard scene', kind: 'image', duration: 5, trimEnd: 5, caption: scene.text || scene.title || '', url: visual.thumb, credit: (visual.artist || 'Creator not listed') + ' · ' + (visual.license || 'Check source licence'), sourceUrl: visual.page })
    else addClip({ name: scene.title || 'Storyboard scene', kind: 'text', duration: 5, trimEnd: 5, caption: scene.text || scene.title || '' })
  })
  host.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === 'story'))
  render()
  showMessage('Imported ' + scenes.length + ' scenes with ' + visuals.length + ' selected visuals. Edit, record narration and export.')
  host.scrollIntoView({ behavior: 'smooth', block: 'start' })
})

$('#me-local-render').addEventListener('click', async () => {
  const button = $('#me-local-render')
  const stopButton = $('#me-local-stop')
  const status = $('#me-local-status')
  const download = $('#me-local-download')
  if (!clips.some(clip => ['video', 'image', 'text'].includes(clip.kind))) { status.textContent = 'Add a video, photo or text card first.'; return }
  if (!('AudioContext' in window)) { status.textContent = 'This browser does not support local audio export.'; return }
  button.disabled = true
  stopButton.hidden = false
  const localAbort = new AbortController()
  stopButton.onclick = () => { localAbort.abort(); stopButton.textContent = 'Stopping…'; stopButton.disabled = true; }
  download.hidden = true
  let audioContext = null
  try {
    audioContext = new AudioContext()
    await audioContext.resume()
    const blob = await renderTimelineMp4(clips, $('#me-format').value, audioContext, (percent, name) => {
      status.textContent = 'Rendering ' + percent + '% · ' + (name || '')
    }, localAbort.signal)
    const url = URL.createObjectURL(blob)
    objectUrls.push(url)
    download.href = url
    download.download = 'creator-studio-' + new Date().toISOString().slice(0, 10) + '.mp4'
    download.textContent = 'Download MP4 · ' + (blob.size / 1048576).toFixed(1) + ' MB'
    download.hidden = false
    status.textContent = 'MP4 ready. The video was rendered locally on your phone; no media was uploaded.'
  } catch (error) {
    status.textContent = error.name === 'AbortError' ? 'Stopped. The partial MP4 was discarded.' : 'Local export failed: ' + (error.message || 'Unknown error')
    if (audioContext && audioContext.state !== 'closed') await audioContext.close().catch(() => {})
  } finally {
    button.disabled = false
    stopButton.hidden = true
    stopButton.disabled = false
    stopButton.textContent = '■ Stop rendering'
  }
})

$('#me-save').addEventListener('click', () => {
  const project = {
    app: 'Creator Studio',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    output: { aspectRatio: $('#me-format').value, target: 'mp4', rendering: 'not-yet-enabled' },
    clips: clips.map(({ id, name, kind, duration, trimStart, trimEnd, caption, fileName, mimeType, size }) => ({
      id, name, kind, duration, trimStart, trimEnd, caption, fileName, mimeType, size
    })),
    note: 'This is an editable project plan. Original media files are not embedded. MP4 rendering is not available in Stage 1.'
  }
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url; link.download = 'creator-studio-edit-plan.json'; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  showMessage('Edit plan downloaded. Keep your original media files too; this plan stores their edit settings, not the files.')
})


const cloudUrl = $('#me-worker-url')
const cloudToken = $('#me-worker-token')
const cloudStatus = $('#me-cloud-status')
const cloudDownload = $('#me-cloud-download')
cloudUrl.value = sessionStorage.getItem('creator-studio-worker-url') || ''
cloudToken.value = sessionStorage.getItem('creator-studio-worker-token') || ''
cloudUrl.addEventListener('change', () => sessionStorage.setItem('creator-studio-worker-url', cloudUrl.value.trim()))
cloudToken.addEventListener('change', () => sessionStorage.setItem('creator-studio-worker-token', cloudToken.value.trim()))

async function gateway(path, options = {}) {
  const base = cloudUrl.value.trim().replace(/\/+$/, '')
  const token = cloudToken.value.trim()
  if (!base || !token) throw new Error('Enter your Worker URL and access token first.')
  const response = await fetch(base + path, {
    ...options,
    headers: { ...(options.headers || {}), Authorization: 'Bearer ' + token }
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(body.error || 'Render gateway request failed (' + response.status + ').')
  return body
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
function shotstackData(body) { return body?.data || body }
async function uploadForRender(clip, sourceIds) {
  if (!clip.file) throw new Error('The original file for "' + clip.name + '" is no longer available. Re-upload it and retry.')
  cloudStatus.textContent = 'Preparing upload: ' + clip.name
  const init = await gateway('/api/ingest/upload', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: clip.file.name })
  })
  const data = shotstackData(init)
  const id = data.id || data.attributes?.id
  const signedUrl = data.attributes?.url
  if (!id || !signedUrl) throw new Error('The media service did not return an upload URL.')
  const put = await fetch(signedUrl, { method: 'PUT', body: clip.file, headers: clip.file.type ? { 'Content-Type': clip.file.type } : {} })
  if (!put.ok) throw new Error('Upload failed for ' + clip.name + ' (' + put.status + ').')
  sourceIds.push(id)
  for (let attempt = 0; attempt < 60; attempt++) {
    const source = shotstackData(await gateway('/api/ingest/sources/' + encodeURIComponent(id)))
    const attributes = source.attributes || source
    if (attributes.status === 'ready' && attributes.url) return attributes.url
    if (attributes.status === 'failed' || attributes.status === 'deleted') throw new Error('Media processing failed for ' + clip.name + '.')
    cloudStatus.textContent = 'Processing media: ' + clip.name + ' (' + (attributes.status || 'waiting') + ')'
    await wait(2000)
  }
  throw new Error('Timed out while preparing ' + clip.name + '.')
}

function htmlTextAsset(text, ratio) {
  const vertical = ratio === '9:16'
  const width = vertical ? 1080 : 1920
  const height = vertical ? 1920 : ratio === '1:1' ? 1080 : 1080
  const escaped = String(text || '').replace(/[&<>"]/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[ch]))
  return {
    type: 'html',
    html: '<div class="caption">' + escaped + '</div>',
    css: '.caption{box-sizing:border-box;width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:9%;text-align:center;color:#fff;font-family:Arial,sans-serif;font-size:5vw;font-weight:800;line-height:1.15;text-shadow:0 3px 12px #000;background:linear-gradient(transparent,rgba(0,0,0,.55));}',
    width,
    height
  }
}

$('#me-cloud-render').addEventListener('click', async () => {
  const button = $('#me-cloud-render')
  if (!clips.length) { cloudStatus.textContent = 'Add at least one clip before rendering.'; return }
  if (!cloudUrl.value.trim() || !cloudToken.value.trim()) { cloudStatus.textContent = 'Add your Worker URL and private access token first.'; return }
  if (!window.confirm('Your selected media will be uploaded to Shotstack. Uploaded source files can be accessed by anyone who has their direct URL until deleted. Continue only if these files are okay to process this way.')) return
  button.disabled = true
  cloudDownload.hidden = true
  const sourceIds = []
  try {
    const ratio = $('#me-format').value
    const visualClips = []
    const audioClips = []
    let cursor = 0
    for (const clip of clips) {
      const length = Math.max(.25, clip.trimEnd - clip.trimStart)
      if (clip.kind === 'audio') {
        const src = await uploadForRender(clip, sourceIds)
        audioClips.push({ asset: { type: 'audio', src, trim: clip.trimStart, volume: 1 }, start: 0, length })
      } else if (clip.kind === 'text') {
        visualClips.push({ asset: htmlTextAsset(clip.caption || clip.name, ratio), start: cursor, length, transition: { in: 'fade', out: 'fade' } })
        cursor += length
      } else if (clip.kind === 'image' || clip.kind === 'video') {
        const src = await uploadForRender(clip, sourceIds)
        const asset = clip.kind === 'video'
          ? { type: 'video', src, trim: clip.trimStart, volume: 0 }
          : { type: 'image', src }
        visualClips.push({ asset, start: cursor, length, fit: 'crop', transition: { in: 'fade', out: 'fade' } })
        if (clip.caption) visualClips.push({ asset: htmlTextAsset(clip.caption, ratio), start: cursor, length })
        cursor += length
      }
    }
    if (!visualClips.length) throw new Error('Add at least one video, photo or text card to create a picture track.')
    const tracks = [{ clips: visualClips }]
    if (audioClips.length) tracks.push({ clips: audioClips })
    const edit = {
      timeline: { background: '#08070c', tracks },
      output: { format: 'mp4', resolution: 'hd', aspectRatio: ratio, fps: 25 }
    }
    cloudStatus.textContent = 'Submitting the edit to the render service…'
    const created = shotstackData(await gateway('/api/render', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(edit)
    }))
    const renderId = created.id || created.attributes?.id
    if (!renderId) throw new Error('The render service did not return a job ID.')
    for (let attempt = 0; attempt < 120; attempt++) {
      const result = shotstackData(await gateway('/api/render/' + encodeURIComponent(renderId)))
      const attributes = result.attributes || result
      const state = attributes.status || result.status
      cloudStatus.textContent = 'Rendering MP4… ' + (state || 'queued')
      if (state === 'done' || state === 'ready' || attributes.url) {
        const outputUrl = attributes.url || result.url
        if (!outputUrl) throw new Error('Render finished but no output URL was returned.')
        cloudDownload.href = outputUrl
        cloudDownload.hidden = false
        cloudDownload.textContent = 'Open / download MP4'
        cloudStatus.textContent = 'MP4 ready. Temporary source uploads are being deleted.'
        await Promise.allSettled(sourceIds.map(id => gateway('/api/ingest/sources/' + encodeURIComponent(id), { method: 'DELETE' })))
        cloudStatus.textContent = 'MP4 ready. Source uploads have been sent for deletion.'
        return
      }
      if (state === 'failed') throw new Error(attributes.error || 'The render service reported a failed job.')
      await wait(3000)
    }
    throw new Error('Render is taking longer than expected. Your job may still be running; check the render provider dashboard.')
  } catch (error) {
    cloudStatus.textContent = 'Render failed: ' + (error.message || 'Unknown error')
  } finally {
    button.disabled = false
  }
})


window.addEventListener('beforeunload', () => { objectUrls.forEach(url => URL.revokeObjectURL(url)); voiceStream?.getTracks().forEach(track => track.stop()) })
render()


async function verifyAutomaticMp4(blob, signal) {
  if (!(blob instanceof Blob) || blob.size < 1024 || blob.type !== 'video/mp4') {
    throw new Error('The MP4 encoder returned an empty or invalid video file. Nothing was marked complete.');
  }

  // The HTML video element validates video decoding but does not expose a
  // dependable audio-track presence check. Use the already-installed,
  // tree-shakable Mediabunny parser to inspect the MP4 container itself.
  const { Input, BlobSource, MP4 } = await import('mediabunny');
  const input = new Input({ formats: [MP4], source: new BlobSource(blob) });
  try {
    if (!(await input.canRead())) {
      throw new Error('The exported file is not a readable MP4 container. Nothing was marked complete.');
    }
    const videoTrack = await input.getPrimaryVideoTrack();
    const audioTrack = await input.getPrimaryAudioTrack();
    if (!videoTrack) {
      throw new Error('The exported MP4 contains no video track. Nothing was marked complete.');
    }
    if (!audioTrack) {
      throw new Error('The exported MP4 contains no audio track. Narration was not embedded, so the video was not marked complete.');
    }
  } finally {
    input.dispose();
  }

  const url = URL.createObjectURL(blob);
  const video = document.createElement('video');
  video.preload = 'metadata';
  let settled = false;
  try {
    await new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
        video.removeAttribute('src');
        video.load();
      };
      const finish = error => {
        if (settled) return;
        settled = true;
        cleanup();
        error ? reject(error) : resolve();
      };
      const onLoaded = () => {
        if (!Number.isFinite(video.duration) || video.duration <= 0 || video.videoWidth <= 0 || video.videoHeight <= 0) {
          finish(new Error('Chrome opened the MP4 but returned invalid video metadata. The export was not saved as complete.'));
          return;
        }
        finish();
      };
      const onError = () => finish(new Error('Chrome could not decode the exported MP4. The incomplete or unsupported file was not marked complete.'));
      const onAbort = () => finish(Object.assign(new Error('Stopped while verifying the exported MP4.'), { name: 'AbortError' }));
      const timer = setTimeout(() => finish(new Error('Chrome could not verify the MP4 within 15 seconds. The file was not marked complete; retry with a shorter video.')), 15000);
      video.addEventListener('loadedmetadata', onLoaded, { once: true });
      video.addEventListener('error', onError, { once: true });
      signal?.addEventListener('abort', onAbort, { once: true });
      if (signal?.aborted) { onAbort(); return; }
      video.src = url;
      video.load();
    });
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

// Automatic production bridge: import storyboard, generated narration and music,
// then render the MP4 without asking the user to arrange the timeline.
window.addEventListener('creator:auto-render', async event => {
  const detail = event.detail || {};
  const scenes = Array.isArray(detail.scenes) ? detail.scenes : [];
  const visuals = Array.isArray(detail.visuals) ? detail.visuals : [];
  const audioBlob = detail.audioBlob;
  const musicBlob = detail.musicBlob;
  const signal = detail.signal || null;
  const durations = Array.isArray(detail.durations) ? detail.durations : [];
  if (!scenes.length || !audioBlob) {
    const error = new Error('The storyboard or generated narration is missing. No silent video was exported.');
    detail.reject?.(error);
    window.dispatchEvent(new CustomEvent('creator:auto-error', { detail: { message: error.message } }));
    return;
  }
  const button = $('#me-local-render');
  const statusEl = $('#me-local-status');
  try {
    clips = [];
    selectedId = null;
    const total = durations.reduce((a, b) => a + b, 0) || 30;
    scenes.forEach((scene, index) => {
      const visual = visuals[index];
      const duration = Math.max(2, durations[index] || total / scenes.length);
      const videoProbe = document.createElement('video');
      const supportsVideo = visual?.type === 'video' && videoProbe.canPlayType(visual.mime || 'video/webm') !== '';
      if (supportsVideo && visual.original) {
        addClip({
          name: scene.title || 'Scene ' + (index + 1), kind: 'video',
          duration, trimEnd: duration, url: visual.original,
          caption: scene.caption || scene.title,
          credit: (visual.artist || 'Creator not listed') + ' · ' + (visual.license || 'Check licence'),
          sourceUrl: visual.page
        });
      } else if (visual?.thumb) {
        addClip({
          name: scene.title || 'Scene ' + (index + 1), kind: 'image',
          duration, trimEnd: duration, url: visual.thumb,
          caption: scene.caption || scene.title,
          credit: (visual.artist || 'Creator not listed') + ' · ' + (visual.license || 'Check licence'),
          sourceUrl: visual.page
        });
      } else {
        addClip({
          name: scene.title || 'Scene ' + (index + 1), kind: 'text',
          duration, trimEnd: duration,
          caption: scene.caption || scene.narration || scene.text || scene.title
        });
      }
    });
    const voiceUrl = URL.createObjectURL(audioBlob);
    objectUrls.push(voiceUrl);
    const voiceElement = new Audio(voiceUrl);
    voiceElement.preload = 'metadata';
    if (!(audioBlob instanceof Blob) || audioBlob.size < 1000) {
      throw new Error('The generated voiceover is empty or invalid. No MP4 was exported.');
    }
    const voiceDuration = await new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        clearTimeout(timer);
        voiceElement.removeEventListener('loadedmetadata', onLoaded);
        voiceElement.removeEventListener('error', onError);
        signal?.removeEventListener('abort', onAbort);
      };
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        error ? reject(error) : resolve(value);
      };
      const onLoaded = () => {
        if (!Number.isFinite(voiceElement.duration) || voiceElement.duration <= 0) {
          finish(new Error('Chrome returned an invalid voiceover duration. Please regenerate the narration.'));
          return;
        }
        finish(null, voiceElement.duration);
      };
      const onError = () => finish(new Error('Chrome could not decode the voiceover during export preparation. No MP4 was exported.'));
      const onAbort = () => finish(Object.assign(new Error('Stopped while checking voiceover for export.'), { name:'AbortError' }));
      const timer = setTimeout(() => finish(new Error('Voiceover verification timed out during export preparation. No MP4 was exported.')), 15000);
      voiceElement.addEventListener('loadedmetadata', onLoaded, { once:true });
      voiceElement.addEventListener('error', onError, { once:true });
      signal?.addEventListener('abort', onAbort, { once:true });
      if (signal?.aborted) { onAbort(); return; }
      voiceElement.load();
    });
    addClip({
      name: 'AI voiceover', kind: 'audio', duration: voiceDuration,
      trimEnd: voiceDuration, url: voiceUrl,
      file: new File([audioBlob], 'creator-studio-voiceover.wav', { type: audioBlob.type || 'audio/wav' }),
      fileName: 'creator-studio-voiceover.wav', mimeType: audioBlob.type || 'audio/wav', size: audioBlob.size
    });
    if (musicBlob) {
      const musicUrl = URL.createObjectURL(musicBlob);
      objectUrls.push(musicUrl);
      const musicDuration = await new Promise(resolve => {
        const audio = new Audio(musicUrl);
        let settled = false;
        const done = value => { if (!settled) { settled = true; resolve(value); } };
        audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? audio.duration : total);
        audio.onerror = () => done(total);
        setTimeout(() => done(total), 5000);
      });
      addClip({
        name: 'Generated music bed', kind: 'audio', duration: musicDuration,
        trimEnd: musicDuration, url: musicUrl,
        file: new File([musicBlob], 'creator-studio-original-ambient.wav', { type: musicBlob.type || 'audio/wav' }),
        fileName: 'creator-studio-original-ambient.wav', mimeType: musicBlob.type || 'audio/wav', size: musicBlob.size
      });
    }
    render();
    host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    button.disabled = true;
    statusEl.textContent = 'Assembling your finished video on this phone…';
    let audioContext = detail.audioContext || null;
    try {
      if (!audioContext) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) throw new Error('Web Audio is not supported by this browser.');
        audioContext = new AudioContextClass();
      }
      await audioContext.resume();
      if (audioContext.state !== 'running') throw new Error('Android blocked audio capture. Tap Make my video automatically again and keep this tab active until export starts.');
      const blob = await renderTimelineMp4(clips, $('#me-format').value, audioContext, (percent, name) => {
        statusEl.textContent = 'Creating MP4 · ' + percent + '% · ' + (name || 'Finalising');
      }, signal);

      // Encoder finalization and a non-empty Blob do not prove that Chrome can
      // actually open the resulting MP4. Verify its container/metadata before
      // allowing the producer to save it as a completed project.
      await verifyAutomaticMp4(blob, signal);
      window.dispatchEvent(new CustomEvent('creator:auto-result', { detail: { blob, scenes, visuals } }));
      detail.resolve?.(blob);
      statusEl.textContent = 'Your finished MP4 is ready. Preview it above and download it.';
    } finally {
      if (audioContext && audioContext.state !== 'closed') await audioContext.close().catch(() => {});
      button.disabled = false;
    }
  } catch (error) {
    detail.reject?.(error);
    if (error.name !== 'AbortError') window.dispatchEvent(new CustomEvent('creator:auto-error', { detail: { message: error.message || 'Automatic rendering failed.' } }));
    if (button) button.disabled = false;
    if (statusEl) statusEl.textContent = error.name === 'AbortError' ? 'Rendering stopped. No incomplete MP4 was saved.' : 'Automatic export failed: ' + (error.message || 'Unknown error');
  }
});
