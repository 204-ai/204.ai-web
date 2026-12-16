import { useEffect, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { rendition } from '../../lib/media'
import styles from './CaseFrames.module.css'

const AUTO = 4500

/**
 * "The frames": an endless strip of the case photos, like the Our Work loop.
 * The centre frame is large; it moves on by itself after a few idle seconds,
 * and can be moved with the arrows, the keyboard, a sideways swipe or a drag.
 */
export function CaseFrames({ srcs, ratios }: { srcs: string[]; ratios?: number[] }) {
  // natural mode: when a gallery holds tall 9:16 shots, every frame keeps its own shape (nothing cropped)
  const natural = !!ratios && ratios.some((r) => r > 0 && r < 0.7)
  // short galleries repeat so the loop always has frames on both sides
  const reps = srcs.length >= 7 ? 1 : Math.ceil(7 / srcs.length)
  const list = Array.from({ length: reps }, () => srcs).flat()
  const ratioKey = natural ? srcs.map((_, i) => ratios?.[i] || 1.5).join(',') : ''
  const N = list.length
  const reduce = usePrefersReducedMotion()
  const root = useRef<HTMLElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const state = useRef({ pos: reduce ? 0 : -4, target: 0, idle: 0, drag: null as null | { x: number; t: number }, moved: false, inView: false, started: false })
  const [center, setCenter] = useState(0)

  useEffect(() => {
    const el = root.current!
    const trackEl = track.current!
    const items = Array.from(trackEl.children) as HTMLElement[]
    const baseRatios = ratioKey.split(',').map(Number)
    const ars = items.map((_, i) => baseRatios[i % baseRatios.length])
    const s = state.current
    const wrap = (d: number) => {
      d = ((d % N) + N) % N
      return d >= N / 2 ? d - N : d
    }
    const mod = (i: number) => ((i % N) + N) % N
    let last = performance.now()
    let raf = 0
    let shown = -1
    s.idle = last

    const io = new IntersectionObserver(([e]) => {
      s.inView = e.isIntersecting
      if (e.isIntersecting && !s.started) {
        s.started = true
        s.idle = performance.now()
        el.classList.add(styles.in)
      }
    }, { threshold: 0.25 })
    io.observe(el)

    const frame = (now: number) => {
      const dt = Math.min(64, now - last) / 1000
      last = now
      if (s.started) {
        const k = 1 - Math.exp(-dt * (s.drag ? 26 : s.pos < -0.5 && s.target === 0 ? 3.4 : 7.5))
        s.pos += (s.target - s.pos) * k
        if (Math.abs(s.target - s.pos) < 0.0005) s.pos = s.target
      }
      const c = mod(Math.round(s.pos))
      if (natural) {
        // each frame its own width; lay out around the two nearest whole positions and blend
        const H = trackEl.clientHeight
        const maxW = el.clientWidth * 0.9
        const W = ars.map((r) => Math.min(H * r, maxW))
        items.forEach((it, i) => {
          const w = W[i]
          const h = w / ars[i]
          it.style.width = `${w.toFixed(1)}px`
          it.style.height = `${h.toFixed(1)}px`
          it.style.left = `calc(50% - ${(w / 2).toFixed(1)}px)`
          it.style.top = `${((H - h) / 2).toFixed(1)}px`
        })
        const gap = H * 0.03
        const SMALL = 0.42
        const at = (cIdx: number) => {
          const X = new Array<number>(N).fill(0)
          const S = new Array<number>(N).fill(SMALL)
          S[cIdx] = 1
          let x = 0
          for (let k = 1; k <= Math.floor(N / 2); k++) {
            const r = mod(cIdx + k)
            const pr = mod(cIdx + k - 1)
            x += (W[pr] * S[pr]) / 2 + gap + (W[r] * SMALL) / 2
            X[r] = x
          }
          x = 0
          for (let k = 1; k <= N - 1 - Math.floor(N / 2); k++) {
            const l = mod(cIdx - k)
            const pl = mod(cIdx - k + 1)
            x -= (W[pl] * S[pl]) / 2 + gap + (W[l] * SMALL) / 2
            X[l] = x
          }
          return { X, S }
        }
        const b = Math.floor(s.pos)
        const f = s.pos - b
        const A = at(mod(b))
        const B = at(mod(b + 1))
        const half = el.clientWidth / 2
        items.forEach((it, i) => {
          const xa = A.X[i]
          let xb = B.X[i]
          // an item that jumps from far left to far right between layouts stays hidden
          if (Math.abs(xa - xb) > el.clientWidth * 2) xb = xa
          const x = xa + (xb - xa) * f
          const sc = A.S[i] + (B.S[i] - A.S[i]) * f
          const w = W[i] * sc
          if (Math.abs(x) - w / 2 > half) {
            it.style.visibility = 'hidden'
            return
          }
          it.style.visibility = ''
          it.style.transform = `translate3d(${x.toFixed(1)}px,0,0) scale(${sc.toFixed(4)})`
          it.style.transformOrigin = '50% 50%'
          it.style.zIndex = String(100 - Math.round(Math.abs(wrap(i - s.pos)) * 2))
          it.classList.toggle(styles.center, i === c)
        })
      } else {
      const big = items[0].offsetWidth
      const sw = big * 0.4
      const gap = big * 0.035
      const half = el.clientWidth / 2 + big
      items.forEach((it, i) => {
        const d = wrap(i - s.pos)
        const ad = Math.abs(d)
        const t = Math.max(0, 1 - ad)
        const sc = 0.4 + 0.6 * t
        const x = d * (sw + gap) + Math.sign(d) * Math.min(ad, 1) * (big - sw) / 2
        if (Math.abs(x) > half) {
          it.style.visibility = 'hidden'
          return
        }
        it.style.visibility = ''
        it.style.transform = `translate3d(${x.toFixed(1)}px,0,0) scale(${sc.toFixed(4)})`
        it.style.zIndex = String(100 - Math.round(ad * 2))
        it.classList.toggle(styles.center, i === c)
      })
      }
      if (c !== shown) {
        shown = c
        setCenter(c)
      }
      if (s.started && s.inView && !s.drag && !document.hidden && !reduce && now - s.idle > AUTO) {
        s.target = Math.round(s.target) + 1
        s.idle = now
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame((t) => {
      last = t
      frame(t)
    })

    const step = () => (natural ? trackEl.clientHeight * 0.35 : items[0].offsetWidth * 0.45)
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return // vertical scrolling stays the page's
      e.preventDefault()
      s.target += e.deltaX / step()
      s.idle = performance.now()
      clearTimeout(snap)
      snap = window.setTimeout(() => (s.target = Math.round(s.target)), 140)
    }
    let snap = 0
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return
      s.drag = { x: e.clientX, t: s.target }
      s.moved = false
      s.idle = performance.now()
    }
    const onMove = (e: PointerEvent) => {
      if (!s.drag) return
      const dx = e.clientX - s.drag.x
      if (Math.abs(dx) > 6) s.moved = true
      s.target = s.drag.t - dx / step()
      s.idle = performance.now()
    }
    const onUp = () => {
      if (!s.drag) return
      s.drag = null
      s.target = Math.round(s.target)
      s.idle = performance.now()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    trackEl.addEventListener('pointerdown', onDown)
    addEventListener('pointermove', onMove)
    addEventListener('pointerup', onUp)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(snap)
      io.disconnect()
      el.removeEventListener('wheel', onWheel)
      trackEl.removeEventListener('pointerdown', onDown)
      removeEventListener('pointermove', onMove)
      removeEventListener('pointerup', onUp)
    }
  }, [N, reduce, natural, ratioKey])

  const go = (step: number) => {
    const s = state.current
    s.target = Math.round(s.target) + step
    s.idle = performance.now()
  }
  const pick = (i: number) => {
    const s = state.current
    if (s.moved) {
      s.moved = false
      return
    }
    const d = ((((i - s.target) % N) + N) % N)
    go(Math.round(d >= N / 2 ? d - N : d))
  }
  const real = center % srcs.length

  return (
    <section
      ref={root}
      className={`${styles.frames} ${natural ? styles.natural : ''}`}
      aria-roledescription="carousel"
      aria-label="The frames"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(1)
        else if (e.key === 'ArrowLeft') go(-1)
        else return
        e.preventDefault()
      }}
    >
      <div ref={track} className={styles.track}>
        {list.map((src, i) => (
          <button key={i} type="button" className={styles.item} onClick={() => pick(i)} tabIndex={-1} aria-label={`Show frame ${(i % srcs.length) + 1}`}>
            <img src={rendition(src, 800)} srcSet={`${rendition(src, 800)} 800w, ${src} 1600w`} sizes={natural ? '(max-width: 820px) 70vw, 40vw' : '(max-width: 820px) 80vw, 52vw'} alt="" loading="lazy" decoding="async" draggable={false} />
          </button>
        ))}
      </div>
      <div className={styles.nav}>
        <button type="button" onClick={() => go(-1)} aria-label="Previous frame">←</button>
        <output aria-live="polite">
          {String(real + 1).padStart(2, '0')} / {String(srcs.length).padStart(2, '0')}
        </output>
        <button type="button" onClick={() => go(1)} aria-label="Next frame">→</button>
      </div>
    </section>
  )
}
