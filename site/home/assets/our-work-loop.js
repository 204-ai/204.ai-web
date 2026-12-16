/* Our Work, loop version (test): an endless strip moved by horizontal scroll, drag, arrows or keys.
   The centre picture grows and its details show below; it moves on by itself after a few idle seconds. */
(function () {
  var root = document.querySelector('[data-owl]')
  if (!root) return
  document.documentElement.classList.add('owl-js')
  var track = root.querySelector('[data-owl-track]')
  var all = [].slice.call(track.querySelectorAll('.owl-item'))
  // All cards share a position before the first frame. Keep distant pictures out
  // of layout so native lazy loading only fetches the opening sweep and neighbours.
  all.forEach(function (el, i) {
    if (i >= 5 && i < all.length - 3) el.querySelector('img').hidden = true
  })
  var items = all.slice()
  var info = root.querySelector('[data-owl-info]')
  var meta = info.querySelector('.owl-meta'), title = info.querySelector('.owl-title'), text = info.querySelector('.owl-text'), more = info.querySelector('.owl-more')
  var count = root.querySelector('[data-owl-count]')
  var N = items.length, sel = [], reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  var AUTO = 4500
  var pos = reduce ? 0 : -7, target = 0, shown = -1, alpha = reduce ? 1 : 0
  var started = false, last = performance.now(), idleSince = performance.now(), snapT = 0
  var drag = null, moved = false
  var infoTimer = 0

  function wrap(d) { d = ((d % N) + N) % N; return d >= N / 2 ? d - N : d }
  function mod(i) { return ((i % N) + N) % N }
  function touch() { idleSince = performance.now() }

  function setInfo(i) {
    clearTimeout(infoTimer)
    var el = items[i]
    if (!el) return
    var apply = function () {
      meta.textContent = el.dataset.kind + '  •  ' + el.dataset.year
      title.textContent = el.dataset.title
      text.textContent = el.dataset.text
      more.href = el.getAttribute('href')
      more.setAttribute('aria-label', 'Learn more about ' + el.dataset.title)
      count.textContent = String(i + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0')
      markIndex(el)
      info.classList.remove('is-swap')
    }
    if (shown === -1 || reduce) apply()
    else {
      info.classList.add('is-swap')
      infoTimer = setTimeout(apply, 220)
    }
    shown = i
  }

  function frame(now) {
    if (!N) { requestAnimationFrame(frame); return }
    var dt = Math.min(64, now - last) / 1000; last = now
    var k = drag ? 1 - Math.exp(-dt * 26) : 1 - Math.exp(-dt * (started && pos < -0.5 && target === 0 && !shownOnce ? 3.2 : 7.5))
    pos += (target - pos) * (reduce ? 1 : k)
    if (Math.abs(target - pos) < 0.0005) pos = target
    if (started && alpha < 1) alpha = Math.min(1, alpha + dt * 1.6)

    var big = items[0].offsetWidth, sw = big * 0.6, gap = big * 0.05, half = root.clientWidth / 2 + big
    var c = mod(Math.round(pos))
    items.forEach(function (el, i) {
      var d = wrap(i - pos), ad = Math.abs(d)
      var t = Math.max(0, 1 - ad)
      var s = 0.6 + 0.4 * t
      var x = d * (sw + gap) + Math.sign(d) * Math.min(ad, 1) * (big - sw) / 2
      if (Math.abs(x) > half) { el.style.opacity = 0; return }
      if (el.firstElementChild.hidden) el.firstElementChild.hidden = false
      el.style.opacity = alpha
      el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0) scale(' + s.toFixed(4) + ')'
      el.style.zIndex = String(100 - Math.round(ad * 2))
      el.classList.toggle('is-center', i === c)
    })
    if (c !== shown && shownOnce) setInfo(c)
    if (Math.abs(target - pos) < 0.05) shownOnce = true

    /* move on by itself after a few idle seconds */
    if (started && !reduce && !drag && !document.hidden && !root.matches(':focus-within') && now - idleSince > AUTO) { target = Math.round(target) + 1; idleSince = now }
    requestAnimationFrame(frame)
  }
  var shownOnce = reduce

  /* entry: wait for the first pictures, then spin the strip in from the right */
  var firsts = items.slice(0, 5).concat(items.slice(-3)).map(function (el) { var im = el.querySelector('img'); return im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = im.onerror = r }) })
  Promise.race([Promise.all(firsts), new Promise(function (r) { setTimeout(r, 1000) })]).then(function () {
    started = true; touch()
    root.classList.add('is-in')
  })
  requestAnimationFrame(function (t) { last = t; frame(t) })

  function go(step) { target = Math.round(target) + step; touch() }
  root.querySelector('[data-owl-prev]').addEventListener('click', function () { go(-1) })
  root.querySelector('[data-owl-next]').addEventListener('click', function () { go(1) })
  addEventListener('keydown', function (e) {
    if (/input|textarea|select/i.test(document.activeElement.tagName)) return
    if (e.key === 'ArrowRight') { go(1); e.preventDefault() }
    if (e.key === 'ArrowLeft') { go(-1); e.preventDefault() }
  })

  /* The service filters have their own horizontal scroll area. */
  root.addEventListener('wheel', function (e) {
    if (e.target.closest('[data-owl-filter]')) return
    var overStrip = track.contains(e.target)
    var dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : (overStrip ? e.deltaY : 0)
    if (!dx) return
    e.preventDefault()
    var step = items[0].offsetWidth * 0.65
    target += dx / step
    touch()
    clearTimeout(snapT)
    snapT = setTimeout(function () { target = Math.round(target) }, 140)
  }, { passive: false })

  /* drag / swipe */
  track.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return
    drag = { x: e.clientX, t: target }; moved = false
    track.classList.add('is-drag'); touch()
  })
  addEventListener('pointermove', function (e) {
    if (!drag) return
    var dx = e.clientX - drag.x
    if (Math.abs(dx) > 6) moved = true
    target = drag.t - dx / (items[0].offsetWidth * 0.65)
    touch()
  })
  addEventListener('pointerup', function () {
    if (!drag) return
    drag = null; track.classList.remove('is-drag')
    target = Math.round(target); touch()
  })

  /* a click on a side picture brings it to the centre; a click on the centre opens the project */
  all.forEach(function (el) {
    el.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); moved = false; return }
      var i = items.indexOf(el), c = mod(Math.round(pos))
      if (i !== c) { e.preventDefault(); target = Math.round(target) + Math.round(wrap(i - target)); touch() }
    })
  })

  /* filter by service (?p=id,id like the rest of the site) and the list of every project below */
  var chips = [].slice.call(root.querySelectorAll('[data-owl-filter] [data-p]'))
  var list = root.querySelector('[data-owl-index-list]'), listN = root.querySelector('[data-owl-index-n]')
  function matches(el) {
    if (!sel.length) return true
    var p = (el.dataset.practices || '').split(' ')
    return sel.some(function (id) { return p.indexOf(id) >= 0 })
  }
  function renderIndex() {
    if (!list) return
    list.textContent = ''
    items.forEach(function (el) {
      var li = document.createElement('li'), a = document.createElement('a'), t = document.createElement('span'), m = document.createElement('span'), ar = document.createElement('span')
      a.href = el.getAttribute('href'); a.className = 'owl-index-row'
      t.className = 'owl-index-t'; t.textContent = el.dataset.title
      m.className = 'label owl-index-m'; m.textContent = el.dataset.kind + ' · ' + el.dataset.year
      ar.className = 'owl-index-ar'; ar.setAttribute('aria-hidden', 'true'); ar.textContent = '→'
      a.append(t, m, ar); li.appendChild(a); list.appendChild(li)
      el._row = a
    })
    if (listN) listN.textContent = String(items.length).padStart(2, '0')
  }
  function markIndex(el) { items.forEach(function (o) { if (o._row) o._row.classList.toggle('is-current', o === el) }) }
  function applyFilter(next, fromUrl) {
    sel = next
    chips.forEach(function (b) {
      var id = b.dataset.p
      b.setAttribute('aria-pressed', String(id ? sel.indexOf(id) >= 0 : sel.length === 0))
    })
    items = all.filter(matches)
    if (!items.length) { sel = []; items = all.slice() }
    all.forEach(function (el) { el.hidden = items.indexOf(el) < 0 })
    N = items.length
    target = 0; pos = reduce || fromUrl ? 0 : -0.9; shown = -1; shownOnce = true
    renderIndex()
    setInfo(0); touch()
    if (!fromUrl) {
      var u = new URL(location.href)
      if (sel.length) u.searchParams.set('p', sel.join(',')); else u.searchParams.delete('p')
      u.searchParams.delete('pillar')
      history.replaceState(history.state, '', u)
    }
  }
  chips.forEach(function (b) {
    b.addEventListener('click', function () {
      var id = b.dataset.p
      if (!id) return applyFilter([])
      var next = sel.indexOf(id) >= 0 ? sel.filter(function (x) { return x !== id }) : sel.concat(id)
      // keep the services' own order
      applyFilter(chips.map(function (c) { return c.dataset.p }).filter(function (x) { return x && next.indexOf(x) >= 0 }))
    })
  })
  var q = new URLSearchParams(location.search), qp = q.get('p'), qpillar = q.get('pillar')
  var start = qp ? qp.split(',') : qpillar ? chips.filter(function (c) { return c.dataset.pillar === qpillar }).map(function (c) { return c.dataset.p }) : []
  start = chips.map(function (c) { return c.dataset.p }).filter(function (x) { return x && start.indexOf(x) >= 0 })
  if (start.length) applyFilter(start, true); else renderIndex()
  /* a preset filter's chip is in view on phones, where the row scrolls sideways */
  var firstOn = chips.filter(function (c) { return c.getAttribute('aria-pressed') === 'true' })[0]
  if (firstOn && firstOn.dataset.p) { var bar = firstOn.parentElement; bar.scrollLeft = firstOn.offsetLeft - bar.offsetLeft - 16 }

  /* the list opens and closes smoothly (height), the rows fading in after it */
  var det = root.querySelector('[data-owl-index]')
  if (det) {
    var body = det.querySelector('.owl-index-body'), anim = null
    det.querySelector('summary').addEventListener('click', function (e) {
      e.preventDefault()
      if (anim) anim.cancel()
      var opening = !det.open
      if (opening) det.open = true
      var h = body.scrollHeight
      if (reduce) { det.open = opening; return }
      anim = body.animate([{ height: (opening ? 0 : h) + 'px' }, { height: (opening ? h : 0) + 'px' }], { duration: Math.min(900, 380 + h * 0.25), easing: 'cubic-bezier(.65,0,.25,1)' })
      anim.onfinish = function () { anim = null; if (!opening) det.open = false }
    })
  }
})()

// the big "Our work" word always fits the width of the screen in full
;(()=>{
 const word=document.querySelector('.owl-word'),span=word&&word.querySelector('span')
 if(!span)return
 const fit=()=>{word.style.fontSize='';const w=span.getBoundingClientRect().width||span.offsetWidth,room=word.clientWidth*.94;if(w>0)word.style.fontSize=(parseFloat(getComputedStyle(word).fontSize)*room/w)+'px'}
 fit();addEventListener('resize',fit);document.fonts&&document.fonts.ready.then(fit)
})()
