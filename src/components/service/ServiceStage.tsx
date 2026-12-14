import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useDocumentHidden } from '../../hooks/useDocumentHidden'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import type { Work } from '../../data/content'
import styles from './ServiceStage.module.css'

const BASE = import.meta.env.BASE_URL
const media = (p: string) => `${BASE}media/${p}`
const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** 0 → 1 as the page scrolls through the first `span` px of a pinned section */
function useScrollProgress(ref: React.RefObject<HTMLElement | null>) {
  const [t, setT] = useState(reduced() ? 1 : 0)
  useEffect(() => {
    if (reduced()) return
    let raf = 0
    const read = () => {
      raf = 0
      const el = ref.current
      if (!el) return
      const span = Math.max(1, el.offsetHeight - innerHeight)
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / span))
      setT(p)
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(read) }
    read()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf) }
  }, [ref])
  return t
}

type Film = { key: string; label: string; still: string; mp4?: string; youtube?: string; sub?: string; logo?: string }

/** Animation & Film (Figma 164:4653 → 164:4832): curtains part on scroll to show the screen;
 *  the showreel plays first, the thumbnails switch to each film, and one button turns the sound on and off. */
export function CurtainStage({ works, allWorks, menu }: { works: Work[]; allWorks: Work[]; menu?: Film[] }) {
  const section = useRef<HTMLElement>(null)
  const t = useScrollProgress(section)
  const ease = menu ? 1 : 1 - Math.pow(1 - Math.min(1, t / 0.8), 3)
  const films: Film[] = menu ?? [
    { key: 'reel', label: 'Overview', still: media('af-showreel-poster-726435.webp'), mp4: media('site/home-assets-204-production-reel-0951c9596560.mp4') },
    ...['remember', 'm-k-ciurlionis-trail-of-angels', 'shower-thoughts', 'talent-in-limbo', 'thorneshade']
      .map((slug) => works.find((w) => w.slug === slug) ?? allWorks.find((w) => w.slug === slug))
      .filter((w): w is Work => !!w?.youtube?.length).map((w) => ({
      key: w.slug, label: w.title.replace(/^M\. K\. /, '').replace(/(: | — ).*/, ''), still: w.media?.still ?? '', youtube: w.youtube![0],
    })),
  ]
  const [i, setI] = useState(0)
  const [sound, setSound] = useState(false)
  const hidden = useDocumentHidden()
  const reducedMotion = usePrefersReducedMotion()
  const frame = useRef<HTMLIFrameElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const film = films[i]
  const [glitch, setGlitch] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const timers = useRef<number[]>([])
  const pick = (k: number) => {
    if (k === i) return
    timers.current.forEach(clearTimeout)
    if (reduced()) { setI(k); return }
    setGlitch((g) => g + 1)
    timers.current = [window.setTimeout(() => setI(k), 190), window.setTimeout(() => setGlitch((g) => -Math.abs(g)), 430)]
  }
  // a faint, constant TV static, much quieter than on Productions; louder for a moment when the channel changes
  useEffect(() => {
    const c = canvas.current
    if (!c || reduced()) return
    const ctx = c.getContext('2d')!
    c.width = 192; c.height = 108
    const img = ctx.createImageData(c.width, c.height), px = img.data
    let raf = 0, last = 0
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      if (now - last < 70) return
      last = now
      const r = c.getBoundingClientRect()
      if (r.bottom < 0 || r.top > innerHeight) return
      for (let k = 0; k < px.length; k += 4) { const v = (Math.random() * 255) | 0; px[k] = px[k + 1] = px[k + 2] = v; px[k + 3] = 255 }
      const y = (Math.random() * c.height) | 0
      for (let row = y; row < Math.min(c.height, y + 3); row++) for (let x = 0; x < c.width; x++) { const q = (row * c.width + x) * 4; px[q] = px[q + 1] = px[q + 2] = 220 }
      ctx.putImageData(img, 0, 0)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])

  useEffect(() => {
    if (video.current) video.current.muted = !sound
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: sound ? 'unMute' : 'mute', args: [] }), '*')
  }, [sound, i])

  useEffect(() => {
    const clip = video.current
    if (!clip) return
    if (hidden) clip.pause()
    else if (!reducedMotion) clip.play().catch(() => {})
  }, [hidden, reducedMotion, film.key])

  const open = ease > 0.98
  return (
    <section ref={section} className={menu ? styles.menuSection : styles.curtainSection} aria-label={menu ? 'Brand films' : 'Animation and film reel'}>
      <div className={styles.pin}>
        <div className={styles.stage}>
          <div className={`${styles.tv} ${glitch > 0 ? styles.glitch : ''}`}>
            {film.mp4 ? (
              <video ref={video} key={film.key} src={film.mp4} poster={film.still} controls={reducedMotion} muted={!sound} loop playsInline preload="metadata" />
            ) : (
              <iframe
                ref={frame}
                key={film.key}
                title={film.label}
                src={`https://www.youtube-nocookie.com/embed/${film.youtube}?autoplay=1&mute=${sound ? 0 : 1}&enablejsapi=1&playsinline=1&rel=0&modestbranding=1&loop=1&playlist=${film.youtube}`}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            )}
            <span className={styles.scan} aria-hidden="true" />
            <canvas ref={canvas} className={styles.static} aria-hidden="true" />
            <span className={styles.tear} aria-hidden="true"><i /><i /><i /></span>
          </div>
          <div className={styles.films}>
            {menu ? (
              <div className={styles.brandMenu} role="tablist" aria-label="Choose a brand">
                {films.map((f, k) => (
                  <button key={f.key} type="button" role="tab" className={styles.brand} aria-selected={k === i} onClick={() => pick(k)}>
                    {f.logo ? <img className={styles.brandLogo} src={f.logo} alt={f.label} /> : <strong>{f.label}</strong>}<small>{f.sub}</small>
                  </button>
                ))}
              </div>
            ) : (
              <div className={styles.filmList} role="group" aria-label="Choose a film">
                {films.map((f, k) => (
                  <button key={f.key} type="button" className={styles.film} aria-pressed={k === i} onClick={() => pick(k)}>
                    <span className={styles.filmImg}><img src={f.still} alt="" loading="lazy" /></span>
                    <span className={styles.filmName}>{f.label}</span>
                  </button>
                ))}
              </div>
            )}
            <button type="button" className={styles.sound} aria-pressed={sound} onClick={() => setSound((s) => !s)}>
              <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>{sound ? 'Sound on' : 'Sound off'}
            </button>
          </div>
        </div>
        {!menu && <>
          <img className={`${styles.curtain} ${styles.left}`} src={media('aa-curtain-l-4bd548.webp')} alt="" aria-hidden="true"
            style={{ transform: `translate3d(${-ease * 83}%,0,0)`, pointerEvents: open ? 'none' : undefined }} />
          <img className={`${styles.curtain} ${styles.right}`} src={media('aa-curtain-r-6dc6f8.webp')} alt="" aria-hidden="true"
            style={{ transform: `translate3d(${ease * 80}%,0,0)`, pointerEvents: open ? 'none' : undefined }} />
        </>}
      </div>
    </section>
  )
}

