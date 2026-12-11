// Magic Mirror opening, in 3D: a person stands in front of a mirror. The mouse (or a tap)
// tells them where to walk, the arrow keys (or the on-screen arrows) raise their arms,
// and the reflection copies every move as the creature you picked.
import * as THREE from 'three'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'

export type Look = 'particles' | 'skeleton' | 'monster' | 'penguin'
export type MirrorApi = {
  setLook: (l: Look) => void
  arms: (cmd: 'up' | 'down' | 'left' | 'right') => void
  dispose: () => void
}

const MZ = -1.25 // the mirror plane
const AREA = { x: 1.9, zMin: -0.55, zMax: 2.0 }

type Rig = { root: THREE.Group; armL: THREE.Group; armR: THREE.Group; foreL: THREE.Group; foreR: THREE.Group; legL: THREE.Group; legR: THREE.Group; tick?: (t: number) => void }

/* proportions of the figure, in metres */
const P = { hip: 0.95, torso: 0.55, shoulder: 0.2, upperArm: 0.3, foreArm: 0.28, thigh: 0.45, shin: 0.45, head: 0.12 }

/** a jointed figure; `part` builds the visible piece for each bone so every look shares one skeleton */
function rig(part: (name: string, len: number, r: number) => THREE.Object3D): Rig {
  const root = new THREE.Group()
  const body = new THREE.Group(); body.position.y = P.hip; root.add(body)
  const torso = part('torso', P.torso, 0.16); torso.position.y = P.torso / 2; body.add(torso)
  const head = part('head', P.head * 2, P.head); head.position.y = P.torso + 0.2; body.add(head)
  const limb = (x: number, y: number, a: number, b: number, r: number, kind: string) => {
    const upper = new THREE.Group(); upper.position.set(x, y, 0)
    const u = part(kind + 'Upper', a, r); u.position.y = -a / 2; upper.add(u)
    const lower = new THREE.Group(); lower.position.y = -a; upper.add(lower)
    const l = part(kind + 'Lower', b, r * 0.85); l.position.y = -b / 2; lower.add(l)
    const end = part(kind === 'arm' ? 'hand' : 'foot', 0.08, r); end.position.y = -b - 0.03; lower.add(end)
    body.add(upper)
    return [upper, lower]
  }
  const [armL, foreL] = limb(-P.shoulder, P.torso - 0.04, P.upperArm, P.foreArm, 0.045, 'arm')
  const [armR, foreR] = limb(P.shoulder, P.torso - 0.04, P.upperArm, P.foreArm, 0.045, 'arm')
  const [legL] = limb(-0.09, 0, P.thigh, P.shin, 0.07, 'leg')
  const [legR] = limb(0.09, 0, P.thigh, P.shin, 0.07, 'leg')
  return { root, armL, armR, foreL, foreR, legL, legR }
}

const capsule = (len: number, r: number) => new THREE.CapsuleGeometry(r, Math.max(0.01, len - 2 * r), 6, 14)
const geomFor = (name: string, len: number, r: number) =>
  name === 'head' ? new THREE.SphereGeometry(r, 24, 18) : name === 'torso' ? (() => { const g = capsule(len, r); g.scale(1.25, 1, 0.75); return g })()
    : name === 'foot' ? new THREE.BoxGeometry(0.09, 0.06, 0.22).translate(0, 0, 0.05) : name === 'hand' ? new THREE.SphereGeometry(0.05, 12, 10) : capsule(len, r)

/* ---------- the person (us) ---------- */
function person() {
  const skin = new THREE.MeshStandardMaterial({ color: 0xd8d2c6, roughness: 0.75 })
  const cloth = new THREE.MeshStandardMaterial({ color: 0x2a2c31, roughness: 0.9 })
  return rig((name, len, r) => new THREE.Mesh(geomFor(name, len, r), /head|hand/.test(name) ? skin : cloth))
}

