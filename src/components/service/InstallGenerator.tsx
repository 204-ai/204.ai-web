import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { slugify, type Work } from '../../data/content'
import { CONTENT } from '../../data/studio'
import { usePauseWhenHidden } from '../../hooks/useAmbientVideo'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import styles from './InstallGenerator.module.css'

/** what we can build with, the words that point to it, and the closest thing we have made */
const TECH = [
  { k: 'mirror', name: 'Magic Mirror', noun: 'Mirror', words: 'mirror reflection face portrait character costume transform yourself identity guests party brand launch gala ghost spirit',
    line: (p: string) => `Guests step up to a large screen and see themselves restyled as part of ${p}, live.`, work: ['Hulaween', 'Hulaween'], from: ['Hulaween', 'Delulu', 'KBC'] },
  { k: 'booth', name: 'Magic Booth', noun: 'Portrait Booth', words: 'photo picture souvenir print take home keepsake wedding birthday poster selfie memory',
    line: () => 'Each guest leaves with a printed portrait or a QR code to their digital one.', work: ['Motel X', 'MOTELX'], from: ['Motel X', 'Delulu'] },
  { k: 'visuals', name: 'Live Visuals', noun: 'Light Set', words: 'music dj concert festival club dance party band sound rave night beat techno stage',
    line: (p: string) => `A visual artist plays the room live, with visuals for ${p} that react to the music and the crowd.`, work: ['Tkeshii', 'Tkeshii'], from: ['Tkeshii', 'Synesthesia', 'Vibra'] },
  { k: 'mapping', name: 'Projection mapping', noun: 'Facade', words: 'building facade wall city street outdoor architecture church castle house façade bridge square',
    line: (p: string) => `The building itself becomes the screen: ${p} grows across the walls, cut to the shape of the architecture.`, work: ['Yard × Scenarios', 'Yard × Scenarios'], from: ['Yard × Scenarios', 'Sensoria'] },
  { k: 'augart', name: 'Augmented Art', noun: 'Living Canvas', words: 'painting museum gallery art mural history heritage artist canvas exhibition collection culture',
    line: () => 'An existing artwork starts to move, animated in place so the original stays the star.', work: ['Rare Effect', 'Rare Effect'], from: ['Rare Effect', 'M. K. Čiurlionis — Trail of Angels'] },
  { k: 'dome', name: '360° Dome', noun: 'Dome', words: 'immersive dome space stars sky planet universe forest nature ocean underwater meditation calm dream eclipse',
    line: (p: string) => `Visitors lie back under a dome while ${p} wraps all the way around them.`, work: ['Texas Eclipse', 'Texas Eclipse'], from: ['Texas Eclipse'] },
  { k: 'eeg', name: 'EEG Brain Mirror', noun: 'Mind Mirror', words: 'brain mind think focus calm wellness science health meditation mood emotion feeling neuro',
    line: () => 'A light headset reads brain activity, and the visuals shift as people relax or focus.', work: ['1N: EEG Mirror', '1N: EEG Mirror'], from: ['1N — EEG Mirror'] },
  { k: 'touch', name: 'Magic Touch', noun: 'Touch Garden', words: 'touch kids children play hands plants garden family interactive game school learn flowers green',
    line: () => 'Touching real plants sets off creatures that bloom across the walls and ceiling above.', work: ['Vagabond', 'Vagabond'], from: ['Vagabond'] },
  { k: 'portal', name: 'Future Portal', noun: 'Gate', words: 'future time conference booth stand corporate tech summit expo trade fair 2050 innovation startup company launch product car',
    line: () => 'Each guest steps through a gate and sees their own version of the future, generated on the spot.', work: ['Oddsgate', 'Oddsgate'], from: ['Oddsgate'] },
  { k: 'room', name: 'Immersive Room', noun: 'Room', words: 'room basement club sound immersive sensory space art gallery dark warehouse cave tunnel',
    line: (p: string) => `A whole room turned into ${p}: AI imagery, sound and light working together around the visitors.`, work: ['NFC: Moodscape', 'NFC: Moodscape'], from: ['NFC: Moodscape', 'Sensoria'] },
]
const BG = ['sd-custom-1-aeb70c.mp4', 'sd-mirror-1-dc2a2b.mp4', 'sd-vfx-1-d26281.mp4', 'sd-booth-1-278aa2.mp4', 'sd-augart-1-4c8a2b.mp4']
  .map((f) => `${import.meta.env.BASE_URL}media/${f}`)
