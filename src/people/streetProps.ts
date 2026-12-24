import * as THREE from 'three'
import { attachment } from './cartera'
import type { Playing } from './batch'
import { mateModel } from './props'
import { BLACK, CHROME, type Look, Model, type P2, type P3, RUBBER, STEEL, ball, bend, box, coloured, crook, lathe, noise, outline, painted, rod, sheet, slat, squircle, tube } from './shapes'

export type Carry = 'paraguas' | 'bolsa' | 'mate' | 'pucho' | 'camara' | 'bandera' | 'carrito' | 'policia' | 'corbata'
type Item = Carry | 'papel' | 'termo'
const TAU = Math.PI * 2
const ROOM = 24

const RIBS = 8, WIDE = 0.53, RISE = 0.2, HUB = 0.71
const dome = (r: number) => HUB - RISE * (0.55 * r * r + 0.45 * r ** 3.2)
function umbrella(m: Model) {
  const cloth: Look = { color: '#ffffff', rough: 0.58, tint: 1 }, thin: Look = { color: '#7d8184', rough: 0.35, metal: 0.9 }, wood: Look = { color: '#5b3720', rough: 0.4 }
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.13, 0, -0.13))
  const put = (look: Look, g: THREE.BufferGeometry) => m.set(look, g, lean)
  for (let k = 0; k < RIBS; k++) {
    const [a, b] = [(k / RIBS) * TAU, ((k + 1) / RIBS) * TAU]
    put(cloth, sheet(5, 7, (u, v) => {
      const r = 0.02 + v * 0.98, side = 4 * u * (1 - u)
      const pull = WIDE * r * (1 - 0.055 * side * r ** 3)
      const x = (Math.sin(a) * (1 - u) + Math.sin(b) * u) * pull, z = (Math.cos(a) * (1 - u) + Math.cos(b) * u) * pull
      return [x, dome(r) - 0.012 * side * r + 0.012 * side * r ** 6, z]
    }))
    const along = (r: number, drop: number): P3 => [Math.sin(a) * WIDE * r, dome(r) - drop, Math.cos(a) * WIDE * r]
    put(thin, tube([along(0.03, 0.006), along(0.35, 0.006), along(0.7, 0.006), along(1.015, 0.003)], 0.0017, 5, 3))
    put(thin, tube([[Math.sin(a) * 0.013, 0.47, Math.cos(a) * 0.013], along(0.46, 0.008)], 0.0017, 1, 3))
    put(thin, new THREE.OctahedronGeometry(0.0042).translate(...along(1.015, 0.003)))
  }
  put(thin, rod(0.0056, 0.68, 8).translate(0, 0.375, 0))
  put(BLACK, rod(0.0135, 0.034, 10).translate(0, 0.468, 0))
  put(BLACK, rod(0.013, 0.016, 10).translate(0, HUB - 0.014, 0))
  put(thin, lathe([[0.014, HUB - 0.004], [0.007, HUB + 0.006], [0.0048, HUB + 0.045], [0, HUB + 0.052]], 8))
  const handle = new Model()
  crook(handle, wood, 0.0115, 0.055, 0.031)
  put(wood, handle.soup().build())
}