/* ---------- the reflections ---------- */
function particles() {
  // dots that sway on the body, with wisps that rise and drift away like smoke
  const uTime = { value: 0 }
  const mat = new THREE.PointsMaterial({ color: 0xbfe0ff, size: 0.016, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = uTime
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'attribute float aSeed;\nuniform float uTime;\nvoid main() {\n  float fade = 1.0;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float ph = fract(aSeed * 7.31 + uTime * 0.32);
        transformed += vec3(sin(uTime * 1.3 + aSeed * 40.0 + position.y * 7.0), cos(uTime * 1.1 + aSeed * 30.0 + position.x * 7.0), sin(uTime * 0.9 + aSeed * 50.0)) * 0.018;
        if (aSeed > 0.68) {
          transformed.y += ph * 0.32;
          transformed.x += sin(ph * 6.2832 + aSeed * 12.0) * 0.07 * ph;
          transformed.z += cos(ph * 6.2832 + aSeed * 9.0) * 0.05 * ph;
          fade = 1.0 - ph;
        }`)
      .replace('gl_PointSize = size;', 'gl_PointSize = size * (0.35 + 0.65 * fade);')
  }
  const r = rig((name, len, rad) => {
    // points spread evenly over the surface of each body part
    const g = geomFor(name, len, rad * 1.05)
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(g)).build()
    const area = name === 'head' ? 4 * Math.PI * rad * rad : name === 'torso' ? 2.2 * Math.PI * rad * len : /hand|foot/.test(name) ? 0.02 : 2 * Math.PI * rad * len
    const n = Math.round(Math.min(2600, 380 + area * 26000))
    const pts: number[] = [], seeds: number[] = [], v = new THREE.Vector3()
    for (let i = 0; i < n; i++) { sampler.sample(v); pts.push(v.x, v.y, v.z); seeds.push(Math.random()) }
    const pg = new THREE.BufferGeometry()
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    pg.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1))
    return new THREE.Points(pg, mat)
  })
  r.tick = (t) => { uTime.value = t }
  return r
}

function skeleton() {
  const bone = new THREE.MeshStandardMaterial({ color: 0xefe6cf, roughness: 0.5, emissive: 0x2a2418 })
  const dark = new THREE.MeshBasicMaterial({ color: 0x050505 })
  return rig((name, len, r) => {
    const g = new THREE.Group()
    if (name === 'head') {
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 16), bone); skull.scale.set(1, 1.1, 1.05); g.add(skull)
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), bone); jaw.position.set(0, -0.1, 0.03); g.add(jaw)
      for (const x of [-0.04, 0.04]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), dark); eye.position.set(x, 0.0, 0.09); g.add(eye) }
    } else if (name === 'torso') {
      for (let i = 0; i < 9; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.04), bone); v.position.set(0, -len / 2 + i * len / 8.5, -0.06); g.add(v) }
      for (let i = 0; i < 6; i++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.13 - Math.abs(i - 2) * 0.008, 0.009, 6, 20, Math.PI * 1.5), bone)
        rib.rotation.set(Math.PI / 2, 0, Math.PI * 0.75 + Math.PI); rib.scale.set(1.15, 0.8, 1); rib.position.set(0, len / 2 - 0.08 - i * 0.055, -0.02); g.add(rib)
      }
      const pelvis = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 18, Math.PI), bone); pelvis.rotation.x = Math.PI / 2 + 0.3; pelvis.position.y = -len / 2 + 0.02; g.add(pelvis)
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 6), bone); collar.rotation.z = Math.PI / 2; collar.position.y = len / 2 - 0.02; g.add(collar)
    } else if (name === 'hand' || name === 'foot') {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), bone))
    } else {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.35, len, 8), bone); g.add(shaft)
      for (const y of [len / 2, -len / 2]) { const j = new THREE.Mesh(new THREE.SphereGeometry(r * 0.6, 10, 8), bone); j.position.y = y; g.add(j) }
    }
    return g
  })
}

function monster() {
  // a fluffy monster: every part is covered in fur strands that point outwards, with big eyes and horns
  const palette = [0x8a5cf6, 0x7c4ee6, 0x9d74ff, 0x6c3fd1, 0xb18cff]
  const strand = new THREE.ConeGeometry(0.012, 1, 4).translate(0, 0.5, 0)
  const fur = new THREE.MeshStandardMaterial({ roughness: 0.95, emissive: 0x2a1450, emissiveIntensity: 0.35 })
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f1ff, roughness: 0.4 })
  const pupil = new THREE.MeshBasicMaterial({ color: 0x0a0a0a })
  const horn = new THREE.MeshStandardMaterial({ color: 0xf1d9a8, roughness: 0.5 })
  return rig((name, len, r) => {
    const g = new THREE.Group()
    const base = name === 'head' ? new THREE.SphereGeometry(0.15, 20, 16) : geomFor(name, len, r * 1.1)
    g.add(new THREE.Mesh(base, new THREE.MeshStandardMaterial({ color: 0x4b2a92, roughness: 1 })))
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(base)).build()
    const area = name === 'head' ? 4 * Math.PI * 0.15 * 0.15 : /hand|foot/.test(name) ? 0.03 : 2.2 * Math.PI * r * 1.1 * len
    const n = Math.round(60 + area * 4200)
    const inst = new THREE.InstancedMesh(strand, fur, n)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3(), nrm = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      sampler.sample(p, nrm)
      nrm.add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.6 - 0.15, (Math.random() - 0.5) * 0.6)).normalize()
      q.setFromUnitVectors(up, nrm)
      const l = 0.05 + Math.random() * 0.06
      sc.set(1 + Math.random(), l, 1 + Math.random())
      inst.setMatrixAt(i, m.compose(p, q, sc))
      inst.setColorAt(i, c.setHex(palette[(Math.random() * palette.length) | 0]))
    }
    g.add(inst)
    if (name === 'head') {
      for (const x of [-0.06, 0.06]) {
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), white); e.position.set(x, 0.03, 0.15); g.add(e)
        const pp = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), pupil); pp.position.set(x, 0.03, 0.195); g.add(pp)
        const h = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 10), horn); h.position.set(x * 1.6, 0.16, 0); h.rotation.z = -x * 4; g.add(h)
      }
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 16, Math.PI), pupil); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.05, 0.16); g.add(mouth)
    }
    return g
  })
}

function penguin() {
  const black = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55 })
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7 })
  const orange = new THREE.MeshStandardMaterial({ color: 0xf08a24, roughness: 0.5 })
  return rig((name, len, r) => {
    const g = new THREE.Group()
    if (name === 'torso') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.25, 24, 18), black); b.scale.set(1, 1.5, 0.9); g.add(b)
      const belly = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 18), white); belly.scale.set(0.95, 1.4, 0.75); belly.position.z = 0.07; g.add(belly)
    } else if (name === 'head') {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.15, 22, 16), black); g.add(h)
      for (const x of [-0.06, 0.06]) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), white); p.position.set(x, 0.02, 0.11); g.add(p)
        const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), black); e.position.set(x, 0.025, 0.155); g.add(e) }
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 10), orange); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.03, 0.17); g.add(beak)
    } else if (name === 'armUpper' || name === 'armLower') {
      const f = new THREE.Mesh(capsule(len + 0.05, 0.05), black); f.scale.set(1.4, 1, 0.35); g.add(f)
    } else if (name === 'foot') {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.04, 0.2), orange); f.position.z = 0.06; g.add(f)
    } else if (name === 'hand') {
      /* flippers end in nothing */
    } else {
      g.add(new THREE.Mesh(capsule(len, r * 1.1), black))
    }
    return g
  })
}

const BUILD: Record<Look, () => Rig> = { particles, skeleton, monster, penguin }

export function mountMirror(host: HTMLElement, startLook: Look): MirrorApi {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
  renderer.setClearColor(0x000000)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  host.appendChild(renderer.domElement)
  renderer.domElement.style.display = 'block'

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x000000, 6, 13)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40)

  scene.add(new THREE.HemisphereLight(0x9fb4d6, 0x050505, 0.65))
  const key = new THREE.SpotLight(0xffffff, 26, 12, 0.6, 0.6); key.position.set(0.4, 4.2, 3.2); key.target.position.set(0, 0.8, 0.6); scene.add(key, key.target)
  const glow = new THREE.PointLight(0x7fb3ff, 6, 6); glow.position.set(0, 1.4, MZ - 1.2); scene.add(glow)

  // floor and the wall that holds the mirror
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.95 }))
  floor.rotation.x = -Math.PI / 2; floor.position.z = 2; scene.add(floor)
  const MW = 3.3, MH = 2.4, MY = 1.22
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 1 })
  const wall = (w: number, h: number, x: number, y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), wallMat); m.position.set(x, y, MZ + 0.05); scene.add(m) }
  wall(20, 8, 0, MY + MH / 2 + 4); wall(20, MY - MH / 2 + 0.01, 0, (MY - MH / 2) / 2); wall(8, MH, -MW / 2 - 4, MY); wall(8, MH, MW / 2 + 4, MY)
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x2b2d33, roughness: 0.35, metalness: 0.6, emissive: 0x223044, emissiveIntensity: 0.4 })
  const bar = (w: number, h: number, x: number, y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), frameMat); m.position.set(x, y, MZ + 0.08); scene.add(m) }
  bar(MW + 0.12, 0.06, 0, MY + MH / 2 + 0.03); bar(MW + 0.12, 0.06, 0, MY - MH / 2 - 0.03); bar(0.06, MH, -MW / 2 - 0.03, MY); bar(0.06, MH, MW / 2 + 0.03, MY)
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(MW, MH), new THREE.MeshBasicMaterial({ color: 0x8fb6ff, transparent: true, opacity: 0.045, depthWrite: false }))
  glass.position.set(0, MY, MZ + 0.002); scene.add(glass)

  // the mirror world: everything inside `mirror` is reflected across the mirror plane
  const mirror = new THREE.Group(); mirror.position.z = MZ; mirror.scale.z = -1; scene.add(mirror)
  const mFloor = new THREE.Mesh(new THREE.PlaneGeometry(MW + 2, 6), new THREE.MeshStandardMaterial({ color: 0x0d1320, roughness: 0.9, side: THREE.DoubleSide }))
  mFloor.rotation.x = -Math.PI / 2; mFloor.position.z = 3; mirror.add(mFloor)

  const me = person(); scene.add(me.root)
  let look = startLook
  let twin = BUILD[look](); mirror.add(twin.root)
  me.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true })

  // state
  const pos = new THREE.Vector3(0.7, 0, 0.9), target = pos.clone()
  let yaw = Math.PI, walkPhase = 0
  const arm = { l: 0, r: 0, tl: 0, tr: 0 }

  // pointer → walk target on the floor
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3()
  const aim = (e: PointerEvent) => {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    if (ray.ray.intersectPlane(ground, hit)) target.set(THREE.MathUtils.clamp(hit.x, -AREA.x, AREA.x), 0, THREE.MathUtils.clamp(hit.z, AREA.zMin, AREA.zMax))
  }
  const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') aim(e) }
  const onDown = (e: PointerEvent) => aim(e)
  host.addEventListener('pointermove', onMove); host.addEventListener('pointerdown', onDown)

  const arms = (cmd: 'up' | 'down' | 'left' | 'right') => {
    if (cmd === 'up') { arm.tl = 1; arm.tr = 1 }
    if (cmd === 'down') { arm.tl = 0; arm.tr = 0 }
    if (cmd === 'left') arm.tl = arm.tl > 0.5 ? 0 : 1
    if (cmd === 'right') arm.tr = arm.tr > 0.5 ? 0 : 1
  }

  // size
  const size = () => {
    const w = host.clientWidth, h = host.clientHeight
    renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'
    camera.aspect = w / h
    const portrait = w / h < 1
    // a three-quarter view, so the person and their reflection are both in sight
    camera.fov = portrait ? 58 : 38
    camera.position.set(portrait ? -0.6 : 2.1, portrait ? 1.9 : 2.05, portrait ? 4.3 : 5.6)
    camera.lookAt(portrait ? 0.3 : -0.35, 1.05, MZ + 0.2)
    camera.updateProjectionMatrix()
  }
  size()
  const ro = new ResizeObserver(size); ro.observe(host)

  // only draw while on screen
  let visible = true
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting }, { threshold: 0 })
  io.observe(host)

  const pose = (r: Rig, swing: number, t: number) => {
    r.root.position.copy(pos); r.root.rotation.y = yaw
    r.legL.rotation.x = swing * 0.6; r.legR.rotation.x = -swing * 0.6
    // arms: hanging (0) to straight up (1); while walking they swing a little
    r.armL.rotation.x = -arm.l * 2.9 - swing * 0.45 * (1 - arm.l); r.armL.rotation.z = -0.12 - arm.l * 0.25
    r.armR.rotation.x = -arm.r * 2.9 + swing * 0.45 * (1 - arm.r); r.armR.rotation.z = 0.12 + arm.r * 0.25
    r.foreL.rotation.x = -0.15 - arm.l * 0.2; r.foreR.rotation.x = -0.15 - arm.r * 0.2
    r.root.position.y = Math.abs(swing) * 0.03
    r.tick?.(t)
  }

  let raf = 0, last = performance.now()
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    if (!visible) return
    const d = target.clone().sub(pos); d.y = 0
    const dist = d.length(), moving = dist > 0.04
    if (moving) {
      pos.addScaledVector(d.normalize(), Math.min(dist, 1.5 * dt))
      walkPhase += dt * 9
    } else walkPhase *= 0.9
    // face where you walk; when standing still, turn to face the mirror
    const want = moving ? Math.atan2(d.x, d.z) : Math.PI
    let dy = want - yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2
    yaw += dy * Math.min(1, dt * 7)
    arm.l += (arm.tl - arm.l) * Math.min(1, dt * 6); arm.r += (arm.tr - arm.r) * Math.min(1, dt * 6)
    const swing = moving ? Math.sin(walkPhase) : Math.sin(walkPhase) * 0.3
    const t = now / 1000
    pose(me, swing, t)
    pose(twin, swing, t)
    // the twin stands at the same place in the mirrored world
    twin.root.position.set(pos.x, twin.root.position.y, pos.z - MZ)
    renderer.render(scene, camera)
  }
  raf = requestAnimationFrame(frame)

  const disposeTree = (o: THREE.Object3D) => o.traverse((c) => {
    const m = c as THREE.Mesh
    m.geometry?.dispose()
    const mat = m.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose()
  })

  return {
    setLook(l) {
      if (l === look) return
      look = l
      mirror.remove(twin.root); disposeTree(twin.root)
      twin = BUILD[l](); mirror.add(twin.root)
    },
    arms,
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect()
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerdown', onDown)
      disposeTree(scene); renderer.dispose(); renderer.domElement.remove()
    },
  }
}
