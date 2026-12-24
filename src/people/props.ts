import * as THREE from 'three'
import { type Cell, Soup } from '../cars/soup'
import type { CosaId } from '../ventas'
import type { Playing } from './batch'
import { BLACK, CHROME, type Look, Model, type P2, type P3, type Pen, RUBBER, STEEL, ball, bend, box, crook, lathe, noise, once, outline, plate, print, ring, rod, sheet, squircle, tube } from './shapes'

const TAU = Math.PI * 2
const UP = new THREE.Vector3(0, 1, 0)

function hidden(g: THREE.Group): THREE.Group {
  g.visible = false
  g.scale.setScalar(0.001)
  return g
}

export const mateModel = once(() => {
  const m = new Model()
  const gourd: Look = { color: '#4b2a18', rough: 0.42 }
  const leather: Look = { color: '#2c1a12', rough: 0.68 }
  m.add(gourd, lathe([[0, -0.046], [0.02, -0.045], [0.034, -0.032], [0.041, -0.012], [0.041, 0.004], [0.036, 0.022], [0.031, 0.034]], 24))
  m.add(leather, lathe([[0, -0.05], [0.024, -0.05], [0.028, -0.045], [0.037, -0.03], [0.0385, -0.027], [0.037, -0.025]], 24))
  m.add(leather, tube([[0.0405, -0.026, 0.004], [0.0435, -0.01, 0], [0.042, 0.008, -0.003], [0.036, 0.026, 0]], 0.0016, 8, 5))
  m.add(STEEL, lathe([[0.0325, 0.027], [0.0338, 0.029], [0.0322, 0.041], [0.0335, 0.046], [0.0322, 0.0485], [0.03, 0.0475], [0.029, 0.041], [0.029, 0.036]], 28))
  m.add({ color: '#69752f', rough: 1 }, sheet(16, 3, (u, v) => {
    const [x, z] = squircle(u, 0.0295 * (1 - v), 0.0295 * (1 - v), 2)
    return [x, 0.0405 + x * 0.16 + noise(x, z, v) * 0.0035, z]
  }, true))
  m.add(CHROME, tube([[0.008, 0.02, 0.004], [0.001, 0.07, -0.004], [-0.005, 0.105, -0.014], [-0.008, 0.128, -0.031], [-0.009, 0.137, -0.049]], 0.0028, 16, 7))
  m.add(CHROME, rod(0.0042, 0.006, 10), [0.0002, 0.076, -0.0052], [-0.25, 0, 0.1])
  m.add({ color: '#c39a4c', rough: 0.25, metal: 0.95 }, box(0.0085, 0.0034, 0.017, 0.0016), [-0.0092, 0.1392, -0.054], [-0.35, 0.1, 0])
  return m
})
export const makeMate = () => hidden(mateModel().group(new THREE.Group()))

const keyModel = once(() => {
  const m = new Model()
  const brass: Look = { color: '#b9a878', rough: 0.34, metal: 0.95 }
  const bow = outline(Array.from({ length: 32 }, (_, i): P2 => { const a = (i / 32) * TAU; return [Math.cos(a) * 0.0125 * (1 + 0.08 * Math.cos(3 * a)), 0.018 + Math.sin(a) * 0.0115] }))
  bow.holes.push(new THREE.Path().absellipse(0, 0.0125, 0.0036, 0.0028, 0, TAU))
  m.add(brass, plate(bow, 0.0014, 0.0005, 6, 1))
  m.add(brass, plate(outline([[-0.0042, 0.027], [0.0042, 0.027], [0.0042, 0.034], [0.0036, 0.038], [0.0018, 0.041], [0.0036, 0.044], [0.0012, 0.047], [0.003, 0.05], [0.0008, 0.053], [0.0034, 0.057], [0.0016, 0.06], [0.0034, 0.064], [0, 0.07], [-0.0036, 0.066], [-0.0036, 0.036], [-0.0042, 0.034]]), 0.001, 0.0004, 1, 1))
  m.add(STEEL, box(0.0016, 0.03, 0.0022, 0.0004), [-0.0014, 0.049, 0])
  m.add(STEEL, ring(0.0125, 0.0009, 24), [0, 0.0012, 0], [0, 1.1, 0])
  m.add(STEEL, ring(0.0125, 0.0009, 24), [0, 0.0012, 0.0012], [0, 1.14, 0])
  const hide: Look = { color: '#6d3524', rough: 0.55 }
  m.add(hide, slab(0.024, 0.044, 0.0028, 0.008).translate(0, -0.025, 0), [0.003, -0.01, 0], [0.2, 0.35, 0.16])
  m.add({ color: '#d9b98c', rough: 0.8 }, tube([[-0.0095, -0.014, 0], [-0.0085, -0.041, 0], [0, -0.046, 0], [0.0085, -0.041, 0], [0.0095, -0.014, 0], [0, -0.004, 0]], 0.0004, 20, 4, true), [0.003, -0.01, 0.0018], [0.2, 0.35, 0.16])
  return m
})
export const makeLlave = () => hidden(keyModel().group(new THREE.Group()))