function flag(m: Model) {
  const wood: Look = { color: '#7b5a3c', rough: 0.6 }, sky: Look = { color: '#7ba6c4', rough: 0.82 }, white: Look = { color: '#e2dfd5', rough: 0.82 }, sun: Look = { color: '#c08f35', rough: 0.8 }
  m.add(wood, rod(0.0125, 1.25, 10, 0.0105), [0, 0.36, 0])
  m.add({ color: '#a98f55', rough: 0.35, metal: 0.8 }, lathe([[0.011, 0], [0.0155, 0.006], [0.009, 0.014], [0.017, 0.03], [0.013, 0.045], [0, 0.066]], 10), [0, 0.98, 0])
  const [long, tall, top] = [0.78, 0.5, 0.96]
  const wave = (u: number, v: number, lift = 0): P3 => {
    const free = u ** 0.8
    return [-0.012 - u * long * 0.95 + 0.02 * free * Math.sin(v * 5), top - tall * (1 - v) - 0.1 * u * u - 0.02 * Math.sin(u * 8) * (1 - v), 0.075 * free * Math.sin(u * 9.5 + v * 1.5) + 0.02 * free * Math.sin(u * 21 - v * 4) + lift]
  }
  for (let i = 0; i < 3; i++) m.add(i === 1 ? white : sky, sheet(22, 5, (u, v) => wave(u, (i + v) / 3)))
  for (const s of [-1, 1]) {
    m.add(sun, sheet(16, 2, (u, v) => { const a = u * TAU, r = 0.036 * v; return wave(0.5 + (Math.cos(a) * r) / long, 0.5 + (Math.sin(a) * r) / tall, s * 0.004) }))
    m.add(sun, sheet(32, 1, (u, v) => { const a = u * TAU, r = v ? (Math.round(u * 32) % 2 ? 0.041 : 0.063) : 0.04; return wave(0.5 + (Math.cos(a) * r) / long, 0.5 + (Math.sin(a) * r) / tall, s * 0.004) }))
  }
  for (const y of [0.955, 0.71, 0.47]) m.add(white, lathe([[0.0145, -0.006], [0.0155, 0], [0.0145, 0.006]], 8), [0, y, 0])
}

