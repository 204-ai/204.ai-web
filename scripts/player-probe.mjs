// Home showreel (SPEC V24, V29). Run against npm run preview -- --port 4573.
import puppeteer, { KnownDevices } from 'puppeteer-core'

const URL = 'http://localhost:4573/'
const HERO = '.full-hero'
const VIDEO = '#home-hero-video'
const TOGGLE = '.full-hero-toggle'
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const browser = await puppeteer.launch({
  executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  headless: true,
})

let failed = 0
function check(name, ok) {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`)
}

async function open({ device, reduced = false, saveData = false } = {}) {
  const page = await browser.newPage()
  if (device) await page.emulate(KnownDevices[device])
  else await page.setViewport({ width: 1914, height: 915 })
  if (reduced) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
  await page.evaluateOnNewDocument((saveData, hero) => {
    if (saveData) Object.defineProperty(navigator, 'connection', { value: { saveData: true } })
    let hidden = false
    Object.defineProperty(document, 'hidden', { get: () => hidden })
    Object.defineProperty(document, 'visibilityState', { get: () => hidden ? 'hidden' : 'visible' })
    window.setProbeHidden = (value) => {
      hidden = value
      document.dispatchEvent(new Event('visibilitychange'))
    }
    window.maxProbeVideos = 0
    new MutationObserver(() => {
      const section = document.querySelector(hero)
      if (section) window.maxProbeVideos = Math.max(window.maxProbeVideos, section.querySelectorAll('video').length)
    }).observe(document, { subtree: true, childList: true })
  }, saveData, HERO)
  await page.goto(URL, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector(TOGGLE, { visible: true })
  const reject = 'button[data-choice="denied"]'
  if (await page.$eval(reject, (button) => !button.closest('[hidden]')).catch(() => false)) {
    await page.click(reject)
  }
  return page
}

const state = (page) => page.evaluate((selector) => {
  const video = document.querySelector(selector)
  const poster = document.querySelector('#home-hero-poster')
  return {
    active: Number(document.querySelector('#home-hero-count').textContent.split('/')[0]),
    src: video.getAttribute('src'),
    paused: video.paused,
    time: video.currentTime,
    mutedInline: video.muted && video.playsInline,
    posterVisible: video.hidden && poster.complete && poster.naturalWidth > 0,
    maxVideos: window.maxProbeVideos,
  }
}, VIDEO)
const waitForPlayback = (page) => page.waitForFunction(
  (selector) => {
    const video = document.querySelector(selector)
    return !video.paused && video.currentTime > .15
  }, { timeout: 8000 }, VIDEO,
)
const setHidden = (page, hidden) => page.evaluate((value) => window.setProbeHidden(value), hidden)

try {
  const page = await open()
  await waitForPlayback(page)
  const first = await state(page)
  check('desktop starts muted, inline playback with advancing time', first.time > 0 && first.mutedInline)
  await setHidden(page, true)
  check('background tab pauses the showreel', (await state(page)).paused)
  await setHidden(page, false)
  await waitForPlayback(page)
  check('returning to the tab resumes playback', !(await state(page)).paused)

  await page.evaluate(() => scrollTo(0, innerHeight * 2))
  await page.waitForFunction((selector) => document.querySelector(selector).paused, {}, VIDEO)
  check('offscreen showreel pauses', (await state(page)).paused)
  await page.evaluate(() => scrollTo(0, 0))
  await waitForPlayback(page)
  check('returning to the showreel resumes playback', !(await state(page)).paused)

  await page.focus(TOGGLE)
  await page.keyboard.press('Space')
  check('Space on the showreel surface pauses playback', (await state(page)).paused)
  await page.keyboard.press('Enter')
  await waitForPlayback(page)
  check('Enter on the showreel surface resumes playback', !(await state(page)).paused)
  await page.keyboard.press('ArrowRight')
  const second = await state(page)
  check('Right Arrow switches to the next film source', second.active === 2 && second.src !== first.src)
  await page.evaluate((selector) => document.querySelector(selector).dispatchEvent(new Event('ended')), VIDEO)
  const third = await state(page)
  check('a finished film advances the showreel', third.active === 3 && third.src !== second.src)
  await page.click('#home-hero-prev')
  check('previous button returns to the preceding film', (await state(page)).active === 2)
  await page.click('#home-hero-next')
  check('next button advances the film and the hero holds one video', (await state(page)).active === 3 && (await state(page)).maxVideos === 1)
  if (process.argv[2]) await page.screenshot({ path: process.argv[2] })
  await page.close()

  for (const device of ['iPhone 14', 'Pixel 5', 'iPad Pro 11']) {
    const touch = await open({ device })
    await waitForPlayback(touch)
    const initial = await state(touch)
    check(`${device} emulation starts muted, inline playback`, initial.time > 0 && initial.mutedInline)
    await touch.tap('#home-hero-next')
    const next = await state(touch)
    check(`${device} emulation advances with a tap`, next.active === 2 && next.src !== initial.src)
    await touch.close()
  }

  for (const [label, opts, active] of [
    ['reduced motion', { reduced: true }, 1],
    ['Save-Data', { saveData: true }, 2],
  ]) {
    const posterPage = await open(opts)
    await posterPage.waitForFunction(() => document.querySelector('#home-hero-poster').naturalWidth > 0)
    const initial = await state(posterPage)
    await sleep(6600)
    const current = await state(posterPage)
    check(`${label} uses posters without a video source`, initial.posterVisible && initial.paused && !initial.src &&
      current.posterVisible && current.paused && !current.src)
    check(`${label} ${active === 1 ? 'stays on the initial poster' : 'advances the poster'}`, current.active === active)
    await posterPage.close()
  }
} finally {
  await browser.close()
}

console.log(failed ? `PLAYER_PROBE_FAIL ${failed}` : 'PLAYER_PROBE_PASS')
process.exitCode = failed ? 1 : 0
