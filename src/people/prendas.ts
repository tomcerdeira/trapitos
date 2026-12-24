import * as THREE from 'three'
import { merged, sheet, tinted } from './malla'
import { METER, type Surface } from './superficie'

/** Without a depth, the point rests on the chest. */
type P3 = readonly [x: number, y: number | null, z: number]
type P2 = readonly [x: number, z: number]
/** Columns of the cloth texture. */
const CLOTH = { plain: 0, stitched: 1, satin: 2, button: 3, tie: 4, rib: 5 } as const
type Cloth = keyof typeof CLOTH
const COLUMNS = 8
const TILE = 0.06
const { lerp, smoothstep } = THREE.MathUtils

const ROUGH: Record<Cloth, number> = { plain: 0.92, stitched: 0.92, satin: 0.34, button: 0.35, tie: 0.55, rib: 0.95 }

function fabric() {
  const [w, h] = [128, 256]
  const canvas = () => { const c = document.createElement('canvas'); c.width = w * COLUMNS; c.height = h; return c }
  const [color, rough] = [canvas(), canvas()]
  const g = color.getContext('2d')!, r = rough.getContext('2d')!
  const weave = (k: number, base: string, dark: string) => {
    g.fillStyle = base
    g.fillRect(k * w, 0, w, h)
    g.fillStyle = dark
    for (let y = 0; y < h; y += 2) for (let x = y / 2 % 2; x < w; x += 2) g.fillRect(k * w + x, y, 1, 1)
  }
  for (const [name, k] of Object.entries(CLOTH) as [Cloth, number][]) {
    if (name === 'satin') { g.fillStyle = '#fff'; g.fillRect(k * w, 0, w, h) } else if (name === 'tie') weave(k, '#5e1f27', '#4d1820')
    else weave(k, '#fff', '#e4e4e4')
    r.fillStyle = `rgb(0,${Math.round(ROUGH[name] * 255)},0)`
    r.fillRect(k * w, 0, w, h)
  }
  g.strokeStyle = 'rgba(20,30,50,.5)'
  g.lineWidth = 1.6
  g.setLineDash([7, 4])
  for (const x of [0.1, 0.9]) { g.beginPath(); g.moveTo((CLOTH.stitched + x) * w, 0); g.lineTo((CLOTH.stitched + x) * w, h); g.stroke() }
  g.setLineDash([])
  g.fillStyle = 'rgba(0,0,0,.24)'
  for (let y = 0; y < h; y += 8) g.fillRect(CLOTH.rib * w, y, w, 3)
  g.save()
  g.beginPath(); g.rect(CLOTH.tie * w, 0, w, h); g.clip()
  for (const [d, c, t] of [[0, '#b3a37f', 3], [16, '#262f4c', 14]] as const) {
    g.strokeStyle = c
    g.lineWidth = t
    for (let y = -192; y < h + 128; y += 64) { g.beginPath(); g.moveTo(CLOTH.tie * w, y + d); g.lineTo((CLOTH.tie + 1) * w, y + d + 128); g.stroke() }
  }
  g.restore()
  const [bx, by] = [(CLOTH.button + 0.5) * w, h / 2]
  g.fillStyle = '#fff'
  g.fillRect(CLOTH.button * w, 0, w, h)
  g.strokeStyle = 'rgba(0,0,0,.35)'
  g.lineWidth = 5
  g.beginPath(); g.ellipse(bx, by, 40, 80, 0, 0, 7); g.stroke()
  g.fillStyle = 'rgba(0,0,0,.7)'
  for (const [x, y] of [[-9, -18], [9, -18], [-9, 18], [9, 18]]) { g.beginPath(); g.ellipse(bx + x, by + y, 4.5, 9, 0, 0, 7); g.fill() }
  const make = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t }
  const map = make(color)
  map.colorSpace = THREE.SRGBColorSpace
  return { map, roughnessMap: make(rough) }
}
export const garmentMaterial = () => new THREE.MeshPhysicalMaterial({ ...fabric(), vertexColors: true, side: THREE.DoubleSide, specularIntensity: 0.3 })

const cloth = (kind: Cloth, u: number, v: number): readonly [number, number] => [(CLOTH[kind] + 0.03 + u * 0.94) / COLUMNS, v]

const CORE = new THREE.Vector3(0, 0.03, 0.6)

interface Strip { cloth: Cloth; color: string; long: number; wide?: number; lift: number; bend?: number; mirror?: boolean; joined?: boolean }