/** The wide side goes along z, so the bag hangs beside the leg. */
function sack(m: Model, look: Look, w: number, h: number, d: number, top: number, soft: number, square: number) {
  const wall = (inset: number) => (u: number, v: number): P3 => {
    const low = 1 - v
    const mouth = 1 - 0.42 * soft * v ** 3
    const [z, x] = squircle(u, (w / 2) * (1 - 0.05 * low * soft) - inset, (d / 2) * mouth * (1 + 0.2 * soft * Math.sin(v * 2.6)) - inset, square)
    const crease = soft * 0.0075 * Math.sin(z * 58 + low * 7 + (x > 0 ? 1.7 : 0)) * (0.35 + 0.65 * v) + soft * 0.005 * Math.sin(low * 21 + z * 24)
    return [x + Math.sign(x) * crease, top - h * low - soft * 0.022 * v * (1 - Math.cos((z / w) * TAU)) * 0.5 - soft * 0.012 * Math.sin(Math.abs(z) * 30), z + 0.0025 * noise(u, v, 1)]
  }
  m.add(look, sheet(32, 10, wall(0), true))
  m.add({ ...look, rough: 0.95 }, sheet(24, 2, (u, v) => wall(0.004)(u, 0.7 + v * 0.3), true))
  m.add(look, sheet(24, 2, (u, v) => { const [x, y, z] = wall(0)(u, 0); return [x * (1 - v), y - 0.006 * soft * Math.sin(v * 3), z * (1 - v)] }, true))
}
function tote(m: Model) {
  const cloth: Look = { color: '#ffffff', rough: 0.92, tint: 1 }, seam: Look = { color: '#b9b0a0', rough: 0.95, tint: 1 }
  sack(m, cloth, 0.35, 0.33, 0.13, -0.2, 1, 3)
  for (const s of [-1, 1]) {
    const path: P3[] = [[s * 0.037, -0.3, -0.075], [s * 0.04, -0.215, -0.072], [s * 0.02, -0.08, -0.034], [s * 0.004, 0.006, 0], [s * 0.02, -0.08, 0.034], [s * 0.04, -0.215, 0.072], [s * 0.037, -0.3, 0.075]]
    const c = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
    m.add(seam, sheet(1, 22, (u, v) => { const p = c.getPoint(v), t = c.getTangent(v), k = (u - 0.5) * 0.024 * (0.55 + 0.45 * Math.min(1, Math.abs(v - 0.5) * 5)); return [p.x + s * 0.0045, p.y - t.z * k, p.z + t.y * k] }))
  }
  const crumb: Look = { color: '#b27f45', rough: 0.85 }, green: Look = { color: '#4f6b38', rough: 0.8 }
  m.add(crumb, bend(new THREE.CapsuleGeometry(0.026, 0.24, 4, 10), (x, y, z) => [x + 0.012 * Math.sin(y * 9), y, z * (1 + 0.07 * Math.sin(y * 70))]), [0.012, -0.2, 0.085], [0.3, 0, 0.04])
  for (let i = 0; i < 6; i++) m.add(green, sheet(2, 4, (u, v) => { const w = (u - 0.5) * 0.075 * Math.sin(0.4 + v * 2.5); return [w, v * 0.12, 0.05 * v * v + Math.abs(w) * 0.5 + 0.006 * Math.sin(v * 15 + u * 9)] }), [0.004, -0.255, -0.085 + (i % 3) * 0.028], [0.1, i * 1.1, 0])
}
function paperBag(m: Model) {
  const kraft: Look = { color: '#a98a62', rough: 0.93 }, cord: Look = { color: '#8a6d49', rough: 0.95 }, band: Look = { color: '#5e4a35', rough: 0.9 }
  sack(m, kraft, 0.29, 0.34, 0.125, -0.125, 0.22, 9)
  for (const s of [-1, 1]) {
    m.add(cord, tube([[s * 0.057, -0.155, -0.058], [s * 0.054, -0.11, -0.055], [s * 0.026, -0.025, -0.04], [s * 0.006, 0.006, -0.012], [s * 0.006, 0.006, 0.012], [s * 0.026, -0.025, 0.04], [s * 0.054, -0.11, 0.055], [s * 0.057, -0.155, 0.058]], 0.0026, 22, 5))
    m.add(band, sheet(8, 3, (u, v) => { const a = (u - 0.5) * 2; return [s * (0.0655 + 0.0015 * (1 - a * a)), -0.325 + v * 0.07, a * 0.055 * Math.sqrt(1 - (v * 2 - 1) ** 2 * 0.8)] }))
  }
  const tissue: Look = { color: '#d8d4ca', rough: 0.95 }
  for (let i = 0; i < 3; i++) m.add(tissue, sheet(6, 3, (u, v) => [(u - 0.5) * 0.09, v * (0.055 + 0.025 * Math.sin(u * 9 + i)), 0.012 * Math.sin(u * 8 + i) * v]), [0, -0.15, -0.07 + i * 0.065], [0.15 * (i - 1), 1.2 + i * 0.5, 0])
}

function cigarette(m: Model) {
  const paper: Look = { color: '#e4e0d6', rough: 0.9 }, filter: Look = { color: '#b9854b', rough: 0.85 }
  const at: P3 = [0.03, 0.053, 0.022], turn: P3 = [Math.PI / 2, 0.35, 0]
  const along = (y: number): P3 => { const v = new THREE.Vector3(0, y, 0).applyEuler(new THREE.Euler(...turn)); return [at[0] + v.x, at[1] + v.y, at[2] + v.z] }
  m.add(paper, rod(0.0039, 0.052, 12), along(0.012), turn)
  m.add(filter, rod(0.004, 0.024, 12), along(-0.026), turn)
  m.add({ color: '#d8c9a4', rough: 0.6 }, rod(0.0041, 0.0014, 12), along(-0.0135), turn)
  m.add({ color: '#8d8a86', rough: 1 }, bend(rod(0.0038, 0.013, 10, 0.0026), (x, y, z) => [x + noise(x, y, z) * 0.0008, y, z + noise(z, y, x) * 0.0008]), along(0.0445), turn)
  m.add({ color: '#c2461c', rough: 1 }, rod(0.00405, 0.003, 12), along(0.0385), turn)
}

