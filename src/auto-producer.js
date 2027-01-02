import './style.css'

const $ = (selector) => document.querySelector(selector)
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let localEngine = null
let ttsEngine = null
let activeObjectUrl = null
let activeRenderAudioContext = null
let productionAbortController = null
let screenWakeLock = null

// Persistent project storage (IndexedDB survives refreshes and browser restarts).
const PROJECT_DB = 'creator-studio-projects';
const PROJECT_KEY = 'current-auto-project';
let savedProject = null;
const PRODUCTION_VERSION = 6;
function openProjectDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(PROJECT_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('projects');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function readProject() {
  const db = await openProjectDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction('projects', 'readonly').objectStore('projects').get(PROJECT_KEY);
    request.onsuccess = () => { db.close(); resolve(request.result || null); };
    request.onerror = () => { db.close(); reject(request.error); };
  });
}
async function writeProject(project) {
  savedProject = { ...(savedProject || {}), ...project, productionVersion:PRODUCTION_VERSION, updatedAt: new Date().toISOString() };
  try {
    const db = await openProjectDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('projects', 'readwrite');
      tx.objectStore('projects').put(savedProject, PROJECT_KEY);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
  } catch (error) {
    console.warn('Creator Studio could not save this project locally:', error);
    $('#auto-message').textContent = 'Warning: this browser could not save a recovery copy. Keep the tab open and download your video when finished.';
  }
}
async function clearProject() {
  const db = await openProjectDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction('projects', 'readwrite');
    tx.objectStore('projects').delete(PROJECT_KEY);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  savedProject = null;
}

const panel = document.createElement('section')
panel.className = 'auto-producer'
panel.innerHTML = `
  <div class="auto-producer-top">
    <div><span class="auto-eyebrow">AUTOPILOT · NEW</span><h2>Make the complete video</h2><p>Research, story, real visuals, neural voice, captions and MP4 — automatically.</p></div>
    <span class="auto-pill">No paid API</span>
  </div>
  <div class="auto-input-block"><p class="auto-small">Using the topic entered above.</p><select id="auto-input-mode" hidden><option value="topic" selected>Topic</option></select><textarea id="auto-script" hidden></textarea></div>
  <label class="auto-format-label" for="auto-format">SHORTS STORY STYLE</label>
  <select id="auto-format" class="auto-format">
    <option value="auto">Auto-pick the strongest story angle</option>
    <option value="explainer">Curiosity explainer · How / Why</option>
    <option value="mystery">Mystery · Reveal · Twist</option>
    <option value="process">Real process · Step by step</option>
    <option value="story">True story · Turning point</option>
  </select>
  <button id="auto-make" class="auto-primary">Make my video →</button>
  <button id="auto-stop" class="auto-stop" type="button" hidden>■ Stop safely</button>
  <button id="auto-open-editor" class="auto-discard" type="button">Open the editor · use my own photos, videos or audio</button>
  <button id="auto-discard" class="auto-discard" type="button" hidden>Start a new project</button>
  <p class="auto-small">First run downloads free AI models to this browser (hundreds of MB, potentially over 1 GB). Progress and finished videos are saved on this device, so you can refresh and resume.</p>
  <div id="auto-progress" class="auto-progress" hidden><div class="auto-progress-head"><b id="auto-phase">Preparing</b><span id="auto-percent">0%</span></div><div class="auto-track"><i id="auto-bar"></i></div><p id="auto-detail" aria-live="polite"></p></div>
  <div id="auto-result" class="auto-result" hidden><div class="auto-result-head"><b>Your finished video</b><span>MP4</span></div><video id="auto-video" controls playsinline></video><a id="auto-download" class="auto-download" download="creator-studio-video.mp4">Download finished video ↓</a></div>
  <p id="auto-message" class="auto-message" role="status">Choose a topic above, then let Creator Studio produce it.</p>
`
const researchButton = $('#research')
if (researchButton) researchButton.hidden = true
const controls = $('#format')?.closest('.controls')
if (controls) controls.insertAdjacentElement('afterend', panel)