const brickModel = once(() => {
  const m = new Model()
  const clay: Look = { color: '#7d4632', rough: 0.97 }, core: Look = { color: '#94543a', rough: 1 }, mortar: Look = { color: '#8d887e', rough: 1 }
  const lump = (x: number, y: number, z: number) => Math.sin(x * 47 + z * 31) * Math.sin(y * 61 + z * 43 + 1) + 0.5 * Math.sin(x * 113 + y * 97 + z * 131)
  const g = bend(new THREE.BoxGeometry(0.15, 0.062, 0.105, 18, 7, 12), (x, y, z) => {
    const corner = 1 - 0.07 * (Math.abs(y) / 0.031) ** 8 * (Math.abs(z) / 0.0525) ** 8
    const broken = Math.max(0, (x - 0.02) / 0.055)
    const cut = broken * (0.006 * lump(1.3, y * 1.7, z * 0.8) + 0.004 * lump(z, y, 0.4) - 0.2 * y - 0.12 * z - 0.02)
    const n = 0.0007 * lump(x * 3, y * 3, z * 3) + broken * 0.0022 * noise(x, y, z)
    return [x * (x < 0 ? corner : 1) + cut, y * corner + n + (y > 0 ? -broken * 0.004 : 0), z * corner + n]
  })
  const { index, normal, position } = { index: g.index!, ...g.attributes } as { index: THREE.BufferAttribute; normal: THREE.BufferAttribute; position: THREE.BufferAttribute }
  const faces: [number[], number[]] = [[], []]
  for (let i = 0; i < index.count; i += 3) {
    const tri = [0, 1, 2].map((k) => index.getX(i + k))
    faces[tri.some((k) => normal.getX(k) > 0.45 && position.getX(k) > 0.03) ? 1 : 0].push(...tri)
  }
  m.add(clay, g.clone().setIndex(faces[0]), [0, 0.036, 0])
  const chips = g.clone().setIndex(faces[1]).toNonIndexed()
  chips.computeVertexNormals()
  m.add(core, chips, [0, 0.036, 0])
  for (const [x, y, z, w, d] of [[-0.03, 0.065, 0.012, 0.045, 0.034], [-0.064, 0.064, -0.028, 0.02, 0.022], [0.016, 0.064, -0.03, 0.026, 0.016]]) {
    m.add(mortar, bend(new THREE.SphereGeometry(1, 16, 8), (a, b, c) => { const k = 1 + 0.25 * lump(a * 0.06, 0.02, c * 0.06); return [a * w * k, b * 0.0055 * (1 + 0.4 * lump(a * 0.1, 0, c * 0.1)), c * d * k] }), [x, y, z])
  }
  return m
})
export const makeCascote = () => hidden(brickModel().group(new THREE.Group()))

const LEAF: Look = { color: '#3f5f36', rough: 0.62 }
const STEM: Look = { color: '#58763f', rough: 0.7 }
const BLOOMS: readonly (readonly [Look, Look])[] = [
  [{ color: '#8a1c2b', rough: 0.72 }, { color: '#a92a3a', rough: 0.68 }],
  [{ color: '#d58f8d', rough: 0.72 }, { color: '#e8bcb4', rough: 0.68 }],
  [{ color: '#e3cfa8', rough: 0.72 }, { color: '#f0e6d2', rough: 0.68 }],
]
const PETALS = [[2, 0.0025, 0.0065, 2, 0.026, 0], [3, 0.004, 0.012, 1.4, 0.026, 0.001], [4, 0.005, 0.02, 1.1, 0.0235, 0.004], [5, 0.006, 0.029, 0.92, 0.018, 0.008]] as const

const spot = new THREE.Object3D()
function toward(at: P3, spin = 0, size = 1): THREE.Matrix4 {
  const [x, , z] = at
  spot.position.set(...at)
  spot.quaternion.setFromUnitVectors(UP, new THREE.Vector3(x * 7, 1, z * 7).normalize())
  spot.rotateY(spin)
  spot.scale.setScalar(size)
  spot.updateMatrix()
  return spot.matrix.clone()
}
function rose(m: Model, [deep, light]: readonly [Look, Look], at: P3, spin: number, size: number) {
  const place = toward(at, spin, size)
  PETALS.forEach(([count, low, wide, spread, high, curl], k) => {
    for (let i = 0; i < count; i++) {
      const turn = (i / count) * TAU + k * 1.3
      m.set(k < 2 ? deep : light, sheet(3, k < 2 ? 2 : 3, (u, v) => {
        const side = u * 2 - 1
        const reach = Math.sin(Math.min(1, v * 1.25) * Math.PI / 2)
        const r = low + (wide - low) * reach + curl * v ** 4
        const a = turn + side * spread * (0.35 + 0.65 * reach) * (1 - 0.35 * v ** 6)
        return [Math.sin(a) * r, high * v * (1 - 0.12 * side * side * v) - curl * 0.7 * v ** 5, Math.cos(a) * r]
      }), place)
    }
  })
  m.set(LEAF, new THREE.ConeGeometry(0.008, 0.012, 7, 1, true).rotateX(Math.PI).translate(0, -0.002, 0), place)
}
function daisy(m: Model, at: P3, spin: number, size: number) {
  const place = toward(at, spin, size)
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU, droop = 0.004 * Math.sin(i * 5)
    m.set(DAISY, sheet(1, 2, (u, v) => {
      const [r, w] = [0.005 + v * 0.021, (u - 0.5) * 0.0072 * Math.sin(0.5 + v * 2.2)]
      return [Math.sin(a) * r + Math.cos(a) * w, 0.003 + 0.004 * Math.sin(v * 2.4) - droop * v + Math.abs(u - 0.5) * 0.002, Math.cos(a) * r - Math.sin(a) * w]
    }), place)
  }
  m.set(POLLEN, new THREE.SphereGeometry(0.0072, 9, 4, 0, TAU, 0, 1.6).scale(1, 0.6, 1).translate(0, 0.003, 0), place)
}
const DAISY: Look = { color: '#ece9df', rough: 0.7 }
const POLLEN: Look = { color: '#c9962c', rough: 0.95 }
function leaf(m: Model, at: P3, spin: number, long: number) {
  m.set(LEAF, sheet(2, 4, (u, v) => {
    const w = (u - 0.5) * long * 0.52 * Math.sin(Math.PI * v ** 0.75)
    return [w, long * (v * 0.85 - 0.35 * v * v) + Math.abs(w) * 0.35, long * 0.75 * v * v]
  }), toward(at, spin))
}