function camera(m: Model) {
  const skin: Look = { color: '#1d1e20', rough: 0.86 }, body: Look = { color: '#2a2b2e', rough: 0.5 }
  const x0 = 0.06
  m.add(body, box(0.126, 0.074, 0.038, 0.01), [x0, 0.012, 0])
  m.add(skin, box(0.128, 0.044, 0.0395, 0.006, 1), [x0, 0.006, 0])
  m.add(skin, bend(new THREE.CapsuleGeometry(0.0145, 0.045, 2, 9), (x, y, z) => [x * 1.15, y, z]), [0.012, 0.007, 0.018])
  m.add(body, bend(box(0.05, 0.03, 0.044, 0.008), (x, y, z) => [x * (y > 0 ? 0.68 : 1), y, z * (y > 0 ? 0.82 : 1)]), [x0 + 0.004, 0.054, 0.004])
  m.add(STEEL, slat(0.017, 0.003, 0.016), [x0 + 0.004, 0.0705, 0])
  m.add(body, rod(0.0115, 0.009, 14), [0.105, 0.0535, 0])
  m.add(STEEL, rod(0.0055, 0.006, 10), [0.014, 0.0515, 0.012])
  const lens = (look: Look, pts: readonly P2[]) => m.add(look, lathe(pts, 18).rotateX(Math.PI / 2), [x0 + 0.004, 0.012, 0.018])
  lens(body, [[0.031, 0], [0.032, 0.004], [0.032, 0.014], [0.03, 0.016]])
  lens(skin, [[0.03, 0.016], [0.0315, 0.018], [0.0312, 0.036]])
  lens(body, [[0.03, 0.036], [0.031, 0.038], [0.0325, 0.056], [0.0312, 0.058], [0.0285, 0.0575], [0.026, 0.05]])
  lens({ color: '#8b2f2a', rough: 0.4 }, [[0.0313, 0.0525], [0.0328, 0.053], [0.0329, 0.0545], [0.0314, 0.055]])
  m.add({ color: '#1f2c3d', rough: 0.06, metal: 0.35 }, new THREE.SphereGeometry(0.044, 18, 3, 0, TAU, 0, 0.64).rotateX(Math.PI / 2).scale(1, 1, 0.5), [x0 + 0.004, 0.012, 0.0505])
  m.add(BLACK, slat(0.074, 0.05, 0.002), [x0 + 0.01, 0.008, -0.0195])
  m.add({ color: '#6f8794', rough: 0.2 }, new THREE.PlaneGeometry(0.064, 0.042).rotateY(Math.PI), [x0 + 0.01, 0.008, -0.0207])
  m.add(RUBBER, slat(0.024, 0.017, 0.008), [x0 + 0.004, 0.0535, -0.0205])
  const strap: P3[] = [[0.122, 0.04, 0], [0.142, 0.01, -0.006], [0.13, -0.075, -0.014], [0.075, -0.125, -0.02], [0.02, -0.095, -0.018], [-0.008, -0.02, -0.008], [-0.004, 0.04, 0]]
  const c = new THREE.CatmullRomCurve3(strap.map((p) => new THREE.Vector3(...p)))
  m.add({ color: '#33302d', rough: 0.9 }, sheet(1, 24, (u, v) => { const p = c.getPoint(v); return [p.x, p.y, p.z + (u - 0.5) * 0.013] }))
}