const style = document.createElement('style')
style.textContent = `
.auto-producer{margin:18px 0;padding:18px;border:1px solid #4a3570;border-radius:17px;background:radial-gradient(ellipse at 90% 0%,#382052 0%,#171321 48%,#101019 100%);color:#f8f5ff;box-shadow:0 14px 38px #0005}
.auto-producer-top{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}.auto-eyebrow{font-size:9px;letter-spacing:.16em;font-weight:900;color:#c29aff}.auto-producer h2{font-size:20px;letter-spacing:-.04em;margin:6px 0}.auto-producer-top p{font-size:11px;line-height:1.5;color:#c2bacd;margin:0}.auto-pill{white-space:nowrap;border:1px solid #7554a0;background:#2b2040;color:#decaff;border-radius:30px;padding:6px 9px;font-size:9px;font-weight:800}
.auto-format-label{display:block;margin:15px 0 6px;color:#cbb5e7;font-size:10px;font-weight:850;letter-spacing:.12em}.auto-format{width:100%;padding:12px;border:1px solid #59496b;border-radius:10px;background:#211a2b;color:#f8f5ff;font-size:12px}.auto-primary{width:100%;margin-top:10px;padding:15px 12px;border:0;border-radius:11px;background:linear-gradient(100deg,#9c65f4,#6d48d6);color:white;font-weight:850;font-size:13px;box-shadow:0 8px 22px #8155d544}.auto-primary:disabled{opacity:.55}.auto-stop{width:100%;margin-top:9px;padding:14px;border:1px solid #ff7777;border-radius:13px;background:rgba(180,20,20,.18);color:#fff;font-weight:800}.auto-stop[hidden]{display:none}.auto-discard{width:100%;margin-top:8px;padding:10px;border:1px solid #59496b;border-radius:9px;background:#211a2b;color:#ddd1ee;font-size:11px}.auto-input-block{margin-top:14px}.auto-input-block textarea{width:100%;box-sizing:border-box;margin-top:6px;padding:12px;border:1px solid #59496b;border-radius:10px;background:#211a2b;color:#f8f5ff;font:inherit;font-size:12px;line-height:1.5;resize:vertical}.auto-input-block textarea::placeholder{color:#92869f}#auto-open-editor{border-color:#76539c;color:#e4d5f7}.auto-small{font-size:10px;line-height:1.5;color:#a69bb5;margin:9px 1px 0}
.auto-progress{margin-top:15px;padding:12px;background:#0d0c14;border:1px solid #393044;border-radius:11px}.auto-progress-head{display:flex;justify-content:space-between;font-size:11px}.auto-progress-head span{color:#c8a7ff}.auto-track{height:6px;border-radius:9px;background:#30283b;overflow:hidden;margin-top:9px}.auto-track i{display:block;width:0;height:100%;background:linear-gradient(90deg,#9361e8,#d3aaff);transition:width .25s}.auto-progress p,.auto-message{font-size:10px;line-height:1.5;color:#bcb2c9;margin:8px 0 0}.auto-result{margin-top:15px;padding-top:14px;border-top:1px solid #473653}.auto-result-head{display:flex;justify-content:space-between;align-items:center;font-size:12px;margin-bottom:9px}.auto-result-head span{font-size:9px;color:#d5baff;border:1px solid #705292;padding:4px 7px;border-radius:20px}.auto-result video{width:100%;max-height:520px;background:#050509;border-radius:10px}.auto-download{display:block;text-align:center;margin-top:10px;padding:12px;border-radius:9px;background:#f2eaff;color:#382054;text-decoration:none;font-size:12px;font-weight:850}
`
style.textContent += `
/* Liquid glass monochrome autopilot */
.auto-producer{margin:8px 0 0;padding:0;border:0;border-radius:0;background:transparent;color:#fff;box-shadow:none}
.auto-producer-top{display:block}.auto-eyebrow,.auto-pill{display:none}.auto-producer h2{font-size:18px;color:#fff;margin:0 0 5px}.auto-producer-top p{font-size:11px;color:#aaa}
.auto-input-block{margin-top:8px}.auto-input-block .auto-small{display:none}.auto-format-label{color:#bdbdbd;font-size:9px;margin:12px 0 6px}.auto-format{padding:12px;background:rgba(255,255,255,.07);color:#fff;border:1px solid rgba(255,255,255,.2);border-radius:14px}
.auto-primary{margin-top:14px;padding:16px;border:1px solid rgba(255,255,255,.65);border-radius:14px;background:#fff;color:#090909;box-shadow:none;font-size:13px}.auto-primary:active{background:#ddd}
.auto-discard{border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.07);color:#eee;border-radius:12px}.auto-small,.auto-message{color:#aaa}.auto-progress{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.15);border-radius:14px}.auto-progress-head span{color:#fff}.auto-track{background:rgba(255,255,255,.15)}.auto-track i{background:#fff}.auto-result{border-color:rgba(255,255,255,.16)}.auto-result-head span{color:#fff;border-color:rgba(255,255,255,.3)}.auto-download{background:#fff;color:#090909;border-radius:12px}
`;
document.head.append(style)

function makeScriptStory(script, topic) {
  const cleanScript = String(script || '').replace(/\r/g, '').trim();
  if (words(cleanScript) < 35) throw new Error('Your script is very short. Please provide at least 35 words so there is enough narration for a complete video.');
  const sentences = cleanScript.split(/(?<=[.!?।])\s+|\n+/).map(part => part.trim()).filter(Boolean);
  const units = sentences.flatMap(sentence => {
    const tokens = sentence.split(/\s+/);
    if (tokens.length <= 20) return [sentence];
    const pieces = [];
    for (let i=0;i<tokens.length;i+=18) pieces.push(tokens.slice(i,i+18).join(' '));
    return pieces;
  });
  const chunks = [];
  let current = [];
  let count = 0;
  for (const unit of units) {
    const unitWords = words(unit);
    if (current.length && count + unitWords > 22 && chunks.length < 7) {
      chunks.push(current.join(' ')); current = []; count = 0;
    }
    current.push(unit); count += unitWords;
  }
  if (current.length) chunks.push(current.join(' '));
  let balanced = chunks.length > 8
    ? Array.from({length:8}, (_,i) => chunks.slice(Math.floor(i*chunks.length/8), Math.floor((i+1)*chunks.length/8)).join(' '))
    : chunks;
  if (balanced.length < 3) {
    const tokens = cleanScript.split(/\s+/);
    const perScene = Math.ceil(tokens.length / 3);
    balanced = [0,1,2].map(index => tokens.slice(index*perScene, (index+1)*perScene).join(' ')).filter(Boolean);
  }
  const scenes = balanced.filter(Boolean).map((narration,index) => {
    const shortCaption = narration.replace(/[.!?।]+$/,'').split(/\s+/).slice(0,7).join(' ');
    return {
      title: 'Scene ' + (index+1),
      narration,
      caption: shortCaption,
      visual_query: (topic + ' ' + narration.split(/\s+/).slice(0,12).join(' ')).slice(0,180)
    };
  });
  if (scenes.length < 3) throw new Error('I could not divide this script into enough visual scenes. Add a few more sentences or paragraph breaks.');
  return { title:String(topic || 'My video script').slice(0,90), format:'script', scenes };
}

function progress(phase, detail, percent) {
  $('#auto-progress').hidden = false
  $('#auto-phase').textContent = phase
  $('#auto-detail').textContent = detail
  $('#auto-percent').textContent = Math.round(percent) + '%'
  $('#auto-bar').style.width = Math.max(0, Math.min(100, percent)) + '%'
  $('#auto-message').textContent = detail
}
function fail(message) {
  $('#step-1')?.classList.remove('hidden')
  $('#mobile-editor')?.classList.add('hidden')
  $('#auto-make').disabled = false
  $('#auto-message').textContent = 'Could not finish: ' + message
  $('#auto-phase').textContent = 'Needs attention'
}
function throwIfProductionStopped() {
  if (productionAbortController?.signal.aborted) {
    const error = new Error('Stopped by you. Completed research and media checkpoints have been kept.');
    error.name = 'AbortError';
    throw error;
  }
}
async function releaseWakeLock() {
  try { await screenWakeLock?.release(); } catch {}
  screenWakeLock = null;
}
async function requestWakeLock() {
  try { if ('wakeLock' in navigator) screenWakeLock = await navigator.wakeLock.request('screen'); }
  catch (error) { console.info('Screen wake lock unavailable:', error); }
}
function stopProduction() {
  if (!productionAbortController) return;
  productionAbortController.abort();
  $('#auto-stop').textContent = 'Stopping safely…';
  $('#auto-stop').disabled = true;
  $('#auto-message').textContent = 'Stop requested. The current operation will stop at its next safe checkpoint.';
}
function clean(value='') {
  return String(value).replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim()
}
function words(text) { return String(text || '').trim().split(/\s+/).filter(Boolean).length }
async function fetchWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try { return await fetch(url, { signal:controller.signal }) }
  finally { clearTimeout(timer) }
}