export class Tailor {
  private parts: THREE.BufferGeometry[] = []
  constructor(private on: Surface) {}
  done() { return this.on.dress(merged(this.parts)) }
  private curve(points: readonly P3[]) {
    const c = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => y === null ? this.on.chest(x, z) : new THREE.Vector3(x, y, z)), false, 'centripetal')
    return (t: number) => c.getPoint(t)
  }

  /** Cloth between two edges, with a rounded border and real thickness. `bend` raises it along the first edge, like a fold. */
  strip(first: readonly P3[], second: readonly P3[], o: Strip) {
    const wide = o.wide ?? 5
    const [a, b] = [this.curve(first), this.curve(second)]
    const across = [0, 0, 0.025, ...Array.from({ length: wide - 1 }, (_, i) => (i + 1) / wide), 0.975, 1, 1]
    const last = across.length - 1
    for (const side of o.mirror ? [1, -1] : [1]) {
      const base = (i: number, j: number) => {
        const t = Math.min(1, Math.max(0, (j - 1) / (o.long - 2)))
        return this.on.clear(a(t).lerp(b(t), across[i]), 0.0015).multiply(new THREE.Vector3(side, 1, 1))
      }
      const normals = sheet(last, o.long, (i, j) => ({ at: base(Math.min(last - 1, Math.max(1, i)), j), uv: [0, 0] })).attributes.normal
      const sign = this.facing(normals, base, o.long)
      const color = new THREE.Color(o.color)
      const span = a(0).distanceTo(a(1))
      const piece = sheet(last, o.long, (i, j) => {
        const k = across[i]
        const border = i === 0 || i === last || j === 0 || (j === o.long && !o.joined)
        const high = border ? -0.002 : (o.lift * (i === 1 || i === last - 1 ? 0.8 : 1) + (o.bend ?? 0) * (1 - k) ** 3 * smoothstep(k, -0.2, 0.12)) * METER
        const n = new THREE.Vector3().fromBufferAttribute(normals, j * (last + 1) + Math.min(last - 1, Math.max(1, i))).multiplyScalar(sign)
        return { at: base(i, j).addScaledVector(n, high), uv: cloth(o.cloth, k, Math.max(0, j - 1) / (o.long - 2) * span / TILE), color }
      })
      const shade = piece.attributes.normal
      if (o.joined) for (let i = o.long * (last + 1); i < shade.count; i++) shade.setX(i, 0)
      this.parts.push(piece)
    }
  }
  /** Whether the normals look away from the body. */
  private facing(normals: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, at: (i: number, j: number) => THREE.Vector3, rows: number) {
    const n = new THREE.Vector3()
    const columns = normals.count / (rows + 1)
    let sum = 0
    for (let j = 2; j < rows - 1; j++) sum += n.fromBufferAttribute(normals, j * columns + Math.floor(columns / 2)).dot(at(Math.floor(columns / 2), j).sub(CORE))
    return sum > 0 ? 1 : -1
  }
  panel(first: readonly P2[], second: readonly P2[], o: Strip) { this.strip(first.map(([x, z]) => [x, null, z]), second.map(([x, z]) => [x, null, z]), o) }

  button(x: number, z: number, radius: number, color: string, lift: number) {
    const g = new THREE.CylinderGeometry(radius * 0.86, radius, 0.0022 * METER, 14, 1)
    const { position: p, uv } = g.attributes
    for (let i = 0; i < p.count; i++) uv.setXY(i, ...cloth('button', 0.5 + p.getX(i) / radius * 0.38, 0.5 + p.getZ(i) / radius * 0.38))
    const [at, up, side] = [this.on.chest(x, z), this.on.chest(x, z + 0.02), this.on.chest(x + 0.02, z)]
    const n = side.sub(at).cross(up.sub(at)).normalize()
    if (n.y > 0) n.negate()
    this.place(g, at.addScaledVector(n, lift * METER), n, color)
  }
  private place(g: THREE.BufferGeometry, at: THREE.Vector3, normal: THREE.Vector3, color: string) {
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal)).translate(at.x, at.y, at.z)
    this.parts.push(tinted(g, color))
  }

  shirtFront(half: (z: number) => number, bottom: number, top: number, color: string) {
    const c = new THREE.Color(color)
    this.parts.push(sheet(8, 14, (i, j) => {
      const z = lerp(bottom, top, j / 14), s = i / 4 - 1
      return { at: this.on.chest(s * half(z), z, lerp(0.0095, 0.001, s ** 4) * smoothstep(j, -2, 3)), uv: cloth('plain', i / 8, z / TILE), color: c }
    }))
  }

  necktie() {
    const knot = this.on.chest(0, 0.862, 0.02)
    this.parts.push(sheet(12, 7, (i, j) => {
      const [a, k] = [i / 12 * Math.PI * 2, j / 7]
      const w = lerp(0.034, 0.0195, k ** 1.3) * (1 - 0.25 * (2 * k - 1) ** 6)
      const p = this.on.chest(0, knot.z + 0.028 - 0.056 * k, 0.024)
      return { at: new THREE.Vector3(Math.sin(a) * w, p.y - Math.cos(a) * 0.017, p.z), uv: cloth('tie', 0.5 + Math.sin(a) * 0.3, k * 0.6) }
    }, true))
    const down: P2[] = [[0, 0.846], [0, 0.78], [0, 0.66], [0.001, 0.5]]
    const width = [0.0165, 0.022, 0.029, 0.013]
    this.panel(down.map(([x, z], i) => [x - width[i], z]), down.map(([x, z], i) => [x + width[i], z]), { cloth: 'tie', color: '#ffffff', long: 14, wide: 4, lift: 0.0125 })
  }

  bowTie(color: string) {
    const c = new THREE.Color(color)
    const z = 0.858
    for (const side of [1, -1]) for (const [lift, grow] of [[0.029, 0.9], [0.038, 1]]) this.parts.push(sheet(9, 8, (i, j) => {
      const [k, s] = [i / 9, j / 8 * 2 - 1]
      const tall = lerp(0.014, 0.043, smoothstep(k, 0, 0.75)) * (1 - 0.35 * smoothstep(k, 0.86, 1)) * grow
      const puff = Math.sin(Math.min(1, k * 1.05) * Math.PI) * (1 - s * s) * 0.009 + 0.0025 * Math.cos(s * 7) * (1 - k)
      const p = this.on.chest(side * k * 0.05, z + s * tall, lift + puff)
      return { at: new THREE.Vector3(side * (0.004 + k * 0.088 * grow), p.y + k * 0.002, z + s * tall), uv: cloth('satin', k, s), color: c }
    }))
    this.parts.push(sheet(12, 5, (i, j) => {
      const a = i / 12 * Math.PI * 2, s = j / 5 * 2 - 1
      return { at: new THREE.Vector3(Math.sin(a) * 0.016, this.on.chest(0, z).y - 0.041 - Math.cos(a) * 0.014 * (1 - 0.3 * s * s), z + s * 0.0185), uv: cloth('satin', i / 12, s), color: c }
    }, true))
  }
}

