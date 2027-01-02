import {
  Output,
  BufferTarget,
  Mp4OutputFormat,
  CanvasSource,
  MediaStreamAudioTrackSource,
  Quality
} from 'mediabunny'

const FPS = 20
function checkStopped(signal) {
  if (signal?.aborted) { const error = new Error('Rendering stopped. The partial MP4 was discarded safely.'); error.name = 'AbortError'; throw error; }
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve))

function wrapText(ctx, text, maxWidth) {
  const words = String(text || '').split(/\s+/)
  const lines = []
  let line = ''
  for (const word of words) {
    const next = line ? line + ' ' + word : word
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line)
      line = word
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

function drawCover(ctx, media, width, height, progress = 0) {
  const sw = media.videoWidth || media.naturalWidth || media.width
  const sh = media.videoHeight || media.naturalHeight || media.height
  if (!sw || !sh) return
  const movingFootage = media.tagName === 'VIDEO'
  const motionScale = movingFootage ? 1 : (1.02 + progress * 0.07)
  const scale = Math.max(width / sw, height / sh) * motionScale
  const dw = sw * scale, dh = sh * scale
  const x = (width - dw) / 2 - (movingFootage ? 0 : progress * width * 0.025)
  const y = (height - dh) / 2
  ctx.drawImage(media, x, y, dw, dh)
}

function drawCaption(ctx, text, width, height) {
  if (!text) return
  const pad = width * 0.07
  const maxWidth = width - pad * 2
  const fontSize = Math.round(width * 0.052)
  ctx.font = '800 ' + fontSize + 'px system-ui, sans-serif'
  const lines = wrapText(ctx, text, maxWidth).slice(0, 4)
  const lineHeight = fontSize * 1.2
  const blockHeight = lines.length * lineHeight + pad * 0.8
  const y = height - blockHeight - height * 0.07
  const gradient = ctx.createLinearGradient(0, y - 30, 0, height)
  gradient.addColorStop(0, 'rgba(0,0,0,0)')
  gradient.addColorStop(0.35, 'rgba(0,0,0,.7)')
  gradient.addColorStop(1, 'rgba(0,0,0,.82)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, y - 30, width, blockHeight + height * 0.1)
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  lines.forEach((line, index) => ctx.fillText(line, width / 2, y + index * lineHeight, maxWidth))
}

function drawTextCard(ctx, clip, width, height) {
  const gradient = ctx.createLinearGradient(0, 0, width, height)
  gradient.addColorStop(0, '#25133c')
  gradient.addColorStop(1, '#08070d')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width, height)
  const pad = width * 0.09
  const title = clip.name || 'Creator Studio'
  const body = clip.caption || title
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#c9a9ff'
  ctx.font = '700 ' + Math.round(width * 0.027) + 'px system-ui, sans-serif'
  ctx.fillText('CREATOR STUDIO', width / 2, height * 0.16)
  ctx.fillStyle = '#fff'
  ctx.font = '800 ' + Math.round(width * 0.064) + 'px system-ui, sans-serif'
  const lines = wrapText(ctx, body, width - pad * 2).slice(0, 6)
  const lineHeight = width * 0.078
  const startY = height * 0.5 - (lines.length - 1) * lineHeight / 2
  lines.forEach((line, index) => ctx.fillText(line, width / 2, startY + index * lineHeight, width - pad * 2))
}

function waitForMedia(element, eventName = 'loadedmetadata') {
  return new Promise((resolve, reject) => {
    if ((eventName === 'loadedmetadata' && element.readyState >= 1) || (eventName === 'load' && element.complete)) return resolve()
    const timer = setTimeout(() => reject(new Error('Media file could not be opened.')), 20000)
    element.addEventListener(eventName, () => { clearTimeout(timer); resolve() }, { once: true })
    element.addEventListener('error', () => { clearTimeout(timer); reject(new Error('Media file is not supported by this browser.')) }, { once: true })
  })
}

export async function renderTimelineMp4(clips, aspectRatio, audioContext, onProgress = () => {}, signal = null) {
  checkStopped(signal)
  if (!('VideoEncoder' in window) || !('AudioEncoder' in window)) {
    throw new Error('This browser does not support hardware video encoding. Try the cloud MP4 option or Chrome on Android.')
  }
  const visualClips = clips.filter(clip => ['video', 'image', 'text'].includes(clip.kind))
  const audioClips = clips.filter(clip => clip.kind === 'audio')
  if (!visualClips.length) throw new Error('Add at least one video, photo or text card.')
  const totalDuration = visualClips.reduce((sum, clip) => sum + Math.max(.25, clip.trimEnd - clip.trimStart), 0)
  if (totalDuration > 60) throw new Error('For phone performance, local MP4 export is limited to 60 seconds. Shorten this project or use cloud rendering.')
  // Conservative phone profile: 540p vertical/landscape, 20 fps.
  const width = aspectRatio === '16:9' ? 960 : 540
  const height = aspectRatio === '16:9' ? 540 : aspectRatio === '1:1' ? 540 : 960
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false })
  const output = new Output({ format: new Mp4OutputFormat(), target: new BufferTarget() })
  const videoSource = new CanvasSource(canvas, { codec: 'avc', quality: new Quality('medium') })
  output.addVideoTrack(videoSource, { frameRate: FPS })

  const mediaElements = []
  const audioElements = []
  let destination = null
  if (audioClips.length || visualClips.some(clip => clip.kind === 'video')) {
    if (!audioContext) throw new Error('Audio export needs Web Audio support in this browser.')
    destination = audioContext.createMediaStreamDestination()
    const audioTrack = new MediaStreamAudioTrackSource(destination.stream.getAudioTracks()[0], {
      codec: 'aac',
      quality: new Quality('medium')
    })
    output.addAudioTrack(audioTrack)
  }

  async function connectAudio(element, volume = 1) {
    if (!destination) return
    const source = audioContext.createMediaElementSource(element)
    const gain = audioContext.createGain()
    gain.gain.value = volume
    source.connect(gain)
    gain.connect(destination)
  }

  for (const clip of audioClips) {
    checkStopped(signal)
    if (!clip.file) throw new Error('Re-upload "' + clip.name + '" before exporting; its source file is missing.')
    const audio = new Audio(clip.url)
    audio.preload = 'auto'
    await waitForMedia(audio)
    await connectAudio(audio, clip.name.toLowerCase().includes('music') ? 0.14 : 1.0)
    audio.currentTime = Math.min(clip.trimStart || 0, Math.max(0, audio.duration - 0.05))
    audio.ontimeupdate = () => { if (audio.currentTime >= clip.trimEnd) audio.pause() }
    mediaElements.push(audio)
    audioElements.push(audio)
  }

  const prepared = []
  for (const clip of visualClips) {
    checkStopped(signal)
    const duration = Math.max(.25, clip.trimEnd - clip.trimStart)
    if (clip.kind === 'image') {
      if (!clip.url) throw new Error('Re-upload "' + clip.name + '" before exporting.')
      const image = new Image()
      image.crossOrigin = 'anonymous'
      image.src = clip.url
      await waitForMedia(image, 'load')
      prepared.push({ clip, duration, media: image })
    } else if (clip.kind === 'video') {
      if (!clip.url) throw new Error('Re-upload "' + clip.name + '" before exporting.')
      const video = document.createElement('video')
      video.crossOrigin = 'anonymous'
      video.src = clip.url
      video.preload = 'auto'
      video.playsInline = true
      video.muted = true
      await waitForMedia(video)
      prepared.push({ clip, duration, media: video })
      mediaElements.push(video)
    } else prepared.push({ clip, duration, media: null })
  }

  await output.start()
  if (audioElements.length && audioContext.state !== 'running') {
    await audioContext.resume()
    if (audioContext.state !== 'running') throw new Error('Your browser has paused audio capture. Tap the video button again after allowing audio playback.')
  }
  // Do not silently export a mute video when Chrome rejects media playback.
  await Promise.all(audioElements.map(element => element.play().catch(() => {
    throw new Error('Chrome blocked the voice/music track during export. Tap Make my video automatically again and allow audio playback when prompted.')
  })))
  let timelineTime = 0
  try {
    for (const item of prepared) {
      checkStopped(signal)
      const { clip, duration, media } = item
      if (clip.kind === 'video') {
        const start = Math.min(clip.trimStart || 0, Math.max(0, media.duration - 0.05))
        if (Math.abs(media.currentTime - start) > 0.08) {
          media.pause()
          media.currentTime = start
          await waitForMedia(media, 'seeked')
        }
        if (media.paused) await media.play().catch(() => {})
      }
      const frameCount = Math.max(1, Math.ceil(duration * FPS))
      for (let frame = 0; frame < frameCount; frame++) {
        checkStopped(signal)
        const progress = frame / frameCount
        ctx.fillStyle = '#08070d'
        ctx.fillRect(0, 0, width, height)
        if (clip.kind === 'text') drawTextCard(ctx, clip, width, height)
        else if (media) drawCover(ctx, media, width, height, progress)
        if (clip.caption && clip.kind !== 'text') drawCaption(ctx, clip.caption, width, height)
        if (clip.credit && clip.kind === 'image') { ctx.save(); ctx.font = Math.round(width * .014) + 'px system-ui'; ctx.textAlign = 'left'; ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.fillText('Image: ' + String(clip.credit).slice(0,100), width * .05, height * .975, width * .9); ctx.restore() }
        await videoSource.add(timelineTime + frame / FPS, 1 / FPS)
        onProgress(Math.min(99, Math.round((timelineTime + frame / FPS) / totalDuration * 100)), clip.name)
        if (clip.kind === 'video') {
          if (media.currentTime >= (clip.trimEnd || media.duration) - 0.03 || media.ended) media.pause()
          else await nextFrame()
        } else await wait(1000 / FPS)
      }
      if (clip.kind === 'video') media.pause()
      timelineTime += duration
    }
    await output.finalize()
    const buffer = output.target.buffer
    if (!buffer?.byteLength) throw new Error('The MP4 encoder returned an empty file.')
    onProgress(100, 'Finished')
    return new Blob([buffer], { type: 'video/mp4' })
  } finally {
    mediaElements.forEach(element => { element.pause(); element.src = '' })
    destination?.stream.getTracks().forEach(track => track.stop())
    if (audioContext && audioContext.state !== 'closed') await audioContext.close().catch(() => {})
  }
}
