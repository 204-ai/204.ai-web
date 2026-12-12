/* Our Work (test): draw 204 in pictures on entry; hover a picture to bring it forward with its details. */
(function () {
  var stage = document.querySelector('[data-ow]')
  if (!stage) return
  document.documentElement.classList.add('ow-js')
  var board = stage.querySelector('[data-ow-board]')
  var focus = stage.querySelector('[data-ow-focus]')
  var fImgBox = focus.querySelector('.ow-focus-img'), fImg = fImgBox.querySelector('img')
  var fMeta = focus.querySelector('.ow-focus-meta'), fTitle = focus.querySelector('.ow-focus-title'), fText = focus.querySelector('.ow-focus-text')
  var tiles = [].slice.call(stage.querySelectorAll('.ow-tile'))
  var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  tiles.forEach(function (t) { var i = t.querySelector('img'); function ok() { t.classList.add('is-loaded') } if (i.complete) ok(); else { i.addEventListener('load', ok); i.addEventListener('error', ok) } })
  var current = null, openT = 0, closeT = 0, lastPointer = 'mouse'

  /* entry: draw the number once the board is on screen and its first pictures have loaded */
  function draw() { stage.classList.add('is-in'); requestAnimationFrame(function () { board.classList.add('is-drawn') }) }
  var first = tiles.slice(0, 12).map(function (t) { var i = t.querySelector('img'); return i.complete ? Promise.resolve() : new Promise(function (r) { i.onload = i.onerror = r }) })
  var ready = Promise.race([Promise.all(first), new Promise(function (r) { setTimeout(r, 900) })])
  new IntersectionObserver(function (es, io) {
    if (es[0].isIntersecting) { io.disconnect(); ready.then(draw) }
  }, { threshold: 0.2 }).observe(board)

  /* focus geometry: big picture over the hovered one, details beside it, kept inside the board */
  function open(tile) {
    clearTimeout(closeT)
    if (current === tile) return
    current = tile
    var B = board.getBoundingClientRect(), T = tile.getBoundingClientRect()
    var narrow = B.width < 760
    var w = Math.round(B.width * (narrow ? 0.78 : 0.38)), h = Math.round(w * 2 / 3)
    var info = narrow ? 0 : Math.min(340, B.width * 0.26), gap = narrow ? 0 : Math.max(24, B.width * 0.03)
    var cx = T.left + T.width / 2 - B.left, cy = T.top + T.height / 2 - B.top
    var x = Math.max(0, Math.min(B.width - w, cx - w / 2))
    var left = !narrow && x + w + gap + info > B.width
    if (left) x = Math.max(info + gap, x)
    var y = Math.max(0, Math.min(B.height - h, cy - h / 2))

    fImg.src = tile.querySelector('img').currentSrc || tile.querySelector('img').src
    fImg.alt = tile.dataset.title
    fMeta.textContent = tile.dataset.kind + '  •  ' + tile.dataset.year
    fTitle.textContent = tile.dataset.title
    fText.textContent = tile.dataset.text
    focus.href = tile.getAttribute('href')
    focus.setAttribute('aria-label', 'Open ' + tile.dataset.title)
    focus.classList.toggle('is-left', left)
    fImgBox.style.width = w + 'px'; fImgBox.style.height = h + 'px'
    focus.style.top = y + 'px'
    focus.style.left = (left ? x - info - gap : x) + 'px'
    focus.style.width = (w + (narrow ? 0 : gap + info)) + 'px'

    /* grow from the small picture to the big one */
    focus.classList.remove('is-open')
    var F = fImgBox.getBoundingClientRect()
    fImgBox.style.transition = 'none'
    fImgBox.style.transformOrigin = '0 0'
    fImgBox.style.transform = 'translate(' + (T.left - F.left) + 'px,' + (T.top - F.top) + 'px) scale(' + (T.width / F.width) + ',' + (T.height / F.height) + ')'
    stage.classList.add('is-focus')
    fImgBox.getBoundingClientRect()
    fImgBox.style.transition = reduce ? 'none' : 'transform .5s cubic-bezier(.2,.8,.2,1)'
    fImgBox.style.transform = 'none'
    focus.classList.add('is-open')
  }
  function close() {
    current = null
    stage.classList.remove('is-focus')
    focus.classList.remove('is-open')
  }

  tiles.forEach(function (t) {
    t.addEventListener('pointerenter', function (e) {
      lastPointer = e.pointerType
      if (e.pointerType !== 'mouse') return
      clearTimeout(openT); clearTimeout(closeT)
      openT = setTimeout(function () { open(t) }, current ? 40 : 90)
    })
    t.addEventListener('pointerleave', function () { clearTimeout(openT) })
    t.addEventListener('focus', function () { open(t) })
    /* touch: first tap shows the details, the second tap (on the big picture) opens the project */
    t.addEventListener('click', function (e) {
      if (lastPointer !== 'mouse' && current !== t) { e.preventDefault(); open(t) }
    })
    t.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType })
  })
  focus.addEventListener('pointerenter', function () { clearTimeout(closeT) })
  focus.addEventListener('pointerleave', function (e) {
    if (e.pointerType !== 'mouse') return
    closeT = setTimeout(close, 140)
  })
  board.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') closeT = setTimeout(close, 140) })
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close() })
  document.addEventListener('pointerdown', function (e) { if (current && !board.contains(e.target)) close() })
  addEventListener('resize', close)
})()