const MOODS = ['Midnight', 'Golden', 'Electric', 'Quiet', 'Wild', 'Velvet', 'Neon', 'Slow', 'Glass', 'Second']
const EXAMPLES = ['forest wedding', 'car launch in a garage', 'museum late night', 'techno festival', 'kids science fair', 'tech conference stand']

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
function suggest(raw: string) {
  const text = raw.toLowerCase()
  const words = text.match(/[a-zà-ÿ0-9]+/g) ?? []
  const scored = TECH.map((t, n) => ({ t, n, score: t.words.split(' ').filter((w) => words.some((u) => u === w || u === `${w}s` || u === `${w}es` || w === `${u}s`)).length }))
    .sort((a, b) => b.score - a.score || ((hash(text) + a.n) % 3) - ((hash(text) + b.n) % 3))
  const fallback = [TECH[0], TECH[3], TECH[5]]
  const lead = scored[0].score ? scored[0].t : fallback[hash(text) % 3]
  const second = scored.find((x) => x.score && x.t !== lead)?.t ?? (lead.k === 'booth' ? TECH[0] : TECH[1])
  const phrase = raw.trim().replace(/\s+/g, ' ')
  const first = words.find((w) => w.length > 2) ?? 'Night'
  const title = `The ${MOODS[hash(text) % MOODS.length]} ${first[0].toUpperCase()}${first.slice(1)} ${lead.noun}`
  return { title, lead, second, text: `${lead.line(`“${phrase}”`)} ${second.line(`“${phrase}”`)}` }
}

/** four pictures from past work with the same feel: two for the lead idea, two for the second */
function picturesFor(r: ReturnType<typeof suggest>, seed: number) {
  const byTitle = (t: string) => CONTENT.works.find((w: Work) => w.title === t)
  const take = (titles: string[], n: number, offset: number) => {
    const works = titles.map(byTitle).filter((w): w is Work => !!w)
    const out: { src: string; title: string; slug: string }[] = []
    for (let k = 0; out.length < n && k < n * 4; k++) {
      const w = works[k % works.length]
      if (!w) break
      const pool = [w.media?.still, ...(w.gallery ?? [])].filter((x): x is string => !!x)
      const src = pool[(seed + offset + Math.floor(k / works.length) * 3) % pool.length]
      if (src && !out.some((o) => o.src === src)) out.push({ src, title: w.title.replace(/(: | — ).*/, ''), slug: w.slug })
    }
    return out
  }
  return [...take(r.lead.from, 2, 0), ...take(r.second.from, 2, 5)]
}

/** Custom Installations: type a few words, get an installation idea built from what we have */
export function InstallGenerator() {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState<ReturnType<typeof suggest> | null>(null)
  const timer = useRef(0)
  const [clip, setClip] = useState(0)
  const background = useRef<HTMLVideoElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  usePauseWhenHidden(background, !reducedMotion)
  const go = (value = q) => {
    if (!value.trim()) return
    setQ(value); setBusy(true); clearTimeout(timer.current)
    timer.current = window.setTimeout(() => { setOut(suggest(value)); setBusy(false) }, 650)
  }
  return (
    <section className={styles.gen} aria-label="Installation generator">
      {/* a darkened loop of our installations behind the generator, one clip after another */}
      {!reducedMotion && <video ref={background} key={clip} className={styles.bg} src={BG[clip]} autoPlay muted playsInline onEnded={() => setClip((c) => (c + 1) % BG.length)} aria-hidden="true" />}
      <span className={styles.bgShade} aria-hidden="true" />
      <div className={styles.inner}>
        <p className={styles.kicker}>/ installation generator</p>
        <h2 className={styles.ask}>Describe your event in a few words.</h2>
        <form className={styles.form} onSubmit={(e) => { e.preventDefault(); go() }}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="a place, a crowd, a mood…" aria-label="Describe your event" maxLength={80} />
          <button type="submit" disabled={!q.trim() || busy}>{busy ? 'Thinking…' : 'Suggest'}</button>
        </form>
        <div className={styles.examples}>
          {EXAMPLES.map((e) => <button key={e} type="button" onClick={() => go(e)}>{e}</button>)}
        </div>
        <div className={styles.result} aria-live="polite">
          {busy && <p className={styles.scramble} aria-hidden="true">mirror · dome · facade · light · touch · portrait</p>}
          {out && !busy && (
            <article className={styles.card}>
              <p className={styles.kicker}>Our suggestion</p>
              <h3>{out.title}</h3>
              <p className={styles.body}>{out.text}</p>
              <div className={styles.meta}>
                <div><span>Built from</span><ul>{[out.lead, out.second].map((t) => <li key={t.k}>{t.name}</li>)}</ul></div>
                <div><span>Closest thing we’ve made</span><Link to={`/work/${slugify(out.lead.work[0])}`}>{out.lead.work[1]} →</Link></div>
              </div>
              <Link className={styles.cta} to="/contact">Build this with us</Link>
            </article>
          )}
          {out && !busy && (
            <div className={styles.drops} key={out.title}>
              <p className={styles.kicker}>Same vibe, from our work</p>
              <div className={styles.pics}>
                {picturesFor(out, hash(out.title)).map((p, n) => (
                  <Link key={p.src} to={`/work/${p.slug}`} className={styles.pic} style={{ ['--n' as string]: n, ['--r' as string]: `${[-4, 3, -2, 5][n]}deg` }}>
                    <img src={p.src} alt="" loading="lazy" />
                    <span>{p.title}</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
