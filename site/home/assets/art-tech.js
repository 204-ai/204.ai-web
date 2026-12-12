/* Art & Tech page: reveal sections as they scroll in; a tap on the closed artwork pile fans it out. */
(function () {
  document.documentElement.classList.add('at-js')
  var targets = [].slice.call(document.querySelectorAll('[data-at-reveal], .svc-cols'))
  if (!('IntersectionObserver' in window)) { targets.forEach(function (el) { el.classList.add('is-in') }); return }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return
      e.target.classList.add('is-in')
      io.unobserve(e.target)
    })
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 })
  targets.forEach(function (el) { io.observe(el) })

  var gallery = document.querySelector('.studio-artworks')
  if (!gallery) return
  var stage = gallery.querySelector('.studio-artworks-stage')
  var toggle = gallery.querySelector('.studio-artworks-toggle')
  stage.addEventListener('click', function (e) {
    if (gallery.classList.contains('is-open')) return
    e.preventDefault()
    toggle.click()
  })
})()
