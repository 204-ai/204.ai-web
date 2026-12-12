export const SITE_URL = 'https://204.ai'
export const BRAND = '204 · NO-CONTENT'
export const DEFAULT_SHARE_IMAGE = '/media/204white-p-800.jpg'

export function slashPath(path: string) {
  return path.replace(/\/+$/, '') + '/'
}

export function canonicalUrl(path: string) {
  return SITE_URL + slashPath(path)
}

export function pageTitle(page: string) {
  return page ? `${page} — ${BRAND}` : `${BRAND} — Creative technology studio`
}

// Use the pipeline's JPEG rendition, which is checked against the share image size limit.
export function shareImagePath(source?: string, base = '/') {
  if (!source || source.startsWith('data:')) return DEFAULT_SHARE_IMAGE
  const path = source.startsWith(base) ? '/' + source.slice(base.length) : source
  return path.replace(/\.(?:png|jpe?g|webp|avif)$/i, '-p-800.jpg')
}
