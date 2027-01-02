import * as THREE from 'three'
import { atOnce } from '../core/spread'
import type { Gesture } from './types'
import type { Puesta } from '../ropa'
import { type Dressed, cut, garmentMaterial } from './prendas'
import { Surface, ribbon } from './superficie'

// Clothes are painted onto the body texture. Measured on the model, with v downward:
// legs on the sides at the top (waist 0.06, knee 0.25, ankle 0.40), sleeves below (shoulder 0.45, elbow 0.62, wrist 0.79),
// back in the center at the top and upside down, chest in the center at the bottom.

type RGB = readonly [number, number, number]
type Picture = CanvasImageSource & { width: number; height: number }
interface Look { torso: RGB | null; sleeve: number; arms: RGB; leg: RGB; hem: number; shoe: RGB; sole: RGB }

const SKIN: RGB = [124, 86, 62]
const SHOES: readonly RGB[] = [[44, 50, 62], [236, 236, 230], [205, 38, 42], [34, 108, 214], [236, 180, 40]]
const TORSO: Record<string, { torso: RGB | null; arms: RGB; sleeve: number }> = {
  rota: { torso: [176, 166, 146], arms: [176, 166, 146], sleeve: 0.575 },
  chaleco: { torso: null, arms: [38, 86, 140], sleeve: 0.83 },
  camisa: { torso: [168, 198, 224], arms: [168, 198, 224], sleeve: 0.83 },
  camiseta: { torso: [238, 238, 234], arms: [238, 238, 234], sleeve: 0.585 },
  saco: { torso: [27, 30, 40], arms: [27, 30, 40], sleeve: 0.83 },
  luces: { torso: [206, 150, 70], arms: [206, 150, 70], sleeve: 0.83 },
}
const LEGS: Record<string, { leg: RGB; hem: number }> = {
  shorts: { leg: [92, 84, 66], hem: 0.225 }, jean: { leg: [50, 68, 98], hem: 0.47 }, pantalon: { leg: [36, 38, 46], hem: 0.47 },
}

const lookOf = (p: Puesta, llantas: number): Look => ({
  ...TORSO[p.torso ?? 'rota'], ...LEGS[p.piernas ?? 'shorts'],
  shoe: p.pies === 'zapatos' ? [64, 30, 18] : SHOES[llantas], sole: p.pies === 'zapatos' ? [26, 16, 12] : llantas ? [240, 240, 236] : [178, 148, 98],
})

type Zone = 'pierna' | 'manga' | 'mano' | 'zapato' | 'cuello' | 'torso'
function zoneOf(u: number, v: number): Zone {
  const side = Math.abs(u - 0.5)
  if (v < 0.436 && side > 0.21) return 'pierna'
  if (v > 0.83 && side > 0.25 + Math.max(0, v - 0.85) * 0.3) return 'mano'
  if (v > 0.7 && side > 0.085 && side < 0.21 + Math.max(0, v - 0.78) * 0.45) return v < 0.775 && side < 0.19 ? 'torso' : 'zapato'
  if (side > 0.195 + Math.max(0, 0.52 - v) * 0.1 && v > 0.436) return side > 0.215 || v < 0.72 ? 'manga' : 'torso'
  if (side < 0.05 && v > 0.415 && v < 0.505) return 'cuello'
  return 'torso'
}
const SEQUIN = { wide: 5.6, tall: 3.9, radius: 3.5 }
const chance = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }
function sequin(x: number, y: number): readonly [number, number, boolean, number] {
  const { wide, tall, radius } = SEQUIN
  for (const r of [1, 0, -1]) {
    const row = Math.floor(y / tall) + r
    const shift = (row & 1) * wide / 2
    const column = Math.round((x - shift) / wide)
    const far = Math.hypot(x - shift - column * wide, y - (row + 0.2) * tall)
    if (far > radius) continue
    return [chance(column, row) - 0.5, chance(row, column + 9) - 0.5, far > radius - 0.75, chance(column + 5, row + 3)]
  }
  return [0, 0, true, 0]
}
const crease = (u: number, v: number): readonly [number, number] => {
  const fit = (t: number) => { const m = ((t % 2) + 2) % 2; return m > 1 ? 2 - m : m }
  return [0.04 + 0.2 * fit((u - 0.3) / 0.42), 0.13 + 0.25 * fit(v < 0.42 ? (v - 0.06) / 0.36 : (v - 0.42) / 0.32)]
}

function pixels(im: Picture, size = im.width) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(im, 0, 0, size, size)
  return { c, g, data: g.getImageData(0, 0, c.width, c.height) }
}
const copy = (from: THREE.Texture, c: HTMLCanvasElement) => {
  const t = new THREE.CanvasTexture(c)
  t.flipY = from.flipY
  t.colorSpace = from.colorSpace
  t.wrapS = from.wrapS
  t.wrapT = from.wrapT
  t.anisotropy = 4
  return t
}