function cart(m: Model) {
  const cloth: Look = { color: '#ffffff', rough: 0.88, tint: 1 }, hem: Look = { color: '#a5a096', rough: 0.9, tint: 1 }, tubeLook: Look = { color: '#85898c', rough: 0.36, metal: 0.88 }
  const back = (y: number) => 0.395 + (0.99 - y) * 0.235
  for (const s of [-1, 1]) {
    m.add(tubeLook, tube([[s * 0.165, 0.09, back(0.09)], [s * 0.165, 0.5, back(0.5)], [s * 0.165, 0.9, back(0.9)], [s * 0.158, 0.955, back(0.965) - 0.035], [s * 0.12, 0.985, back(0.99) - 0.075]], 0.0085, 9, 6))
    m.add(tubeLook, tube([[s * 0.12, 0.2, back(0.2)], [s * 0.12, 0.16, 0.74], [s * 0.12, 0.05, 0.79], [s * 0.12, 0.012, 0.79]], 0.0065, 6, 5))
    m.add(RUBBER, new THREE.TorusGeometry(0.078, 0.0125, 4, 14).rotateY(Math.PI / 2), [s * 0.205, 0.0905, back(0.09)])
    m.add({ color: '#9b9d9c', rough: 0.55 }, rod(0.02, 0.03, 8).rotateZ(Math.PI / 2), [s * 0.205, 0.0905, back(0.09)])
    for (let i = 0; i < 5; i++) m.add({ color: '#9b9d9c', rough: 0.55 }, slat(0.008, 0.062, 0.011).translate(0, 0.042, 0), [s * 0.205, 0.0905, back(0.09)], [(i / 5) * TAU, 0, 0])
  }
  m.add(tubeLook, rod(0.006, 0.42, 8).rotateZ(Math.PI / 2), [0, 0.0905, back(0.09)])
  m.add(tubeLook, slat(0.33, 0.012, 0.006), [0, 0.2, back(0.2)])
  m.add(RUBBER, rod(0.0125, 0.255, 10).rotateZ(Math.PI / 2), [0, 0.987, back(0.99) - 0.076])
  const side = (u: number, v: number, grow = 0): P3 => {
    const [x, z] = squircle(u, 0.165 + 0.012 * Math.sin(v * 3) + grow, 0.115 + 0.02 * Math.sin(v * 2.7) + grow, 5)
    const crease = 0.0055 * Math.sin(v * 25 + x * 26 + (z > 0 ? 1 : 0)) + 0.004 * Math.sin(x * 74 + v * 6)
    return [x + Math.sign(x) * crease * 0.6, 0.19 + v * 0.55, back(0.19 + v * 0.55) + 0.135 + z + crease * Math.sign(z)]
  }
  m.add(cloth, sheet(26, 7, (u, v) => side(u, v), true))
  m.add(cloth, sheet(20, 1, (u, v) => { const [x, y, z] = side(u, 0), c = back(0.19) + 0.135; return [x * (1 - v), y, c + (z - c) * (1 - v)] }, true))
  m.add(hem, sheet(24, 4, (u, v) => {
    const k = Math.min(1, v * 2), c = back(0.74) + 0.135
    const [x, , z] = side(u, 1, 0.01), shut = v < 0.5 ? 1 : 1 - (v - 0.5) * 2
    const droop = z > c ? 0.075 : 0.022
    return [x * shut, 0.745 - droop * (1 - k) + 0.02 * (1 - shut ** 2) + 0.004 * Math.sin(x * 40 + z * 30), c + (z - c) * shut]
  }, true))
  m.add(hem, sheet(5, 3, (u, v) => { const [x, y, z] = side(0.17 + u * 0.16, 0.18 + v * 0.3, 0.007); return [x, y, z] }))
  m.add(BLACK, slat(0.022, 0.12, 0.004), [0, 0.68, back(0.7) + 0.272], [0.2, 0, 0])
  m.add(STEEL, slat(0.03, 0.02, 0.006), [0, 0.635, back(0.64) + 0.27], [0.2, 0, 0])
}

