import './style.css'

const app = document.querySelector('#app')
app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Creator Studio home"><span class="brand-mark">✦</span><span>Creator Studio</span></a>
      <span class="status"><i></i> Free · Open source</span>
    </header>

    <section class="hero">
      <p class="eyebrow">RESEARCH TO VIDEO</p>
      <h1>Your idea.<br><span>Your next video.</span></h1>
      <p class="intro">Research a topic, shape the story and make a video.</p>
    </section>

    <section class="workspace" aria-labelledby="start-title">
      <div class="section-head">
        <div><p class="eyebrow">NEW PROJECT</p><h2 id="start-title">Start creating</h2></div>
        <span class="step">01 / 04</span>
      </div>
      <label for="topic">What's your video about?</label>
      <textarea id="topic" rows="3" placeholder="Enter a topic…"></textarea>
      <div class="controls">
        <div class="field"><label for="format">Video format</label><select id="format"><option value="short">Short / Reel · 9:16</option><option value="youtube">YouTube · 16:9</option><option value="square">Square · 1:1</option></select></div>
        <div class="field"><label for="language">Script language</label><select id="language"><option value="hi">Hindi</option><option value="en">English</option><option value="hinglish">Hinglish</option></select></div>
      </div>
      <button id="research" type="button">Research & create script <span>→</span></button>
      <p id="status" class="notice" role="status">Research uses Wikipedia. Your project stays in this browser.</p>
    </section>

    <section id="research-panel" class="panel hidden">
      <div class="section-head"><div><p class="eyebrow">STEP 02</p><h2>Research notes</h2></div><span class="step" id="source-count">0 sources</span></div>
      <p class="helper">Review these source summaries before using them. Wikipedia is a starting point, not a substitute for checking important claims.</p>
      <div id="sources" class="sources"></div>
    </section>

    <section id="script-panel" class="panel hidden">
      <div class="section-head"><div><p class="eyebrow">STEP 03</p><h2>Your storyboard</h2></div><span class="step">Editable</span></div>
      <p class="helper">Edit the words in each scene. The video uses these exact scene texts.</p>
      <div id="scenes" class="scenes"></div>
      <div class="actions">
        <button id="speak" class="secondary" type="button">▶ Hear script</button>
        <button id="stop-speech" class="secondary" type="button">Stop voice</button>
      </div>
      <div class="export-box">
        <p class="eyebrow">STEP 04</p>
        <h3>Make your video</h3>
        <p class="helper">Create a short animated video from your scenes. Export happens on your phone; keep this tab open.</p>
        <button id="export" type="button">Render & download video <span>↓</span></button>
        <p id="export-status" class="notice" role="status"></p>
        <video id="preview" class="preview hidden" controls playsinline></video>
        <a id="download" class="download hidden" download="creator-studio-video.webm">Download video</a>
      </div>
    </section>

    <footer>Free · Open source · No extra account</footer>
  </main>