/** Cloth, skin and hair shine less than the default material, which turns dark ones blue under the sky. */
function matte(mesh: THREE.SkinnedMesh) {
  const { name, map, normalMap, normalScale, roughness } = mesh.material as THREE.MeshStandardMaterial
  const m = new THREE.MeshPhysicalMaterial({ name, map, normalMap, normalScale, roughness, metalness: 0, specularIntensity: 0.35 })
  mesh.material = m
  return m
}

export class Outfit {
  private base: ImageData
  private bump: ImageData
  private g: CanvasRenderingContext2D
  private bumpG: CanvasRenderingContext2D
  private map: THREE.CanvasTexture
  private normal: THREE.CanvasTexture
  private finish: THREE.DataTexture
  private pieces: THREE.SkinnedMesh
  private cuts = new Map<Dressed, THREE.BufferGeometry>()
  private rest: Float32Array
  private shape: THREE.BufferAttribute
  private last = ''
  private job = 0
  private stains: THREE.BufferAttribute
  private lastWeather = -1

  constructor(private mesh: THREE.SkinnedMesh, textureSize?: number) {
    const m = matte(mesh)
    const a = pixels(m.map!.image as ImageBitmap, textureSize)
    const b = pixels(m.normalMap!.image as ImageBitmap, a.c.width)
    this.base = a.data
    this.bump = b.data
    this.g = a.g
    this.bumpG = b.g
    this.map = copy(m.map!, a.c)
    this.normal = copy(m.normalMap!, b.c)
    m.map = this.map
    m.normalMap = this.normal
    const { width, height } = this.bump
    this.finish = new THREE.DataTexture(new Uint8Array(width * height * 4), width, height)
    this.finish.flipY = this.normal.flipY
    this.finish.magFilter = THREE.LinearFilter
    this.finish.minFilter = THREE.LinearMipmapLinearFilter
    this.finish.generateMipmaps = true
    m.roughness = m.metalness = 1
    m.roughnessMap = m.metalnessMap = this.finish
    mesh.geometry = mesh.geometry.clone()
    const p = mesh.geometry.attributes.position
    this.rest = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) this.rest.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
    this.shape = new THREE.BufferAttribute(this.rest.slice(), 3)
    this.stains = new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)
    mesh.geometry.setAttribute('color', this.stains)
    m.vertexColors = true
    this.hideTag()
    mesh.geometry.setAttribute('position', this.shape)
    const { uv, normal } = mesh.geometry.attributes
    mesh.geometry.morphTargetsRelative = true
    mesh.geometry.morphAttributes.position = [-1, 1].map(side => {
      const fold = new THREE.BufferAttribute(new Float32Array(this.rest.length), 3)
      for (let i = 0; i < p.count; i++) {
        const x = side * this.rest[i * 3], h = this.rest[i * 3 + 2]
        if (x <= 0) continue
        const v = uv.getY(i), zone = zoneOf(uv.getX(i), v)
        const weight = zone === 'manga' ? 1 - THREE.MathUtils.smoothstep(v, 0.49, 0.565)
          : zone === 'torso' ? THREE.MathUtils.smoothstep(x, 0, 0.17) * THREE.MathUtils.smoothstep(h, 0.16, 0.42) : 0
        const ridge = weight * 0.009 * Math.sin(h * 49 - x * 29)
        fold.setXYZ(i, ridge * normal.getX(i), ridge * normal.getY(i), ridge * normal.getZ(i) + weight * 0.012)
      }
      return fold
    })
    mesh.updateMorphTargets()
    this.pieces = new Surface(mesh).hang(garmentMaterial())
    this.pieces.morphTargetInfluences = mesh.morphTargetInfluences
    mesh.add(this.pieces)
  }

  sleeves(right: number, left: number) {
    const folds = this.mesh.morphTargetInfluences!
    folds[0] = THREE.MathUtils.smoothstep(right, -0.55, 0.22)
    folds[1] = THREE.MathUtils.smoothstep(left, -0.55, 0.22)
  }

  weather(rain: number, sweat: number, dirt: number) {
    const material = this.mesh.material as THREE.MeshStandardMaterial
    material.roughness = 1 - rain * 0.35
    material.color.setScalar(1 - rain * 0.34)
    const key = Math.floor(sweat * 15) * 32 + Math.floor(dirt * 30)
    if (key === this.lastWeather) return
    this.lastWeather = key
    for (let i = 0; i < this.stains.count; i++) {
      const x = this.rest[i * 3], h = this.rest[i * 3 + 2]
      const mud = dirt * (1 - THREE.MathUtils.smoothstep(h, -0.94, -0.36)) * (0.5 + 0.23 * Math.sin(124 * x + 96 * h))
      const damp = 1 - 0.4 * sweat * Math.max(0, 1 - Math.abs(h - 0.78) * 4 - Math.abs(x) * 2)
      this.stains.setXYZ(i, damp - mud * 0.46, damp - mud * 0.71, damp - mud)
    }
    this.stains.needsUpdate = true
  }

  private hideTag() {
    const uv = this.mesh.geometry.attributes.uv
    const z = (i: number) => this.rest[i * 3 + 2]
    const foot = Array.from({ length: uv.count }, (_, i) => i).find((i) => uv.getY(i) > 0.9 && Math.abs(uv.getX(i) - 0.5) < 0.24)!
    for (let i = 0; i < uv.count; i++) if (zoneOf(uv.getX(i), uv.getY(i)) === 'cuello' && Math.abs(z(i) - z(foot)) < 1.68) uv.setXY(i, 0.44, 0.65)
  }

  wear(p: Puesta, llantas: number) { atOnce(this.change(p, llantas)) }
  /** The work of `wear`, in pieces. The new clothes show at the end, all together. False if newer clothes came first. */
  *change(p: Puesta, llantas: number): Generator<void, boolean> {
    const key = JSON.stringify([p, llantas])
    if (key === this.last) return true
    this.last = key
    const job = ++this.job
    for (const _ of this.make(p, llantas)) { yield; if (job !== this.job) return false }
    return true
  }
  private *make(p: Puesta, llantas: number): Generator<void, void> {
    const k = lookOf(p, llantas)
    yield* this.paint(k)
    const g = this.g
    g.save()
    g.scale(g.canvas.width, g.canvas.height)
    for (const x of [0, 0.71]) {
      const cuff = Math.min(k.sleeve, 0.792)
      rect(g, 'rgba(35,20,12,.24)', x, cuff - 0.017, 0.29, 0.004)
      rect(g, 'rgba(255,245,225,.26)', x, cuff - 0.013, 0.29, 0.003)
    }
    const print = PRINT[p.torso ?? 'rota']
    if (print) { g.restore(); this.stamp(print); g.save(); g.scale(g.canvas.width, g.canvas.height) }
    DETAIL[p.torso ?? 'rota']?.(g)
    DETAIL[p.piernas ?? 'shorts']?.(g)
    if (p.torso === 'camiseta') {
      const ink = 'rgba(27,38,42,0.86)'
      g.strokeStyle = ink
      g.lineWidth = 0.003
      g.beginPath(); g.arc(0.088, 0.684, 0.034, 0, Math.PI * 2); g.stroke()
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 0.4
        dot(g, ink, 0.088 + Math.cos(a) * 0.029, 0.684 + Math.sin(a) * 0.029, 0.007)
      }
      word(g, ink, '10', 0.088, 0.684, 0.028)
    }
    for (const side of [1, -1]) {
      g.save()
      if (side < 0) { g.translate(1, 0); g.scale(-1, 1) }
      g.strokeStyle = `rgb(${k.sole.join()})`
      g.lineWidth = 0.008
      g.beginPath()
      g.moveTo(0.62, 0.958)
      g.bezierCurveTo(0.668, 0.911, 0.657, 0.869, 0.704, 0.869)
      g.bezierCurveTo(0.734, 0.873, 0.74, 0.931, 0.779, 0.962)
      g.stroke()
      if (llantas || p.pies) {
        g.strokeStyle = p.pies ? '#25160e' : '#edeae2'
        g.lineWidth = 0.0028
        for (let y = 0.902; y < 0.922; y += 0.006) {
          g.beginPath(); g.moveTo(0.691, y); g.lineTo(0.711, y + 0.004); g.stroke()
        }
      }
      g.restore()
    }
    g.restore()
    yield* this.surface(k, p)
    this.tailor(k, p, llantas)
    yield* this.sew(p.torso ?? 'rota')
    for (const part of [this.map, this.normal, this.finish, this.shape]) part.needsUpdate = true
  }

  private *sew(torso: string) {
    const id = torso as Dressed, bare = torso === 'chaleco'
    if (!bare && !this.cuts.has(id)) this.cuts.set(id, yield* cut(new Surface(this.mesh), id))
    this.pieces.visible = !bare
    if (!bare) this.pieces.geometry = this.cuts.get(id)!
  }

  private *paint(k: Look) {
    const { width: W, height: H, data: src } = this.base
    const out = this.g.createImageData(W, H)
    const d = out.data
    const lum = (x: number, y: number) => { const i = (y * W + x) * 4; return (src[i] + src[i + 1] * 2 + src[i + 2]) / 4 }
    const fold = (u: number, v: number) => { const [fu, fv] = crease(u, v); return lum(Math.floor(fu * W), Math.floor(fv * H)) / 74 }
    for (let y = 0; y < H; y++, yield) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const [u, v] = [(x + 0.5) / W, (y + 0.5) / H]
      const z = zoneOf(u, v)
      d[i + 3] = 255
      let c: RGB
      let s = 1
      if (z === 'mano') {
        const crease = 1 + (lum(x, y) - 155) / 310
        d[i] = src[i] * 0.7 * crease; d[i + 1] = src[i + 1] * 0.61 * crease; d[i + 2] = src[i + 2] * 0.55 * crease
        continue
      }
      if (z === 'zapato') {
        const l = lum(x, y)
        c = l > 95 ? k.sole : k.shoe
        s = l > 95 ? l / 150 : 0.62 + l / 90
      } else if (z === 'pierna') {
        const bare = v > k.hem
        c = bare ? SKIN : k.leg
        s = lum(x, y) / 78
        if (bare) s = 1 + (Math.min(1.3, s) - 1) * 0.16
      } else if (z === 'manga') {
        const bare = v > k.sleeve
        c = bare ? SKIN : k.arms
        s = lum(x, y) / 88
        if (bare) s = 1 + (Math.min(1.3, s) - 1) * 0.16
      } else if (z === 'cuello') { c = SKIN; s = 0.86 } else if (k.torso) { c = k.torso; s = 0.35 + 0.65 * fold(u, v) } else { d.set(src.subarray(i, i + 3), i); continue }
      s = Math.min(1.35, Math.max(0.45, s))
      d[i] = c[0] * s; d[i + 1] = c[1] * s; d[i + 2] = c[2] * s
    }
    this.g.putImageData(out, 0, 0)
  }

  private stamp(print: Print) {
    const { width: W, height: H } = this.g.canvas
    const image = this.g.getImageData(0, 0, W, H), d = image.data, cloth = d.slice()
    const { uv } = this.mesh.geometry.attributes, index = this.mesh.geometry.index!
    for (let t = 0; t < index.count; t += 3) {
      const v = [0, 1, 2].map((k) => index.getX(t + k))
      if (!v.every((i) => zoneOf(uv.getX(i), uv.getY(i)) === 'torso')) continue
      const [a, b, c] = v.map((i) => [uv.getX(i) * W, uv.getY(i) * H, this.rest[i * 3], this.rest[i * 3 + 2]])
      const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
      if (Math.abs(area) < 1e-6) continue
      for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
        const p = ((b[0] - x) * (c[1] - y) - (c[0] - x) * (b[1] - y)) / area
        const q = ((c[0] - x) * (a[1] - y) - (a[0] - x) * (c[1] - y)) / area
        if (Math.min(p, q, 1 - p - q) < -0.02 || x < 0 || y < 0 || x >= W || y >= H) continue
        const ink = print(p * a[2] + q * b[2] + (1 - p - q) * c[2], p * a[3] + q * b[3] + (1 - p - q) * c[3])
        for (let k = 0, i = (y * W + x) * 4; k < 3 && ink[3] > 0; k++) d[i + k] = THREE.MathUtils.lerp(cloth[i + k], ink[k] * Math.min(1, cloth[i + k] / 232), ink[3])
      }
    }
    this.g.putImageData(image, 0, 0)
  }

  private *surface(k: Look, p: Puesta) {
    const finish = this.finish.image.data!
    const { width: W, height: H, data: src } = this.bump
    const out = this.bumpG.createImageData(W, H)
    const d = out.data
    d.set(src)
    const sheen = p.torso === 'luces' ? this.g.getImageData(0, 0, W, H) : null
    for (let y = 0; y < H; y++, yield) for (let x = 0; x < W; x++) {
      const [u, v] = [(x + 0.5) / W, (y + 0.5) / H]
      const z = zoneOf(u, v)
      const i = (y * W + x) * 4
      const leather = z === 'zapato' && p.pies === 'zapatos'
      const tape = p.torso === 'chaleco' && z === 'torso' && ((v > 0.166 && v < 0.374 && Math.abs(Math.abs(u - 0.499) - 0.066) < 0.011) || (v > 0.11 && v < 0.131) || (v > 0.16 && v < 0.182) || (v > 0.599 && v < 0.62) || (v > 0.648 && v < 0.669))
      finish[i] = z === 'mano' || z === 'cuello' || (z === 'pierna' && v > k.hem) || (z === 'manga' && v > k.sleeve) ? 255 : 0 // bare skin, read by rasgos.ts
      finish[i + 1] = tape ? 80 : leather ? 95 : z === 'mano' ? 165 : 217
      finish[i + 2] = tape ? 60 : 0
      if (p.torso === 'luces' && (z === 'torso' || z === 'manga') && v < 0.79) {
        const [tx, ty, rim, shine] = sequin(x, y)
        finish[i + 1] = rim ? 150 : 62 + shine * 60
        finish[i + 2] = rim ? 120 : 205
        d[i] = 128 + tx * 74
        d[i + 1] = 128 + ty * 74
        d[i + 2] = 235
        const k = rim ? 0.62 : 0.8 + shine * 0.45
        for (let j = 0; j < 3; j++) sheen!.data[i + j] *= k
        continue
      }
      const flat = z === 'pierna' ? v > k.hem : z === 'manga' ? v > k.sleeve : z === 'torso' && !!k.torso
if (!flat) continue
      const [fu, fv] = z === 'torso' ? crease(u, v) : [0, 0]
      const from = (Math.floor(fv * H) * W + Math.floor(fu * W)) * 4
      for (let k = 0; k < 3; k++) d[i + k] = z === 'torso' ? src[from + k] : k === 2 ? 255 : 128
    }
    this.bumpG.putImageData(out, 0, 0)
    if (sheen) this.g.putImageData(sheen, 0, 0)
  }

  private tailor(k: Look, p: Puesta, llantas: number) {
    const jacket = p.torso === 'saco' || p.torso === 'luces'
    const vest = p.torso === 'chaleco'
    const { uv, normal } = this.mesh.geometry.attributes
    const a = this.shape.array as Float32Array
    const ease = THREE.MathUtils.smoothstep
    const bits = ribbon(this.mesh.geometry)
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)]
      const z = zoneOf(u, v)
      const cuff = z === 'manga' ? 0.011 * (1 - ease(Math.abs(v - Math.min(k.sleeve, 0.792) + 0.01), 0.004, 0.021)) : 0
      const by = z === 'pierna' ? 0.03 * ease(v, k.hem - 0.005, k.hem + 0.03) : z === 'manga' ? 0.021 * ease(v, k.sleeve - 0.005, k.sleeve + 0.03) - cuff : 0
      a[i * 3] = this.rest[i * 3] - normal.getX(i) * by
      a[i * 3 + 1] = this.rest[i * 3 + 1] - normal.getY(i) * by
      a[i * 3 + 2] = this.rest[i * 3 + 2] - normal.getZ(i) * by
      const x = this.rest[i * 3], y = this.rest[i * 3 + 1], h = this.rest[i * 3 + 2]
      if (vest || jacket) {
        const panel = ease(h, 0.12, 0.2) * (1 - ease(h, 0.84, 0.97)) * (1 - ease(Math.abs(x), 0.22, 0.32))
        const cut = vest ? 0.085 : 0.05 + 0.07 * (1 - ease(h, 0.28, 0.55))
        a[i * 3] += x * panel * cut
        a[i * 3 + 1] += y * panel * cut
        if (jacket) a[i * 3 + 2] -= 0.055 * panel * (1 - ease(h, 0.2, 0.42))
      }
      if (!vest && bits.has(i)) a.set([0, -0.1, 0.48], i * 3)
      if (h < -0.88) {
        const toe = ease(-y, 0.04, 0.21)
        const sole = 1 - ease(h, -0.968, -0.916)
        const width = p.pies === 'zapatos' ? -0.12 * toe : llantas ? 0.08 * sole : -0.04
        a[i * 3] += (x - Math.sign(x) * (0.16 - y * 0.24)) * width
        if (p.pies === 'zapatos') a[i * 3 + 1] -= 0.024 * toe
        else if (llantas) a[i * 3 + 2] += 0.014 * ease(h, -1, -0.964) * (1 - ease(h, -0.96, -0.89))
      }
    }
  }
}