const bouquetModel = once(() => {
  const m = new Model()
  const kraft: Look = { color: '#b99a73', rough: 0.88 }, tissue: Look = { color: '#ddd6c6', rough: 0.92 }, satin: Look = { color: '#7b2436', rough: 0.36 }
  const wrap = (r: number, high: number, folds: number, phase: number) => (u: number, v: number): P3 => {
    const a = u * TAU, open = v ** 1.15
    const pleat = Math.abs(((u * folds + phase) % 1) - 0.5) * 2
    const rr = 0.017 + (r - 0.017) * open + (pleat - 0.5) * 0.016 * open
    const top = high + 0.032 * Math.cos(a - 2.6 + phase) + (pleat - 0.5) * 0.02
    return [-Math.cos(a) * rr, 0.012 + (top - 0.012) * v, Math.sin(a) * rr]
  }
  m.add(kraft, sheet(44, 4, wrap(0.1, 0.178, 11, 0), true))
  m.add(tissue, sheet(26, 3, wrap(0.09, 0.19, 13, 0.4), true))
  m.add(kraft, sheet(18, 2, (u, v) => { const a = u * TAU, r = 0.0175 + v * 0.013 + 0.0022 * Math.sin(a * 6); return [-Math.cos(a) * r, 0.014 - v * 0.05, Math.sin(a) * r] }, true))
  for (let i = 0; i < 8; i++) { const a = i * 2.4, r = 0.004 + (i % 3) * 0.0045; m.add(STEM, rod(0.0024, 0.11 + (i % 3) * 0.012, 6), [Math.cos(a) * r, -0.07, Math.sin(a) * r], [Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09]) }
  m.add(satin, lathe([[0.022, 0.052], [0.0245, 0.054], [0.0265, 0.066], [0.025, 0.068]], 20))
  for (const s of [-1, 1]) {
    m.add(satin, sheet(10, 2, (u, v) => { const a = u * TAU; return [s * (0.017 - 0.017 * Math.cos(a)), Math.sin(a) * 0.0095 + s * 0.001, (v - 0.5) * 0.011 * (0.4 + 0.6 * Math.sin(a / 2))] }), [0, 0.061, 0.029], [0.2, 0, s * 0.18])
    m.add(satin, sheet(2, 6, (u, v) => [s * (0.004 + v * 0.017) + (u - 0.5) * 0.01, -v * 0.066, Math.sin(v * 7) * 0.003 + v * 0.004]), [0, 0.06, 0.03])
  }
  m.add(satin, ball(0.0062, 8), [0, 0.061, 0.03])
  for (let i = 0; i < 13; i++) {
    const r = 0.081 * Math.sqrt(i / 12), a = i * 2.4 + 0.5
    const at: P3 = [Math.cos(a) * r, 0.236 - r * r * 5 + (i % 3) * 0.004, Math.sin(a) * r]
    m.add(STEM, rod(0.0018, 0.1, 3), [at[0] * 0.75, at[1] - 0.052, at[2] * 0.75], [at[2] * 4, 0, -at[0] * 4])
    if ([2, 4, 7, 9, 11].includes(i)) daisy(m, at, i, 1.02)
    else rose(m, BLOOMS[[0, 1, 0, 2, 0, 0, 1, 0, 2, 0, 1, 0, 0][i] ?? 0], at, i * 1.7, 0.96 + (i % 2) * 0.08)
  }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2; leaf(m, [Math.cos(a) * 0.074, 0.192, Math.sin(a) * 0.074], 1.57 - a, 0.058) }
  for (let i = 0; i < 8; i++) { const a = i * 2.05, r = 0.034 + (i % 4) * 0.017; m.add(DAISY, new THREE.IcosahedronGeometry(0.0034, 0), [Math.cos(a) * r, 0.262 - r * r * 5 + (i % 3) * 0.006, Math.sin(a) * r]) }
  return m
})
export function makeRamo(): THREE.Group {
  const up = bouquetModel().group(new THREE.Group())
  up.rotation.z = Math.PI / 2
  return hidden(new THREE.Group().add(up))
}

