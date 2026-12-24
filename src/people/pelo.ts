import * as THREE from 'three'
import { seeded } from '../rules'
import { mesh } from './malla'

// Skull of the player in millimeters, measured from CENTER in the space of the head bone.
// Rows go down every 15 degrees from the top, columns turn every 22.5 degrees from the face to the nape.
const SKULL = [
  [128, 128, 128, 128, 128, 128, 128, 128, 128],
  [127, 127, 128, 128, 127, 126, 126, 125, 125],
  [120, 121, 122, 121, 119, 119, 118, 118, 118],
  [113, 111, 110, 107, 105, 106, 108, 109, 108],
  [109, 109, 101, 95, 91, 94, 99, 101, 100],
  [103, 104, 93, 84, 83, 88, 96, 97, 95],
  [103, 97, 89, 79, 77, 80, 87, 87, 85],
  [103, 97, 90, 79, 77, 79, 84, 83, 83],
  [103, 97, 90, 79, 77, 80, 82, 81, 81],
]
export const CENTER = new THREE.Vector3(0, 0.085, 0.015)
/** Elevation in degrees where the hair ends, for the same columns. */
const HAIRLINE = [37, 37, 33, 15, 13, -5, -19, -24, -26]
const DEG = Math.PI / 180
const { clamp, lerp, smoothstep } = THREE.MathUtils

const column = (turn: number) => { const a = Math.abs(((turn + 180) % 360 + 360) % 360 - 180); return Math.min(a / 22.5, 7.999) }
const row = (list: readonly number[], turn: number) => {
  const x = column(turn), i = Math.floor(x), k = smoothstep(x - i, 0, 1) * 0.5 + (x - i) * 0.5
  return lerp(list[i], list[i + 1], k)
}
const radius = (turn: number, up: number) => {
  const y = clamp((90 - up) / 15, 0, 7.999), i = Math.floor(y)
  return lerp(row(SKULL[i], turn), row(SKULL[i + 1], turn), y - i) / 1000
}
const edge = (turn: number) => row(HAIRLINE, turn)

/** Point of the scalp, raised by `lift` meters. */
export function scalp(turn: number, up: number, lift = 0): THREE.Vector3 {
  const [a, e] = [turn * DEG, up * DEG]
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).multiplyScalar(radius(turn, up) + lift).add(CENTER)
}

const volume = (turn: number, up: number) => {
  const inside = smoothstep(up - edge(turn), 0, 26)
  return 0.001 + inside * lerp(0.0035, 0.013, smoothstep(up, 20, 62))
}