const chest = (x: number, y: number) => 0.152 - 0.05 * Math.max(0, (y - 0.16) / 0.12) ** 1.5 - 0.09 * y * Math.min(0, y) - 1.55 * x * x
function suit(m: Model) {
  const jacket: Look = { color: '#262e3d', rough: 0.86 }, shirt: Look = { color: '#d9dadb', rough: 0.86 }, silk: Look = { color: '#ffffff', rough: 0.5, tint: 1 }
  const lay = (look: Look, off: number, cols: number, rows: number, at: (u: number, v: number) => P2, puff = 0) =>
    m.add(look, sheet(cols, rows, (u, v) => { const [x, y] = at(u, v); return [x, y, chest(x, y) + off + puff * Math.sin(u * Math.PI)] }))
  lay(shirt, 0.005, 6, 8, (u, v) => { const y = 0.265 - v * 0.27; return [(u - 0.5) * 2 * (0.074 * (1 - v) + 0.004), y] })
  for (const s of [-1, 1]) {
    lay(jacket, 0.01, 4, 12, (u, v) => {
      const y = 0.285 - v * 0.3, notch = v > 0.24 && v < 0.33 ? 0.016 : 0
      const inner = 0.076 * (1 - v) ** 0.92
      return [s * (inner + u * ((v < 0.28 ? 0.036 : 0.062) * (1 - v) ** 0.55 + 0.004 - notch)), y + u * (v < 0.28 ? -0.012 : 0.02 * (1 - v))]
    }, 0.004)
    m.add(shirt, sheet(4, 3, (u, v) => { const x = s * (0.006 + u * 0.056), y = 0.262 + u * 0.026 - v * (0.045 - 0.018 * u); return [x, y, chest(x, y) + 0.015 - 0.005 * v + 0.003 * Math.sin(v * 3)] }))
  }
  const blade = (v: number) => (v < 0.88 ? 0.0135 + 0.0165 * (v / 0.88) : 0.03 * (1 - (v - 0.88) / 0.12))
  m.add(silk, sheet(6, 14, (u, v) => { const k = (u - 0.5) * 2, y = 0.226 - v * 0.36; return [k * blade(v) + 0.002 * Math.sin(v * 5), y, chest(0, y) + 0.0145 + 0.0055 * (1 - k * k) + 0.002 * Math.sin(v * 9 + k)] }))
  m.add(silk, bend(new THREE.SphereGeometry(1, 14, 8), (x, y, z) => [x * (0.0145 + 0.0055 * y), 0.2375 + y * 0.0155, 0.142 + z * 0.0115]))
  m.add(CHROME, box(0.034, 0.0045, 0.003, 0.001), [0.004, 0.09, chest(0, 0.09) + 0.0225])
  m.add(BLACK, rod(0.0062, 0.003, 12).rotateX(Math.PI / 2), [0.012, -0.045, chest(0, -0.045) + 0.012])
}