const SHIRT_COLLAR: [readonly P3[], readonly P3[]] = [
  [[0.006, -0.082, 0.918], [0.05, -0.07, 0.932], [0.082, -0.02, 0.958], [0.0935, 0.035, 0.986], [0.081, 0.09, 1.006], [0.045, 0.121, 1.013], [0, 0.131, 1.015]],
  [[0.052, -0.135, 0.832], [0.09, -0.105, 0.872], [0.11, -0.045, 0.92], [0.104, 0.04, 0.965], [0.09, 0.1, 0.985], [0.05, 0.131, 0.99], [0, 0.14, 0.99]],
]
const roll = (z: number) => 0.012 + 0.088 * smoothstep(z, 0.42, 0.95) ** 0.8

function formal(t: Tailor, jacket: string, kind: 'plain' | 'satin', peak: boolean) {
  t.shirtFront(roll, 0.515, 0.915, '#e9ebee')
  t.strip(...SHIRT_COLLAR, { cloth: 'stitched', color: '#eef0f3', long: 22, wide: 4, lift: 0.0035, bend: 0.002, mirror: true, joined: true })
  const lapel = { cloth: kind, color: jacket, mirror: true, lift: 0.007, bend: 0.006 } as const
  if (peak) t.strip(
    [[0.004, -0.185, 0.492], [0.034, -0.17, 0.63], [0.066, -0.14, 0.78], [0.09, -0.085, 0.895], [0.105, -0.02, 0.948], [0.111, 0.04, 0.978], [0.1, 0.087, 0.996], [0.06, 0.124, 1.004], [0.0, 0.139, 1.006]],
    [[0.01, -0.185, 0.484], [0.098, -0.17, 0.61], [0.152, -0.14, 0.735], [0.176, -0.11, 0.845], [0.172, -0.05, 0.905], [0.165, 0.03, 0.944], [0.14, 0.108, 0.95], [0.07, 0.155, 0.945], [0.0, 0.165, 0.945]],
    { ...lapel, long: 34, joined: true })
  else {
    t.strip(
      [[0.087, -0.085, 0.906], [0.105, -0.02, 0.948], [0.111, 0.04, 0.978], [0.1, 0.087, 0.996], [0.06, 0.124, 1.004], [0, 0.139, 1.006]],
      [[0.14, -0.1, 0.88], [0.166, -0.045, 0.9], [0.16, 0.03, 0.935], [0.14, 0.108, 0.95], [0.07, 0.155, 0.945], [0, 0.165, 0.945]],
      { ...lapel, long: 18, joined: true })
    t.panel([[0.09, 0.893], [0.066, 0.78], [0.034, 0.63], [0.004, 0.492]], [[0.178, 0.868], [0.154, 0.74], [0.1, 0.61], [0.01, 0.484]], { ...lapel, long: 20 })
  }
  t.panel([[0.108, 0.678], [0.178, 0.686]], [[0.107, 0.66], [0.178, 0.668]], { cloth: 'plain', color: jacket, long: 8, wide: 2, lift: 0.0035 })
  t.panel([[0.115, 0.7], [0.142, 0.7055], [0.171, 0.704]], [[0.114, 0.68], [0.142, 0.683], [0.172, 0.686]], { cloth: 'plain', color: '#f1f1ee', long: 9, wide: 2, lift: 0.0045 })
  t.panel([[0.075, 0.315], [0.13, 0.317], [0.19, 0.318]], [[0.074, 0.262], [0.13, 0.262], [0.192, 0.266]], { cloth: 'plain', color: jacket, long: 12, wide: 3, lift: 0.0035, mirror: true })
}

