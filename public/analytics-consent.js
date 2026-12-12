;(() => {
  const production = location.protocol === 'https:' && ['204.ai', 'www.204.ai'].includes(location.hostname)
  const id = 'G-E2HCBBXBVP'
  const disable = 'ga-disable-' + id
  const key = '204-analytics-consent'
  let choice = readChoice()
  let started = false

  function readChoice() {
    try {
      const value = localStorage.getItem(key)
      return value === 'granted' || value === 'denied' ? value : null
    } catch {
      return null
    }
  }

  function queue() {
    window.dataLayer.push(arguments)
  }

  function track(...args) {
    if (choice !== 'granted') return
    queue(...args)
  }

  function pageView() {
    queue('event', 'page_view', {
      page_path: location.pathname,
      page_location: location.href,
      page_title: document.title,
    })
  }

  function clearCookies() {
    const labels = location.hostname.split('.')
    const domains = ['', ...labels.map((_, i) => '; Domain=' + labels.slice(i).join('.'))]
    const cookieNames = document.cookie.split(';').map(cookie => cookie.trim().split('=')[0])
    for (const name of cookieNames) {
      if (name !== '_ga' && !name.startsWith('_ga_')) continue
      for (const domain of domains) {
        document.cookie = name + '=; Max-Age=0; Path=/' + domain
      }
    }
  }

  function applyChoice() {
    window[disable] = !production || choice !== 'granted'
    if (window[disable]) {
      if (started) delete window.gtag
      if (choice === 'denied') clearCookies()
      return
    }

    window.gtag = track
    if (started) return

    started = true
    window.dataLayer = window.dataLayer || []
    queue('consent', 'default', {
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    queue('js', new Date())
    // This stream's Enhanced Measurement handles SPA history changes.
    queue('config', id, {
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    })
    pageView()
    const tag = document.createElement('script')
    tag.async = true
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + id
    document.head.append(tag)
  }

  applyChoice()

  function mount() {
    const controls = document.createElement('div')
    controls.className = 'analytics-consent'
    controls.innerHTML = `
      <button class="analytics-consent-settings" type="button" aria-controls="analytics-consent-panel" aria-expanded="false">Cookie settings</button>
      <section id="analytics-consent-panel" class="analytics-consent-panel" aria-labelledby="analytics-consent-heading" hidden>
        <h2 id="analytics-consent-heading">Analytics cookies</h2>
        <p>${production
          ? 'Allow Google Analytics to measure how people use this site. You can change your choice anytime in Cookie settings.'
          : 'Analytics is disabled on this preview. You can still try the cookie settings.'}</p>
        <div class="analytics-consent-actions">
          <button type="button" data-choice="denied">Reject analytics</button>
          <button type="button" data-choice="granted">Allow analytics</button>
          <button type="button" data-close hidden>Close</button>
        </div>
      </section>
    `
    document.body.append(controls)

    const panel = controls.querySelector('section')
    const settings = controls.querySelector('.analytics-consent-settings')
    const close = panel.querySelector('[data-close]')
    function setOpen(open) {
      panel.hidden = !open
      close.hidden = choice === null
      settings.setAttribute('aria-expanded', String(open))
    }
    settings.addEventListener('click', () => {
      const open = panel.hidden
      setOpen(open)
      if (open) panel.querySelector('button').focus()
    })
    function dismiss() {
      setOpen(false)
      settings.focus()
    }
    close.addEventListener('click', dismiss)
    controls.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden && choice !== null) dismiss()
    })

    function choose(value) {
      choice = value
      applyChoice()
      setOpen(choice === null)
    }

    for (const button of panel.querySelectorAll('[data-choice]')) {
      button.addEventListener('click', () => {
        const previouslyDecided = choice !== null
        const value = button.dataset.choice
        try {
          localStorage.setItem(key, value)
        } catch {
          // Keep the choice for this page when browser storage is unavailable.
        }
        choose(value)
        if (previouslyDecided) settings.focus()
      })
    }
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) choose(readChoice())
    })
    window.addEventListener('pageshow', event => {
      if (event.persisted) choose(readChoice())
    })
    setOpen(choice === null)
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true })
  } else {
    mount()
  }
})()
