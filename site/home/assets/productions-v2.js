/* Productions: bands open (and play their clip) as you scroll to them; full-screen button; reel link opens the reel. */
;(function () {
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  function play(v) {
    if (!v) return
    if (!v.src && v.dataset.src) {
      v.src = v.dataset.src
      v.addEventListener('playing', function () { v.classList.add('is-ready') }, { once: true })
    }
    if (reduce) return
    var p = v.play(); if (p && p.catch) p.catch(function () {})
  }
  function stop(v) { if (v && v.src) v.pause() }

  // "View full" opens the whole film in a popup over the page
  var filmDlg = document.getElementById('production-film')
  function openFilm(b) {
    if (!filmDlg) return
    var screen = filmDlg.querySelector('[data-film-screen]'), title = b.dataset.fullTitle || ''
    screen.innerHTML = ''
    filmDlg.querySelector('[data-film-title]').textContent = title
    document.querySelectorAll('video').forEach(function (v) { v.pause() })
    if (b.dataset.fullYoutube) {
      var f = document.createElement('iframe')
      f.title = title; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true
      f.referrerPolicy = 'strict-origin-when-cross-origin'
      f.src = 'https://www.youtube-nocookie.com/embed/' + b.dataset.fullYoutube + '?autoplay=1&playsinline=1&rel=0'
      screen.appendChild(f)
    } else if (b.dataset.fullSrc) {
      var v = document.createElement('video')
      v.controls = true; v.playsInline = true; v.src = b.dataset.fullSrc; v.setAttribute('aria-label', title)
      screen.appendChild(v)
      var p = v.play(); if (p && p.catch) p.catch(function () {})
    }
    if (filmDlg.showModal) filmDlg.showModal(); else filmDlg.setAttribute('open', '')
  }
  window.prodOpenFilm = openFilm
  if (filmDlg) {
    filmDlg.querySelector('[data-close-film]').addEventListener('click', function () { filmDlg.close() })
    filmDlg.addEventListener('click', function (e) { if (e.target === filmDlg) filmDlg.close() })
    filmDlg.addEventListener('close', function () {
      filmDlg.querySelector('[data-film-screen]').innerHTML = ''
      document.querySelectorAll('.pband.is-open video.pband-media').forEach(function (v) { if (v.src) { var p = v.play(); if (p && p.catch) p.catch(function () {}) } })
    })
  }

  var bands = [].slice.call(document.querySelectorAll('[data-pband], .pband-page'))
  // a band opens once its middle reaches the middle of the screen, and stays open
  var opener = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) e.target.classList.add('is-open') })
  }, { rootMargin: '-38% 0px -38% 0px' })
  // clips only run while their band is on screen
  var player = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target.querySelector('video.pband-media')
      if (e.isIntersecting && (e.target.classList.contains('is-open') || e.target.classList.contains('pband-page'))) play(v); else stop(v)
    })
  }, { threshold: 0.25 })
  bands.forEach(function (b) {
    if (b.classList.contains('pband-page')) b.classList.add('is-open')
    else opener.observe(b)
    player.observe(b)
    new MutationObserver(function () { if (b.classList.contains('is-open')) play(b.querySelector('video.pband-media')) }).observe(b, { attributes: true, attributeFilter: ['class'] })
    var full = b.querySelector('[data-pband-full]')
    if (full) {
      full.addEventListener('focus', function () { b.classList.add('is-open') })
      full.addEventListener('click', function () { openFilm(b) })
    }
  })
  // "section links" jump straight to an opened band
  document.querySelectorAll('.prod-links a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function () { var t = document.querySelector(a.getAttribute('href')); if (t && t.matches('[data-pband]')) t.classList.add('is-open') })
  })
  // hero "Watch full show reel" opens the reel in a full player
  var reelBtn = document.querySelector('[data-open-reel]'), dlg = document.getElementById('production-overview')
  if (reelBtn && dlg) {
    var rv = dlg.querySelector('video')
    reelBtn.addEventListener('click', function () {
      if (!rv.src && rv.dataset.src) rv.src = rv.dataset.src
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '')
      var p = rv.play(); if (p && p.catch) p.catch(function () {})
    })
    dlg.querySelector('[data-close-reel]').addEventListener('click', function () { dlg.close() })
    dlg.addEventListener('close', function () { rv.pause() })
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close() })
  }

  // made for a brief: equal cards in a full-width row; every few seconds the row steps one card along, forever
  var stage = document.querySelector('[data-brief]')
  if (stage) {
    var track = stage.querySelector('.brief-track'), link = document.querySelector('[data-brief-link]')
    var arrow = '<svg class="brief-arrow" viewBox="0 0 28 28" fill="none" aria-hidden="true"><circle cx="14" cy="14" r="13.4" stroke="currentColor" stroke-width=".9"/><path d="M8 14h11.5M15 9.5l4.5 4.5-4.5 4.5" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    var orig = [].slice.call(track.children)
    orig.forEach(function (li) {
      li.querySelector('.brief-cap').insertAdjacentHTML('beforeend', arrow)
      var a = li.querySelector('a'); a.removeAttribute('tabindex'); a.removeAttribute('aria-hidden')
      a.setAttribute('aria-label', li.querySelector('strong').textContent)
    })
    var n = orig.length
    // three picks fill the row: no stepping, just three cards side by side
    if (n <= 3) { stage.classList.add('is-static'); if (link) link.href = '/our-work/'; return }
    // two copies after the originals so the row never runs out while stepping
    orig.forEach(function (li) { var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelector('a').tabIndex = -1; track.appendChild(c) })
    orig.forEach(function (li) { var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.querySelector('a').tabIndex = -1; track.appendChild(c) })
    var idx = 0, timer = 0, hover = false, inView = false, busy = false
    function w() { return track.children[0].getBoundingClientRect().width }
    function place(anim) {
      track.classList.toggle('is-moving', !!anim)
      track.style.transform = 'translate3d(' + (-idx * w()).toFixed(1) + 'px,0,0)'
      if (link) link.href = track.children[idx % n].dataset.href
    }
    function step(d) {
      if (busy) return
      if (reduce) { idx = (idx + d + n) % n; place(false); return }
      if (d < 0 && idx === 0) { idx = n; place(false); void track.offsetWidth }
      busy = true; idx += d; place(true)
    }
    track.addEventListener('transitionend', function (e) {
      if (e.target !== track) return
      busy = false
      if (idx >= n) { idx -= n; place(false) }
    })
    function tick() { clearTimeout(timer); timer = setTimeout(function () { if (inView && !hover && !document.hidden) step(1); tick() }, 3800) }
    new IntersectionObserver(function (es) { inView = es[0].isIntersecting }).observe(stage)
    stage.addEventListener('mouseenter', function () { hover = true })
    stage.addEventListener('mouseleave', function () { hover = false; tick() })
    addEventListener('resize', function () { place(false) })
    // swipe or drag to step by hand
    var sx = null, moved = false
    stage.addEventListener('pointerdown', function (e) { if (e.button === 0) { sx = e.clientX; moved = false } })
    addEventListener('pointerup', function (e) {
      if (sx === null) return
      var dx = e.clientX - sx; sx = null
      if (Math.abs(dx) > 40) { moved = true; step(dx < 0 ? 1 : -1); tick() }
    })
    stage.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false } }, true)
    place(false); tick()
  }
})()
