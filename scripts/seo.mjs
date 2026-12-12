import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { BRAND, SITE_URL, canonicalUrl } from '../src/lib/seo.ts'

export const preview = process.env.SITE_NOINDEX === '1'
export const escapeHtml = (s) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
export const unescapeHtml = (s) => s.replaceAll('&lt;', '<').replaceAll('&quot;', '"').replaceAll('&amp;', '&')

export function shareTags({ title, desc, image, path, noindex = false }) {
  const url = path === undefined ? undefined : canonicalUrl(path)
  const card = new URL(image, SITE_URL).href
  const tag = (attr, name, value) => `<meta ${attr}="${name}" content="${escapeHtml(value)}">`
  return [
    tag('property', 'og:title', title),
    tag('property', 'og:description', desc),
    tag('property', 'og:type', 'website'),
    tag('property', 'og:site_name', BRAND),
    tag('property', 'og:image', card),
    ...(url ? [tag('property', 'og:url', url), `<link rel="canonical" href="${escapeHtml(url)}">`] : []),
    tag('name', 'twitter:card', 'summary_large_image'),
    tag('name', 'twitter:title', title),
    tag('name', 'twitter:description', desc),
    tag('name', 'twitter:image', card),
    ...(noindex || preview ? [tag('name', 'robots', 'noindex')] : []),
  ].join('\n    ')
}

export function writeSearchFiles(dist, files) {
  const pages = new Map()
  for (const file of files.filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8')
    const noindex = /<meta name="robots" content="noindex"/.test(html)
    if (preview && !noindex) throw Error(`Missing noindex on preview page ${relative(dist, file)}`)
    if (noindex) continue

    const path = '/' + relative(dist, dirname(file)).split('\\').join('/')
    const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)]
    const shareUrl = html.match(/<meta property="og:url" content="([^"]+)"/)?.[1]
    const image = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1]
    if (!file.endsWith('/index.html') || canonical.length !== 1 || canonical[0][1] !== shareUrl ||
      !shareUrl.startsWith(SITE_URL + '/') || !shareUrl.endsWith('/') ||
      !image?.startsWith(SITE_URL + '/') || !existsSync(join(dist, new URL(image).pathname))) {
      throw Error(`Missing or invalid search metadata on ${relative(dist, file)}`)
    }
    pages.set(canonicalUrl(path), shareUrl)
  }
  const urls = [...pages].filter(([url, target]) => url === target).map(([url]) => url).sort()
  const indexable = new Set(urls)
  for (const [url, target] of pages) {
    if (!indexable.has(target)) throw Error(`Canonical on ${url} does not resolve to an indexable page: ${target}`)
  }

  const sitemap = join(dist, 'sitemap.xml')
  const robots = join(dist, 'robots.txt')
  const policy = readFileSync(robots, 'utf8').replace(/^Sitemap:.*(?:\r?\n|$)/gm, '').trimEnd()
  if (preview) {
    rmSync(sitemap, { force: true })
    writeFileSync(robots, policy + '\n')
    return
  }
  writeFileSync(sitemap, [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls.map((url) => `  <url><loc>${escapeHtml(url)}</loc></url>`),
    '</urlset>',
    '',
  ].join('\n'))
  writeFileSync(robots, `${policy}\nSitemap: ${SITE_URL}/sitemap.xml\n`)
  console.log(`SEO_CHECK_PASS: ${urls.length} indexable canonical URLs`)
}
