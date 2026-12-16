/* Productions — TV test: scroll changes the channel; each change is a short burst of static and picture tear. */
;(function () {
  var zone = document.querySelector('[data-tv]')
  if (!zone) return
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  var screen = zone.querySelector('[data-tv-screen]')
  var chans = [].slice.call(zone.querySelectorAll('.tv-channel'))
  var dial = [].slice.call(zone.querySelectorAll('[data-tv-go]'))
  var osdCh = zone.querySelector('[data-tv-ch]'), osdName = zone.querySelector('[data-tv-name]'), osd = zone.querySelector('.tv-osd')
  var canvas = zone.querySelector('[data-tv-static]'), ctx = canvas.getContext('2d')
  var n = chans.length, cur = -1, swapT = 0, endT = 0, quietT = 0, glitching = false, visible = false

  // static: a small noise canvas, scaled up
  canvas.width = 192; canvas.height = 108
  var img = ctx.createImageData(canvas.width, canvas.height), px = img.data
  function noise() {
    for (var i = 0; i < px.length; i += 4) {
      var v = Math.random() * 255 | 0
      px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255
    }
    // a couple of rolling bright bands
    var y = Math.random() * canvas.height | 0
    for (var r = y; r < Math.min(canvas.height, y + 4); r++) for (var x = 0; x < canvas.width; x++) { var k = (r * canvas.width + x) * 4; px[k] = px[k + 1] = px[k + 2] = 230 }
    ctx.putImageData(img, 0, 0)
  }
  var last = 0
  function loop(t) {
    if (visible && (glitching || t - last > 90)) { noise(); last = t }
    requestAnimationFrame(loop)
  }
  if (!reduce) requestAnimationFrame(loop); else noise()

  function play(v) {
    if (!v || reduce || navigator.connection?.saveData || document.hidden) return
    if (!v.src && v.dataset.src) {
      var mobile = matchMedia('(max-width: 700px)').matches
      v.src = mobile && v.dataset.mobileSrc ? v.dataset.mobileSrc : v.dataset.src
      v.addEventListener('playing', function () { v.classList.add('is-ready') }, { once: true })
    }
    var p = v.play(); if (p && p.catch) p.catch(function () {})
  }
  function show(i) {
    chans.forEach(function (c, k) {
      var on = k === i, v = c.querySelector('video.tv-media')
      c.classList.toggle('is-on', on)
      if (on) c.removeAttribute('aria-hidden'); else c.setAttribute('aria-hidden', 'true')
      c.querySelectorAll('a, button').forEach(function (el) { if (on) el.removeAttribute('tabindex'); else el.setAttribute('tabindex', '-1') })
      if (on && visible) play(v); else if (v && v.src) v.pause()
    })
    dial.forEach(function (b, k) { b.setAttribute('aria-selected', k === i ? 'true' : 'false') })
    osdCh.textContent = 'CH ' + String(i + 1).padStart(2, '0')
    osdName.textContent = chans[i].getAttribute('aria-label') || ''
    osd.classList.remove('is-quiet'); clearTimeout(quietT)
    quietT = setTimeout(function () { osd.classList.add('is-quiet') }, 1800)
  }
  function tune(i) {
    if (i === cur) return
    var first = cur < 0
    cur = i
    if (first || reduce) { show(i); return }
    // flick: static and tear first, the new picture lands half way through
    clearTimeout(swapT); clearTimeout(endT)
    screen.classList.remove('is-glitch'); void screen.offsetWidth
    screen.classList.add('is-glitch'); glitching = true
    swapT = setTimeout(function () { show(cur) }, 170)
    endT = setTimeout(function () { screen.classList.remove('is-glitch'); glitching = false }, 430)
  }

  function index() {
    var r = zone.getBoundingClientRect(), span = zone.offsetHeight - innerHeight
    var p = Math.min(.9999, Math.max(0, -r.top / Math.max(1, span)))
    return Math.floor(p * n)
  }
  var ticking = false
  function onScroll() {
    if (ticking) return
    ticking = true
    requestAnimationFrame(function () { ticking = false; tune(index()) })
  }
  addEventListener('scroll', onScroll, { passive: true })
  addEventListener('resize', onScroll)

  // only run video and static while the set is on screen
  new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting
    var v = cur >= 0 && chans[cur].querySelector('video.tv-media')
    if (visible) play(v); else if (v && v.src) v.pause()
  }, { threshold: 0.15 }).observe(screen)

  document.addEventListener('visibilitychange', function () {
    var v = cur >= 0 && chans[cur].querySelector('video.tv-media')
    if (document.hidden && v) v.pause()
    else if (visible && !filmDlg?.open) play(v)
  })

  // jump to a channel: scroll to its slice of the zone
  function goTo(i) {
    var span = zone.offsetHeight - innerHeight
    var top = zone.getBoundingClientRect().top + scrollY + span * (i + .5) / n
    scrollTo({ top: Math.round(top), behavior: 'instant' })
    tune(i)
  }
  dial.forEach(function (b) { b.addEventListener('click', function () { goTo(+b.dataset.tvGo) }) })
  document.querySelectorAll('[data-tv-link]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); goTo(+a.dataset.tvLink) })
  })
  // links anywhere on the page (the header's Alan Watts / Dimination / … too) that point at a production open its channel here
  var ids = chans.map(function (c) { return c.id })
  function channelFor(a) {
    var href = a.getAttribute('href') || '', h = href.split('#')[1]
    if (!h || ids.indexOf(h) < 0) return -1
    var path = href.split('#')[0]
    return (path === '' || /productions\/(channels\/)?(index\.html)?$/.test(path)) ? ids.indexOf(h) : -1
  }
  window.addEventListener('click', function (e) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    var a = e.target.closest && e.target.closest('a[href*="#"]')
    if (!a || a.hasAttribute('data-tv-link')) return
    var i = channelFor(a)
    if (i < 0) return
    e.preventDefault(); e.stopImmediatePropagation(); goTo(i)
    if (history.replaceState) history.replaceState(null, '', location.pathname + location.search + '#' + ids[i])
  }, true)
  // the preview build routes links itself before the page sees them; let it ask us first
  window.__linkHook = function (e, a) { var i = a.hasAttribute('data-tv-link') ? +a.dataset.tvLink : channelFor(a); if (i < 0) return false; goTo(i); return true }
  function fromHash() { var i = ids.indexOf(location.hash.slice(1)); if (i >= 0) setTimeout(function () { goTo(i) }, 60) }
  addEventListener('hashchange', fromHash)
  screen.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); goTo(Math.min(n - 1, cur + 1)) }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); goTo(Math.max(0, cur - 1)) }
  })

  // "View full" opens the film for whatever is on
  zone.querySelector('[data-tv-full]').addEventListener('click', function () {
    if (window.prodOpenFilm) window.prodOpenFilm(chans[cur])
  })

  var filmDlg = document.getElementById('production-film')
  if (filmDlg) filmDlg.addEventListener('close', function () { if (visible && cur >= 0) play(chans[cur].querySelector('video.tv-media')) })

  tune(index())
  fromHash()
})()