async function researchTopic(topic, language) {
  const wiki = language === 'hi' ? 'hi' : 'en'
  const query = new URLSearchParams({
    action:'query', generator:'search', gsrsearch:topic, gsrnamespace:'0', gsrprop:'', gsrlimit:'8',
    prop:'extracts|info|langlinks', exchars:'5000', explaintext:'1', inprop:'url', lllang:'en', lllimit:'1',
    format:'json', origin:'*'
  })
  const response = await fetch('https://' + wiki + '.wikipedia.org/w/api.php?' + query)
  if (!response.ok) throw new Error('Research source returned HTTP ' + response.status)
  const data = await response.json()
  const sources = Object.values(data.query?.pages || {})
    .sort((a,b)=>(a.index||0)-(b.index||0))
    .filter(page => page.extract?.trim())
    .slice(0,8)
    .map(page => ({ title:page.title, englishTitle:page.langlinks?.[0]?.title || page.title, extract:clean(page.extract).slice(0,4200), url:page.fullurl || 'https://' + wiki + '.wikipedia.org/wiki/' + encodeURIComponent(page.title.replace(/ /g,'_')) }))
  if (!sources.length) throw new Error('No reliable article matched this topic. Try a more specific topic.')
  return sources
}

async function getLocalWriter(onProgress) {
  if (localEngine) return localEngine
  if (!navigator.gpu) throw new Error('This browser does not expose WebGPU, which the private on-device writing model needs. Try the latest Chrome on Android.')
  const { CreateMLCEngine, prebuiltAppConfig } = await import('@mlc-ai/web-llm')
  const ids = (prebuiltAppConfig.model_list || []).map(item => item.model_id)
  const model = ids.find(id => /Qwen2\.5-0\.5B-Instruct-q4f16_1-MLC/i.test(id))
    || ids.find(id => /Qwen2-0\.5B.*q4f16_1-MLC/i.test(id))
    || ids.find(id => /SmolLM2-360M-Instruct-q4f16_1-MLC/i.test(id))
  if (!model) throw new Error('The installed local model catalogue does not include a small supported model.')
  localEngine = await CreateMLCEngine(model, {
    initProgressCallback: report => onProgress?.(report.text || 'Downloading local writing model…', (report.progress || 0) * 100)
  })
  return localEngine
}

function parseJson(text) {
  const raw = String(text || '').replace(/^﻿/,'').trim()
  try { return JSON.parse(raw) } catch {}
  const match = raw.match(/\{[\s\S]*\}/)
  if (match) return JSON.parse(match[0])
  throw new Error('The local writing model returned an unreadable script. Please retry.')
}

function makeMobileSafeStory(topic, language, sources, format = 'auto') {
  const englishTopic = sources.find(source => source.englishTitle)?.englishTitle || topic
  const facts = sources.flatMap(source => clean(source.extract)
    .split(/(?<=[.!?।])\s+/)
    .map(sentence => ({ sentence:sentence.trim(), source:source.title, visualSource:source.englishTitle || source.title }))
    .filter(item => item.sentence.length > 48 && item.sentence.length < 560))
    .filter((item,index,array) => array.findIndex(other => other.sentence === item.sentence) === index)
    .slice(0, 10)
  if (facts.length < 5) throw new Error('I could not verify enough distinct facts for a full Short. Try a more specific topic with a richer research trail.')
  const hindi = language === 'hi' || language === 'hinglish'
  const mode = format === 'auto'
    ? (/how|why|कैसे|क्यों|बनता|बनती|काम करता|process|history/i.test(topic) ? 'process' : 'explainer')
    : format
  const lines = hindi ? {
    hook: mode === 'mystery' ? `${topic} के पीछे एक ऐसी बात छिपी है जो पहली नज़र में समझ नहीं आती।`
      : mode === 'process' ? `क्या आपने कभी सोचा है कि ${topic} असल में कैसे काम करता है?`
      : mode === 'story' ? `${topic} की कहानी में एक ऐसा मोड़ है जिसे समझना ज़रूरी है।`
      : `${topic} के बारे में एक ऐसी बात है जो आपकी सोच बदल सकती है।`,
    setup:'लेकिन पूरी तस्वीर समझने के लिए इसकी शुरुआत से देखते हैं।',
    pivot:'अब कहानी का सबसे दिलचस्प हिस्सा आता है।',
    reveal:'यहीं पर इस विषय की असली बात सामने आती है।',
    close:'यही वह कड़ी है जो इन सभी तथ्यों को जोड़ती है।'
  } : {
    hook: mode === 'mystery' ? `There is a surprising detail hidden in the story of ${topic}.`
      : mode === 'process' ? `Have you ever wondered how ${topic} actually works?`
      : mode === 'story' ? `The story of ${topic} has a turning point worth understanding.`
      : `One detail about ${topic} changes how you see the whole subject.`,
    setup:'To understand it, start with the facts behind the story.',
    pivot:'But this is where the more interesting part begins.',
    reveal:'This is the detail that changes the picture.',
    close:'That is the connection that brings these facts together.'
  }
  const captions = hindi
    ? ['एक सवाल','शुरुआत','पहला सुराग','अहम मोड़','अंदर की बात','सबसे खास तथ्य','पूरी तस्वीर','निष्कर्ष']
    : ['The question','The background','First clue','The turning point','What happens next','The key detail','The bigger picture','The takeaway']
  const chosen = facts.slice(0, 6)
  const scenes = [
    { title:'The hook', narration:lines.hook, caption:captions[0], visual_query:`${englishTopic} overview` }
  ]
  scenes.push({ title:'The setup', narration:lines.setup + ' ' + chosen[0].sentence, caption:captions[1], sourceTitle:chosen[0].source, visual_query:`${englishTopic} ${chosen[0].visualSource}` })
  chosen.slice(1,5).forEach((fact,index) => {
    const lead = index === 2 ? lines.pivot + ' ' : ''
    scenes.push({
      title:['The first clue','The turning point','The deeper detail','The reveal'][index],
      narration:lead + fact.sentence,
      caption:fact.sentence.split(/\s+/).slice(0,7).join(' '),
      sourceTitle:fact.source,
      visual_query:`${englishTopic} ${fact.visualSource}`.slice(0,220)
    })
  })
  const last = chosen[5] || chosen[chosen.length-1]
  scenes.push({ title:'The takeaway', narration:lines.reveal + ' ' + last.sentence + ' ' + lines.close, caption:captions[7], sourceTitle:last.source, visual_query:`${englishTopic} ${last.visualSource}` })
  const totalWords = scenes.reduce((sum,scene)=>sum+words(scene.narration),0)
  if (totalWords < 100) throw new Error('The research material is too thin for a quality 45–60 second Short. Try a more specific topic.')
  return { title:String(topic).slice(0,90), format:mode, scenes }
}

