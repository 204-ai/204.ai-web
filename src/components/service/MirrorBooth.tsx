import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import modesHtml from './mirror-modes.html?raw'
import './mirror-modes.css'
import styles from './MirrorBooth.module.css'

const BASE = import.meta.env.BASE_URL
const media = (f: string) => `${BASE}media/${f}`
const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ------------------------------------------------------------------ */
/* Magic Mirror opening: a 3D person in front of a mirror. The mouse   */
/* (or a tap) says where to walk, the arrows raise the arms, and the   */
/* reflection copies them as the creature you pick                      */
/* ------------------------------------------------------------------ */
type Look = 'particles' | 'skeleton' | 'monster' | 'penguin'
const LOOKS: { k: Look; label: string }[] = [
  { k: 'particles', label: 'Particles' }, { k: 'skeleton', label: 'Skeleton' }, { k: 'monster', label: 'Fluffy monster' }, { k: 'penguin', label: 'Penguin' },
]
type Api = { setLook: (l: Look) => void; arms: (c: 'up' | 'down' | 'left' | 'right') => void; dispose: () => void }

export function MirrorStage() {
  const section = useRef<HTMLElement>(null)
  const host = useRef<HTMLDivElement>(null)
  const api = useRef<Api | null>(null)
  const [look, setLook] = useState<Look>('particles')
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let gone = false
    import('./mirrorWorld').then(({ mountMirror }) => {
      if (gone || !host.current) return
      try { api.current = mountMirror(host.current, 'particles'); setReady(true) } catch { setFailed(true) }
    }).catch(() => setFailed(true))
    return () => { gone = true; api.current?.dispose(); api.current = null }
  }, [])
  useEffect(() => { api.current?.setLook(look) }, [look, ready])

  // arrow keys raise the arms while the mirror is on screen
  useEffect(() => {
    let onScreen = false
    const io = new IntersectionObserver(([e]) => { onScreen = e.intersectionRatio > 0.6 }, { threshold: [0, 0.6, 1] })
    if (section.current) io.observe(section.current)
    const key = (e: KeyboardEvent) => {
      if (!onScreen || e.altKey || e.metaKey || e.ctrlKey) return
      const cmd = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' } as const)[e.key as 'ArrowUp']
      if (!cmd) return
      const t = e.target as HTMLElement
      if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return
      e.preventDefault(); api.current?.arms(cmd)
    }
    addEventListener('keydown', key)
    return () => { io.disconnect(); removeEventListener('keydown', key) }
  }, [])

  const press = (c: 'up' | 'down' | 'left' | 'right') => api.current?.arms(c)
  return (
    <section ref={section} className={styles.mirrorSection} aria-label="Magic Mirror: walk a figure in front of the mirror and watch the reflection change">
      <div ref={host} className={styles.world} />
      {failed && <img className={styles.fallback} src={media('mm-identity-poster-4da125.webp')} alt="Magic Mirror installation" />}
      <p className={styles.hint} aria-hidden="true">
        <span className={styles.hintWide}>Move the mouse to walk · arrow keys raise the arms</span>
        <span className={styles.hintTouch}>Tap the floor to walk · arrows raise the arms</span>
      </p>
      <div className={styles.pad} role="group" aria-label="Raise or lower the arms">
        <button type="button" onClick={() => press('left')} aria-label="Raise or lower the left arm">◀</button>
        <div><button type="button" onClick={() => press('up')} aria-label="Raise both arms">▲</button><button type="button" onClick={() => press('down')} aria-label="Lower both arms">▼</button></div>
        <button type="button" onClick={() => press('right')} aria-label="Raise or lower the right arm">▶</button>
      </div>
      <div className={styles.looks} role="group" aria-label="Choose what the reflection turns into">
        {LOOKS.map((l) => (
          <button key={l.k} type="button" aria-pressed={l.k === look} onClick={() => setLook(l.k)}>{l.label}</button>
        ))}
      </div>
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Magic Mirror page body: playlist, what's included, six ways to play */
/* ------------------------------------------------------------------ */
const PIECES = [
  { k: 'overview', title: 'Overview', small: 'One system, many experiences', label: 'One system, many experiences', desc: 'A narrated tour of the Magic Mirror and what it can do', poster: 'mm-overview-poster-7b9b3e.webp', video: 'site/home-assets-mirror-overview-2f1f4de6a7ce.mp4' },
  { k: 'brain', title: 'Brain Mirror', small: 'With MuLabs', label: 'With MuLabs', desc: 'Brain activity drives responsive live visuals', poster: 'mm-brain-poster-f7a731.webp', video: 'site/home-assets-mirror-brain-e68a6682b704.mp4' },
  { k: 'fluxrt', title: 'FluxRT', small: 'Live prompt changes', label: 'Live prompt changes', desc: 'Styles change live as the prompt changes, here with dance capture', poster: 'mm-fluxrt-prompt-poster-68a87e.webp', video: 'site/home-assets-mirror-fluxrt-prompt-reel-558713686077.mp4' },
  { k: 'identity', title: 'Transformation', small: 'Character and style', label: 'Character and style', desc: 'Guests become alternate versions of themselves in real time', poster: 'mm-identity-poster-4da125.webp', video: 'sd-mirror-1-dc2a2b.mp4' },
  { k: 'living', title: 'Living Paintings', small: 'Step inside the artwork', label: 'Step inside the artwork', desc: 'Participants step inside and animate iconic or branded artworks', poster: 'mm-living-poster-ca2e71.webp', video: 'site/home-assets-mirror-living-96dbea89ac7a.mp4' },
  { k: 'spaces', title: 'Responsive spaces', small: 'Touch, motion and visuals', label: 'Touch, motion and visuals', desc: 'Movement influences the surrounding visual environment', poster: 'mm-spaces-poster-dd4931.webp', video: 'sd-mirror-3-14cec0.mp4' },
]
const INCLUDED = [
  ['Touch Prompting', 'Guests or your team change the look from a touch screen, live.'],
  ['Custom-trained Styles (LoRA)', 'Looks trained on your brand, an artist or a campaign world.'],
  ['Custom frames', 'A mirror frame or projection shaped around your space.'],
  ['Mirror App Control', 'Run the show from a phone or tablet on site.'],
]

export function MirrorSections({ works }: { works: ReactNode }) {
  const [i, setI] = useState(4)
  const p = PIECES[i]
  return (
    <>
      <section className={styles.block}>
        <h2 className={styles.h32}>Ways to use it</h2>
        <div className={styles.playlist}>
          <div>
            <div className={styles.player}>
              <video key={p.k} src={media(p.video)} poster={media(p.poster)} autoPlay muted loop playsInline controls={false} />
              <span className={styles.playerShade} aria-hidden="true" />
            </div>
            <div className={styles.caption}>
              <div><p className={styles.mono}>{p.label}</p><p className={styles.capTitle}>{p.title}</p></div>
              <p className={styles.capDesc}>{p.desc}</p>
            </div>
          </div>
          <div className={styles.tabs} role="group" aria-label="Magic Mirror playlist">
            {PIECES.map((x, n) => (
              <button key={x.k} type="button" aria-pressed={n === i} onClick={() => setI(n)}>
                <img src={media(x.poster)} alt="" loading="lazy" />
                <strong>{x.title}</strong><small>{x.small}</small>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.block}>
        <h2 className={styles.h32}>What's included</h2>
        <div className={styles.included}>
          <ol>{INCLUDED.map(([t, d], n) => <li key={t}><span>0{n + 1}</span><strong>{t}</strong><p>{d}</p></li>)}</ol>
          <img src={media('mm-included-cb6904.webp')} alt="A visitor raises his arms and the Magic Mirror paints him as a figure in the artwork, at Francisco Carolinum" loading="lazy" />
        </div>
      </section>

      <section className={`${styles.block} mm-modes`} aria-labelledby="mm-modes-title">
        <div className={styles.modesHead}>
          <h2 id="mm-modes-title" className={styles.h32}>One system. Six ways to play.</h2>
          <p>Point at a scene to see how the installation responds.</p>
        </div>
        <div className={styles.modes} dangerouslySetInnerHTML={{ __html: modesHtml }} />
      </section>

      <section className={styles.block}>
        <h2 className={styles.h20}>Selected work</h2>
        <div className={styles.workCols}>{works}</div>
      </section>
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Magic Booth opening: a phone counts down, flashes, and a framed     */
/* print slides out; three in a row, fanned out on either side         */
/* ------------------------------------------------------------------ */
const FRAMES = ['mb-frame-1-d27786.webp', 'mb-frame-2-8b9988.webp', 'mb-frame-3-6d40f2.webp', 'mb-frame-4-1faf21.webp', 'mb-frame-5-d7ae8f.webp', 'mb-frame-6-ec1a59.webp']
const SLOTS = [{ x: -1, r: -7 }, { x: 1, r: 6 }, { x: -1.75, r: 3 }]

export function BoothStage() {
  const section = useRef<HTMLElement>(null)
  const [round, setRound] = useState(0)      // which set of three
  const [shot, setShot] = useState(-1)       // 0..2 while shooting
  const [count, setCount] = useState<number | null>(null)
  const [flash, setFlash] = useState(0)
  const [printing, setPrinting] = useState<number | null>(null) // the print sliding out of the slot
  const [out, setOut] = useState<number[]>([])                  // prints already on the table
  const timers = useRef<number[]>([])
  const busy = shot >= 0
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)) }

  const run = (r: number) => {
    const fast = reduced(), step = fast ? 300 : 4200
    setOut([]); setRound(r)
    for (let k = 0; k < 3; k++) {
      const t0 = k * step
      later(() => { setShot(k); setCount(3) }, t0)
      later(() => setCount(2), t0 + (fast ? 0 : 550))
      later(() => setCount(1), t0 + (fast ? 0 : 1100))
      later(() => { setCount(null); setFlash((f) => f + 1) }, t0 + (fast ? 0 : 1650))
      later(() => setPrinting(k), t0 + (fast ? 10 : 1900))
      later(() => { setPrinting(null); setOut((o) => [...o, k]) }, t0 + (fast ? 20 : 3900))
    }
    later(() => setShot(-1), 3 * step)
  }
  const again = () => { if (!busy) run(round + 1) }

  useEffect(() => {
    const el = section.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); window.setTimeout(() => run(0), 500) } }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const photo = (k: number) => FRAMES[(round * 3 + k) % FRAMES.length]

  return (
    <section ref={section} className={styles.boothSection} aria-label="Magic Booth: three portraits, printed">
      <img className={styles.boothBg} src={media('mm-photo-booth-poster-8549e6.webp')} alt="" aria-hidden="true" />
      <div className={styles.boothStage}>
        <div className={styles.booth}>
          <div className={styles.cam}>
            <span className={styles.lens} aria-hidden="true" />
            <span className={styles.count} aria-live="polite">{count ?? ''}</span>
            <span key={flash} className={`${styles.camFlash} ${flash ? styles.camFlashOn : ''}`} aria-hidden="true" />
            <span className={styles.camLabel} aria-hidden="true">204 · Magic Booth</span>
          </div>
          <div className={styles.slot} aria-hidden="true">
            <div className={styles.outlet}>
              {printing !== null && <img key={`${round}-${printing}`} className={`${styles.print} ${styles.printing}`} src={media(photo(printing))} alt="" />}
            </div>
          </div>
          <div className={styles.pile} aria-hidden="true">
            {out.map((k) => (
              <img key={`${round}-${k}`} className={`${styles.print} ${styles.landed}`} src={media(photo(k))} alt=""
                style={{ '--x': SLOTS[k].x, '--r': `${SLOTS[k].r}deg` } as CSSProperties} />
            ))}
          </div>
        </div>
        <button type="button" className={styles.shutter} onClick={again} disabled={busy}>
          {busy ? `Printing ${shot + 1} of 3` : 'Print three more'}
        </button>
      </div>
      <span key={`f${flash}`} className={`${styles.roomFlash} ${flash ? styles.roomFlashOn : ''}`} aria-hidden="true" />
    </section>
  )
}

/* ------------------------------------------------------------------ */
/* Magic Booth page body: the reel and the three steps                 */
/* ------------------------------------------------------------------ */
const WHEELS = [
  ['mb-step-fire-884783.webp', 'mb-step-punk-935afd.webp', 'mb-step-stage-9ed343.webp'],
  ['mb-step-crystal-069e90.webp', 'mb-step-porcelain-0f38f5.webp', 'mb-step-aurora-a4a732.webp'],
  ['mb-step-ink-8c2ff9.webp', 'mb-step-lantern-15c289.webp', 'mb-step-mountain-062250.webp'],
]

export function BoothSections() {
  const [posing, setPosing] = useState(false)
  const [spin, setSpin] = useState(0)
  const [stops, setStops] = useState([0, 0, 0])
  const [printed, setPrinted] = useState(0)
  const hold = useRef(0)
  const pose = useRef<HTMLVideoElement>(null)

  const spinNow = () => {
    setSpin((s) => s + 1)
    setStops([0, 1, 2].map(() => (Math.random() * 3) | 0))
    setPrinted(0)
  }
  const startHold = () => { clearTimeout(hold.current); hold.current = window.setTimeout(spinNow, 1000) }
  const endHold = () => clearTimeout(hold.current)
  const togglePose = () => {
    const v = pose.current
    if (!v) return
    if (v.paused) { v.play().catch(() => {}); setPosing(true) } else { v.pause(); setPosing(false) }
  }
  const prints = spin ? WHEELS.map((w, k) => w[stops[k]]) : ['mb-step-print-d1245c.webp']
  const shown = prints[(printed - 1 + prints.length) % prints.length]

  return (
    <>
      <div className={styles.boothVideo}>
        <video src={media('site/home-assets-mirror-photo-booth-c4ba8732d308.mp4')} poster={media('mm-photo-booth-poster-8549e6.webp')} controls playsInline preload="none" aria-label="Magic Booth at Standvirtual" />
      </div>
      <ol className={styles.steps}>
        <li>
          <span className={styles.stepN}>01 / Capture</span>
          <h3>Strike a pose.</h3>
          <div className={styles.stepBox}>
            <img src={media('mb-step-pose-8f8c55.webp')} alt="A Standvirtual guest raises both hands to her hair as she poses for the booth" loading="lazy" />
            <video ref={pose} src={media('site/home-assets-booth-steps-pose-loop-9b22c6be7ea2.mp4')} muted loop playsInline preload="none" aria-hidden="true" style={{ opacity: posing ? 1 : 0 }} />
            <button type="button" className={styles.play} onClick={togglePose} aria-label={posing ? 'Pause the pose loop' : 'Play the pose loop'}>{posing ? '❚❚' : '▶'}</button>
          </div>
          <p>Step up to the camera and make it your own. No app needed.</p>
        </li>
        <li>
          <span className={styles.stepN}>02 / Transform</span>
          <h3>Spin the styles.</h3>
          <div className={`${styles.stepBox} ${styles.wheelsBox}`}>
            <button type="button" className={styles.align} onPointerDown={startHold} onPointerUp={endHold} onPointerLeave={endHold}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); spinNow() } }} aria-label="Hold for one second to capture and spin three styles">
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="24" cy="24" r="21" strokeDasharray="4 4" /><circle cx="17" cy="21" r="1" /><circle cx="31" cy="21" r="1" /><path d="M17 29q7 8 14 0" /></svg>
              <span>Align and hold</span>
            </button>
            <div className={styles.wheels} aria-hidden="true">
              {WHEELS.map((w, k) => (
                <div key={k} className={styles.wheel}>
                  <div key={spin} className={`${styles.wheelStrip} ${spin ? styles.spinning : ''}`} style={{ '--stop': stops[k], '--d': `${1.1 + k * 0.35}s` } as CSSProperties}>
                    {[...w, ...w, ...w].map((src, j) => <img key={j} src={media(src)} alt="" loading="lazy" />)}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <p>Match the face to the target for one second to capture the pose and spin three styles.</p>
        </li>
        <li>
          <span className={styles.stepN}>03 / Print</span>
          <h3>Fresh off the press.</h3>
          <div className={`${styles.stepBox} ${styles.printBox}`}>
            <button type="button" className={styles.lever} onClick={() => setPrinted((p) => p + 1)} aria-label="Pull the lever to print the photo">
              <svg viewBox="68 66 193 232" aria-hidden="true">
                <rect x="82" y="118" width="74" height="150" rx="3" fill="#b9ad98" />
                <rect x="113" y="132" width="10" height="104" rx="5" fill="#16110e" />
                <g className={styles.arm} key={printed}>
                  <line x1="118" y1="214" x2="183" y2="101" stroke="#a89885" strokeWidth="8" strokeLinecap="round" />
                  <circle cx="183" cy="101" r="17" fill="#c47b3d" stroke="#000" strokeOpacity=".35" />
                  <circle cx="177" cy="95" r="5" fill="#fff" opacity=".35" />
                </g>
                <rect x="109" y="208" width="18" height="14" rx="3" fill="#2a211c" />
              </svg>
              <span>Pull to print</span>
            </button>
            <div key={printed} className={styles.printPaper}>
              <img src={media(shown)} alt="A printed portrait from the booth" loading="lazy" />
            </div>
          </div>
          <p>Pull again to print the portraits from the reels, one at a time.</p>
        </li>
      </ol>
    </>
  )
}
