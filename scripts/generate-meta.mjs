// Post-build: bake per-route <title>/description/OG/Twitter meta into static
// HTML copies (dist/<route>/index.html) so social scrapers — which don't run
// JS — get the right card for every share. Bonus: real files mean GH Pages
// serves deep links with HTTP 200 instead of the 404 fallback.
// The sitemap is generated after the curated chapters replace the relevant routes.
//
// Reads content/*.json directly (same source the app loads through
// src/data/studio.ts) — content edits automatically flow into the sitemap
// and per-route share meta on the next build. Derivations come from
// src/data/content.ts, which Node imports as TypeScript (type stripping,
// Node ≥22.18), so slugs and validation match the app exactly.

import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildContent, describe, isV2, servicePath, validateContent } from '../src/data/content.ts'
import { BRAND, canonicalUrl, pageTitle as t, shareImagePath, slashPath } from '../src/lib/seo.ts'
import { escapeHtml as esc, shareTags } from './seo.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const content = (f) => JSON.parse(readFileSync(join(root, 'content', f), 'utf8'))

const docs = {
  works: content('works.json'),
  services: content('services.json'),
  people: content('people.json'),
  studio: content('studio.json'),
  redirects: existsSync(join(root, 'content', 'redirects.json')) ? content('redirects.json') : {},
}
if (!isV2(docs.studio)) {
  console.error('generate-meta: FAIL content/studio.json is not "schema": 2 (v1 content is retired on this branch)')
  process.exit(1)
}
// SPEC V26/C20: broken content fails `npm run build` here (postbuild)
const problems = validateContent(docs)
if (problems.length) {
  console.error(`generate-meta: FAIL content/*.json (SPEC V26/C20):\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
const c = buildContent(docs)
const dist = join(root, 'dist')
// deploy base path, mirrors vite.config.ts (SPEC V16 dual deploy)
const BASE = process.env.VITE_BASE ?? '/'
// site-root /media/... path → base-prefixed relative URL (for preloads)
const assetUrl = (p) => (p && p.startsWith('/media/') ? BASE + p.slice(1) : p)

// LCP preloads mirror each page's hero <img> srcset/sizes exactly, or the preload stops
// matching the picked source and double-downloads (or 404s on a rendition the role lacks)
const r800 = (u) => u.replace(/\.webp$/, '-p-800.webp')
const stillPreload = (u, sizes) => u && { href: u, srcset: `${assetUrl(r800(u))} 800w, ${assetUrl(u)} 1920w`, sizes }
const makerPreload = (u) => u && { href: u, srcset: `${assetUrl(u.replace(/\.webp$/, '-p-320.webp'))} 320w, ${assetUrl(u)} 800w`, sizes: '(max-width: 900px) 100vw, 420px' }

/** @type {Array<{path: string, title: string, desc: string, image?: string, preload?: {href: string, srcset: string, sizes: string}}>} */
const routes = [
  // descriptions: one helper per route type, shared with the pages (describe, src/data/content.ts)
  { path: '/', title: t(''), desc: describe.home(c), preload: stillPreload(c.heroClips[0]?.poster, '100vw') }, // HeroRotator
  { path: '/work', title: t('Work'), desc: describe.work(c) },
  { path: '/services', title: t('Art & Tech'), desc: describe.services(c) },
  { path: '/about', title: t('About'), desc: describe.about(c) },
  { path: '/contact', title: t('Contact'), desc: describe.contact(c) },
  ...c.works.map((w) => ({
    path: `/work/${w.slug}`,
    title: t(`${w.title} · Work`),
    desc: describe.case(w),
    image: shareImagePath(w.media?.still),
    preload: stillPreload(w.media?.still, '100vw'), // WorkDetail hero
  })),
  ...c.services.filter((s) => servicePath(s).startsWith('/services/')).map((s) => ({
    path: servicePath(s),
    title: t(`${s.label} · Service`),
    desc: describe.service(s),
    image: shareImagePath(s.still ?? s.img),
    preload: stillPreload(s.still ?? s.img, '(max-width: 1040px) 100vw, 50vw'), // ServiceReel poster
  })),
  ...c.people.map((p) => ({
    path: `/makers/${p.slug}`,
    title: t(`${p.name} · Maker`),
    desc: describe.maker(p),
    image: shareImagePath(p.photo),
    preload: p.photo && !p.photo.startsWith('data:') ? makerPreload(p.photo) : undefined, // MakerDetail portrait
  })),
]

let base = readFileSync(join(dist, 'index.html'), 'utf8')

/* Inline the stylesheet: at ~16KB transfer the whole file IS the critical
   CSS — removes the render-blocking request without any FOUC/layout risk.
   Also preload the primary latin font files so they load in parallel with
   the HTML instead of chaining behind CSS discovery. */
import { readdirSync } from 'node:fs'
const cssLink = base.match(/<link rel="stylesheet"[^>]*href="([^"]+\.css)"[^>]*>/)
if (cssLink) {
  const cssHref = cssLink[1]
  const cssFile = join(dist, cssHref.replace(/^.*\/assets\//, 'assets/'))
  const css = readFileSync(cssFile, 'utf8')
  base = base.replace(cssLink[0], `<style>${css}</style>`)
  const assetBase = cssHref.replace(/assets\/[^/]+$/, 'assets/')
  const fonts = readdirSync(join(dist, 'assets')).filter(
    (f) =>
      f.endsWith('.woff2') &&
      /^(anton-sc-latin-400-normal|poppins-latin-300-normal|cutive-mono-latin-400-normal)/.test(f), // SPEC C18 primary faces
  )
  const preloads = fonts
    .map((f) => `    <link rel="preload" as="font" type="font/woff2" crossorigin href="${assetBase}${f}" />`)
    .join('\n')
  base = base.replace('</title>', `</title>\n${preloads}`)
  console.log(`generate-meta: inlined ${Math.round(css.length / 1024)}KB CSS, preloaded ${fonts.length} fonts`)
}

function metaFor(r) {
  return (
    `<title>${esc(r.title)}</title>\n` +
    `    <meta name="description" content="${esc(r.desc)}" />\n` +
    `    ${shareTags({ ...r, image: r.image ?? shareImagePath() })}` +
    // LCP: hero media downloads in parallel with the JS bundle instead of
    // being discovered after React mounts
    (r.preload
      ? `\n    <link rel="preload" as="image" href="${esc(assetUrl(r.preload.href))}" imagesrcset="${esc(r.preload.srcset)}" imagesizes="${esc(r.preload.sizes)}" fetchpriority="high" />`
      : '')
  )
}

// strip the meta block the template carries, then inject the per-route one
function render(r) {
  let html = base
  html = html.replace(/<title>[\s\S]*?<\/title>/, '@@META@@')
  html = html.replace(/\n\s*<meta name="description"[^>]*\/>/, '')
  html = html.replace(/\n\s*<meta property="og:[^>]*\/>/g, '')
  html = html.replace(/\n\s*<meta name="twitter:[^>]*\/>/g, '')
  html = html.replace('@@META@@', () => metaFor(r))
  return html
}

let count = 0
for (const r of routes) {
  const target = r.path === '/' ? join(dist, 'index.html') : join(dist, r.path.slice(1), 'index.html')
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, render(r))
  count++
}

const notFound = render({ title: t('404'), desc: 'Page not found.', noindex: true })
  .replace(/<noscript>[\s\S]*?<\/noscript>/, `<noscript><h1>Page not found</h1><a href="${BASE}">Back to home</a></noscript>`)
writeFileSync(join(dist, '404.html'), notFound)

/* Retired URLs (SPEC C20, V28): every alias and content/redirects.json entry gets
   - a static stub for GH Pages: instant meta refresh + canonical to the live page, noindex
   - a 301 in firebase.json hosting.redirects (generated here, committed; Firebase applies
     redirects before static files and rewrites)
   Neither enters the sitemap. */
const redirects = Object.entries(c.redirects).sort(([a], [b]) => a.localeCompare(b))
// base-prefixed with a trailing slash: the real file on GH Pages, no extra 301 hop
const livePath = (p) => (p === '/' ? BASE : `${BASE}${p.slice(1)}/`)
for (const [from, to] of redirects) {
  const target = join(dist, from.slice(1), 'index.html')
  // validateContent already rejects this; checked against the route list so reruns over
  // the same dist (stubs already written) stay idempotent
  if (routes.some((r) => r.path === from)) {
    console.error(`generate-meta: FAIL redirect ${from} would overwrite a live page (SPEC C20)`)
    process.exit(1)
  }
  const href = livePath(to)
  const canonical = canonicalUrl(to)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(
    target,
    `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Moved — ${esc(BRAND)}</title>
<meta name="robots" content="noindex" />
<link rel="canonical" href="${esc(canonical)}" />
<meta http-equiv="refresh" content="0; url=${esc(href)}" />
<script>location.replace(${JSON.stringify(href)} + location.search + location.hash)</script>
</head>
<body><p>This page moved to <a href="${esc(href)}">${esc(href)}</a>.</p></body>
</html>
`,
  )
}
const fbPath = join(root, 'firebase.json')
const fb = JSON.parse(readFileSync(fbPath, 'utf8'))
const reEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const wanted = redirects.map(([from, to]) => ({ regex: `^${reEscape(from)}/?$`, destination: slashPath(to), type: 301 }))
if (JSON.stringify(fb.hosting.redirects ?? []) !== JSON.stringify(wanted)) {
  if (process.env.CI) {
    console.error('generate-meta: FAIL firebase.json hosting.redirects is stale — run `npm run build` locally and commit firebase.json (SPEC V28)')
    process.exit(1)
  }
  // keep the file's own key order (site, public, …); redirects sit just before rewrites
  const hosting = {}
  for (const [k, v] of Object.entries(fb.hosting)) {
    if (k === 'redirects') continue
    if (k === 'rewrites') hosting.redirects = wanted
    hosting[k] = v
  }
  if (!('redirects' in hosting)) hosting.redirects = wanted
  fb.hosting = hosting
  writeFileSync(fbPath, JSON.stringify(fb, null, 2) + '\n')
  console.log(`generate-meta: updated firebase.json hosting.redirects (${wanted.length}) — commit it`)
}
console.log(`generate-meta: ${redirects.length} redirect stubs + firebase.json 301s (SPEC V28)`)

console.log(`generate-meta: ${count} routes`)

/* WhatsApp drops og:images over ~600KB. Gate every unique image at build
   time so new content can't silently ship a preview that blanks there.
   Images are self-hosted now — stat the dist file directly; a missing
   rendition or oversize image fails the build. */
import { statSync } from 'node:fs'
const OG_IMAGE_LIMIT = 600 * 1024
const unique = [...new Set([shareImagePath(), ...routes.map((r) => r.image ?? shareImagePath())])]
let failed = false
for (const u of unique) {
  try {
    const size = statSync(join(dist, u.replace(/^\//, ''))).size
    if (size > OG_IMAGE_LIMIT) {
      console.error(`generate-meta: FAIL og:image ${Math.round(size / 1024)}KB > 600KB (WhatsApp drops it): ${u}`)
      failed = true
    }
  } catch {
    console.error(`generate-meta: FAIL og:image missing from dist: ${u}`)
    failed = true
  }
}
console.log(`generate-meta: og:image size gate — ${unique.length} images checked`)
if (failed) process.exit(1)