const SKULL = [0, 0.15, 0.1]

const JOY: ReadonlySet<Gesture> = new Set<Gesture>(['festejo', 'vamos', 'revoleo', 'hinchada', 'rodillas', 'bandera', 'arranca', 'ataja'])

export class Head {
  private g: CanvasRenderingContext2D
  private map: THREE.CanvasTexture
  private rest: Float32Array
  private shape: THREE.BufferAttribute
  private hair: HTMLCanvasElement
  private bruise = -1
  private cheek: THREE.BufferAttribute
  private grin = 0

  constructor(private mesh: THREE.SkinnedMesh, textureSize?: number) {
    const m = matte(mesh)
    const { c, g } = pixels(m.map!.image as ImageBitmap, textureSize)
    this.g = g
    this.map = copy(m.map!, c)
    const w = c.width
    this.hair = document.createElement('canvas')
    this.hair.width = 0.19 * w
    this.hair.height = 0.09 * w
    this.hair.getContext('2d')!.drawImage(c, 0.01 * w, 0.335 * w, 0.19 * w, 0.09 * w, 0, 0, 0.19 * w, 0.09 * w)
    g.save()
    g.scale(w, w)
    for (const side of [-1, 1]) {
      g.save()
      g.translate(0.5, 0)
      g.scale(side, 1)
      poly(g, 'rgba(39,21,12,.65)', 0.021, 0.246, 0.069, 0.236, 0.103, 0.245, 0.118, 0.261, 0.078, 0.249, 0.029, 0.258)
      dot(g, 'rgba(85,33,16,.26)', 0.075, 0.312, 0.033, 0.005)
      g.restore()
    }
    dot(g, '#fff5e7', 0.184, 0.71, 0.003)
    g.restore()
    m.map = this.map
    mesh.geometry = mesh.geometry.clone()
    const p = mesh.geometry.attributes.position
    this.rest = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) this.rest.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
    this.shape = new THREE.BufferAttribute(this.rest.slice(), 3)
    mesh.geometry.setAttribute('position', this.shape)
    this.cheek = new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3)
    mesh.geometry.setAttribute('color', this.cheek)
    m.vertexColors = true
    const blink = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3)
    const talk = blink.clone(), smile = blink.clone(), brow = blink.clone(), glance = blink.clone(), focus = blink.clone()
    const ease = THREE.MathUtils.smoothstep
    const uv = mesh.geometry.attributes.uv
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const u = uv.getX(i), v = uv.getY(i)
      if (v > 0.63 && v < 0.8 && u < 0.28 && z > 0 && y < -0.28) {
        blink.setY(i, 0.052)
        const front = 1 - ease(y, -0.412, -0.34)
        glance.setX(i, front * 0.043)
        focus.setZ(i, front * 0.033)
      } else if (v > 0.25 && v < 0.32 && Math.abs(u - 0.5) < 0.11) {
        const lid = (1 - ease(Math.abs(z - 0.173), 0.036, 0.101)) * (1 - ease(Math.abs(Math.abs(x) - 0.21), 0.09, 0.155))
        blink.setXYZ(i, 0, -0.016 * lid, (0.169 - z) * lid)
      }
      if (v > 0.19 && v < 0.27 && Math.abs(u - 0.5) < 0.14 && y < -0.25) {
        const arch = 1 - ease(Math.abs(v - 0.245), 0.009, 0.04)
        brow.setZ(i, arch * (0.056 - Math.abs(x) * 0.09))
      }
      const lips = (1 - ease(Math.abs(x), 0.13, 0.303)) * (1 - ease(y, -0.4, -0.18)) * (1 - ease(Math.abs(z + 0.25), 0.046, 0.226))
      talk.setZ(i, -0.055 * lips * (1 - ease(z, -0.259, -0.247)))
      smile.setXYZ(i, x * 0.17 * lips, 0, Math.abs(x) * 0.32 * lips)
    }
    mesh.geometry.morphTargetsRelative = true
    mesh.geometry.morphAttributes.position = [blink, talk, smile, brow, glance, focus]
    mesh.updateMorphTargets()
    this.bareHead()
  }

  express(t: number, action: Gesture | null, bruise: number, sweat: number, gaze: THREE.Vector3, dt: number) {
    const face = this.mesh.morphTargetInfluences!
    const cycle = (t + 0.21 * Math.sin(t * 0.83)) % 3.83
    face[0] = Math.max(0, 1 - Math.abs(cycle - 2.6) * 10)
    const talking = action === 'charla' || action === 'cobrar' || action === 'bronca' || action === 'ahi' || action === 'dale' || action === 'baile' || action === 'hinchada'
    face[1] = talking ? 0.53 + Math.sin(22 * t) * 0.32 + Math.sin(34 * t) * 0.15 : 0
    const happy = action === 'saludoMano' || action === 'chocaCinco' || action === 'abrazo' || action?.startsWith('selfie') || action === 'racha' || action === 'contar' || action === 'baile' || (!!action && JOY.has(action))
    this.grin = THREE.MathUtils.damp(this.grin, happy ? 1 : 0, 11, dt)
    face[2] = this.grin
    face[0] = Math.max(face[0], action === 'abrazo' ? this.grin * 0.94 : this.grin * 0.17)
    const lift = action === 'bronca' || action === 'aprieta' || action === 'cabeza' || action === 'rendido' ? -0.86 : talking ? 0.46 + 0.37 * Math.sin(t * 9) : this.grin * 0.52
    face[3] = THREE.MathUtils.damp(face[3], lift, 14, dt)
    face[4] = THREE.MathUtils.damp(face[4], THREE.MathUtils.clamp(gaze.x * 2.8 - 0.38, -1, 1), 23, dt)
    face[5] = THREE.MathUtils.damp(face[5], THREE.MathUtils.clamp(gaze.y * 3, -1, 1), 23, dt)
    const m = this.mesh.material as THREE.MeshStandardMaterial
    m.roughness = 0.86 - 0.33 * sweat
    const damage = Math.round(bruise * 16)
    if (damage === this.bruise) return
    this.bruise = damage
    const uv = this.mesh.geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const k = bruise * Math.max(0, 1 - Math.hypot((uv.getX(i) - 0.418) * 17, (uv.getY(i) - 0.318) * 28))
      this.cheek.setXYZ(i, 1 - k * 0.49, 1 - k * 0.84, 1 - k * 0.36)
    }
    this.cheek.needsUpdate = true
  }

  private bareHead() {
    const { g, hair } = this
    const w = g.canvas.width
    const [left, top] = [Math.round(0.2 * w), Math.round(0.69 * w)]
    for (let y = top; y < w; y += hair.height) for (let x = left; x < w; x += hair.width) g.drawImage(hair, x, y)
    const uv = this.mesh.geometry.attributes.uv
    const all = Array.from({ length: uv.count }, (_, i) => i)
    const visor = all.filter((i) => uv.getY(i) < 0.24 && Math.abs(uv.getX(i) - 0.5) > 0.17)
    for (const i of visor) for (let a = 0; a < 3; a++) this.shape.array[i * 3 + a] = this.rest[visor[0] * 3 + a]
    for (const i of all) {
      if (uv.getY(i) < 0.69 || uv.getX(i) < 0.2) continue
      const [x, y, z] = this.rest.subarray(i * 3, i * 3 + 3)
      const k = 0.975 - 0.045 * (1 - THREE.MathUtils.smoothstep(y, -0.45, 0.15)) - 0.19 * THREE.MathUtils.smoothstep(z + y * 0.47, 0.34, 0.95)
      this.shape.array.set([SKULL[0] + (x - SKULL[0]) * k, SKULL[1] + (y - SKULL[1]) * k, SKULL[2] + (z - SKULL[2]) * k - 0.03 * (1 - THREE.MathUtils.smoothstep(z, 0.1, 0.3))], i * 3)
    }
    this.shape.needsUpdate = true
  }
}