const NOTES = [['#a9c0a0', 500], ['#bfa9c9', 1000], ['#d8b48e', 2000]] as const
const NOTE = { w: 512, h: 216 }
function engrave(g: Pen, y: number, value: number | null) {
  const { w, h } = NOTE
  g.save()
  g.translate(0, y)
  g.beginPath(); g.rect(0, 0, w, h); g.clip()
  g.fillStyle = '#f4f1e6'; g.fillRect(0, 0, w, h)
  const line = (alpha: number, wide = 1) => { g.strokeStyle = `rgba(38,44,52,${alpha})`; g.lineWidth = wide }
  line(0.22)
  for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, 8 + i * 8 + Math.sin(x * 0.021 + i * 0.45) * 13); g.stroke() }
  line(0.32)
  for (let i = 0; i < 24; i++) { g.beginPath(); g.ellipse(value ? 196 : 256, h / 2, 62, 24, (i / 24) * Math.PI, 0, TAU); g.stroke() }
  line(0.75, 3); g.strokeRect(9, 9, w - 18, h - 18)
  g.fillStyle = 'rgba(30,36,44,.88)'
  if (value) {
    g.fillStyle = 'rgba(244,241,230,.9)'; g.beginPath(); g.ellipse(395, 110, 66, 86, 0, 0, TAU); g.fill()
    line(0.7, 2); g.stroke()
    g.fillStyle = 'rgba(38,44,52,.78)'
    g.beginPath(); g.ellipse(395, 102, 29, 38, 0, 0, TAU); g.fill()
    g.beginPath(); g.ellipse(395, 186, 58, 44, 0, Math.PI, 0); g.fill(); g.fillRect(381, 130, 28, 20)
    g.beginPath(); g.ellipse(395, 76, 57, 9, -0.05, 0, TAU); g.fill()
    g.beginPath(); g.ellipse(395, 66, 30, 21, 0, Math.PI, 0); g.fill()
    g.fillStyle = 'rgba(244,241,230,.55)'; g.beginPath(); g.ellipse(404, 106, 15, 24, 0.1, 0, TAU); g.fill()
    g.fillStyle = 'rgba(30,36,44,.9)'
    g.font = '700 62px Georgia, serif'; g.fillText(String(value), 26, 74)
    g.font = '700 27px Georgia, serif'; g.fillText('PESOS', 28, 188)
    g.font = '600 13px Georgia, serif'; g.fillText('BANCO DE LA VEREDA', 146, 34); g.fillText(`Nº 0${value * 37}21 T`, 178, 190)
  } else {
    g.beginPath(); g.ellipse(256, 88, 76, 44, 0, 0, TAU); g.fill()
    g.fillRect(247, 100, 18, 72); g.fillRect(150, 170, 212, 4)
    g.font = '700 34px Georgia, serif'; g.fillText('PESOS', 28, 188); g.fillText('PESOS', 366, 52)
  }
  g.restore()
}
const money = print(NOTE.w, NOTE.h * 4, (g) => { NOTES.forEach(([, value], i) => engrave(g, i * NOTE.h, value)); engrave(g, 3 * NOTE.h, null) })
const billModels = once(() => NOTES.map(([color], i) => {
  const face = (side: 1 | -1, row: number) => {
    const g = sheet(12, 3, (u, v) => {
      const x = (0.5 - v) * 0.065 * side, y = u * 0.155 - 0.012, far = Math.hypot(x, y) / 0.15
      return [x, y, 0.017 * Math.sin(far * 2.5) - 0.006 * far * far + 0.0011 * Math.sin(u * 11 + x * 40 + i * 2) + side * 0.0002]
    })
    const uv = g.attributes.uv
    for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (row + 1 - uv.getY(k)) / 4)
    return g
  }
  const look: Look = { color, rough: 0.86, print: money }
  return new Model().add(look, face(1, i)).add(look, face(-1, 3))
}))
export function makeBilletes(): THREE.Group {
  const g = new THREE.Group()
  billModels().forEach((bill, i) => {
    bill.pieces(g)
    const note = g.children[i]
    note.rotation.z = (i - 1) * 0.26
    note.position.z = i * 0.0034
  })
  return hidden(g)
}

const NECK = 0.4
const PROPS = 20

export class CrowdProps {
  private phones = new THREE.InstancedMesh(phoneGeometry(), phoneMaterial(), PROPS)
  private leashes = new THREE.InstancedMesh(leashGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), PROPS)
  private n = { phone: 0, leash: 0 }
  private m = new THREE.Matrix4()
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  readonly meshes = [this.phones, this.leashes]

  constructor() { for (const o of this.meshes) { o.frustumCulled = false; o.castShadow = o === this.phones; o.visible = false } }

  begin(origin: THREE.Vector3) { for (const o of this.meshes) o.position.copy(origin); this.n = { phone: 0, leash: 0 } }

  private handAt(p: Playing) { const { hands, frames } = p.track; return hands[Math.floor((((p.at % 1) + 1) % 1) * frames) % frames] }

  phone(person: THREE.Matrix4, p: Playing) {
    const h = this.handAt(p)
    if (!h || p.mix > 0.5 || this.n.phone >= PROPS) return
    this.phones.setMatrixAt(this.n.phone++, this.m.multiplyMatrices(person, h).multiply(PHONE_GRIP))
  }
  leash(person: THREE.Matrix4, p: Playing, dog: { x: number; z: number; heading: number }, y: number, origin: THREE.Vector3) {
    const h = this.handAt(p)
    if (!h || this.n.leash >= PROPS) return
    this.a.setFromMatrixPosition(h).applyMatrix4(person)
    this.b.set(dog.x - origin.x + Math.sin(dog.heading) * 0.17, y + NECK, dog.z - origin.z + Math.cos(dog.heading) * 0.17)
    const d = this.b.sub(this.a)
    const flat = Math.hypot(d.x, d.z) || 1
    this.m.set(d.z / flat, 0, d.x, this.a.x, 0, 1, d.y, this.a.y, -d.x / flat, 0, d.z, this.a.z, 0, 0, 0, 1)
    this.leashes.setMatrixAt(this.n.leash++, this.m)
  }
  flush() {
    for (const [o, n] of [[this.phones, this.n.phone], [this.leashes, this.n.leash]] as const) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true }
  }
}
const PHONE_GRIP = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(-0.0, 0.035, 0.012)

