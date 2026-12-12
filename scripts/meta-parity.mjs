// SPEC V10 + I.seo parity: the static route HTML that generate-meta writes (what scrapers
// read) and the head the app sets at runtime (useHead) must agree on every route.
//   npm run build && npm run preview -- --port 4573 &
//   node scripts/meta-parity.mjs [http://localhost:4573]
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'
import { canonicalUrl, slashPath } from '../src/lib/seo.ts'
import { unescapeHtml } from './seo.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const base = (process.argv[2] ?? 'http://localhost:4573').replace(/\/$/, '')
const meta = (html, attr, key) => unescapeHtml(html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1] ?? '')

const pages = []
const walk = (dir) => {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f)
    if (statSync(p).isDirectory()) {
      if (f !== 'assets' && f !== 'media') walk(p)
    } else if (f === 'index.html') {
      const html = readFileSync(p, 'utf8')
      const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1]
      if (!canonical || html.includes('http-equiv="refresh"')) continue
      const route = '/' + relative(dist, dirname(p)).split('\\').join('/')
      pages.push({
        route: slashPath(route),
        react: html.includes('id="root"'),
        head: {
          title: unescapeHtml(html.match(/<title>([^<]*)<\/title>/)?.[1] ?? ''),
          desc: meta(html, 'name', 'description'),
          canonical,
          shareUrl: meta(html, 'property', 'og:url'),
          image: meta(html, 'property', 'og:image'),
          twitterImage: meta(html, 'name', 'twitter:image'),
          robots: meta(html, 'name', 'robots'),
        },
      })
    }
  }
}
walk(dist)

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage()
const titles = new Set()
let bad = 0
const readHead = () => page.evaluate(() => ({
  title: document.title,
  desc: document.querySelector('meta[name="description"]')?.content ?? '',
  canonical: document.querySelector('link[rel="canonical"]')?.href ?? '',
  shareUrl: document.querySelector('meta[property="og:url"]')?.content ?? '',
  image: document.querySelector('meta[property="og:image"]')?.content ?? '',
  twitterImage: document.querySelector('meta[name="twitter:image"]')?.content ?? '',
  robots: document.querySelector('meta[name="robots"]')?.content ?? '',
}))
async function compare(s) {
  const live = await readHead()
  for (const [field, expected] of Object.entries(s.head)) {
    if (expected === live[field]) continue
    bad++
    console.error(`MISMATCH ${s.route} ${field}\n  static  ${expected}\n  runtime ${live[field]}`)
  }
}

const canonicalPages = pages.filter(s => s.head.canonical === canonicalUrl(s.route))
for (const s of pages) {
  const res = await page.goto(`${base}${s.route}?source=meta-parity#check`, { waitUntil: 'domcontentloaded' })
  if (!res?.ok() || !s.head.desc) {
    bad++
    console.error(`Missing HTTP 200 or description for ${s.route}`)
  }
  if (s.react) await page.waitForSelector('#root > *', { timeout: 6000 })
  if (s.head.canonical === canonicalUrl(s.route)) titles.add(s.head.title)
  await compare(s)
}

// Drive a same-document navigation so the destination can only get its metadata from useHead.
const about = pages.find(s => s.route === '/about/')
const contact = pages.find(s => s.route === '/contact/')
await page.goto(`${base}${about.route}`, { waitUntil: 'domcontentloaded' })
await page.waitForSelector('#root > *')
const documentUrl = new URL(`${base}${contact.route}?source=client#check`).href
await page.evaluate((url) => {
  history.pushState({ idx: 1 }, '', url)
  window.dispatchEvent(new PopStateEvent('popstate'))
}, documentUrl)
await page.waitForFunction((title) => document.title === title, {}, contact.head.title)
await compare(contact)

await browser.close()
if (titles.size !== canonicalPages.length) {
  bad++
  console.error(`duplicate canonical titles: ${canonicalPages.length - titles.size}`)
}
console.log(`meta-parity: ${pages.length} routes and same-document navigation, ${titles.size} unique canonical titles`)
console.log(bad ? `META_PARITY_FAIL ${bad}` : 'META_PARITY_PASS')
process.exit(bad ? 1 : 0)
