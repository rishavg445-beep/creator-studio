import './style.css'

document.querySelector('#app').innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Creator Studio home"><span class="brand-mark">✦</span><span>Creator Studio</span></a>
      <span class="status"><i></i> Free · Open source</span>
    </header>

    <section class="hero">
      <p class="eyebrow">AI VIDEO STUDIO</p>
      <h1>Your idea.<br><span>Your next video.</span></h1>
      <p class="intro">Research to video, in one place.</p>
    </section>

    <section class="workspace" aria-labelledby="start-title">
      <div class="section-head">
        <div><p class="eyebrow">NEW PROJECT</p><h2 id="start-title">Start creating</h2></div>
        <span class="step">01 / 04</span>
      </div>
      <label for="topic">What's your video about?</label>
      <textarea id="topic" rows="3" placeholder="Enter a topic or paste an idea…"></textarea>
      <div class="controls">
        <div class="field">
          <label for="format">Format</label>
          <select id="format"><option value="short">Short / Reel · 9:16</option><option value="youtube">YouTube · 16:9</option><option value="square">Square · 1:1</option></select>
        </div>
        <div class="field">
          <label for="language">Language</label>
          <select id="language"><option value="hi">Hindi</option><option value="en">English</option><option value="hinglish">Hinglish</option></select>
        </div>
      </div>
      <button id="start" type="button">Create video plan <span>→</span></button>
      <p id="notice" class="notice" role="status">Your idea is saved on this device.</p>
    </section>

    <section class="pipeline">
      <p class="eyebrow">FOUR SIMPLE STEPS</p>
      <div class="pipeline-grid">
        <article><b>01</b><h3>Research</h3><p>Find facts & sources.</p></article>
        <article><b>02</b><h3>Write</h3><p>Build your video story.</p></article>
        <article><b>03</b><h3>Create</h3><p>Voice, visuals & captions.</p></article>
        <article><b>04</b><h3>Export</h3><p>Save your finished video.</p></article>
      </div>
    </section>
    <footer>Free · Open source · No extra account</footer>
  </main>
`

const topic = document.querySelector('#topic')
const notice = document.querySelector('#notice')
try {
  topic.value = localStorage.getItem('creator-studio-topic') || ''
  topic.addEventListener('input', () => localStorage.setItem('creator-studio-topic', topic.value))
} catch {}
document.querySelector('#start').addEventListener('click', () => {
  if (!topic.value.trim()) {
    notice.textContent = 'Enter a topic to get started.'
    topic.focus()
    return
  }
  notice.textContent = 'Your idea is saved. The research and video-generation features are still being built.'
})