/** Augmented Art (Figma 164:4216): on scroll the room goes dark and the animation plays over the painting;
 *  the pointer is a light you move around to see it. */
export function LightStage() {
  const section = useRef<HTMLElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const overlay = useRef<HTMLVideoElement>(null)
  const hidden = useDocumentHidden()
  const reducedMotion = usePrefersReducedMotion()
  useEffect(() => {
    const clip = overlay.current
    if (!clip) return
    if (hidden || reducedMotion) clip.pause()
    else clip.play().catch(() => {})
  }, [hidden, reducedMotion])
  const t = useScrollProgress(section)
  const dark = Math.min(1, Math.max(0, (t - 0.05) / 0.6))
  const [pos, setPos] = useState({ x: 52.6, y: 47, on: false })

  const move = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect()
    setPos({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100, on: true })
  }
  const vars = { '--dark': dark, '--lx': `${pos.x}%`, '--ly': `${pos.y}%` } as CSSProperties
  return (
    <section ref={section} className={styles.lightSection} aria-label="Augmented painting">
      <div className={styles.pin}>
        <div ref={stage} className={`${styles.room} ${dark > 0.15 ? styles.lit : ''}`} style={vars}
          onPointerMove={move} onPointerDown={move} onPointerLeave={() => setPos((p) => ({ ...p, on: false }))}>
          <img className={styles.photo} src={media('aa-painting-c4bb37.webp')} width={1270} height={729} alt="A painting with circuit lines hanging in a white gallery, a visitor walking past" />
          <video ref={overlay} className={styles.overlay} src={media('aa-augmented-4a97f6.mp4')} muted loop playsInline preload="auto" aria-hidden="true" />
          <span className={styles.darkness} aria-hidden="true" />
          <span className={styles.glow} aria-hidden="true" />
          <p className={styles.hint} aria-hidden="true">{pos.on ? '' : 'Move the light'}</p>
        </div>
      </div>
    </section>
  )
}

