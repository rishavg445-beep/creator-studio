import './editor.css'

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
  <p class="me-disclaimer">Stage 1: clip ordering, trim points, captions and storyboard import work in your browser. Final MP4 rendering, multi-track audio mixing and cloud project saving are Stage 2—not enabled yet.</p>
`
const app = document.querySelector('#app')
const footer = app?.querySelector('footer')
if (footer) footer.before(host)
else app?.append(host)

const $ = (selector) => host.querySelector(selector)
let clips = []
let selectedId = null
let nextId = 1
let objectUrls = []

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
    addClip({ name: file.name, kind, duration, trimEnd: Math.max(.5, duration), url, fileName: file.name, mimeType: file.type, size: file.size })
  }
  showMessage(files.length + ' file(s) added. Select any timeline clip to adjust it.')
  event.target.value = ''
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
  if (!scenes.length) { showMessage('Research a topic and create a storyboard first.'); return }
  clips = clips.filter(c => c.kind !== 'text')
  for (const scene of scenes) addClip({ name: scene.title || 'Storyboard scene', kind: 'text', duration: 5, trimEnd: 5, caption: scene.text || scene.title || '' })
  host.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('active', b.dataset.tab === 'story'))
  render()
  showMessage('Imported ' + scenes.length + ' storyboard scenes. Add real footage to replace or support the text cards.')
  host.scrollIntoView({ behavior: 'smooth', block: 'start' })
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

window.addEventListener('beforeunload', () => objectUrls.forEach(url => URL.revokeObjectURL(url)))
render()
