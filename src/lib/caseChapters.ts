/**
 * Splits a case's own body copy into up to three chapters (brief, idea, the moment)
 * without rewriting it: every sentence is kept, in order.
 */
export function caseChapters(body: string[]): string[][] {
  const paras = body.map((p) => p.trim()).filter(Boolean)
  if (paras.length === 0) return []
  if (paras.length >= 3) return [[paras[0]], [paras[1]], paras.slice(2)]
  const sentences = (p: string) => p.split(/(?<=[.!?…])\s+(?=[A-Z0-9“"‘(À-ÿ])/u).filter(Boolean)
  if (paras.length === 2) {
    const s = sentences(paras[1])
    if (s.length < 2) return [[paras[0]], [paras[1]]]
    const cut = Math.ceil(s.length / 2)
    return [[paras[0]], [s.slice(0, cut).join(' ')], [s.slice(cut).join(' ')]]
  }
  const s = sentences(paras[0])
  if (s.length < 2) return [[paras[0]]]
  if (s.length === 2) return [[s[0]], [s[1]]]
  const a = Math.ceil(s.length / 3)
  const b = Math.ceil((s.length - a) / 2) + a
  return [[s.slice(0, a).join(' ')], [s.slice(a, b).join(' ')], [s.slice(b).join(' ')]].filter((c) => c[0])
}