async function writeStory(topic, language, sources, onProgress, format = 'auto') {
  // Android WebGPU currently exposes an adapter on some devices but MLCEngine
  // can stall while compiling its ARM backend. Avoid that unreliable path.
  const isAndroid = /Android/i.test(navigator.userAgent || '')
  if (isAndroid) {
    onProgress?.('Mobile compatibility mode', 'Building a source-grounded script without the unstable WebGPU model…', 100)
    return makeMobileSafeStory(topic, language, sources, format)
  }
  const engine = await getLocalWriter(onProgress)
  const languageInstruction = language === 'hi' ? 'Write natural spoken Hindi in Devanagari.' : language === 'hinglish' ? 'Write natural conversational Hinglish primarily in Devanagari, keeping familiar English terms in Latin script.' : 'Write natural spoken English.'
  // Keep the prompt comfortably below the 4,096-token context limit of the
  // smallest supported local models. Wikipedia extracts can be very long.
  const compactSources = sources.slice(0, 3).map(source => ({
    title: String(source.title || '').slice(0, 100),
    extract: clean(source.extract).slice(0, 650),
    url: String(source.url || '').slice(0, 180)
  }))
  const evidence = compactSources.map((source,i) => 'SOURCE ' + (i+1) + ': ' + source.title + '\\n' + source.extract + '\\nURL: ' + source.url).join('\\n\\n')
  const safeTopic = String(topic || '').slice(0, 180)
  const prompt = `Write an original factual 45-60 second YouTube Short about: ${safeTopic}.
LANGUAGE: ${languageInstruction}
Use only facts in the sources. Do not invent dates, numbers, quotes or causes. Be cautious where evidence is limited.
Return ONLY valid JSON:
{"title":"short title","scenes":[{"title":"short heading","narration":"1-2 spoken sentences","caption":"max 7 words","visual_query":"specific visible subject/place/object in English"}]}
Create 7-8 distinct scenes with a powerful first-second hook, clear setup, escalating facts, a reveal and satisfying payoff. Total narration: 110-140 words. Do not pad or repeat facts. Keep each scene visually distinct. Selected story style: ${format}.
SOURCES:
${evidence}`
  const response = await engine.chat.completions.create({
    messages:[
      {role:'system',content:'You write accurate, engaging, source-grounded short documentary scripts. Output strict JSON only.'},
      {role:'user',content:prompt}
    ],
    temperature:0.55,
    max_tokens:1000,
    response_format:{type:'json_object'}
  })
  const story = parseJson(response.choices?.[0]?.message?.content)
  if (!Array.isArray(story.scenes) || story.scenes.length < 3) throw new Error('The local writer did not return enough scenes.')
  story.scenes = story.scenes.slice(0,8).map((scene,index)=>({
    title:String(scene.title || 'Scene ' + (index+1)).slice(0,80),
    narration:String(scene.narration || scene.text || '').trim(),
    caption:String(scene.caption || scene.title || '').slice(0,90),
    visual_query:String(scene.visual_query || topic).slice(0,180)
  })).filter(scene=>scene.narration)
  if (story.scenes.length < 6) throw new Error('The generated script did not contain enough story beats. Please retry.')
  const totalWords = story.scenes.reduce((sum,scene)=>sum+words(scene.narration),0)
  if (totalWords < 100) throw new Error('The generated narration is too short for a complete Short. Please retry.')
  return story
}

function allowedMediaLicense(value) {
  const license = clean(value).trim();
  if (!license || /-NC\b|-ND\b|non.?commercial|no.?derivatives|all rights reserved|fair use|non-free/i.test(license)) return false;
  return /^(?:CC0\b|PDM\b|Public domain\b|Public Domain Mark\b|CC BY(?:-SA)?(?:\s|$))/i.test(license);
}