const waist = (u: number, v: number, grow = 0): P3 => { const [x, z] = squircle(u, 0.187 + grow, 0.146 + grow, 2.5); return [x, -0.172 + v * 0.045, 0.025 + z] }
const around = (u: number, y: number, grow: number): { at: P3; turn: P3 } => {
  const [x, , z] = waist(u, 0, grow), [x2, , z2] = waist(u + 0.01, 0, grow)
  return { at: [x, y, z], turn: [0, Math.atan2(-(z2 - z), x2 - x), 0] }
}
function police(m: Model) {
  const leather: Look = { color: '#1a1b1d', rough: 0.56 }, web: Look = { color: '#212327', rough: 0.86 }
  m.add(web, sheet(32, 1, (u, v) => waist(u, v), true))
  m.add(web, sheet(32, 1, (u, v) => waist(u, 1, 0.0 - v * 0.012), true))
  m.add(STEEL, box(0.056, 0.04, 0.005, 0.003), [0, -0.15, 0.174])
  m.add(web, slat(0.036, 0.022, 0.004), [0, -0.15, 0.1762])
  const hang = (look: Look, g: THREE.BufferGeometry, u: number, y: number, out: number) => { const p = around(u, y, out); m.add(look, g, p.at, p.turn) }
  for (const u of [0.13, 0.17]) { hang(leather, slat(0.034, 0.066, 0.024), u, -0.158, 0.012); hang(leather, slat(0.037, 0.026, 0.027), u, -0.134, 0.013); hang(STEEL, rod(0.0035, 0.003, 6).rotateX(Math.PI / 2), u, -0.14, 0.027) }
  hang(leather, bend(box(0.052, 0.15, 0.034, 0.012), (x, y, z) => [x * (1 + y * 1.4), y, z]), 0.485, -0.205, 0.018)
  hang(BLACK, bend(box(0.03, 0.082, 0.027, 0.008), (x, y, z) => [x - y * 0.25, y, z]), 0.485, -0.105, 0.02)
  hang(web, slat(0.05, 0.012, 0.038), 0.485, -0.145, 0.02)
  const stick = around(0.955, -0.27, 0.019)
  m.add(RUBBER, lathe([[0, -0.2], [0.0132, -0.194], [0.0135, 0.075], [0.016, 0.08], [0.0135, 0.089], [0.0145, 0.12], [0.0155, 0.19], [0, 0.198]], 10), stick.at, [0.06, 0, 0.05])
  m.add(leather, lathe([[0.0185, -0.007], [0.0195, 0], [0.0185, 0.007]], 10), [stick.at[0], -0.158, stick.at[2]])
  const [rx, ry, rz] = [-0.112, 0.155, 0.143]
  m.add(BLACK, box(0.052, 0.098, 0.029, 0.006), [rx, ry, rz])
  m.add(web, slat(0.057, 0.05, 0.033), [rx, ry - 0.032, rz])
  m.add(BLACK, tube([[rx - 0.016, ry + 0.045, rz], [rx - 0.016, ry + 0.09, rz], [rx - 0.0165, ry + 0.135, rz - 0.003]], 0.0042, 3, 6))
  m.add(BLACK, rod(0.006, 0.012, 8), [rx + 0.013, ry + 0.053, rz])
  m.add({ color: '#6f8a76', rough: 0.25 }, new THREE.PlaneGeometry(0.031, 0.014), [rx, ry + 0.03, rz + 0.0148])
  for (let i = 0; i < 4; i++) m.add(web, slat(0.03, 0.0022, 0.001), [rx, ry + 0.017 - i * 0.0048, rz + 0.0148])
  const coil = Array.from({ length: 28 }, (_, i): P3 => { const k = i / 27, a = i * 1.75; return [rx + 0.026 + 0.055 * k + Math.cos(a) * 0.005, ry + 0.03 - Math.sin(k * Math.PI) * 0.075 + 0.07 * k, rz + 0.004 - 0.012 * k + Math.sin(a) * 0.005] })
  m.add(BLACK, tube(coil, 0.0017, 40, 3))
  m.add(BLACK, slat(0.034, 0.044, 0.018), [rx + 0.088, ry + 0.082, rz - 0.018], [-0.35, 0, 0.1])
  const star = outline(Array.from({ length: 16 }, (_, i): P2 => { const a = (i / 16) * TAU, r = i % 2 ? 0.0155 : 0.0215; return [Math.sin(a) * r, Math.cos(a) * r] }))
  m.add({ color: '#b19a5c', rough: 0.32, metal: 0.9 }, new THREE.ExtrudeGeometry(star, { depth: 0.003, bevelEnabled: false }), [0.098, 0.165, 0.1335], [-0.1, 0.34, 0])
  m.add(STEEL, ball(0.008, 8), [0.0985, 0.165, 0.1375], [0, 0, 0], [1, 1, 0.4])
}

function flask(m: Model) {
  const steel: Look = { color: '#8e9396', rough: 0.34, metal: 0.88 }, dark: Look = { color: '#25282a', rough: 0.66 }
  const at: P3 = [0.215, 1.225, 0.06], turn: P3 = [1.3, 0, 0.08]
  const put = (look: Look, pts: readonly P2[]) => m.add(look, lathe(pts, 24), at, turn)
  put(dark, [[0, -0.146], [0.04, -0.146], [0.0432, -0.142], [0.0432, -0.122], [0.0422, -0.12]])
  put(steel, [[0.0422, -0.12], [0.0422, 0.078], [0.0405, 0.09], [0.034, 0.102], [0.03, 0.106]])
  put(dark, [[0.03, 0.104], [0.032, 0.107], [0.032, 0.115], [0.03, 0.117]])
  put(steel, [[0.032, 0.117], [0.034, 0.118], [0.0325, 0.158], [0.029, 0.167], [0, 0.169]])
}