type Pen = CanvasRenderingContext2D
const rect = (g: Pen, color: string, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(x, y, w, h) }
const poly = (g: Pen, color: string, ...p: number[]) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill() }
const dot = (g: Pen, color: string, x: number, y: number, r: number, ry = r) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill() }
/** The back is upside down in the texture. */
const back = (g: Pen, draw: () => void) => { g.save(); g.translate(0.512, 0.23); g.rotate(Math.PI); draw(); g.restore() }
/** The font does not allow sizes below one pixel: it is written at a scale a thousand times larger. */
const word = (g: Pen, color: string, t: string, x: number, y: number, size: number) => {
  g.save(); g.translate(x, y); g.scale(0.001, 0.001)
  g.fillStyle = color; g.font = `900 ${size * 1000}px "Archivo Variable", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore()
}
const stitch = (g: Pen, color: string, x0: number, y0: number, x1: number, y1: number, width = 0.0013, dash = [0.0045, 0.0028]) => {
  g.save(); g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = width
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.restore()
}
const glow = (g: Pen, x: number, y: number, rx: number, ry: number, color: string) => {
  g.save(); g.translate(x, y); g.scale(rx, ry)
  const s = g.createRadialGradient(0, 0, 0, 0, 0, 1)
  s.addColorStop(0, color); s.addColorStop(1, 'rgba(178,200,226,0)')
  g.fillStyle = s; g.fillRect(-1, -1, 2, 2); g.restore()
}
const skin = `rgb(${SKIN.map((c) => c * 0.82).join()})`

type Print = (x: number, z: number) => readonly [number, number, number, number]
const band = (far: number, half: number) => THREE.MathUtils.clamp((half - Math.abs(far)) / 0.002 + 0.5, 0, 1)
const PRINT: Record<string, Print | undefined> = {
  rota: (_, z) => [206, 134, 114, Math.max(band(z - 0.578, 0.022), 0.75 * band(z - 0.535, 0.007))],
  camiseta: (x, z) => [172, 28, 36, band(z - 0.6 + 0.95 * x, 0.1)],
}

const DETAIL: Record<string, ((g: Pen) => void) | undefined> = {
  rota(g) {
    back(g, () => { word(g, 'rgba(150,52,40,.55)', 'KIOSCO', 0, -0.04, 0.032); word(g, 'rgba(150,52,40,.45)', 'EL TÍO', 0, 0, 0.03) })
    for (const [x, y, r] of [[0.4, 0.62, 0.05], [0.63, 0.5, 0.04], [0.55, 0.66, 0.05], [0.42, 0.2, 0.06], [0.6, 0.14, 0.05]]) {
      const s = g.createRadialGradient(x, y, 0, x, y, r)
      s.addColorStop(0, 'rgba(70,52,30,.34)'); s.addColorStop(1, 'rgba(70,52,30,0)')
      g.fillStyle = s; g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    for (const [x, y, a, b] of [[0.375, 0.665, 0.016, 0.01], [0.63, 0.61, 0.011, 0.015], [0.45, 0.48, 0.006, 0.009], [0.44, 0.17, 0.018, 0.012], [0.58, 0.25, 0.01, 0.014], [0.6, 0.1, 0.014, 0.008], [0.12, 0.55, 0.01, 0.007], [0.88, 0.53, 0.008, 0.01]]) {
      dot(g, 'rgba(228,220,200,.75)', x, y, a * 1.3, b * 1.3)
      dot(g, skin, x, y, a, b)
    }
    for (const x0 of [0, 0.7]) for (let i = 0; i < 30; i++) rect(g, 'rgba(176,166,146,.95)', x0 + i * 0.0103, 0.573, 0.0035, 0.006 + ((i * 7) % 5) * 0.0025)
  },
  chaleco(g) {
    for (const x of [0.422, 0.554]) rect(g, '#f5e6c7', x, 0.166, 0.022, 0.208)
    for (const x of [0.371, 0.572]) {
      rect(g, '#be451b', x, 0.541, 0.06, 0.042)
      rect(g, '#fb7830', x, 0.54, 0.06, 0.013)
      dot(g, '#494134', x + 0.03, 0.549, 0.003)
    }
  },
  camisa(g) {
    for (const x of [0, 0.7]) {
      rect(g, 'rgba(255,255,255,.22)', x, 0.757, 0.3, 0.043)
      for (const y of [0.757, 0.763, 0.794]) stitch(g, 'rgba(40,62,92,.5)', x, y, x + 0.3, y)
      dot(g, '#eef1f4', x + 0.15, 0.779, 0.005)
    }
    back(g, () => { stitch(g, 'rgba(40,62,92,.4)', -0.17, -0.1, 0.17, -0.1); stitch(g, 'rgba(40,62,92,.4)', -0.17, -0.094, 0.17, -0.094) })
  },
  camiseta(g) {
    back(g, () => { word(g, '#16181f', '10', 0, 0.005, 0.17) })
    for (const x of [0, 0.7]) rect(g, 'rgba(178,28,36,.94)', x, 0.567, 0.3, 0.018)
  },
  saco: cuffs,
  luces: cuffs,
  shorts(g) {
    rect(g, 'rgba(150,60,44,.85)', 0.1, 0.13, 0.05, 0.05)
    g.setLineDash([0.006, 0.005]); g.strokeStyle = 'rgba(240,226,190,.8)'; g.lineWidth = 0.0022; g.strokeRect(0.104, 0.134, 0.042, 0.042); g.setLineDash([])
    for (const x0 of [0, 0.73]) for (let i = 0; i < 27; i++) rect(g, 'rgb(98,90,72)', x0 + i * 0.0102, 0.222, 0.0034, 0.005 + ((i * 7) % 5) * 0.0022)
  },
  jean(g) {
    for (const x of [0, 0.71]) for (let y = 0; y < 0.46; y += 0.0026) stitch(g, `rgba(190,205,225,${0.05 + 0.05 * Math.abs(Math.sin(y * 9000))})`, x, y, x + 0.29, y + 0.012, 0.0009, [])
    for (const side of [1, -1]) {
      const at = (u: number) => side > 0 ? u : 1 - u
      for (const [v, ru, rv, a] of [[0.2, 0.06, 0.09, 0.3], [0.29, 0.045, 0.04, 0.16]]) { glow(g, at(0.13), v, ru, rv, `rgba(178,200,226,${a})`) }
      for (const u of [0.02, 0.026, 0.262]) stitch(g, 'rgba(196,142,72,.8)', at(u), 0.05, at(u), 0.44)
      stitch(g, 'rgba(18,26,42,.7)', at(0.023), 0.05, at(0.023), 0.44, 0.002, [])
      stitch(g, 'rgba(196,142,72,.8)', at(0.07), 0.085, at(0.03), 0.135)
      stitch(g, 'rgba(18,26,42,.6)', at(0.066), 0.083, at(0.028), 0.13, 0.002, [])
      stitch(g, 'rgba(196,142,72,.7)', 0.5 + side * 0.21, 0.433, 0.5 + side * 0.5, 0.433)
    }
  },
  pantalon(g) { for (const x of [0.135, 0.865]) rect(g, 'rgba(150,156,176,.4)', x, 0.07, 0.0022, 0.35) },
}

function cuffs(g: Pen) { for (const x of [0, 0.7]) rect(g, '#eceef0', x, 0.79, 0.3, 0.012) }