async function searchSceneVisual(scene, topic, language, usedVisuals = new Set()) {
  // Commons is queried with English article titles even when narration is Hindi.
  // Its search index is substantially stronger for English file descriptions.
  const queries = [
    String(scene.visual_query || '').slice(0,180),
    [topic, scene.sourceTitle || ''].filter(Boolean).join(' ').slice(0,180),
  ].filter((query,index,array) => query && array.indexOf(query) === index)
  let lastError = null

  for (const queryText of queries) {
    try {
      const params = new URLSearchParams({
        action:'query', generator:'search', gsrsearch:queryText, gsrnamespace:'6', gsrlimit:'24',
        prop:'imageinfo', iiprop:'url|extmetadata', iiurlwidth:'1280', format:'json', origin:'*'
      })
      const response = await fetchWithTimeout('https://commons.wikimedia.org/w/api.php?' + params, 6000)
      if (!response.ok) { lastError = new Error('Wikimedia Commons HTTP ' + response.status); continue }
      const data = await response.json()
      const candidates = Object.values(data.query?.pages || {}).map(page => {
        const info = page.imageinfo?.[0], meta = info?.extmetadata || {}
        if (!info?.thumburl || !info?.descriptionurl) return null
        const license = clean(meta.LicenseShortName?.value || '')
        if (!allowedMediaLicense(license)) return null
        return {
          type:'image', title:page.title?.replace(/^File:/,'') || 'Wikimedia image',
          thumb:info.thumburl, original:info.url, page:info.descriptionurl,
          license, artist:clean(meta.Artist?.value || meta.Credit?.value || 'Creator not listed')
        }
      }).filter(Boolean)
      const unique = candidates.find(item => !usedVisuals.has(item.original || item.thumb))
      if (unique) {
        usedVisuals.add(unique.original || unique.thumb)
        return unique
      }
    } catch (error) { lastError = error }
  }

  // Independent, no-key fallback. Only commercial-compatible open licences are accepted.
  for (const queryText of queries.slice(0,1)) {
    try {
      const params = new URLSearchParams({
        q:queryText, page_size:'12', license:'cc0,pdm,by,by-sa'
      })
      const response = await fetchWithTimeout('https://api.openverse.org/v1/images/?' + params, 4000)
      if (!response.ok) { lastError = new Error('Openverse HTTP ' + response.status); continue }
      const data = await response.json()
      const candidates = (data.results || []).map(item => {
        const license = String(item.license || '').toLowerCase()
        if (!item.thumbnail || !item.url || !item.foreign_landing_url) return null
        if (!['cc0','pdm','by','by-sa'].includes(license)) return null
        return {
          type:'image', title:String(item.title || 'Openverse image'),
          thumb:item.thumbnail, original:item.url, page:item.foreign_landing_url,
          license:(item.license || '').toUpperCase() + (item.license_version ? ' ' + item.license_version : ''),
          artist:String(item.creator || 'Creator not listed')
        }
      }).filter(Boolean)
      const unique = candidates.find(item => !usedVisuals.has(item.original || item.thumb))
      if (unique) {
        usedVisuals.add(unique.original || unique.thumb)
        return unique
      }
    } catch (error) { lastError = error }
  }
  if (lastError) console.warn('No visual match for', scene.title, lastError)
  return null
}

async function searchSceneVideo(scene, topic, usedVisuals = new Set()) {
  const queryText = String(scene.visual_query || topic || '').slice(0,150)
  for (const mime of ['video/webm','video/mp4']) {
    const params = new URLSearchParams({
      action:'query', generator:'search', gsrsearch:queryText + ' filemime:' + mime,
      gsrnamespace:'6', gsrlimit:'10', prop:'imageinfo',
      iiprop:'url|extmetadata|mime|size', iiurlwidth:'640', format:'json', origin:'*'
    })
    const response = await fetchWithTimeout('https://commons.wikimedia.org/w/api.php?' + params, 10000)
    if (!response.ok) continue
    const data = await response.json()
    const candidates = Object.values(data.query?.pages || {}).map(page => {
      const info = page.imageinfo?.[0], meta = info?.extmetadata || {}
      if (!info?.url || !info?.thumburl || !info?.descriptionurl) return null
      const actualMime = info.mime || mime
      if (!actualMime.startsWith('video/')) return null
      if (info.size && info.size > 100 * 1024 * 1024) return null
      const license = clean(meta.LicenseShortName?.value || 'Licence not stated')
      if (/fair use|non-free/i.test(license)) return null
      return {
        type:'video', title:page.title?.replace(/^File:/,'') || 'Wikimedia video',
        thumb:info.thumburl, original:info.url, page:info.descriptionurl,
        mime:actualMime, size:info.size || null, license,
        artist:clean(meta.Artist?.value || meta.Credit?.value || 'Creator not listed')
      }
    }).filter(Boolean)
    const unique = candidates.find(item => !usedVisuals.has(item.original))
    if (unique) { usedVisuals.add(unique.original); return unique }
  }
  return null
}

async function searchSceneMedia(scene, topic, language, usedVisuals, allowVideo) {
  if (allowVideo) {
    const video = await searchSceneVideo(scene, topic, usedVisuals).catch(()=>null)
    if (video) return video
  }
  const image = await searchSceneVisual(scene, topic, language, usedVisuals)
  return image || null
}

function makeWav(buffer) {
  const channels = buffer.numberOfChannels
  const sampleRate = buffer.sampleRate
  const frames = buffer.length
  const bytes = new ArrayBuffer(44 + frames * channels * 2)
  const view = new DataView(bytes)
  const write = (offset, value) => { for (let i=0;i<value.length;i++) view.setUint8(offset+i,value.charCodeAt(i)) }
  write(0,'RIFF'); view.setUint32(4,36+frames*channels*2,true); write(8,'WAVE')
  write(12,'fmt '); view.setUint32(16,16,true); view.setUint16(20,1,true)
  view.setUint16(22,channels,true); view.setUint32(24,sampleRate,true)
  view.setUint32(28,sampleRate*channels*2,true); view.setUint16(32,channels*2,true); view.setUint16(34,16,true)
  write(36,'data'); view.setUint32(40,frames*channels*2,true)
  let offset=44
  for(let i=0;i<frames;i++) for(let c=0;c<channels;c++){
    const sample=Math.max(-1,Math.min(1,buffer.getChannelData(c)[i]))
    view.setInt16(offset,sample<0?sample*32768:sample*32767,true); offset+=2
  }
  return new Blob([bytes],{type:'audio/wav'})
}

async function makeOriginalMusic(duration) {
  const sampleRate = 24000
  const length = Math.max(1,Math.ceil(sampleRate*duration))
  const buffer = new OfflineAudioContext(1,length,sampleRate).createBuffer(1,length,sampleRate)
  const data = buffer.getChannelData(0)
  const chords = [[110,164.81,220],[98,146.83,196],[130.81,196,261.63],[87.31,130.81,174.61]]
  for(let i=0;i<length;i++){
    const time=i/sampleRate, chord=chords[Math.floor(time/6)%chords.length]
    const fade=Math.min(1,time/1.8,(duration-time)/2)
    const swell=.65+.35*Math.sin(time*.19)
    let sample=0
    chord.forEach((frequency,index)=>{sample+=Math.sin(2*Math.PI*frequency*time + index*.18)/(index+1)})
    data[i]=sample*.075*Math.max(0,fade)*swell
  }
  return makeWav(buffer)
}

