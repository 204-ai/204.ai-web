/* Working Title page: reveals, the two cut-out animations (Clarissa walking in, Jack sledding while the village
   slides in) which replay every time their section comes back into view, and the Whatnot button. */
;(function () {
  var motion = matchMedia('(prefers-reduced-motion: reduce)')
  var reduce = motion.matches
  var opener = document.querySelector('.wta-hero-img')
  var openerVisible = false
  function syncOpener() {
    if (!openerVisible || motion.matches || document.hidden || navigator.connection?.saveData) {
      opener.pause()
      return
    }
    if (!opener.hasAttribute('src')) {
      opener.src = matchMedia('(max-width: 700px)').matches ? opener.dataset.mobileSrc : opener.dataset.src
    }
    opener.play().catch(function () {})
  }
  new IntersectionObserver(function (entries) {
    openerVisible = entries[0].isIntersecting
    syncOpener()
  }).observe(opener)
  motion.addEventListener('change', syncOpener)
  document.addEventListener('visibilitychange', syncOpener)

  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target) } })
  }, { rootMargin: '0px 0px -12% 0px' })
  document.querySelectorAll('[data-wta-reveal]').forEach(function (el) { io.observe(el) })

  // The cut-outs are VP9 videos with transparency. Safari plays VP9 but drops the transparency, so it gets the still version.
  var ua = navigator.userAgent
  var safari = /^((?!chrome|chromium|android|crios|fxios|edg).)*safari/i.test(ua)
  var probe = document.createElement('video')
  var canAlpha = !safari && probe.canPlayType && probe.canPlayType('video/webm; codecs="vp9"') !== ''

  document.querySelectorAll('[data-wta-anim]').forEach(function (box) {
    var video = box.querySelector('video')
    if (reduce || navigator.connection?.saveData) { box.classList.add('is-in', 'is-still'); return }
    if (!canAlpha) box.classList.add('is-fallback')
    else {
      video.addEventListener('ended', function () { box.classList.add('is-still') })
      video.addEventListener('error', function () { box.classList.add('is-still') })
    }
    var sec = box.closest('section')
    function start() {
      sec.classList.add('is-pop')
      box.classList.remove('is-still')
      void box.offsetWidth
      box.classList.add('is-in')
      if (canAlpha && !document.hidden) {
        if (!video.src) video.src = video.dataset.src
        else video.currentTime = 0
        video.play().catch(function () { box.classList.add('is-still') })
      }
    }
    function reset() {
      sec.classList.remove('is-pop')
      box.classList.remove('is-in', 'is-still')
      if (canAlpha) { video.pause(); try { video.currentTime = 0 } catch (e) {} }
    }
    var on = false
    new IntersectionObserver(function (es) {
      var e = es[0]
      if (e.isIntersecting && e.intersectionRatio >= 0.4 && !on) { on = true; start() }
      // once it has fully left the screen it is ready to play again next time
      else if (!e.isIntersecting && on) { on = false; reset() }
    }, { threshold: [0, 0.4] }).observe(box.closest('section'))
  })

  document.querySelectorAll('[data-wta-open]').forEach(function (b) {
    b.addEventListener('click', function () {
      var pick = document.querySelector('[data-wta-piece="' + b.dataset.wtaOpen + '"]')
      if (pick) pick.click()
      var screen = document.getElementById('wta-screen')
      if (screen) screen.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
    })
  })
})()

// Meet Clarissa: the photos on her left never sit under the text.
;(()=>{
 const sec=document.querySelector('.wta-clarissa'),copy=sec?.querySelector('.wta-copy')
 if(!sec||!copy)return
 const measure=()=>{
  let r=0
  copy.querySelectorAll('h2,p,a').forEach(el=>{const rg=document.createRange();rg.selectNodeContents(el);r=Math.max(r,rg.getBoundingClientRect().right,el.matches('a')?el.getBoundingClientRect().right:0)})
  sec.style.setProperty('--copy-r',Math.round(r-sec.getBoundingClientRect().left)+'px')
 }
 measure();addEventListener('resize',measure);document.fonts?.ready.then(measure)
 new ResizeObserver(measure).observe(copy)
})()