export function phoneScreen(g: Pen, x: number, y: number, w: number, h: number) {
  const round = (color: string, a: number, b: number, c: number, d: number, r = 7) => { g.fillStyle = color; g.beginPath(); g.roundRect(x + a, y + b, c, d, r); g.fill() }
  g.fillStyle = '#e6dfd3'; g.fillRect(x, y, w, h)
  g.fillStyle = '#23594f'; g.fillRect(x, y, w, 40)
  g.fillStyle = '#d7e4df'; g.beginPath(); g.arc(x + 21, y + 25, 9, 0, TAU); g.fill()
  round('#eef4f1', 37, 18, 52, 6, 3); round('#a9c7be', 37, 28, 32, 4, 2)
  for (const [i, wide] of [66, 48, 78, 40, 62].entries()) round(i % 2 ? '#d3ecc2' : '#fbfaf6', i % 2 ? w - wide - 8 : 8, 54 + i * 32, wide, 22)
  for (const [i, wide] of [46, 30, 58, 22, 44].entries()) round('#8b9490', (i % 2 ? w - [66, 48, 78, 40, 62][i] - 8 : 8) + 8, 63 + i * 32, wide, 4, 2)
  round('#fbfaf6', 8, h - 28, w - 40, 18, 9)
  g.fillStyle = '#2b7a69'; g.beginPath(); g.arc(x + w - 17, y + h - 19, 9, 0, TAU); g.fill()
}
const SHELL = ['#25272c', '#0c0d0f', '#3a3d44', '#9ea3aa']
const SHEET = 256
const shades = print(SHEET, SHEET, (g) => { SHELL.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, i * 64, 128, 64) }); phoneScreen(g, 128, 0, 128, SHEET) })
const light = print(SHEET, SHEET, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, SHEET); phoneScreen(g, 128, 0, 128, SHEET) })
const shell = (i: number): Cell => [0.25, 1 - (i * 64 + 32) / SHEET, 0, 0]

export function slab(w: number, h: number, d: number, r: number): THREE.BufferGeometry {
  const s = new THREE.Shape()
  const [x, y] = [w / 2 - r, h / 2 - r]
  s.absarc(x, y, r, 0, Math.PI / 2).absarc(-x, y, r, Math.PI / 2, Math.PI).absarc(-x, -y, r, Math.PI, Math.PI * 1.5).absarc(x, -y, r, Math.PI * 1.5, TAU)
  s.closePath()
  const bevel = Math.min(0.0016, d * 0.3)
  return new THREE.ExtrudeGeometry(s, { depth: d - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, -d / 2 + bevel)
}
const phoneGeometry = once(() => {
  const soup = new Soup()
  const at = (x: number, y: number, z: number) => new THREE.Matrix4().setPosition(x, y, z)
  soup.add(slab(0.072, 0.15, 0.0084, 0.009), {}, at(0, 0, 0), shell(0))
  soup.add(new THREE.PlaneGeometry(0.0672, 0.1452), {}, at(0, 0, 0.0043), [0.5, 0, 0.5, 1])
  soup.add(slab(0.028, 0.03, 0.0024, 0.007), {}, at(0.0185, 0.056, -0.0052), shell(2))
  for (const [x, y] of [[0.0125, 0.0625], [0.0125, 0.0495], [0.0245, 0.056]]) {
    soup.add(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0016, 12).rotateX(Math.PI / 2), {}, at(x, y, -0.0068), shell(3))
    soup.add(new THREE.CylinderGeometry(0.0041, 0.0041, 0.0004, 12).rotateX(Math.PI / 2), {}, at(x, y, -0.0078), shell(1))
  }
  soup.add(new THREE.BoxGeometry(0.0012, 0.013, 0.0024), {}, at(0.0362, 0.02, 0), shell(3))
  soup.add(new THREE.CircleGeometry(0.0019, 10), {}, at(0, 0.0672, 0.0044), shell(1))
  return soup.build().rotateZ(-Math.PI / 2)
})
function phoneMaterial() {
  return new THREE.MeshStandardMaterial({ map: shades(), roughness: 0.24, metalness: 0.15, emissive: '#ffffff', emissiveIntensity: 0.75, emissiveMap: light() })
}

function leashGeometry() {
  const soup = new Soup()
  const sag = (k: number) => -4 * k * (1 - k) * 0.17
  const strap = sheet(12, 24, (u, v) => { const [x, y] = squircle(u, 0.0062, 0.0017, 5), k = 0.035 + v * 0.945; return [x, sag(k) + y, k] }, true)
  soup.add(strap, { color: '#4d2a22' })
  soup.add(sheet(16, 4, (u, v) => { const a = u * TAU; return [(v - 0.5) * 0.017 * (v === 0 || v === 1 ? 1 : 1.02), Math.sin(a) * 0.046 + (v === 0.5 ? 0.001 : 0), -0.012 - Math.cos(a) * 0.022] }), { color: '#4d2a22' })
  soup.add(rod(0.0036, 0.024, 8).rotateX(Math.PI / 2), { color: '#9a9da0' }, new THREE.Matrix4().setPosition(0, sag(0.985), 0.985))
  soup.add(ring(0.0085, 0.0018, 10).rotateY(Math.PI / 2).scale(1, 1, 0.7), { color: '#9a9da0' }, new THREE.Matrix4().setPosition(0, 0, 0.998))
  const g = soup.build()
  return g.setAttribute('color', g.getAttribute('aCol'))
}