async function makeVoice(text, language, onProgress) {
  let stageLabel = 'Loading neural voice engine…'
  let stagePercent = 0
  let lastStageEventAt = Date.now()
  let stageTimer = null
  const reportStage = (detail, percent) => {
    stageLabel = detail || stageLabel
    stagePercent = Number.isFinite(Number(percent)) ? Number(percent) : stagePercent
    lastStageEventAt = Date.now()
    onProgress(stageLabel, stagePercent)
  }
  // Kokoro's download callback is silent during some initialization and inference
  // work. Keep the user informed without inventing percentage progress.
  stageTimer = setInterval(() => {
    if (productionAbortController?.signal.aborted) {
      clearInterval(stageTimer)
      stageTimer = null
      return
    }
    const idleSeconds = Math.floor((Date.now() - lastStageEventAt) / 1000)
    if (idleSeconds >= 20) {
      const reason = idleSeconds >= 60
        ? 'This may be model initialization, network transfer, or on-device inference. Keep Chrome open; use Stop if the phone becomes hot.'
        : 'The model has not reported another progress event yet. Keep Chrome open.'
      onProgress(stageLabel + ' · waiting ' + idleSeconds + 's. ' + reason, stagePercent)
    }
  }, 10000)

  try {
    if (!ttsEngine) {
      reportStage('Loading neural voice engine…', 0)
      const { KokoroTTS } = await import('kokoro-js')
      // Prefer WASM on Android: it avoids fragile mobile WebGPU driver paths.
      const device = navigator.gpu && !/Android/i.test(navigator.userAgent || '') ? 'webgpu' : 'wasm'
      ttsEngine = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: device === 'webgpu' ? 'fp32' : 'q8',
        device,
        progress_callback: report => {
          throwIfProductionStopped()
          reportStage(report.file || 'Downloading neural voice model…', (report.progress || 0)*100)
        }
      })
    }
    reportStage('Neural voice model ready. Preparing voice…', 8)
    const listed = ttsEngine.list_voices?.() || ttsEngine.voices || []
    const names = Array.isArray(listed) ? listed.map(item => typeof item === 'string' ? item : item?.id || item?.name).filter(Boolean) : Object.keys(listed)
    const isHindi = language === 'hi' || language === 'hinglish'
    let voice
    if (isHindi) {
      // kokoro-js 1.2.x ships an English-only validation whitelist even though
      // the ONNX model repository contains the official Hindi voice embeddings.
      // Permit the official Hindi voice IDs and let Transformers.js fetch hf_alpha.bin.
      if (typeof ttsEngine._validate_voice === 'function') {
        const originalValidate = ttsEngine._validate_voice.bind(ttsEngine)
        ttsEngine._validate_voice = voiceId => {
          if (['hf_alpha','hf_beta','hm_omega','hm_psi'].includes(voiceId)) return 'h'
          return originalValidate(voiceId)
        }
      }
      voice = 'hf_alpha'
    } else {
      voice = names.includes('af_heart') ? 'af_heart' : names.find(name => name.startsWith('af_')) || 'af_heart'
    }
    reportStage('Generating natural neural narration…', 8)
    const generated = await ttsEngine.generate(text, { voice, speed:0.96 })
    throwIfProductionStopped()
    if (!generated?.toBlob) throw new Error('The neural voice model did not return an audio file.')
    reportStage('Neural narration generated. Checking the audio file…', 8)
    return { blob:generated.toBlob(), duration:Number(generated.duration) || Math.max(12,words(text)*0.43) }
  } finally {
    if (stageTimer !== null) clearInterval(stageTimer)
  }
}

async function waitForEditor() {
  for (let i=0;i<80;i++) {
    if ($('#mobile-editor') && $('#me-local-render')) return
    await sleep(150)
  }
  throw new Error('The automatic video renderer did not load. Refresh and try again.')
}

function showFinished(blob) {
  writeProject({ stage:'complete', outputBlob:blob });
  $('#auto-discard').hidden = false;
  const result = $('#auto-result')
  const shell = document.querySelector('.shell')
  const firstStep = $('#step-1')
  if (result && shell && firstStep && result.parentElement !== shell) shell.insertBefore(result, firstStep)
  if (activeObjectUrl) URL.revokeObjectURL(activeObjectUrl)
  activeObjectUrl = URL.createObjectURL(blob)
  $('#auto-video').src = activeObjectUrl
  $('#auto-download').href = activeObjectUrl
  $('#auto-download').download = 'creator-studio-' + new Date().toISOString().slice(0,10) + '.mp4'
  $('#auto-result').hidden = false
  $('#auto-phase').textContent = 'Finished'
  $('#auto-percent').textContent = '100%'
  $('#auto-bar').style.width = '100%'
  $('#auto-detail').textContent = 'Your video is ready to preview and download.'
  $('#auto-message').textContent = 'Finished! Your MP4 includes the generated narration, original background music, selected visuals and scene captions.'
  $('#auto-make').disabled = false
  $('#mobile-editor')?.classList.add('hidden')
  $('#auto-result').scrollIntoView({behavior:'smooth',block:'center'})
}

window.addEventListener('creator:auto-result', event => {
  const blob = event.detail?.blob
  if (blob) { writeProject({ stage:'complete', outputBlob:blob }); showFinished(blob); }
})
window.addEventListener('creator:auto-error', event => fail(event.detail?.message || 'Automatic rendering failed.'))