const AROUND = 40
const DOWN = 10
function shell(): THREE.BufferGeometry {
  const at: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = []
  for (let j = 0; j <= DOWN; j++) for (let i = 0; i <= AROUND; i++) {
    const turn = i / AROUND * 360 - 180, k = (j / DOWN) ** 0.85
    const up = lerp(90, edge(turn) - 1.5, k)
    const bump = 0.0012 * Math.sin(i * 2.3 + j) * Math.sin(j * 1.7)
    at.push(...scalp(turn, up, volume(turn, up) + (j ? bump * (1 - k) : 0)).toArray())
    uv.push(i / AROUND, 1 - 0.5 * k)
    const shade = lerp(0.62, 0.85, k)
    color.push(shade, shade, shade)
  }
  const n = AROUND + 1
  for (let j = 0; j < DOWN; j++) for (let i = 0; i < AROUND; i++) {
    const a = j * n + i
    if (j) index.push(a, a + n, a + 1)
    index.push(a + 1, a + n, a + n + 1)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  const normal = g.attributes.normal
  for (let j = 0; j <= DOWN; j++) {
    const v = new THREE.Vector3().fromBufferAttribute(normal, j * n).add(new THREE.Vector3().fromBufferAttribute(normal, j * n + AROUND)).normalize()
    normal.setXYZ(j * n, v.x, v.y, v.z)
    normal.setXYZ(j * n + AROUND, v.x, v.y, v.z)
  }
  return g
}

interface Lock { turn: number; up: number; long: number; wide: number; rise: number; sway: number; kind: number; shade: number }
const WHORL = scalp(172, 66).sub(CENTER).normalize()
const BENDS = 3

/** A flat lock that leaves the scalp and falls away from the whorl. */
function lock({ turn, up, long, wide, rise, sway, kind, shade }: Lock): THREE.BufferGeometry {
  const root = scalp(turn, up, volume(turn, up) * 0.55)
  const out = root.clone().sub(CENTER).normalize()
  const flow = out.clone().sub(WHORL)
  flow.addScaledVector(out, -flow.dot(out)).normalize()
  flow.y -= 0.5 * (1 - smoothstep(up, 25, 60))
  flow.addScaledVector(out, -flow.dot(out)).normalize().applyAxisAngle(out, sway)
  const across = new THREE.Vector3().crossVectors(flow, out).normalize()
  const at: number[] = [], uv: number[] = [], normal: number[] = [], color: number[] = [], index: number[] = []
  for (let s = 0; s <= BENDS; s++) {
    const k = s / BENDS
    const p = root.clone().addScaledVector(flow, long * k).addScaledVector(out, long * rise * Math.sin(k * 2.3))
    const away = p.clone().sub(CENTER)
    const e = Math.asin(clamp(away.y / away.length(), -1, 1)) / DEG, t = Math.atan2(away.x, away.z) / DEG
    const low = radius(t, e) + volume(t, e) * 0.85 + 0.0025 + 0.0015 * k
    if (away.length() < low) p.copy(away.setLength(low).add(CENTER))
    const n = p.clone().sub(CENTER).normalize().addScaledVector(flow, 0.35 * k).normalize()
    for (const side of [-1, 1]) {
      const w = wide * (1 - 0.35 * k) * 0.5 * side
      const q = p.clone().addScaledVector(across, w).addScaledVector(out, -Math.abs(w) * 0.25)
      at.push(...q.toArray())
      normal.push(...n.clone().addScaledVector(across, side * 0.45).normalize().toArray())
      uv.push((kind + 0.5 + side * 0.48) / 8, 0.5 * k)
      const c = shade * lerp(0.62, 1.1, k)
      color.push(c, c, c)
    }
    if (s) { const a = s * 2; index.push(a - 2, a - 1, a, a - 1, a + 1, a) }
  }
  const g = new THREE.BufferGeometry()
  for (const [name, list, size] of [['position', at, 3], ['uv', uv, 2], ['color', color, 3], ['normal', normal, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size))
  g.setIndex(index)
  return g
}

const LOCKS = 180
function locks(): THREE.BufferGeometry[] {
  const r = seeded(11)
  return Array.from({ length: LOCKS }, (_, i) => {
    const turn = i * 205.142 % 360 - 180
    const front = 1 - smoothstep(Math.abs(turn), 40, 75)
    const low = edge(turn) + lerp(4, 9, front)
    const up = lerp(low, 86, 1 - Math.sqrt(1 - ((i * 0.7548777) % 1)))
    const top = smoothstep(up, 24, 62)
    return lock({
      turn, up, long: lerp(0.017, 0.036, top) * (0.8 + r() * 0.4), wide: lerp(0.016, 0.021, top) * (0.85 + r() * 0.3),
      rise: (lerp(0.02, 0.13, top) + 0.16 * front) * (0.6 + r() * 0.8), sway: (r() - 0.5) * 0.8 - 0.5 * front, kind: Math.floor(r() * 8), shade: 0.75 + r() * 0.4,
    })
  })
}

const QUIFF = 50
function quiff(): THREE.BufferGeometry[] {
  const r = seeded(5)
  return Array.from({ length: QUIFF }, (_, i) => {
    const side = (i * 0.7548777) % 1 - 0.5
    return lock({
      turn: side * 74, up: 44 + (i % 7) * 4 + r() * 3 - Math.abs(side) * 6, long: 0.034 + r() * 0.012 - Math.abs(side) * 0.012, wide: 0.02 + r() * 0.006,
      rise: 0.62 + r() * 0.3, sway: -0.75 + (r() - 0.5) * 0.6, kind: Math.floor(r() * 8), shade: 0.8 + r() * 0.4,
    })
  })
}

const WIDTH = 1024
const HEIGHT = 512
function strands(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = WIDTH
  c.height = HEIGHT
  const g = c.getContext('2d')!
  const r = seeded(3)
  const ink = () => { const l = 14 + r() * r() * 46; return `rgb(${l * 1.12},${l * 0.92},${l * 0.82})` }
  g.fillStyle = '#17120f'
  g.fillRect(0, 0, WIDTH, 196)
  g.lineCap = 'round'
  const stroke = (x0: number, y0: number, bend: number, x1: number, y1: number, width: number) => {
    g.strokeStyle = ink()
    g.lineWidth = width
    g.beginPath()
    g.moveTo(x0, y0)
    g.quadraticCurveTo(x0 + bend, (y0 + y1) / 2, x1, y1)
    g.stroke()
  }
  for (let i = 0; i < 5200; i++) {
    const x = r() * WIDTH, y = r() * 200 - 30
    stroke(x, y, (r() - 0.5) * 10, x + (r() - 0.5) * 16, Math.min(252, y + 34 + r() * 40), 0.7 + r() * 1.1)
  }
  for (let k = 0; k < 8; k++) {
    g.save()
    g.beginPath()
    g.rect(k * 128, 256, 128, 256)
    g.clip()
    for (let i = 0; i < 190; i++) {
      const spread = (r() + r() - 1) * 52
      const length = 120 + r() * 118 * (1 - Math.abs(spread) / 90)
      const tip = k * 128 + 64 + spread * (0.45 + 0.2 * Math.sin(k * 2)) + Math.sin(k * 5 + i % 3 * 1.2) * 14
      stroke(k * 128 + 64 + spread, 516, (r() - 0.5) * 18, tip, 512 - length, 0.8 + r() * 1.5)
    }
    g.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

export function makePelo(): { pelo: THREE.Mesh; crest: THREE.Mesh } {
  const hair = new THREE.MeshPhysicalMaterial({ map: strands(), vertexColors: true, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8, specularIntensity: 0.12 })
  return { pelo: mesh([shell(), ...locks()], hair), crest: mesh(quiff(), hair) }
}