/** a tilted band of stills drifting slowly sideways */
export function StillsStrip({ images }: { images: string[] }) {
  const list = images.filter(Boolean)
  if (list.length < 3) return null
  return (
    <div className={styles.strip} aria-hidden="true"><div className={styles.stripRot}>
      <div className={styles.stripTrack} style={{ '--n': list.length } as CSSProperties}>
        {[...list, ...list].map((src, k) => <img key={k} src={src.replace(/(\.webp)$/, '-p-800$1')} onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = src }} alt="" loading="lazy" />)}
      </div>
    </div></div>
  )
}

/** a full-width photo opening a service page, with a slow push-in as you scroll past */
export function PhotoStage({ src, width, height, alt }: { src: string; width: number; height: number; alt: string }) {
  const section = useRef<HTMLElement>(null)
  const [z, setZ] = useState(0)
  useEffect(() => {
    if (reduced()) return
    let raf = 0
    const on = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; const r = section.current?.getBoundingClientRect(); if (r) setZ(Math.min(1, Math.max(0, -r.top / r.height))) }) }
    addEventListener('scroll', on, { passive: true }); on()
    return () => { removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [])
  return (
    <section ref={section} className={styles.photoStage}>
      <img src={media(src)} width={width} height={height} alt={alt} style={{ transform: `scale(${1 + z * 0.08})` }} />
    </section>
  )
}

/** Virtual Outfitting: on arrival the model walks down the runway; when she stops, the pieces pop up as polaroids.
 *  Scrolling flies the pieces into her, swaps in the dressed version, and her poses land as polaroids on the side. */