export function makePhone() {
  return new THREE.Group().add(new THREE.Mesh(phoneGeometry().clone().rotateZ(Math.PI / 2).rotateY(Math.PI).translate(0, 0.035, 0), phoneMaterial()))
}

function squeegee(m: Model) {
  const grip: Look = { color: '#2a3036', rough: 0.78 }, yellow: Look = { color: '#a87c22', rough: 0.55 }, foam: Look = { color: '#4f7476', rough: 1 }
  m.add(grip, lathe([[0, -0.075], [0.013, -0.074], [0.0165, -0.066], [0.0145, -0.05], [0.0165, -0.034], [0.0145, -0.018], [0.0165, -0.002], [0.0145, 0.014], [0.0165, 0.03], [0.0145, 0.046], [0.016, 0.062], [0.012, 0.072]], 18))
  m.add(yellow, lathe([[0.0125, 0.068], [0.014, 0.072], [0.013, 0.084], [0.0085, 0.09]], 16))
  m.add(STEEL, rod(0.0085, 0.3, 14), [0, 0.225, 0])
  m.add(yellow, plate(outline([[-0.013, 0.36], [0.013, 0.36], [0.017, 0.42], [0.06, 0.447], [0.06, 0.458], [-0.06, 0.458], [-0.06, 0.447], [-0.017, 0.42]]), 0.014, 0.003, 4))
  m.add(STEEL, box(0.33, 0.016, 0.014, 0.004), [0, 0.462, 0.004])
  m.add(STEEL, box(0.332, 0.006, 0.02, 0.0025), [0, 0.472, 0.004])
  m.add(RUBBER, sheet(12, 3, (u, v) => { const [x, z] = squircle(u, 0.171, 0.0017 * (1.4 - v * 0.7), 8); return [x, v * 0.026, z + v * v * 0.004] }, true), [0, 0.473, 0.006])
  m.add(foam, bend(new THREE.CapsuleGeometry(0.018, 0.29, 4, 14).rotateZ(Math.PI / 2), (x, y, z) => { const n = 1 + noise(x, y, z) * 0.16; return [x, y * n * 1.1, z * n * 0.8] }), [0, 0.462, -0.02])
  for (const x of [-0.05, 0.05]) m.add(BLACK, box(0.014, 0.03, 0.006, 0.002), [x, 0.456, 0.012])
}

const sleevePrint = print(512, 128, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 128)
  g.fillStyle = 'rgba(60,36,20,.12)'; for (let i = 0; i < 64; i++) g.fillRect(i * 8, 0, 3, 128)
  g.fillStyle = '#4a2c1b'; g.textAlign = 'center'; g.font = '700 46px Georgia, serif'; g.fillText('café', 256, 70)
  g.font = '600 17px Georgia, serif'; g.fillText('DEL TERMO', 256, 96)
})
function coffee(m: Model) {
  const card: Look = { color: '#e9e2d6', rough: 0.62 }, lid: Look = { color: '#2b2724', rough: 0.38 }
  m.add(card, lathe([[0, -0.046], [0.0275, -0.046], [0.0285, -0.05], [0.0292, -0.048], [0.0405, 0.056], [0.042, 0.059], [0.04, 0.061]], 32))
  m.add({ color: '#b48a60', rough: 0.9, print: sleevePrint }, lathe([[0.032, -0.03], [0.0381, 0.028]], 32), [0, 0, 0], [0, Math.PI, 0])
  m.add(lid, lathe([[0.0425, 0.052], [0.0442, 0.0525], [0.0445, 0.0585], [0.0425, 0.061], [0.0405, 0.0625], [0.0385, 0.0725], [0.0365, 0.0738], [0.0345, 0.0725], [0.0335, 0.0675], [0, 0.0668]], 32))
  m.add(lid, box(0.016, 0.0028, 0.0085, 0.0013), [0, 0.0735, -0.0325])
  m.add({ color: '#0a0908', rough: 1 }, new THREE.CylinderGeometry(0.0042, 0.0042, 0.0008, 12), [0, 0.0752, -0.0325], [0, 0, 0], [1.3, 1, 0.6])
  m.add({ color: '#0a0908', rough: 1 }, new THREE.CylinderGeometry(0.0012, 0.0012, 0.0008, 8), [0, 0.0672, 0.016])
}

function lollipops(m: Model) {
  const stick: Look = { color: '#ded8cc', rough: 0.75 }, white: Look = { color: '#e9ddcf', rough: 0.18 }
  const flavours = ['#a8323f', '#5f8c3c', '#c97f27', '#7a4a7d', '#b3476a'].map((color): Look => ({ color, rough: 0.16 }))
  for (let i = 0; i < 5; i++) {
    const [lean, depth, long] = [(i - 2) * 0.26, i % 2 ? -0.16 : 0.1, i % 2 ? 0.125 : 0.142]
    const o = new THREE.Object3D()
    o.rotation.set(depth, 0, lean)
    o.updateMatrix()
    const put = (look: Look, g: THREE.BufferGeometry) => m.set(look, g, o.matrix)
    put(stick, rod(0.0021, long + 0.05, 8).translate(0, long / 2 - 0.025, 0))
    if (i % 2 === 0) {
      const arm = (phase: number) => tube(Array.from({ length: 15 }, (_, k): P3 => { const a = k * 0.72 + phase, r = 0.0022 + k * 0.00158; return [Math.cos(a) * r, long + 0.02 + Math.sin(a) * r, 0] }), 0.0037, 30, 6)
      put(flavours[i], arm(0))
      put(white, arm(Math.PI))
    } else {
      put(flavours[i], new THREE.SphereGeometry(0.0145, 16, 11).translate(0, long + 0.008, 0))
      put(white, ring(0.0143, 0.0011, 20).rotateX(Math.PI / 2).translate(0, long + 0.008, 0))
      put(flavours[i], sheet(18, 3, (u, v) => { const a = u * TAU, r = 0.0035 + v * v * 0.0105 + 0.0014 * v * Math.sin(a * 7); return [-Math.cos(a) * r, long - 0.006 - v * 0.013, Math.sin(a) * r] }, true))
    }
  }
}