async function makeAutomatically() {
  if (productionAbortController) return;

  // Validate user input before acquiring the production lock or showing Stop.
  // Early returns after creating the AbortController bypass finally and leave
  // the studio permanently locked until the page is refreshed.
  const button = $('#auto-make')
  const topicField = $('#topic')
  const inputMode = 'topic'
  const providedScript = ''
  const scriptMode = false
  const topic = topicField?.value.trim()
  const language = $('#language')?.value || 'hi'
  if (!topic) {
    fail('Choose a suggested topic or enter your own topic first.')
    return
  }

  productionAbortController = new AbortController();
  const runSignal = productionAbortController.signal;
  $('#auto-stop').hidden = false;
  $('#auto-stop').disabled = false;
  $('#auto-stop').textContent = '■ Stop safely';
  await requestWakeLock();
  button.disabled = true
  $('#auto-result').hidden = true
  // Unlock Web Audio directly inside the user's tap; Android may block a new
  // AudioContext created minutes later after research and model downloads.
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext
    if (AudioContextClass) {
      if (activeRenderAudioContext && activeRenderAudioContext.state !== 'closed') await activeRenderAudioContext.close().catch(()=>{})
      activeRenderAudioContext = new AudioContextClass()
      await activeRenderAudioContext.resume()
    }
  } catch (audioUnlockError) { console.warn('Audio unlock will be retried during export:', audioUnlockError) }
  const format = $('#auto-format')?.value || 'auto'
  const cached = savedProject && savedProject.productionVersion === PRODUCTION_VERSION && savedProject.topic === topic && savedProject.language === language && savedProject.format === format && savedProject.inputMode === inputMode && (savedProject.script || '') === providedScript ? savedProject : null
  try {
    await writeProject({
      topic, language, format, inputMode, script:providedScript, stage:'researching', outputBlob:null,
      ...(!cached ? { sources:null, story:null, visuals:[], audioBlob:null, voiceDuration:null, musicBlob:null, durations:null } : {})
    })
    let sources = cached?.sources || []
    let story = cached?.story || null
    if (scriptMode) {
      progress('Reading your script', 'Breaking your narration into scenes and visual search prompts…', 8)
      story = story || makeScriptStory(providedScript, topic)
      await writeProject({ sources:[], story, stage:'story-written' })
    } else {
      progress('Researching', 'Finding public source material and checking the topic…', 4)
      sources = sources.length ? sources : await researchTopic(topic, language)
      await writeProject({ sources, stage:'researched' })
      progress('Writing the story', 'Building a hook-first, research-grounded Shorts script…', 12)
      story = story || await writeStory(topic, language, sources, (detail, percent) => {
        progress('Preparing story', detail, 12 + Math.min(100,percent)*0.32)
      }, format)
      await writeProject({ story, stage:'story-written' })
    }
    const scenes = story.scenes
    progress('Finding real visuals', 'Searching for real video clips first, then distinct photographs…', 48)
    const visuals = Array.isArray(cached?.visuals) ? [...cached.visuals] : []
    while (visuals.length < scenes.length) visuals.push(null)
    const usedVisuals = new Set(visuals.filter(Boolean).map(item => item.original || item.thumb))
    const visualErrors = []
    let videoCount = visuals.filter(item => item?.type === 'video').length
    for (let i=0;i<scenes.length;i++) {
      throwIfProductionStopped()
      if (visuals[i]?.thumb) continue
      const allowVideo = videoCount < 3 && [1,2,4,5].includes(i)
      const visual = await searchSceneMedia(scenes[i], sources.find(source => source.englishTitle)?.englishTitle || topic, language, usedVisuals, allowVideo).catch(error=>{ console.warn('Scene media search failed:', error); visualErrors.push(error.message || String(error)); return null })
      visuals[i] = visual
      if (visual?.type === 'video') videoCount++
      const matched = visuals.filter(Boolean).length
      const moving = visuals.filter(item => item?.type === 'video').length
      progress('Finding real visuals', 'Matched ' + matched + ' of ' + scenes.length + ' scenes · ' + moving + ' video clips…', 48 + ((i+1)/scenes.length)*14)
      await writeProject({ visuals: [...visuals], stage:'visuals-found' })
      await sleep(250)
    }
    const distinctVisualCount = new Set(visuals.filter(Boolean).map(item => item.original || item.thumb)).size
    const requiredVisuals = scriptMode ? Math.min(3, scenes.length) : 5;
    if (distinctVisualCount < requiredVisuals) throw new Error('Only ' + distinctVisualCount + ' distinct visuals were found. Wikimedia Commons and Openverse did not return enough usable matches for these scene searches.' + (visualErrors.length ? ' Last media error: ' + visualErrors[0] : ' Try a more specific topic with clear English subject names.'))
    progress('Creating voiceover', 'Loading the free Kokoro neural voice model…', 64)
    const narration = scenes.map(scene=>scene.narration).join('\n\n')
    throwIfProductionStopped()
    const voice = cached?.audioBlob ? { blob:cached.audioBlob, duration:cached.voiceDuration || Math.max(12,words(narration)*0.43) } : await makeVoice(narration, language, (detail,percent)=>progress('Preparing neural voice',detail,64+Math.min(100,percent)*0.12))
    throwIfProductionStopped()
    if (!(voice.blob instanceof Blob) || voice.blob.size < 1000) throw new Error('Narration generation returned an empty audio file. No silent video will be exported.')
    await writeProject({ audioBlob:voice.blob, voiceDuration:voice.duration, stage:'voice-ready' })
    const audioUrl = URL.createObjectURL(voice.blob)
    let audioDuration
    try {
      audioDuration = await new Promise((resolve, reject) => {
        const audio = new Audio()
        audio.preload = 'metadata'
        let settled = false
        const cleanup = () => {
          clearTimeout(timer)
          audio.removeEventListener('loadedmetadata', onLoaded)
          audio.removeEventListener('error', onError)
          runSignal.removeEventListener('abort', onAbort)
          audio.removeAttribute('src')
          audio.load()
        }
        const finish = (error, value) => {
          if (settled) return
          settled = true
          cleanup()
          error ? reject(error) : resolve(value)
        }
        const onLoaded = () => {
          if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
            finish(new Error('The generated narration has invalid audio duration. Please regenerate the voiceover.'))
            return
          }
          finish(null, audio.duration)
        }
        const onError = () => finish(new Error('The generated narration file could not be decoded by Chrome. The voiceover checkpoint has been cleared so it can be regenerated.'))
        const onAbort = () => finish(Object.assign(new Error('Stopped while checking the narration audio.'), { name:'AbortError' }))
        const timer = setTimeout(() => finish(new Error('Chrome could not verify the generated narration within 15 seconds. The voiceover checkpoint has been cleared; retry when the phone is ready.')), 15000)
        audio.addEventListener('loadedmetadata', onLoaded, { once:true })
        audio.addEventListener('error', onError, { once:true })
        runSignal.addEventListener('abort', onAbort, { once:true })
        audio.src = audioUrl
        audio.load()
      })
    } catch (audioError) {
      await writeProject({ audioBlob:null, voiceDuration:null, stage:'story-written' })
      throw audioError
    } finally {
      URL.revokeObjectURL(audioUrl)
    }
    const duration = Math.max(15, audioDuration)
    if (duration < (scriptMode ? 8 : 32)) throw new Error('The narration came out too short (' + Math.round(duration) + 's). ' + (scriptMode ? 'Add a little more narration to make a complete video.' : 'Choose a richer topic or a different story style; Creator Studio will not pad it with a frozen slideshow.'))
    const totalWords = scenes.reduce((sum,scene)=>sum+Math.max(1,words(scene.narration)),0)
    // Do not stretch a short narration with silent stills: scene lengths follow
    // the real voice track, with a small minimum for readable visual beats.
    const durations = scenes.map(scene=>duration*Math.max(1,words(scene.narration))/totalWords)
    progress('Composing soundtrack', 'Creating an original ambient music bed locally…', 80)
    let music = cached?.musicBlob || null
    if (!cached?.musicBlob) { try { music = await makeOriginalMusic(duration) } catch (musicError) { console.warn('Original music bed unavailable:', musicError) } }
    const projectDurations = durations
    await writeProject({ musicBlob:music, durations:projectDurations, stage:'ready-to-render' })
    await waitForEditor()
    const host = $('#mobile-editor')
    host.classList.remove('hidden')
    document.querySelectorAll('.workflow-panel').forEach(el=>el.classList.toggle('hidden',el!==host))
    document.querySelectorAll('[data-step-nav]').forEach(el=>{
      const active=el.dataset.stepNav==='5'
      el.classList.toggle('is-active',active)
      el.classList.toggle('is-done',!active)
    })
    progress('Rendering your MP4', 'The video is now being assembled on your phone. Keep this tab open…', 84)
    await new Promise((resolve, reject) => {
      window.dispatchEvent(new CustomEvent('creator:auto-render', {
        detail:{
          scenes:scenes.map(scene=>({...scene,text:scene.narration})),
          visuals,
          audioBlob:voice.blob,
          musicBlob:music,
          durations:projectDurations,
          audioContext:activeRenderAudioContext,
          signal:runSignal,
          resolve,
          reject
        }
      }))
    })
  } catch (error) {
    if (activeRenderAudioContext && activeRenderAudioContext.state !== 'closed') await activeRenderAudioContext.close().catch(()=>{})
    activeRenderAudioContext = null
    await writeProject({ stage:runSignal.aborted ? 'stopped' : 'interrupted', lastError:error.message || 'Something went wrong during production.' })
    if (error.name === 'AbortError' || runSignal.aborted) {
      $('#auto-message').textContent = 'Stopped safely. Saved checkpoints are available; tap Make my video to retry.';
      $('#auto-phase').textContent = 'Stopped';
    } else fail(error.message || 'Something went wrong during production.')
  } finally {
    productionAbortController = null;
    $('#auto-stop').hidden = true;
    $('#auto-stop').disabled = false;
    await releaseWakeLock();
  }
}