const PIECES = [
  { k: 'boots', label: 'Leather boots', src: 'vo-item-boots-58bcf3.webp', x: 16, y: 74, r: -6 },
  { k: 'tee', label: 'White tee', src: 'vo-item-tee-50e4de.webp', x: 12, y: 24, r: 5 },
  { k: 'skirt', label: 'Gingham skirt', src: 'vo-item-skirt-52a8ac.webp', x: 27, y: 50, r: -3 },
  { k: 'bag', label: 'Fur bag', src: 'vo-item-bag-fe784f.webp', x: 74, y: 70, r: 7 },
  { k: 'denim', label: 'Denim jacket', src: 'vo-item-denim-4e3035.webp', x: 86, y: 26, r: -5 },
  { k: 'scarf', label: 'Knit scarf', src: 'vo-item-scarf-49806d.webp', x: 89, y: 60, r: 4 },
  { k: 'jacket', label: 'Check jacket', src: 'vo-item-jacket-bb4743.webp', x: 72, y: 40, r: -8 },
]
/** the dressed model and her three poses: add the image file names here when they are ready */
const DRESSED = 'vo-dressed-a0b076.webp'
const POSES = ['vo-pose1-198e0c.webp', 'vo-pose2-6060cc.webp', 'vo-pose3-61b389.webp']
const POSE_PRINTS = ['vo-pose1-sq-ad8991.webp', 'vo-pose2-sq-a944d8.webp', 'vo-pose3-sq-77b14f.webp']
export function RunwayStage() {
  const section = useRef<HTMLElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const t = useScrollProgress(section)
  const [walked, setWalked] = useState(reduced())
  const hidden = useDocumentHidden()
  const reducedMotion = usePrefersReducedMotion()
  // she starts walking as soon as the page opens; scrolling early skips to the end of the walk
  useEffect(() => {
    const clip = video.current
    if (!clip) return
    if (hidden || reducedMotion) clip.pause()
    else if (!walked) clip.play().catch((error: DOMException) => {
      if (error.name !== 'AbortError') setWalked(true)
    })
  }, [hidden, reducedMotion, walked])
  useEffect(() => {
    if (t > 0.04 && !walked) { const v = video.current; if (v && v.duration) v.currentTime = v.duration - 0.05; setWalked(true) }
  }, [t, walked])
  const fly = walked ? Math.min(1, Math.max(0, (t - 0.06) / 0.34)) : 0
  const dressed = fly >= 1
  // each pose is a snap, not a fade: the stage cuts to the pose still, the camera flashes, and the print pops out
  // where the model stands on screen: the frame is 1440x804, covered at 50% 40%, and she stands at (715, 308) in it
  const pin = useRef<HTMLDivElement>(null)
  const [focus, setFocus] = useState({ x: 50, y: 40 })
  useEffect(() => {
    const el = pin.current; if (!el) return
    const fit = () => {
      const W = el.clientWidth, H = el.clientHeight, k = Math.max(W / 1440, H / 804)
      setFocus({ x: ((W - 1440 * k) * 0.5 + 715 * k) / W * 100, y: ((H - 804 * k) * 0.4 + 308 * k) / H * 100 })
    }
    fit(); const ro = new ResizeObserver(fit); ro.observe(el); return () => ro.disconnect()
  }, [])
  const shot = dressed ? [0, 1, 2].filter((n) => t >= 0.5 + n * 0.14).length : 0
  return (
    <section ref={section} className={styles.runwaySection} aria-label="A model walks the runway and is dressed in the pieces">
      <div ref={pin} className={styles.pin} style={{ '--fx': `${focus.x}%`, '--fy': `${focus.y}%` } as CSSProperties}>
        <video ref={video} className={styles.runway} src={media('vo-runway-walk-9c785b.mp4')} poster={media('vo-runway-poster-201172.webp')}
          muted playsInline preload="auto" onEnded={() => setWalked(true)} aria-hidden="true" />
        {DRESSED && <img className={styles.runway} src={media(DRESSED)} alt="" aria-hidden="true" style={{ opacity: dressed ? 1 : 0, transition: 'opacity .4s' }} />}
        {POSES.map((src, n) => <img key={src} className={styles.runway} src={media(src)} alt="" aria-hidden="true" style={{ opacity: shot === n + 1 ? 1 : 0 }} />)}
        <span className={styles.runDim} aria-hidden="true" />
        <span key={`flash-${shot}`} className={`${styles.flash} ${dressed ? styles.flashOn : ''}`} aria-hidden="true" />
        <span className={styles.fadeBottom} aria-hidden="true" />
        <ul className={styles.pieces} aria-label="The pieces">
          {PIECES.map((p, n) => {
            const shown = walked
            const f = Math.min(1, Math.max(0, fly * 1.6 - n * 0.09))
            return (
              <li key={p.k} className={`${styles.polaroid} ${shown ? styles.popped : ''}`}
                style={{ left: `${p.x + (focus.x - p.x) * f}%`, top: `${p.y + (focus.y - p.y) * f}%`, '--r': `${p.r * (1 - f)}deg`, '--s': `${1 - f * 0.8}`, opacity: f >= 1 ? 0 : 1, transitionDelay: shown && fly === 0 ? `${n * 90}ms` : '0ms' } as CSSProperties}>
                <img src={media(p.src)} alt="" loading="lazy" />
                <span>{p.label}</span>
              </li>
            )
          })}
        </ul>
        <ol className={styles.poses} aria-label="Poses">
          {[0, 1, 2].map((n) => (
            <li key={n} className={`${styles.polaroid} ${styles.pose} ${shot > n ? styles.snapped : ''}`} style={{ '--r': `${[4, -3, 6][n]}deg` } as CSSProperties}>
              {POSE_PRINTS[n] ? <img src={media(POSE_PRINTS[n])} alt={`Pose ${n + 1}`} /> : <i aria-hidden="true">Pose 0{n + 1}</i>}
              <span>Look 01 · pose {n + 1}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/** VFX & Mapping: scroll (or the lower slider) fades the projection onto the Scenarios facade;
 *  the upper slider blends between the two projections. Each clip plays forward then back, so the loop never jumps. */
const LOOKS = [
  { key: 'flowers', label: 'Flowers', src: 'vfx-flowers-pp-d42431.mp4' },
  { key: 'moss', label: 'Moss & bugs', src: 'vfx-moss-pp-c6b121.mp4' },
]
function Range({ value, onChange, left, right, label }: { value: number; onChange: (v: number) => void; left: string; right: string; label: string }) {
  return (
    <label className={styles.mapRow}>
      <span className={styles.mapEnd}>{left}</span>
      <input type="range" min={0} max={100} value={Math.round(value * 100)} onChange={(e) => onChange(+e.target.value / 100)} aria-label={label}
        className={styles.mapRange} style={{ '--v': `${value * 100}%` } as CSSProperties} />
      <span className={styles.mapEnd}>{right}</span>
    </label>
  )
}
export function MapStage() {
  const section = useRef<HTMLElement>(null)
  const vids = useRef<(HTMLVideoElement | null)[]>([])
  const t = useScrollProgress(section)
  const [mix, setMix] = useState(reduced() ? 1 : 0)
  const [blend, setBlend] = useState(0)
  const hidden = useDocumentHidden()
  const reducedMotion = usePrefersReducedMotion()
  useEffect(() => { if (!reduced()) setMix(Math.min(1, t / 0.55)) }, [t])
  useEffect(() => {
    vids.current.forEach((v) => {
      if (!v) return
      if (!hidden && !reducedMotion && mix > 0.01) v.play().catch(() => {})
      else v.pause()
    })
  }, [hidden, reducedMotion, mix])
  return (
    <section ref={section} className={styles.mapSection} aria-label="Projection mapping on a building">
      <div className={styles.pin}>
        <div className={styles.facade}>
          <img src={media('sv-facade-11f3ca.webp')} width={1270} height={709} alt="The Scenarios manor house at dusk with a DJ stage in front" />
          {LOOKS.map((l, n) => (
            <video key={l.key} ref={(el) => { vids.current[n] = el }} src={media(l.src)} muted loop playsInline preload="auto" aria-hidden="true"
              style={{ opacity: mix * (n === 0 ? 1 : blend) }} />
          ))}
        </div>
        <span className={styles.fadeBottom} aria-hidden="true" />
        <div className={styles.mapBar}>
          <Range value={blend} onChange={setBlend} left={LOOKS[0].label} right={LOOKS[1].label} label="Blend between the two projections" />
          <Range value={mix} onChange={setMix} left="Building" right="Projection" label="Fade the projection in and out" />
        </div>
      </div>
    </section>
  )
}