function foldedUmbrella(m: Model) {
  const cloth: Look = { color: '#1d2531', rough: 0.72 }, wood: Look = { color: '#6b3f22', rough: 0.38 }
  m.add(cloth, sheet(48, 12, (u, v) => {
    const a = u * TAU + v * 0.9, tight = 0.55 + 0.45 * Math.min(1, Math.abs(v - 0.3) * 5)
    const r = (0.011 + 0.031 * Math.sin(Math.PI * (0.16 + (1 - v) * 0.62)) * (1 - v * 0.45)) * (0.74 + 0.26 * tight) * (1 + 0.3 * Math.cos(a * 8 + v * 2) + 0.07 * Math.sin(a * 3 + v * 9))
    return [-Math.cos(a) * r, -0.2 + v * 0.55, Math.sin(a) * r]
  }, true))
  m.add({ color: '#1c2536', rough: 0.7 }, sheet(24, 1, (u, v) => { const a = u * TAU; return [-Math.cos(a) * 0.0335, -0.047 + v * 0.016, Math.sin(a) * 0.0335] }, true))
  m.add(BLACK, new THREE.CylinderGeometry(0.0052, 0.0052, 0.0024, 12).rotateX(Math.PI / 2), [0.006, -0.039, 0.0345])
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.12; m.add(STEEL, rod(0.0016, 0.016, 5), [Math.cos(a) * 0.026, -0.205, Math.sin(a) * 0.026]) }
  m.add(STEEL, lathe([[0.009, 0.345], [0.0065, 0.352], [0.005, 0.392], [0.0025, 0.402], [0, 0.403]], 12))
  m.add(STEEL, rod(0.005, 0.07, 10), [0, -0.225, 0])
  const handle = new Model()
  crook(handle, wood, 0.0105, 0.05, 0.03)
  m.add(wood, handle.soup().build(), [0, -0.29, 0])
}

function charger(m: Model) {
  const white: Look = { color: '#dcdad4', rough: 0.4 }, grey: Look = { color: '#8d8f90', rough: 0.5 }
  m.add(white, box(0.046, 0.058, 0.03, 0.008, 3), [0, 0.03, 0])
  m.add(white, box(0.036, 0.006, 0.024, 0.0025), [0, 0.061, 0])
  for (const s of [-1, 1]) m.add(STEEL, box(0.0065, 0.018, 0.0017, 0.0006), [s * 0.0082, 0.072, 0], [0, s * 0.62, 0])
  m.add(STEEL, box(0.014, 0.0034, 0.0062, 0.001), [0, 0.0005, 0])
  m.add(BLACK, box(0.02, 0.006, 0.0004, 0.0001), [0, 0.034, 0.0152])
  m.add(white, box(0.0135, 0.018, 0.0075, 0.002), [0, -0.008, 0])
  const coil = Array.from({ length: 34 }, (_, i): P3 => { const a = i * 0.72, r = 0.034 + 0.003 * Math.sin(i * 1.9); return [0.036 + Math.sin(a) * r * 0.72, -0.064 - Math.cos(a) * r * 1.15, -0.004 + 0.004 * Math.sin(i * 2.3) + i * 0.0003] })
  m.add(white, tube([[0, -0.016, 0], [0.002, -0.026, 0], ...coil, [0.088, -0.052, 0.012], [0.094, -0.08, 0.014]], 0.0019, 130, 6))
  m.add(grey, tube([[0.022, -0.075, 0.012], [0.036, -0.066, 0.014], [0.05, -0.075, 0.012], [0.05, -0.078, -0.012], [0.036, -0.07, -0.014], [0.022, -0.078, -0.012]], 0.0022, 20, 5, true), [0, 0.006, 0])
  for (const [i, x] of [0, 0.012, 0.024].entries()) {
    m.add(white, tube([[0.094, -0.078, 0.014], [0.09 + x * 0.6, -0.09, 0.014], [0.082 + x, -0.106, 0.014]], 0.0016, 6, 5))
    m.add(white, box(0.0085, 0.014, 0.0055, 0.0016), [0.082 + x, -0.112, 0.014])
    m.add(STEEL, box([0.0066, 0.0056, 0.0078][i], 0.0075, 0.0022, 0.0007), [0.082 + x, -0.122, 0.014])
  }
}