const MAKE: Record<Exclude<Item, 'mate'>, (m: Model) => void> = {
  paraguas: umbrella, bandera: flag, bolsa: tote, papel: paperBag, pucho: cigarette, camara: camera, carrito: cart, corbata: suit, policia: police, termo: flask,
}
function shape(item: Item) {
  if (item === 'mate') return coloured(mateModel().soup()).rotateX(-0.12).translate(0.014, 0, 0)
  const m = new Model()
  MAKE[item](m)
  const g = coloured(m.soup())
  return item === 'corbata' ? g.rotateX(-0.06).translate(0, 0.058, -0.006) : g
}

const DYES: Partial<Record<Item, readonly THREE.Color[]>> = Object.fromEntries(Object.entries({
  paraguas: ['#24262b', '#2b3850', '#5b2530', '#2c4438', '#6d6a63', '#232428', '#8a7a5e', '#39404a', '#48334d', '#24262b'],
  bolsa: ['#cbbfa6', '#5f6b57', '#3d4a5e', '#8b5a42', '#b9ab8e', '#4a4744'],
  carrito: ['#3b4a5c', '#6b2f2c', '#4c5a46', '#4b4650', '#7a5b3c'],
  corbata: ['#5c1f2a', '#27385c', '#3f4a3a', '#5a4a2c', '#3a3440'],
}).map(([k, list]) => [k, list.map((c) => new THREE.Color(c))]))
const WHITE = new THREE.Color('#ffffff')

export class StreetProps {
  readonly root = new THREE.Group()
  private batches = new Map<Item, THREE.InstancedMesh>()
  private material = painted()
  private m = new THREE.Matrix4()
  private hand = new THREE.Vector3()
  private people = new WeakMap<Playing, number>()
  private seen = 0

  begin(origin: THREE.Vector3) {
    this.root.position.copy(origin)
    for (const b of this.batches.values()) b.count = 0
  }

  add(carry: Carry, person: THREE.Matrix4, p: Playing) {
    this.m.copy(person)
    if (carry === 'policia' || carry === 'corbata') this.m.multiply(attachment(p, 'chest'))
    else if (carry !== 'carrito') {
      if (!p.track.hands.length || p.mix > 0.5) return
      this.m.setPosition(this.hand.setFromMatrixPosition(attachment(p, 'hands')).applyMatrix4(person))
    }
    const who = this.number(p)
    this.put(carry === 'bolsa' && who % 5 < 2 ? 'papel' : carry, this.m, who)
    if (carry === 'mate') this.put('termo', person, who)
  }

  private number(p: Playing) {
    let n = this.people.get(p)
    if (n === undefined) { n = this.seen++; this.people.set(p, n) }
    return n
  }

  private put(item: Item, at: THREE.Matrix4, who: number) {
    let b = this.batches.get(item)
    if (!b) {
      b = new THREE.InstancedMesh(shape(item), this.material, ROOM)
      b.frustumCulled = false
      b.count = 0
      this.batches.set(item, b)
      this.root.add(b)
    }
    if (b.count >= b.instanceMatrix.count) return
    const dyes = DYES[item]
    b.setColorAt(b.count, dyes ? dyes[(who * 7) % dyes.length] : WHITE)
    b.setMatrixAt(b.count++, at)
  }

  flush() {
    for (const b of this.batches.values()) {
      b.visible = b.count > 0
      if (!b.visible) continue
      b.instanceMatrix.needsUpdate = true
      b.instanceColor!.needsUpdate = true
    }
  }
}