`

const $ = (s) => document.querySelector(s)
const topicInput = $('#topic')
const status = $('#status')
const researchButton = $('#research')
let currentSources = []
let currentScenes = []
let speechIndex = 0

try {
  topicInput.value = localStorage.getItem('creator-studio-topic') || ''
  topicInput.addEventListener('input', () => localStorage.setItem('creator-studio-topic', topicInput.value))
} catch {}

function cleanText(value = '') {
  return value.replace(/\s+/g, ' ').trim()
}
function truncate(value, max = 420) {
  const text = cleanText(value)
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const last = cut.lastIndexOf(' ')
  return cut.slice(0, last > max * .65 ? last : max) + '…'
}
function escapeHtml(value = '') {
  return value.replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
}
function buildScenes(topic, sources, language) {
  const first = sources[0]?.extract || ''
  const second = sources[1]?.extract || ''
  if (language === 'hi') {
    return [
      { title: topic, text: topic + ' के बारे में एक जरूरी सवाल है: इसकी कहानी क्या है, और यह क्यों महत्वपूर्ण है?' },
      { title: 'यह क्या है?', text: truncate(first, 390) || 'इस विषय को समझने के लिए उपलब्ध स्रोतों को ध्यान से देखना जरूरी है।' },
      { title: 'एक और पहलू', text: truncate(second || first.slice(260), 390) || 'इस विषय के अलग-अलग पहलुओं को समझना जरूरी है।' },
      { title: 'यह क्यों मायने रखता है?', text: 'इस जानकारी को अपने जीवन, समाज और भविष्य से जोड़कर देखिए। किसी भी बड़े दावे को दूसरे भरोसेमंद स्रोत से भी जांचें।' },
      { title: 'याद रखने वाली बात', text: 'यह थी ' + topic + ' की छोटी-सी कहानी। अधिक जानने के लिए नीचे दिए गए स्रोत खोलें।' }
    ]
  }
  if (language === 'hinglish') {
    return [
      { title: topic, text: 'Aaj samajhte hain ' + topic + ' ki story — aur yeh important kyun hai.' },
      { title: 'What is it?', text: truncate(first, 390) || 'Is topic ko samajhne ke liye reliable sources check karna zaroori hai.' },
      { title: 'One more angle', text: truncate(second || first.slice(260), 390) || 'Is topic ke different aspects ko samajhna useful hai.' },
      { title: 'Why it matters', text: 'Is information ko real life se connect karke dekhein. Important claims ko ek aur trusted source se verify zaroor karein.' },
      { title: 'Key takeaway', text: 'Yeh thi ' + topic + ' ki short story. More details ke liye neeche diye sources open karein.' }
    ]
  }
  return [
    { title: topic, text: 'What is the story behind ' + topic + ', and why should we understand it?' },
    { title: 'The basics', text: truncate(first, 390) || 'Start by understanding the basic facts and context behind this topic.' },
    { title: 'Another angle', text: truncate(second || first.slice(260), 390) || 'There are several angles to this subject. Check the sources before drawing conclusions.' },
    { title: 'Why it matters', text: 'Connect this information to real life. Verify important claims with another reliable source before publishing.' },
    { title: 'The takeaway', text: 'That was a quick introduction to ' + topic + '. Open the sources below to explore further.' }
  ]
}
function renderSources(sources) {
  $('#source-count').textContent = sources.length + ' sources'
  $('#sources').innerHTML = sources.map((s, i) => `
    <article class="source-card">
      <span class="source-number">SOURCE 0${i + 1}</span>
      <h3>${escapeHtml(s.title)}</h3>
      <p>${escapeHtml(truncate(s.extract, 260))}</p>
      <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">Read source ↗</a>
    </article>`).join('')
}
function renderScenes(scenes) {
  $('#scenes').innerHTML = scenes.map((scene, i) => `
    <article class="scene-card">
      <div class="scene-head"><span>SCENE 0${i + 1}</span><strong>${escapeHtml(scene.title)}</strong></div>
      <label class="visually-hidden" for="scene-${i}">Scene ${i + 1} narration</label>
      <textarea id="scene-${i}" class="scene-text" rows="4">${escapeHtml(scene.text)}</textarea>
    </article>`).join('')
}
function readScenes() {
  return currentScenes.map((scene, i) => ({
    title: scene.title,
    text: $('#scene-' + i)?.value.trim() || scene.text
  }))
}
async function research() {
  const topic = topicInput.value.trim()
  if (!topic) {
    status.textContent = 'Enter a topic first.'
    topicInput.focus()
    return
  }
  const language = $('#language').value
  const wiki = language === 'hi' ? 'hi' : 'en'
  researchButton.disabled = true
  researchButton.textContent = 'Researching…'
  status.textContent = 'Searching Wikipedia for useful background…'
  $('#research-panel').classList.add('hidden')
  $('#script-panel').classList.add('hidden')
  try {
    const params = new URLSearchParams({
      action: 'query', generator: 'search', gsrsearch: topic, gsrnamespace: '0',
      gsrlimit: '5', prop: 'extracts|info', exintro: '1', explaintext: '1',
      inprop: 'url', format: 'json', origin: '*'
    })
    const response = await fetch('https://' + wiki + '.wikipedia.org/w/api.php?' + params.toString())
    if (!response.ok) throw new Error('Research service returned ' + response.status)
    const data = await response.json()
    const pages = Object.values(data.query?.pages || {}).sort((a,b) => (a.index || 0) - (b.index || 0))
    currentSources = pages.filter(p => p.extract && p.extract.trim()).slice(0, 5).map(p => ({
      title: p.title, extract: p.extract, url: p.fullurl || 'https://' + wiki + '.wikipedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_'))
    }))
    if (!currentSources.length) throw new Error('No useful Wikipedia pages were found. Try a more specific topic or switch the script language to English.')
    currentScenes = buildScenes(topic, currentSources, language)
    renderSources(currentSources)
    renderScenes(currentScenes)
    $('#research-panel').classList.remove('hidden')
    $('#script-panel').classList.remove('hidden')
    status.textContent = 'Found ' + currentSources.length + ' source summaries. Review and edit your storyboard below.'
    $('#research-panel').scrollIntoView({behavior:'smooth',block:'start'})
  } catch (error) {
    status.textContent = 'Research could not be completed: ' + error.message + '. Check your internet connection and try again.'
  } finally {
    researchButton.disabled = false
    researchButton.innerHTML = 'Research & create script <span>→</span>'
  }
}
researchButton.addEventListener('click', research)

$('#speak').addEventListener('click', () => {
  if (!('speechSynthesis' in window)) {
    $('#export-status').textContent = 'Speech playback is not supported in this browser.'
    return
  }
  speechSynthesis.cancel()
  const scenes = readScenes()
  const lang = $('#language').value === 'hi' ? 'hi-IN' : 'en-IN'
  const utterance = new SpeechSynthesisUtterance(scenes.map(s => s.text).join('. '))
  utterance.lang = lang
  utterance.rate = 0.94
  speechSynthesis.speak(utterance)
})
$('#stop-speech').addEventListener('click', () => {
  if ('speechSynthesis' in window) speechSynthesis.cancel()
})

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/)
  const lines = []
  let line = ''
  for (const word of words) {
    const test = line ? line + ' ' + word : word
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = test
  }
  if (line) lines.push(line)
  return lines
}
function drawSlide(ctx, width, height, scene, index, total, topic, progress) {
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#090710')
  gradient.addColorStop(.55, '#1c1230')
  gradient.addColorStop(1, '#090710')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  const pad = width * .085
  ctx.fillStyle = '#b99aff'
  ctx.font = '700 ' + Math.round(width * .025) + 'px system-ui'
  ctx.fillText('CREATOR STUDIO  /  ' + String(index + 1).padStart(2,'0'), pad, height * .105)
  ctx.fillStyle = '#a77aff'
  ctx.fillRect(pad, height * .14, width * .18, Math.max(4,width*.006))
  const titleSize = Math.round(width * .065)
  ctx.font = '800 ' + titleSize + 'px system-ui'
  ctx.fillStyle = '#ffffff'
  const titleLines = wrapCanvasText(ctx, scene.title, width - pad * 2).slice(0, 3)
  let y = height * .32
  titleLines.forEach(line => { ctx.fillText(line, pad, y); y += titleSize * 1.16 })
  y += height * .045
  ctx.font = '500 ' + Math.round(width * .034) + 'px system-ui'
  ctx.fillStyle = '#e3dced'
  const bodyLines = wrapCanvasText(ctx, scene.text, width - pad * 2).slice(0, 8)
  bodyLines.forEach(line => { ctx.fillText(line, pad, y); y += height * .052 })
  ctx.fillStyle = '#aa9abf'
  ctx.font = '500 ' + Math.round(width * .022) + 'px system-ui'
  ctx.fillText(truncate(topic, 55), pad, height * .9)
  ctx.fillStyle = '#3a2a50'
  ctx.fillRect(pad, height * .94, width - pad * 2, Math.max(5,width*.008))
  ctx.fillStyle = '#a77aff'
  ctx.fillRect(pad, height * .94, (width - pad * 2) * progress, Math.max(5,width*.008))
  ctx.fillStyle = '#c9bdd9'
  ctx.font = '500 ' + Math.round(width * .02) + 'px system-ui'
  ctx.textAlign = 'right'
  ctx.fillText((index + 1) + ' / ' + total, width - pad, height * .105)
  ctx.textAlign = 'left'
}
function renderVideo() {
  return new Promise((resolve, reject) => {
    const format = $('#format').value
    const width = format === 'youtube' ? 1280 : 720
    const height = format === 'youtube' ? 720 : format === 'square' ? 720 : 1280
    const scenes = readScenes()
    const topic = topicInput.value.trim()
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!canvas.captureStream || !window.MediaRecorder) {
      reject(new Error('Video export is not supported by this browser. Please use Chrome on Android or a recent desktop browser.'))
      return
    }
    const stream = canvas.captureStream(24)
    let mime = 'video/webm;codecs=vp8'
    if (!MediaRecorder.isTypeSupported(mime)) mime = 'video/webm'
    if (!MediaRecorder.isTypeSupported(mime)) {
      reject(new Error('This browser cannot create a WebM video.'))
      return
    }
    let recorder
    try { recorder = new MediaRecorder(stream, {mimeType:mime, videoBitsPerSecond:1800000}) }
    catch (e) { reject(e); return }
    const chunks = []
    recorder.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data) }
    recorder.onerror = e => reject(e.error || new Error('Video recording failed.'))
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop())
      resolve(new Blob(chunks, {type:mime}))
    }
    const sceneDuration = 4200
    let started = 0
    let lastScene = -1
    function frame(now) {
      if (!started) started = now
      const elapsed = now - started
      const sceneIndex = Math.min(scenes.length - 1, Math.floor(elapsed / sceneDuration))
      if (sceneIndex !== lastScene) {
        lastScene = sceneIndex
        $('#export-status').textContent = 'Rendering scene ' + (sceneIndex + 1) + ' of ' + scenes.length + '…'
      }
      const progress = Math.min(1, (elapsed % sceneDuration) / sceneDuration)
      drawSlide(ctx, width, height, scenes[sceneIndex], sceneIndex, scenes.length, topic, progress)
      if (elapsed < scenes.length * sceneDuration) requestAnimationFrame(frame)
      else recorder.stop()
    }
    recorder.start(500)
    requestAnimationFrame(frame)
  })
}
$('#export').addEventListener('click', async () => {
  const scenes = readScenes()
  if (!scenes.length) return
  const button = $('#export')
  const exportStatus = $('#export-status')
  button.disabled = true
  $('#download').classList.add('hidden')
  $('#preview').classList.add('hidden')
  exportStatus.textContent = 'Preparing your video… Keep this page open.'
  try {
    const blob = await renderVideo()
    const url = URL.createObjectURL(blob)
    const preview = $('#preview')
    preview.src = url
    preview.classList.remove('hidden')
    const download = $('#download')
    download.href = url
    download.download = 'creator-studio-' + new Date().toISOString().slice(0,10) + '.webm'
    download.classList.remove('hidden')
    download.textContent = 'Download video (' + (blob.size / 1024 / 1024).toFixed(1) + ' MB)'
    exportStatus.textContent = 'Your video is ready. Preview it, then tap Download video.'
  } catch (error) {
    exportStatus.textContent = 'Could not export: ' + error.message
  } finally {
    button.disabled = false
    button.innerHTML = 'Render & download video <span>↓</span>'
  }
})