const sweets = print(512, 512, (g) => {
  const tones = ['#c5423d', '#d98f2b', '#6d9a43', '#d9c04a', '#b35a7d']
  g.fillStyle = '#f0e6d4'; g.fillRect(0, 0, 512, 512)
  g.fillStyle = '#a93a4e'; g.fillRect(0, 0, 512, 200); g.fillRect(0, 440, 512, 72)
  g.fillStyle = '#8c2c40'; g.fillRect(0, 192, 512, 8)
  const bear = (x: number, y: number, s: number, tilt: number, c: string) => {
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(s, s)
    for (const [color, d] of [['rgba(60,20,10,.35)', 2.5], [c, 0]] as const) {
      g.fillStyle = color
      for (const [bx, by, rx, ry] of [[0, 4, 11, 13], [0, -13, 9, 8], [-7, -20, 4, 4], [7, -20, 4, 4], [-10, 0, 4, 7], [10, 0, 4, 7], [-6, 16, 5, 6], [6, 16, 5, 6]]) { g.beginPath(); g.ellipse(bx + d, by + d, rx, ry, 0, 0, TAU); g.fill() }
    }
    g.fillStyle = 'rgba(255,255,255,.42)'; g.beginPath(); g.ellipse(-4, -15, 2.5, 3.5, 0.5, 0, TAU); g.ellipse(-4, 0, 3, 6, 0.3, 0, TAU); g.fill()
    g.restore()
  }
  for (let i = 0; i < 88; i++) bear((i % 11) * 48 + (noise(i, 1, 2) * 26), 226 + Math.floor(i / 11) * 27 + noise(i, 3, 1) * 14, 0.95, noise(i, 5, 5) * 5, tones[(i * 7) % 5])
  g.fillStyle = '#a93a4e'; g.fillRect(0, 440, 512, 72)
  g.textAlign = 'center'
  for (const x of [128, 384]) {
    g.fillStyle = '#f7ecd6'; g.font = '800 54px "Trebuchet MS", sans-serif'; g.fillText('OSITOS', x, 118)
    g.font = '600 21px "Trebuchet MS", sans-serif'; g.fillText('gomitas frutales', x, 152); g.fillText('100 g', x, 482)
  }
})
const tissues = print(512, 256, (g) => {
  g.fillStyle = '#6f9cb8'; g.fillRect(0, 0, 512, 256)
  g.fillStyle = '#e9eef0'; for (const x of [128, 384]) { g.beginPath(); g.ellipse(x, 150, 96, 62, 0, 0, TAU); g.fill() }
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3
  for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, 12 + i * 29 + Math.sin(x * 0.05 + i) * 6); g.stroke() }
  g.fillStyle = '#2f5d7c'; g.textAlign = 'center'
  for (const x of [128, 384]) { g.font = '800 38px "Trebuchet MS", sans-serif'; g.fillText('SUAVES', x, 156); g.font = '600 17px "Trebuchet MS", sans-serif'; g.fillText('10 pañuelos', x, 182) }
})
function pouch(m: Model, look: Look, w: number, h: number, d: number, y: number, square: number) {
  m.add(look, sheet(32, 14, (u, v) => {
    const seal = Math.min(1, Math.max(0, Math.min(v, 1 - v) - 0.07) * 4.2)
    const [x, z] = squircle(u, w / 2 * (1 - 0.06 * seal), 0.0012 + d / 2 * Math.sqrt(seal), 2 + square * seal)
    const crease = seal > 0 ? Math.sin(x * 160 + v * 9) * 0.0016 * (1 - seal) + noise(Math.abs(x), v, Math.sign(z)) * 0.0016 * seal : Math.sin(v * 260) * 0.0004
    return [x, y + (v - 0.5) * h, z + crease * Math.sign(z || 1)]
  }))
}
function sweetsBag(m: Model) { pouch(m, { color: '#ffffff', rough: 0.3, print: sweets }, 0.115, 0.165, 0.042, 0.045, 0.6) }
function tissuePack(m: Model) {
  pouch(m, { color: '#ffffff', rough: 0.34, print: tissues }, 0.108, 0.075, 0.03, 0.02, 3)
  const paper: Look = { color: '#e9e8e4', rough: 0.95 }
  for (const [s, tilt] of [[1, 0.1], [-1, -0.32]] as const) m.add(paper, sheet(12, 6, (u, v) => {
    const w = 0.012 + v * 0.036
    return [(u - 0.5) * 2 * w, v * (0.052 + 0.012 * Math.cos(u * 7 + s)), Math.sin(u * 9 + v * 2) * 0.007 * v + s * 0.002]
  }), [s * 0.004, 0.047, s * 0.002], [s * 0.16, s * 0.3, tilt])
  m.add({ color: '#d9d2bd', rough: 0.5 }, box(0.03, 0.018, 0.0008, 0.0003), [0.004, 0.05, 0.0098], [-0.35, 0, 0])
}

const GOODS: Record<Exclude<CosaId, 'flores'>, (m: Model) => void> = { vidrios: squeegee, cafe: coffee, chupetines: lollipops, paraguas: foldedUmbrella, cargador: charger, gomitas: sweetsBag, panuelos: tissuePack }
const TILT: Partial<Record<CosaId, number>> = { vidrios: 1.05, paraguas: 0.35, gomitas: -0.12, panuelos: -0.12 }
const goods = new Map<CosaId, Model>()
export function makeGoods(id: CosaId): THREE.Group {
  if (id === 'flores') {
    const bouquet = makeRamo()
    bouquet.visible = true
    bouquet.scale.setScalar(1)
    bouquet.rotation.set(0.6, 0, -Math.PI / 2)
    return bouquet
  }
  let model = goods.get(id)
  if (!model) { model = new Model(); GOODS[id](model); goods.set(id, model) }
  const g = model.group(new THREE.Group())
  g.rotation.x = TILT[id] ?? 0
  return g
}
