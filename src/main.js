import './style.css'

document.querySelector('#app').innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="Creator Studio home"><span class="brand-mark">✦</span><span>Creator Studio</span></a>
      <span class="status"><i></i> Open-source project</span>
    </header>

    <section class="hero">
      <p class="eyebrow">YOUR PERSONAL VIDEO WORKSHOP</p>
      <h1>From an idea<br><span>to a finished video.</span></h1>
      <p class="intro">Research, plan, narrate, design and assemble videos in one simple place. Built to work in your phone's browser.</p>
    </section>

    <section class="workspace" aria-labelledby="start-title">
      <div class="section-head">
        <div><p class="eyebrow">START A PROJECT</p><h2 id="start-title">What should we create?</h2></div>
        <span class="step">01 / 04</span>
      </div>
      <label for="topic">Your video topic or idea</label>
      <textarea id="topic" rows="4" placeholder="Example: Why are electric vehicles becoming popular in India?\n\nYou can write in simple English or Hindi."></textarea>
      <div class="controls">
        <div class="field">
          <label for="format">Video format</label>
          <select id="format"><option value="short">YouTube Short / Instagram Reel (9:16)</option><option value="youtube">YouTube video (16:9)</option><option value="square">Square video (1:1)</option></select>
        </div>
        <div class="field">
          <label for="language">Language</label>
          <select id="language"><option value="hi">Hindi</option><option value="en">English</option><option value="hinglish">Hinglish</option></select>
        </div>
      </div>
      <button id="start" type="button">Create my video plan <span>→</span></button>
      <p id="notice" class="notice" role="status">The production workflow is being built in stages. Your topic stays in this browser until you choose to export or share it.</p>
    </section>

    <section class="pipeline">
      <p class="eyebrow">THE WORKFLOW</p>
      <div class="pipeline-grid">
        <article><b>01</b><h3>Research</h3><p>Find useful facts and show where they came from.</p></article>
        <article><b>02</b><h3>Story & script</h3><p>Build a strong opening, clear scenes and narration.</p></article>
        <article><b>03</b><h3>Visual production</h3><p>Create graphics, captions, voice and scene layouts.</p></article>
        <article><b>04</b><h3>Export video</h3><p>Preview the result and save an MP4 to your phone.</p></article>
      </div>
    </section>
    <footer>Free to use · Open source · No Vercel account required</footer>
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
    notice.textContent = 'Please enter a topic first. For example: “The history of Gwalior Fort”.'
    topic.focus()
    return
  }
  notice.textContent = 'Your idea is saved in this browser. Research, script generation and video export are the next production modules; this starter screen does not pretend they are ready yet.'
})
