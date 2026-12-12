import { useEffect, useRef, useState } from 'react'
import styles from './LiveStage.module.css'

const BASE = import.meta.env.BASE_URL
const IW = 1270, IH = 704
type P = [number, number]
/** the three black LED walls in the stage photo, in photo pixels */
const SCREENS: P[][] = [
  [[103, 122], [291, 155], [291, 545], [103, 572]],
  [[327, 159], [941, 159], [941, 542], [900, 542], [900, 497], [380, 487], [380, 542], [327, 542]],
  [[976, 155], [1169, 122], [1169, 572], [976, 545]],
]
/** a simple box per wall, used to echo a drawing from one wall onto the others */
const BOX = [[103, 140, 291, 558], [327, 159, 941, 487], [976, 140, 1169, 558]] as const

type Stroke = { pts: P[]; wall: number; hue: number; born: number }
type Fx = { glitch: boolean; warp: boolean; chrome: boolean }

const inside = ([x, y]: P, poly: P[]) => {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
const wallAt = (p: P) => SCREENS.findIndex((s) => inside(p, s))
const toWall = ([x, y]: P, from: number, to: number): P => {
  const a = BOX[from], b = BOX[to]
  const u = (x - a[0]) / (a[2] - a[0]), v = (y - a[1]) / (a[3] - a[1])
  return [b[0] + u * (b[2] - b[0]), b[1] + v * (b[3] - b[1])]
}

/** a looping doodle shown until someone paints */
function demo(now: number): Stroke[] {
  const out: Stroke[] = []
  for (let k = 0; k < 3; k++) {
    const pts: P[] = []
    for (let i = 0; i <= 60; i++) {
      const t = i / 60
      pts.push([360 + t * 545, 300 + Math.sin(t * Math.PI * (3 + k) + k) * (70 - k * 18) + (k - 1) * 40])
    }
    out.push({ pts, wall: 1, hue: 280 + k * 50, born: now - k * 400 })
  }
  return out
}

/** Live Visuals: paint on the black LED walls; what you paint loops as an animation,
 *  echoes across the other walls, and runs through glitch, warp and chrome effects. */
export function LiveStage() {
  const wrap = useRef<HTMLDivElement>(null)
  const view = useRef<HTMLCanvasElement>(null)
  const strokes = useRef<Stroke[]>([])
  const drawing = useRef<Stroke | null>(null)
  const [fx, setFx] = useState<Fx>({ glitch: false, warp: false, chrome: false })
  const fxRef = useRef(fx)
  fxRef.current = fx
  const [painted, setPainted] = useState(false)

  useEffect(() => {
    const cv = view.current!, ctx = cv.getContext('2d')!
    const layer = document.createElement('canvas'), lx = layer.getContext('2d')!
    let raf = 0, w = 0, h = 0, s = 1
    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1)
      w = cv.width = layer.width = Math.round(r.width * dpr)
      h = cv.height = layer.height = Math.round(r.height * dpr)
      s = w / IW
    }
    size()
    const ro = new ResizeObserver(size); ro.observe(cv)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const clip = (c: CanvasRenderingContext2D) => {
      c.beginPath()
      for (const poly of SCREENS) { poly.forEach(([x, y], i) => (i ? c.lineTo(x * s, y * s) : c.moveTo(x * s, y * s))); c.closePath() }
      c.clip()
    }
    const path = (c: CanvasRenderingContext2D, pts: P[], upto: number) => {
      c.beginPath()
      const n = Math.max(2, Math.floor(pts.length * upto))
      for (let i = 0; i < n && i < pts.length; i++) {
        if (i) c.lineTo(pts[i][0] * s, pts[i][1] * s)
        else c.moveTo(pts[i][0] * s, pts[i][1] * s)
      }
      c.stroke()
    }
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop)
      const T = now / 1000, f = fxRef.current
      const list = strokes.current.length || drawing.current ? strokes.current : demo(now)
      // 1. paint the strokes into the layer: each one draws itself on, holds, and redraws, in shifting colour
      lx.clearRect(0, 0, w, h)
      lx.lineCap = lx.lineJoin = 'round'
      list.forEach((st, i) => {
        const age = (now - st.born) / 1000
        const cycle = still ? 1 : Math.min(1, ((age * 0.55) % 2.2) / 1.2)
        const pulse = still ? 1 : 1 + 0.35 * Math.sin(T * 4 + i)
        for (let to = 0; to < 3; to++) {
          const echo = to !== st.wall
          if (echo && st === drawing.current) continue
          const pts = echo ? st.pts.map((p) => toWall(p, st.wall, to)) : st.pts
          const hue = (st.hue + T * 50 + to * 40) % 360
          lx.globalAlpha = echo ? 0.55 : 1
          lx.lineWidth = (echo ? 7 : 11) * s * pulse
          if (f.chrome) {
            const g = lx.createLinearGradient(0, (BOX[to][1] + Math.sin(T * 2 + i) * 60) * s, 0, BOX[to][3] * s)
            g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#8d96a3'); g.addColorStop(0.5, '#f5f7fa'); g.addColorStop(0.7, '#3d4450'); g.addColorStop(1, '#d9dee6')
            lx.strokeStyle = g; lx.shadowColor = 'rgba(255,255,255,.6)'; lx.shadowBlur = 10 * s
          } else {
            lx.strokeStyle = `hsl(${hue} 95% 62%)`; lx.shadowColor = `hsl(${hue} 95% 55%)`; lx.shadowBlur = 18 * s
          }
          path(lx, pts, st === drawing.current ? 1 : cycle)
          if (f.chrome) { lx.lineWidth = 2 * s; lx.strokeStyle = 'rgba(255,255,255,.9)'; lx.shadowBlur = 0; path(lx, pts, cycle) }
        }
      })
      lx.globalAlpha = 1; lx.shadowBlur = 0
      // 2. put the layer on the walls, through the effects
      ctx.clearRect(0, 0, w, h)
      ctx.save(); clip(ctx)
      if (f.warp && !still) {
        const band = Math.max(2, Math.round(3 * s))
        for (let y = 0; y < h; y += band) ctx.drawImage(layer, 0, y, w, band, Math.sin(y / (26 * s) + T * 3.2) * 14 * s, y, w, band)
      } else ctx.drawImage(layer, 0, 0)
      if (f.glitch && !still) {
        ctx.globalCompositeOperation = 'lighter'
        ctx.globalAlpha = 0.6
        const off = (Math.random() < 0.3 ? 9 : 3) * s
        ctx.drawImage(layer, off, 0); ctx.drawImage(layer, -off, 0)
        ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'
        for (let k = 0; k < 5; k++) {
          const y = Math.random() * h, bh = (4 + Math.random() * 22) * s, dx = (Math.random() - 0.5) * 60 * s
          ctx.drawImage(cv, 0, y, w, bh, dx, y, w, bh)
        }
        if (Math.random() < 0.12) { ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, Math.random() * h, w, 3 * s) }
      }
      ctx.restore()
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  const point = (e: React.PointerEvent): P => {
    const r = view.current!.getBoundingClientRect()
    return [((e.clientX - r.left) / r.width) * IW, ((e.clientY - r.top) / r.height) * IH]
  }
  const down = (e: React.PointerEvent) => {
    const p = point(e), wall = wallAt(p)
    if (wall < 0) return
    e.preventDefault()
    ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
    if (strokes.current.length > 14) strokes.current.shift()
    const st: Stroke = { pts: [p], wall, hue: Math.random() * 360, born: performance.now() }
    drawing.current = st
    strokes.current.push(st)
    setPainted(true)
  }
  const move = (e: React.PointerEvent) => {
    const st = drawing.current
    if (!st) { (e.target as HTMLElement).style.cursor = wallAt(point(e)) >= 0 ? 'crosshair' : 'default'; return }
    const p = point(e)
    if (wallAt(p) === st.wall) st.pts.push(p)
  }
  const up = () => {
    const st = drawing.current
    drawing.current = null
    if (st && st.pts.length < 3) strokes.current = strokes.current.filter((x) => x !== st)
    else if (st) st.born = performance.now()
  }
  const toggle = (k: keyof Fx) => setFx((f) => ({ ...f, [k]: !f[k] }))

  return (
    <section className={styles.live} aria-label="Live visuals: paint on the screens">
      <div ref={wrap} className={styles.stage}>
        <img className={styles.photo} src={`${BASE}media/sv-stage-42f3f1.webp`} width={IW} height={IH} alt="An outdoor DJ stage in a forest at dusk with three blank LED walls" />
        <canvas ref={view} className={styles.paint} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Paint on the black screens" />
        <div className={styles.panel} role="group" aria-label="Effects">
          <span className={styles.panelLabel}>FX</span>
          {(['glitch', 'warp', 'chrome'] as const).map((k) => (
            <button key={k} type="button" className={styles.fx} aria-pressed={fx[k]} onClick={() => toggle(k)}>{k}</button>
          ))}
          <button type="button" className={`${styles.fx} ${styles.clear}`} onClick={() => { strokes.current = []; setPainted(false) }} disabled={!painted}>clear</button>
        </div>
        <p className={styles.hint} aria-hidden="true">{painted ? 'Add effects on the left' : 'Paint on the screens'}</p>
      </div>
    </section>
  )
}