export type Dressed = 'saco' | 'luces' | 'camisa' | 'camiseta' | 'rota'
const CUTS: Record<Dressed, (t: Tailor) => void> = {
  saco(t) {
    formal(t, '#252833', 'plain', false)
    t.necktie()
    for (const z of [0.465, 0.36]) t.button(0.012, z, 0.0105, '#14161f', 0.004)
  },
  luces(t) {
    formal(t, '#17130f', 'satin', true)
    t.bowTie('#17130f')
    for (const z of [0.79, 0.715, 0.64]) t.button(0, z, 0.0065, '#1b1a1d', 0.0085)
    t.button(0.012, 0.455, 0.0115, '#17130f', 0.004)
  },
  camisa(t) {
    const blue = '#bbd3e8'
    t.strip(
      [[0.014, null, 0.826], [0.05, null, 0.878], [0.09, -0.05, 0.93], [0.107, 0.01, 0.962], [0.111, 0.045, 0.98], [0.1, 0.087, 0.996], [0.06, 0.125, 1.005], [0, 0.139, 1.007]],
      [[0.072, null, 0.772], [0.12, null, 0.845], [0.152, -0.06, 0.905], [0.152, 0.02, 0.946], [0.147, 0.06, 0.952], [0.132, 0.108, 0.957], [0.07, 0.15, 0.957], [0, 0.16, 0.957]],
      { cloth: 'stitched', color: blue, long: 26, lift: 0.0045, bend: 0.004, mirror: true, joined: true })
    t.panel([[-0.02, 0.832], [-0.02, 0.6], [-0.02, 0.36], [-0.02, 0.15]], [[0.02, 0.832], [0.02, 0.6], [0.02, 0.36], [0.02, 0.15]], { cloth: 'stitched', color: blue, long: 28, wide: 2, lift: 0.0022 })
    for (const z of [0.79, 0.68, 0.57, 0.46, 0.35, 0.24]) t.button(0, z, 0.0072, '#eceff2', 0.004)
    t.panel([[0.085, 0.685], [0.13, 0.687], [0.175, 0.687]], [[0.085, 0.575], [0.13, 0.558], [0.175, 0.577]], { cloth: 'plain', color: blue, long: 12, wide: 4, lift: 0.0022 })
    t.panel([[0.083, 0.69], [0.13, 0.692], [0.177, 0.692]], [[0.083, 0.665], [0.13, 0.667], [0.177, 0.667]], { cloth: 'stitched', color: blue, long: 10, wide: 2, lift: 0.0034 })
  },
  camiseta: (t) => neck(t, '#a31f2a'),
  rota: (t) => neck(t, '#b9ae98'),
}
function neck(t: Tailor, color: string) {
  t.strip(
    [[0, null, 0.802], [0.03, null, 0.842], [0.07, null, 0.9], [0.1, -0.01, 0.951], [0.107, 0.042, 0.98], [0.098, 0.086, 0.996], [0.06, 0.122, 1.005], [0, 0.136, 1.007]],
    [[0, null, 0.768], [0.05, null, 0.826], [0.095, null, 0.887], [0.12, -0.012, 0.94], [0.124, 0.045, 0.963], [0.113, 0.1, 0.975], [0.066, 0.14, 0.978], [0, 0.152, 0.98]],
    { cloth: 'rib', color, long: 28, wide: 2, lift: 0.0035, mirror: true, joined: true })
}
export const cut = (on: Surface, id: Dressed): THREE.BufferGeometry => { const t = new Tailor(on); CUTS[id](t); return t.done() }
