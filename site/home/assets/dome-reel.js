// Dome page reel (Figma 146:1790): one main player, thumbnails beside it.
// Picking a thumbnail swaps the video, its caption and the text above.
document.querySelectorAll('.dome-reel').forEach(reel => {
  const screen = reel.querySelector('.dome-reel-screen')
  const clip = screen.querySelector('video'), poster = screen.querySelector('img'), play = screen.querySelector('[data-play]')
  const name = reel.querySelector('[data-reel-name]'), meta = reel.querySelector('[data-reel-meta]')
  const thumbs = [...reel.querySelectorAll('.dome-reel-thumb')], copies = [...reel.querySelectorAll('[data-reel-copy]')]
  thumbs.forEach(thumb => thumb.addEventListener('click', () => {
    if (thumb.getAttribute('aria-pressed') === 'true') return
    const wasPlaying = !clip.paused
    clip.pause(); clip.removeAttribute('src'); clip.load(); clip.hidden = true
    clip.dataset.src = thumb.dataset.video
    clip.setAttribute('aria-label', thumb.dataset.alt)
    poster.src = thumb.dataset.poster; poster.alt = thumb.dataset.alt; poster.hidden = false
    screen.dataset.fit = thumb.dataset.fit || 'cover'
    name.textContent = thumb.dataset.name; meta.textContent = thumb.dataset.meta
    thumbs.forEach(t => t.setAttribute('aria-pressed', String(t === thumb)))
    copies.forEach(c => { c.hidden = c.dataset.reelCopy !== thumb.dataset.reel })
    if (wasPlaying) play.click()
  }))
})