$('#auto-open-editor')?.addEventListener('click', () => {
  const editor = $('#mobile-editor')
  if (!editor) { $('#auto-message').textContent = 'The editor is still loading. Refresh this page and try again.'; return }
  editor.hidden = false
  editor.classList.remove('hidden')
  document.querySelectorAll('.workflow-panel').forEach(item => item.classList.toggle('hidden', item !== editor))
  document.querySelectorAll('[data-step-nav]').forEach(item => {
    const active = item.dataset.stepNav === '5'
    item.classList.toggle('is-active', active)
    item.classList.toggle('is-done', !active)
  })
  editor.scrollIntoView({behavior:'smooth',block:'start'})
})
$('#auto-make')?.addEventListener('click', makeAutomatically)
$('#auto-stop')?.addEventListener('click', stopProduction)


// Restore the last project automatically after a refresh.
(async () => {
  try {
    savedProject = await readProject();
    if (!savedProject) return;
    const topicField = $('#topic');
    if (topicField && savedProject.topic) topicField.value = savedProject.topic;
    if ($('#language') && savedProject.language) $('#language').value = savedProject.language;
    if ($('#auto-format') && savedProject.format) $('#auto-format').value = savedProject.format;
    $('#auto-discard').hidden = false;
    if (savedProject.outputBlob) {
      showFinished(savedProject.outputBlob);
      $('#auto-message').textContent = 'Your previous finished video has been recovered from this browser.';
    } else {
      $('#auto-make').textContent = '↻ Resume saved project';
      const stageNames = { researching:'research', researched:'research complete', 'story-written':'script saved', 'visuals-found':'visuals saved', 'voice-ready':'voiceover saved', 'ready-to-render':'ready to render', interrupted:'saved progress' };
      $('#auto-message').textContent = 'Saved project recovered (' + (stageNames[savedProject.stage] || 'progress saved') + '). Tap Resume to continue without repeating completed stages.';
    }
  } catch (error) {
    console.warn('Could not restore Creator Studio project:', error);
  }
})();
$('#auto-discard')?.addEventListener('click', async () => {
  if (!window.confirm('Delete the saved project from this browser and start fresh?')) return;
  await clearProject().catch(error => console.warn(error));
  $('#auto-result').hidden = true;
  $('#auto-progress').hidden = true;
  $('#auto-discard').hidden = true;
  $('#auto-make').textContent = 'Make my video →';
  $('#auto-message').textContent = 'Saved project cleared. Choose a topic to start again.';
});
