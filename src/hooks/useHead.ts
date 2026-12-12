import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { BRAND, SITE_URL, canonicalUrl, pageTitle, shareImagePath } from '../lib/seo'

function setMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.content = content
}

// SPEC V10 / I.seo: every route sets unique title + description; og/twitter
// tags follow so shares carry the right card. (Static per-route HTML for
// non-JS scrapers is generated at build time by scripts/generate-meta.mjs.)
// Pass the bare page name — the brand suffix is appended HERE, in one place
// (empty string = home, which leads with the brand instead).
export function useHead(page: string, description: string, rawImage?: string, missing = false) {
  const { pathname } = useLocation()
  const title = pageTitle(page)
  const image = new URL(shareImagePath(rawImage, import.meta.env.BASE_URL), SITE_URL).href
  const url = canonicalUrl(pathname)
  useEffect(() => {
    document.title = title
    setMeta('name', 'description', description)
    setMeta('property', 'og:title', title)
    setMeta('property', 'og:description', description)
    setMeta('property', 'og:image', image)
    setMeta('property', 'og:site_name', BRAND)
    setMeta('property', 'og:type', 'website')
    setMeta('name', 'twitter:card', 'summary_large_image')
    setMeta('name', 'twitter:title', title)
    setMeta('name', 'twitter:description', description)
    setMeta('name', 'twitter:image', image)

    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (missing) {
      canonical?.remove()
      document.querySelector('meta[property="og:url"]')?.remove()
    } else {
      if (!canonical) {
        canonical = document.createElement('link')
        canonical.rel = 'canonical'
        document.head.appendChild(canonical)
      }
      canonical.href = url
      setMeta('property', 'og:url', url)
    }

    if (missing || __SITE_NOINDEX__) setMeta('name', 'robots', 'noindex')
    else document.querySelector('meta[name="robots"]')?.remove()
  }, [title, description, image, url, missing])
}
