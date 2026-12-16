/* Home v3 motion: section reveals, Productions strips, Experiences scroll drum, Art & Tech focus stage. */
(function () {
  var root = document.documentElement
  root.classList.add('hv-js')

  /* a link to the page you are already on (the 204 logo, Home) takes you back to the top */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]')
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target === '_blank') return
    var u = new URL(a.href, location.href)
    var here = location.pathname.replace(/index\.html$/, '')
    if (u.origin === location.origin && !u.hash && u.pathname.replace(/index\.html$/, '') === here) {
      e.preventDefault()
      scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }
  })
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  var wide = matchMedia('(min-width: 901px)')

  /* play a muted clip, loading it the first time it is needed */
  function play(v) {
    if (!v || reduce) return
    if (!v.src && v.dataset.src) {
      v.src = v.dataset.src
      v.addEventListener('playing', function () { v.classList.add('is-ready') }, { once: true })
    }
    var p = v.play(); if (p && p.catch) p.catch(function () {})
  }
  function stop(v) { if (v && v.src) v.pause() }

  /* reveal each section once as it enters the screen */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } })
  }, { threshold: 0.15, rootMargin: '0px 0px -8% 0px' })
  document.querySelectorAll('[data-reveal]').forEach(function (el) { io.observe(el) })

  /* Productions: follow the pointer on desktop and the scroll position on touch screens. */
  var strips = [].slice.call(document.querySelectorAll('[data-strips] .hv-strip'))
  var stripWrapEl = document.querySelector('[data-strips]')
  var scrollStrips = matchMedia('(max-width: 900px), (hover: none), (pointer: coarse)')
  var activeStrip = null
  function openStrip(s) {
    activeStrip = s
    strips.forEach(function (o) {
      var on = o === s
      o.classList.toggle('is-open', on)
      if (on) play(o.querySelector('video')); else stop(o.querySelector('video'))
    })
  }
  function followStrips() {
    if (!scrollStrips.matches || reduce || navigator.connection?.saveData) return
    var middle = innerHeight / 2
    var closest = null
    var distance = Infinity
    if (!document.hidden) strips.forEach(function (strip) {
      var rect = strip.getBoundingClientRect()
      if (rect.bottom < innerHeight * .18 || rect.top > innerHeight * .82) return
      var delta = Math.abs(rect.top + rect.height / 2 - middle)
      if (delta < distance) {
        closest = strip
        distance = delta
      }
    })
    if (closest !== activeStrip) openStrip(closest)
  }
  strips.forEach(function (s) {
    s.addEventListener('mouseenter', function () { if (!scrollStrips.matches) openStrip(s) })
    s.addEventListener('focus', function () { openStrip(s) })
    s.addEventListener('blur', function () {
      if (scrollStrips.matches) followStrips()
      else if (!stripWrapEl.contains(document.activeElement)) openStrip(null)
    })
  })
  if (stripWrapEl) {
    stripWrapEl.addEventListener('mouseleave', function () { if (!scrollStrips.matches) openStrip(null) })
    scrollStrips.addEventListener('change', function () { openStrip(null); followStrips() })
    addEventListener('scroll', followStrips, { passive: true })
    addEventListener('resize', followStrips)
    document.addEventListener('visibilitychange', followStrips)
    new IntersectionObserver(function (entries) {
      if (scrollStrips.matches) followStrips()
      else if (activeStrip) {
        var video = activeStrip.querySelector('video')
        if (entries[0].isIntersecting) play(video); else stop(video)
      }
    }).observe(stripWrapEl)
  }

  /* Experiences: scrolling through the section turns the drum of names and swings the picture */
  var exp = document.querySelector('[data-exp]')
  if (exp) {
    var items = [].slice.call(exp.querySelectorAll('[data-exp-drum] li'))
    var figs = [].slice.call(exp.querySelectorAll('[data-exp-media] figure'))
    var bar = exp.querySelector('.hv-exp-progress')
    var active = -1
    var win = exp.querySelector('[data-exp-window]'), list = exp.querySelector('[data-exp-drum]')
    /* the list slides so the active name always sits in the second row, one faded name above and below */
    function layout() {
      if (!win || !wide.matches || active < 0) return
      /* measure from the type, not the boxes, because the boxes are mid-transition */
      var li = items[active], cs = getComputedStyle(li), d = li.querySelector('.hv-exp-desc>span')
      var pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom)
      var row = li.querySelector('strong').offsetHeight + pad
      var text = d ? d.scrollHeight - parseFloat(getComputedStyle(d).paddingTop) + 14 : 0
      var above = active > 0 ? row : 0, below = active < items.length - 1 ? row : 0
      win.style.setProperty('--row', row + 'px')
      win.style.setProperty('--fa', (above ? row * .95 : 0) + 'px'); win.style.setProperty('--ta', above ? .25 : 1)
      win.style.setProperty('--fb', (below ? row * .95 : 0) + 'px'); win.style.setProperty('--tb', below ? .25 : 1)
      win.style.setProperty('--win', (above + row + text + below) + 'px')
      list.style.setProperty('--shift', (above - active * row) + 'px')
    }
    function setActive(i) {
      if (i === active) return
      active = i
      items.forEach(function (li, k) { li.classList.toggle('is-active', k === i) })
      figs.forEach(function (f, k) {
        f.classList.toggle('is-active', k === i)
        f.classList.toggle('is-before', k < i)
        if (k === i) play(f.querySelector('video')); else stop(f.querySelector('video'))
      })
      layout()
    }
    addEventListener('resize', layout)
    if (document.fonts) document.fonts.ready.then(layout)
    function onScroll() {
      if (!wide.matches) { setActive(active < 0 ? 0 : active); return }
      var r = exp.getBoundingClientRect()
      var span = exp.offsetHeight - innerHeight
      var p = Math.min(1, Math.max(0, -r.top / Math.max(1, span)))
      if (bar) bar.style.setProperty('--p', p.toFixed(3))
      setActive(Math.min(items.length - 1, Math.floor(p * items.length * 0.999)))
    }
    addEventListener('scroll', onScroll, { passive: true })
    addEventListener('resize', onScroll)
    setActive(0); onScroll()
    /* a name is also a way to jump to its stop on the drum */
    items.forEach(function (li, k) {
      li.querySelector('a').addEventListener('click', function (e) {
        if (!wide.matches || k === active) return
        e.preventDefault()
        var span = exp.offsetHeight - innerHeight
        scrollTo({ top: exp.offsetTop + span * (k + 0.5) / items.length, behavior: reduce ? 'auto' : 'smooth' })
      })
    })
  }

  /* Experiences doors: on a wide screen pointing at a door opens it; on a phone each plays when it is on screen */
  var doors = [].slice.call(document.querySelectorAll('[data-door]'))
  if (doors.length) {
    var stackedDoors = matchMedia('(max-width: 600px), (max-width: 1024px) and (orientation: portrait)'), doorTimer
    var openDoor = function (d) {
      doors.forEach(function (o) { o.classList.toggle('is-open', o === d); if (o !== d) stop(o.querySelector('video')) })
      play(d.querySelector('video'))
    }
    doors.forEach(function (d) {
      /* a short pause before opening, so sweeping the mouse across the row doesn't make the doors flicker */
      d.addEventListener('mouseenter', function () { if (stackedDoors.matches) return; clearTimeout(doorTimer); doorTimer = setTimeout(function () { openDoor(d) }, 140) })
      d.addEventListener('mouseleave', function () { clearTimeout(doorTimer) })
      d.addEventListener('focus', function () { if (!stackedDoors.matches) openDoor(d) })
      /* on a touch screen the first tap opens a closed door, the second follows it */
      d.addEventListener('click', function (e) { if (!stackedDoors.matches && !d.classList.contains('is-open')) { e.preventDefault(); openDoor(d) } })
    })
    var doorSeen = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var d = e.target
        if (!stackedDoors.matches) { if (e.isIntersecting && d.classList.contains('is-open')) play(d.querySelector('video')); else if (!e.isIntersecting) stop(d.querySelector('video')) }
        else if (e.isIntersecting) play(d.querySelector('video')); else stop(d.querySelector('video'))
      })
    }, { threshold: 0.45 })
    doors.forEach(function (d) { doorSeen.observe(d) })
  }

  /* subtle drift while scrolling: pictures move a few pixels against the page */
  if (!reduce) {
    var drift = [].slice.call(document.querySelectorAll('.hv-strip')).map(function (el) { return [el, -0.04, 16] })
      .concat([['.hv-art-left .hv-art-frame', 0.06, 36], ['.hv-art-center .hv-art-frame', 0.025, 36], ['.hv-art-right .hv-art-frame', 0.09, 36]].map(function (d) { return [document.querySelector(d[0]), d[1], d[2]] }))
      .filter(function (d) { return d[0] })
    var ticking = false
    function driftAll() {
      ticking = false
      if (!wide.matches) { drift.forEach(function (d) { d[0].style.removeProperty('--py') }); return }
      var mid = innerHeight / 2
      drift.forEach(function (d) {
        var r = d[0].getBoundingClientRect()
        if (r.bottom < -200 || r.top > innerHeight + 200) return
        var py = Math.max(-d[2], Math.min(d[2], (r.top + r.height / 2 - mid) * d[1]))
        d[0].style.setProperty('--py', py.toFixed(1) + 'px')
      })
    }
    addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(driftAll) } }, { passive: true })
    driftAll()
  }

  /* Trusted by: twelve logos first, the rest on Show more. Opening and closing both glide:
     the list's height eases between sizes while the extra logos fade in or out in a short wave */
  var more = document.querySelector('[data-trust-more]')
  if (more) {
    var list = document.getElementById('trust-logos'), busy = false
    var resize = function (from) {
      var to = list.offsetHeight
      if (reduce || from === to || !list.animate) return
      list.style.overflow = 'hidden'
      list.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 650, easing: 'cubic-bezier(.65,0,.25,1)' })
        .finished.then(function () { list.style.overflow = '' }, function () { list.style.overflow = '' })
    }
    more.addEventListener('click', function () {
      if (busy) return
      var open = more.getAttribute('aria-expanded') === 'true'
      var extra = [].slice.call(list.querySelectorAll('[data-more]'))
      more.setAttribute('aria-expanded', String(!open))
      more.textContent = open ? 'Show more ↓' : 'Show less ↑'
      var from = list.offsetHeight
      if (!open) {
        extra.forEach(function (li, k) { li.classList.remove('is-leaving'); li.hidden = false; li.classList.add('is-new'); li.style.setProperty('--i', k) })
        resize(from)
        return
      }
      if (reduce) {
        extra.forEach(function (li) { li.hidden = true; li.classList.remove('is-new') })
        document.getElementById('trusted-by').scrollIntoView({ behavior: 'auto', block: 'start' })
        return
      }
      busy = true
      extra.forEach(function (li, k) { li.classList.remove('is-new'); li.style.setProperty('--i', extra.length - 1 - k); li.classList.add('is-leaving') })
      var wait = 320 + Math.min(extra.length, 16) * 18
      document.getElementById('trusted-by').scrollIntoView({ behavior: 'smooth', block: 'start' })
      setTimeout(function () {
        var h = list.offsetHeight
        extra.forEach(function (li) { li.hidden = true; li.classList.remove('is-leaving') })
        resize(h)
        busy = false
      }, wait)
    })
  }

  /* Art & Tech: the card under the pointer straightens, lights up and comes forward in its own place */
  var stage = document.querySelector('[data-art]')
  if (stage) {
    var cards = [].slice.call(stage.querySelectorAll('.hv-art-card'))
    var home = stage.querySelector('.hv-art-center')
    var timers = new Map()
    function cycle(card, on) {
      var f = card.querySelector('[data-cycle]'); if (!f) return
      var imgs = [].slice.call(f.querySelectorAll('img')), n = 0
      clearInterval(timers.get(card))
      imgs.forEach(function (im, k) { im.classList.toggle('is-on', k === 0) })
      if (!on || reduce) return
      timers.set(card, setInterval(function () {
        n = (n + 1) % imgs.length
        imgs.forEach(function (im, k) { im.classList.toggle('is-on', k === n) })
      }, 1100))
    }
    function focus(c) {
      cards.forEach(function (o) {
        var on = o === c
        o.classList.toggle('is-focus', on)
        if (on) play(o.querySelector('video')); else stop(o.querySelector('video'))
        cycle(o, on)
      })
    }
    cards.forEach(function (c) {
      c.addEventListener('mouseenter', function () { if (wide.matches) focus(c) })
      c.addEventListener('focus', function () { focus(c) })
    })
    stage.addEventListener('mouseleave', function () { if (wide.matches) focus(home) })
    cards.forEach(function (c) { cycle(c, false) })
  }
})()
