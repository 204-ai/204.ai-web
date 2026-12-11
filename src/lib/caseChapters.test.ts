import { describe, expect, it } from 'vitest'
import works from '../../content/works.json'
import { caseChapters } from './caseChapters'

const norm = (s: string) => s.replace(/\s+/g, ' ').trim()

describe('caseChapters', () => {
  it('keeps every word of every case, in order', () => {
    for (const w of works as Array<{ title: string; body?: string | string[] }>) {
      const body = Array.isArray(w.body) ? w.body : w.body ? [w.body] : []
      const out = caseChapters(body).flat().join(' ')
      expect(norm(out), w.title).toBe(norm(body.join(' ')))
      expect(caseChapters(body).length).toBeLessThanOrEqual(3)
    }
  })
})
