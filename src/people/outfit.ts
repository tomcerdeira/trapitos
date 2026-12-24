import * as THREE from 'three'
import type { Gesture } from './types'
import type { Puesta } from '../ropa'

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
  saco: { torso: [24, 29, 46], arms: [24, 29, 46], sleeve: 0.83 },
  luces: { torso: [206, 152, 36], arms: [206, 152, 36], sleeve: 0.83 },
}
const LEGS: Record<string, { leg: RGB; hem: number }> = {
  shorts: { leg: [92, 84, 66], hem: 0.225 }, jean: { leg: [44, 53, 70], hem: 0.47 }, pantalon: { leg: [36, 38, 46], hem: 0.47 },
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
const mirror = (t: number) => { const m = ((t % 2) + 2) % 2; return m > 1 ? 2 - m : m }

function pixels(im: Picture) {
  const c = document.createElement('canvas')
  c.width = im.width
  c.height = im.height
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.drawImage(im, 0, 0)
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

export class Outfit {
  private base: ImageData
  private bump: ImageData
  private g: CanvasRenderingContext2D
  private bumpG: CanvasRenderingContext2D
  private map: THREE.CanvasTexture
  private normal: THREE.CanvasTexture
  private finish: THREE.DataTexture
  private lapels: ReturnType<typeof makeLapels>
  private rest: Float32Array
  private shape: THREE.BufferAttribute
  private last = ''
  private stains: THREE.BufferAttribute
  private lastWeather = -1

  constructor(private mesh: THREE.SkinnedMesh) {
    const m = mesh.material as THREE.MeshStandardMaterial
    const a = pixels(m.map!.image as ImageBitmap)
    const b = pixels(m.normalMap!.image as ImageBitmap)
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
    this.lapels = makeLapels(mesh)
    mesh.add(this.lapels)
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

  wear(p: Puesta, llantas: number) {
    const key = JSON.stringify([p, llantas])
    if (key === this.last) return
    this.last = key
    const k = lookOf(p, llantas)
    this.paint(k)
    const g = this.g
    g.save()
    g.scale(g.canvas.width, g.canvas.height)
    for (const x of [0, 0.71]) {
      const cuff = Math.min(k.sleeve, 0.792)
      rect(g, 'rgba(35,20,12,.24)', x, cuff - 0.017, 0.29, 0.004)
      rect(g, 'rgba(255,245,225,.26)', x, cuff - 0.013, 0.29, 0.003)
    }
    if (!p.torso || p.torso === 'camiseta') {
      g.beginPath()
      g.ellipse(0.512, 0.44, 0.058, 0.07, 0, 0, Math.PI)
      g.strokeStyle = 'rgba(48,27,19,.4)'
      g.lineWidth = 0.019
      g.stroke()
      g.strokeStyle = 'rgba(244,225,198,.55)'
      g.lineWidth = 0.011
      g.stroke()
    }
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
    this.map.needsUpdate = true
    this.surface(k, p)
    this.tailor(k, p, llantas)
    this.lapels.visible = p.torso === 'saco' || p.torso === 'luces'
    this.lapels.material.color.set(p.torso === 'luces' ? '#191411' : '#374157')
  }

  private paint(k: Look) {
    const { width: W, height: H, data: src } = this.base
    const out = this.g.createImageData(W, H)
    const d = out.data
    const lum = (x: number, y: number) => { const i = (y * W + x) * 4; return (src[i] + src[i + 1] * 2 + src[i + 2]) / 4 }
    const fold = (u: number, v: number) => lum(Math.floor((0.04 + 0.2 * mirror(u / 0.2)) * W), Math.floor((0.13 + 0.25 * mirror(v / 0.25)) * H)) / 74
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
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

  private surface(k: Look, p: Puesta) {
    const finish = this.finish.image.data!
    const { width: W, height: H, data: src } = this.bump
    const out = this.bumpG.createImageData(W, H)
    const d = out.data
    d.set(src)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [u, v] = [(x + 0.5) / W, (y + 0.5) / H]
      const z = zoneOf(u, v)
      const i = (y * W + x) * 4
      const leather = z === 'zapato' && p.pies === 'zapatos'
      const tape = p.torso === 'chaleco' && z === 'torso' && ((v > 0.166 && v < 0.374 && Math.abs(Math.abs(u - 0.499) - 0.066) < 0.011) || (v > 0.11 && v < 0.131) || (v > 0.16 && v < 0.182) || (v > 0.599 && v < 0.62) || (v > 0.648 && v < 0.669))
      finish[i + 1] = tape ? 80 : leather ? 95 : z === 'mano' ? 165 : 217
      finish[i + 2] = tape ? 60 : 0
      if (p.torso === 'luces' && (z === 'torso' || z === 'manga') && v < 0.79 && !(v > 0.41 && v < 0.63 && Math.abs(u - 0.51) < 0.11)) {
        const glint = Math.sin(Math.floor(x / 3) * 23 + Math.floor(y / 3) * 47)
        finish[i + 1] = 82 + 38 * glint
        finish[i + 2] = 158
        d[i] = 128 + glint * 52
        d[i + 1] = 128 + 46 * Math.cos(Math.floor(y / 3) * 13 + Math.floor(x / 3) * 29)
        d[i + 2] = 242
        continue
      }
      const flat = z === 'pierna' ? v > k.hem : z === 'manga' ? v > k.sleeve : z === 'torso' && !!k.torso
      if (flat) d.set(z === 'torso' ? src.subarray((Math.floor((0.13 + 0.25 * mirror(v / 0.25)) * H) * W + Math.floor((0.04 + 0.2 * mirror(u / 0.2)) * W)) * 4).slice(0, 3) : [128, 128, 255], (y * W + x) * 4)
    }
    this.bumpG.putImageData(out, 0, 0)
    this.normal.needsUpdate = true
    this.finish.needsUpdate = true
  }

  private tailor(k: Look, p: Puesta, llantas: number) {
    const jacket = p.torso === 'saco' || p.torso === 'luces'
    const vest = p.torso === 'chaleco'
    const { uv, normal } = this.mesh.geometry.attributes
    const a = this.shape.array as Float32Array
    const ease = THREE.MathUtils.smoothstep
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
      if (h < -0.88) {
        const toe = ease(-y, 0.04, 0.21)
        const sole = 1 - ease(h, -0.968, -0.916)
        const width = p.pies === 'zapatos' ? -0.12 * toe : llantas ? 0.08 * sole : -0.04
        a[i * 3] += (x - Math.sign(x) * (0.16 - y * 0.24)) * width
        if (p.pies === 'zapatos') a[i * 3 + 1] -= 0.024 * toe
        else if (llantas) a[i * 3 + 2] += 0.014 * ease(h, -1, -0.964) * (1 - ease(h, -0.96, -0.89))
      }
    }
    this.shape.needsUpdate = true
  }
}

// Sample the jacket's bind pose so the lapels follow the same spine and shoulder weights.
function makeLapels(body: THREE.SkinnedMesh) {
  const { position, skinIndex, skinWeight } = body.geometry.attributes
  const points: number[] = [], joints: number[] = [], weights: number[] = [], faces: number[] = []
  for (const side of [-1, 1]) {
    const start = points.length / 3
    for (const [x, y, z] of [
      [0.068, -0.071, 0.89], [0.146, -0.096, 0.815],
      [0.044, -0.161, 0.71], [0.12, -0.135, 0.75], [0.166, -0.133, 0.735],
      [0.025, -0.191, 0.56], [0.089, -0.181, 0.578], [0.005, -0.193, 0.432],
    ]) {
      const point = new THREE.Vector3(side * x, y, z)
      points.push(...point.toArray())
      let nearest = 0, best = Infinity
      const sample = new THREE.Vector3()
      for (let i = 0; i < position.count; i++) {
        const distance = sample.fromBufferAttribute(position, i).distanceToSquared(point)
        if (distance < best) { nearest = i; best = distance }
      }
      for (let k = 0; k < 4; k++) {
        joints.push(skinIndex.getComponent(nearest, k))
        weights.push(skinWeight.getComponent(nearest, k))
      }
    }
    const triangles = [0, 1, 2, 2, 1, 3, 2, 3, 4, 2, 4, 6, 2, 6, 5, 5, 6, 7]
    if (side < 0) triangles.reverse()
    faces.push(...triangles.map((i) => i + start))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(joints, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
  g.setIndex(faces)
  g.computeVertexNormals()
  const lapels = new THREE.SkinnedMesh(g, new THREE.MeshPhysicalMaterial({ specularIntensity: 0.08, roughness: 0.95, side: THREE.DoubleSide }))
  lapels.bindMode = body.bindMode
  lapels.bind(body.skeleton, body.bindMatrix)
  lapels.frustumCulled = false
  lapels.visible = false
  return lapels
}

export class Head {
  private g: CanvasRenderingContext2D
  private map: THREE.CanvasTexture
  private rest: Float32Array
  private shape: THREE.BufferAttribute
  private hair: HTMLCanvasElement
  private last: boolean | null = null
  private rough: number
  private bruise = -1
  private cheek: THREE.BufferAttribute
  private grin = 0

  constructor(private mesh: THREE.SkinnedMesh) {
    const m = mesh.material as THREE.MeshStandardMaterial
    this.rough = m.roughness
    const { c, g } = pixels(m.map!.image as ImageBitmap)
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
  }

  express(t: number, action: Gesture | null, bruise: number, sweat: number, gaze: THREE.Vector3, dt: number) {
    const face = this.mesh.morphTargetInfluences!
    const cycle = (t + 0.21 * Math.sin(t * 0.83)) % 3.83
    face[0] = Math.max(0, 1 - Math.abs(cycle - 2.6) * 10)
    const talking = action === 'charla' || action === 'cobrar' || action === 'bronca' || action === 'ahi' || action === 'dale' || action === 'baile'
    face[1] = talking ? 0.53 + Math.sin(22 * t) * 0.32 + Math.sin(34 * t) * 0.15 : 0
    const happy = action === 'saludoMano' || action === 'chocaCinco' || action === 'abrazo' || action?.startsWith('selfie') || action === 'festejo' || action === 'racha' || action === 'contar' || action === 'baile'
    this.grin = THREE.MathUtils.damp(this.grin, happy ? 1 : 0, 11, dt)
    face[2] = this.grin
    face[0] = Math.max(face[0], action === 'abrazo' ? this.grin * 0.94 : this.grin * 0.17)
    const lift = action === 'bronca' || action === 'aprieta' ? -0.86 : talking ? 0.46 + 0.37 * Math.sin(t * 9) : this.grin * 0.52
    face[3] = THREE.MathUtils.damp(face[3], lift, 14, dt)
    face[4] = THREE.MathUtils.damp(face[4], THREE.MathUtils.clamp(gaze.x * 2.8 - 0.38, -1, 1), 23, dt)
    face[5] = THREE.MathUtils.damp(face[5], THREE.MathUtils.clamp(gaze.y * 3, -1, 1), 23, dt)
    const m = this.mesh.material as THREE.MeshStandardMaterial
    m.roughness = (this.last ? this.rough : 0.86) - 0.33 * sweat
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

  cap(on: boolean) {
    if (on === this.last) return
    this.last = on
    const { g, hair } = this
    const w = g.canvas.width
    const areas = [[0.2, 0.69, 0.8, 0.31], [0, 0, 0.312, 0.24], [0.67, 0, 0.33, 0.24]].map((a) => a.map((v) => Math.round(v * w)) as [number, number, number, number])
    g.fillStyle = '#a81c26'
    if (on) for (const a of areas) g.fillRect(...a)
    else for (let y = areas[0][1]; y < w; y += hair.height) for (let x = areas[0][0]; x < w; x += hair.width) g.drawImage(hair, x, y)
    if (on) { g.strokeStyle = 'rgba(255,220,200,.35)'; g.setLineDash([w / 200, w / 260]); for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo((0.205 + i * 0.13) * w, 0.7 * w); g.lineTo((0.205 + i * 0.13) * w, w); g.stroke() } }
    this.map.needsUpdate = true
    const m = this.mesh.material as THREE.MeshStandardMaterial
    m.roughness = on ? this.rough : 1
    const uv = this.mesh.geometry.attributes.uv
    const visor = Array.from({ length: uv.count }, (_, i) => i).filter((i) => uv.getY(i) < 0.24 && Math.abs(uv.getX(i) - 0.5) > 0.17)
    const to = visor[0] * 3
    for (const i of visor) for (let a = 0; a < 3; a++) this.shape.array[i * 3 + a] = this.rest[(on ? i * 3 : to) + a]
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
const skin = `rgb(${SKIN.map((c) => c * 0.82).join()})`

const DETAIL: Record<string, ((g: Pen) => void) | undefined> = {
  rota(g) {
    rect(g, 'rgba(150,52,40,.42)', 0.28, 0.555, 0.46, 0.022)
    rect(g, 'rgba(150,52,40,.3)', 0.28, 0.583, 0.46, 0.008)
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
    rect(g, 'rgba(255,255,255,.28)', 0.496, 0.47, 0.03, 0.25)
    rect(g, 'rgba(40,70,110,.35)', 0.494, 0.47, 0.0015, 0.25)
    for (let y = 0.51; y < 0.7; y += 0.037) dot(g, '#f8fafc', 0.511, y, 0.004)
    poly(g, '#dbe8f4', 0.44, 0.41, 0.505, 0.5, 0.455, 0.53, 0.42, 0.43)
    poly(g, '#dbe8f4', 0.58, 0.41, 0.517, 0.5, 0.568, 0.53, 0.6, 0.43)
    rect(g, 'rgba(40,70,110,.3)', 0.59, 0.525, 0.06, 0.0025)
    g.strokeStyle = 'rgba(40,70,110,.3)'; g.lineWidth = 0.002; g.strokeRect(0.59, 0.525, 0.06, 0.06)
    for (const x of [0, 0.7]) rect(g, 'rgba(255,255,255,.3)', x, 0.765, 0.3, 0.035)
  },
  camiseta(g) {
    poly(g, 'rgba(200,24,32,.94)', 0.34, 0.4, 0.41, 0.4, 0.73, 0.63, 0.73, 0.7, 0.34, 0.47)
    back(g, () => { poly(g, 'rgba(200,24,32,.94)', 0.17, -0.16, 0.08, -0.16, -0.19, 0.1, -0.19, 0.2, -0.11, 0.2, 0.17, -0.07); word(g, '#16181f', '10', 0, 0.005, 0.17) })
    for (const x of [0, 0.7]) rect(g, 'rgba(200,24,32,.94)', x, 0.567, 0.3, 0.018)
    g.strokeStyle = 'rgba(200,24,32,.94)'; g.lineWidth = 0.012; g.beginPath(); g.ellipse(0.512, 0.44, 0.058, 0.07, 0, 0, Math.PI); g.stroke()
  },
  saco: (g) => suit(g, 'rgb(16,20,34)', '#f2f4f6', '#8c1c24'),
  luces(g) {
    for (let i = 0; i < 9000; i++) {
      const [x, y] = [(i * 0.61803) % 1, (i * 0.75487) % 0.83]
      if (['torso', 'manga'].includes(zoneOf(x, y))) dot(g, ['rgba(255,240,170,.9)', 'rgba(255,205,84,.8)', 'rgba(120,76,8,.6)'][i % 3], x, y, 0.0028)
    }
    suit(g, '#15130f', '#f7f5ee', '#15130f')
  },
  shorts(g) {
    rect(g, 'rgba(150,60,44,.85)', 0.1, 0.13, 0.05, 0.05)
    g.setLineDash([0.006, 0.005]); g.strokeStyle = 'rgba(240,226,190,.8)'; g.lineWidth = 0.0022; g.strokeRect(0.104, 0.134, 0.042, 0.042); g.setLineDash([])
    for (const x0 of [0, 0.73]) for (let i = 0; i < 27; i++) rect(g, 'rgb(98,90,72)', x0 + i * 0.0102, 0.222, 0.0034, 0.005 + ((i * 7) % 5) * 0.0022)
  },
  jean(g) { for (const x of [0.02, 0.98]) rect(g, 'rgba(205,150,70,.65)', x, 0.05, 0.002, 0.37); for (const x of [0.13, 0.87]) dot(g, 'rgba(170,196,226,.22)', x, 0.2, 0.06, 0.1) },
  pantalon(g) { for (const x of [0.135, 0.865]) rect(g, 'rgba(150,156,176,.4)', x, 0.07, 0.0022, 0.35) },
}

function suit(g: Pen, lapel: string, shirt: string, tie: string) {
  poly(g, shirt, 0.45, 0.41, 0.575, 0.41, 0.513, 0.63)
  poly(g, tie, 0.503, 0.47, 0.523, 0.47, 0.527, 0.59, 0.513, 0.62, 0.499, 0.59)
  poly(g, lapel, 0.425, 0.4, 0.455, 0.41, 0.513, 0.63, 0.5, 0.64, 0.405, 0.5, 0.425, 0.485, 0.405, 0.465)
  poly(g, lapel, 0.6, 0.4, 0.57, 0.41, 0.513, 0.63, 0.526, 0.64, 0.62, 0.5, 0.6, 0.485, 0.62, 0.465)
  rect(g, 'rgba(0,0,0,.45)', 0.512, 0.63, 0.002, 0.1)
  for (const y of [0.655, 0.685]) dot(g, 'rgba(235,225,200,.9)', 0.522, y, 0.004)
  poly(g, shirt, 0.615, 0.515, 0.645, 0.515, 0.641, 0.5, 0.63, 0.51, 0.62, 0.498)
  for (const x of [0, 0.7]) rect(g, shirt, x, 0.79, 0.3, 0.012)
}

const paint = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o }
const shell = (w: number, h: number, d: number, down = Math.PI / 2) => new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, down).scale(w, h, d)

export function makeHats() {
  const group = (...kids: THREE.Object3D[]) => { const g = new THREE.Group().add(...kids); g.visible = false; return g }
  const wool = paint('#0c0b0b', 1)
  const tilted = new THREE.Group().add(part(shell(0.121, 0.052, 0.137, 2.1), wool, 0.012, 0.16, 0.034), part(new THREE.CylinderGeometry(0.004, 0.004, 0.02, 6), wool, 0.012, 0.216, 0.034))
  tilted.rotation.z = -0.1
  const boina = group(tilted)
  const black = paint('#0c0c0f', 0.12, 0.2)
  const lens = new THREE.SphereGeometry(1, 16, 10).scale(0.027, 0.021, 0.007)
  const anteojos = group(
    part(lens, black, 0.033, 0.079, 0.118), part(lens, black, -0.033, 0.079, 0.118), part(new THREE.BoxGeometry(0.03, 0.005, 0.005), black, 0, 0.087, 0.124),
    ...[1, -1].map((s) => part(new THREE.BoxGeometry(0.004, 0.006, 0.12).rotateY(s * 0.16), black, s * 0.071, 0.086, 0.062)))
  const hair = shell(0.096, 0.069, 0.103, 1.98)
  const p = hair.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i)
    const wave = 0.003 * Math.sin(131 * x + 48 * z) + 0.002 * Math.cos(143 * z)
    p.setY(i, p.getY(i) + wave + 0.07 * x + 0.16 * z)
  }
  hair.computeVertexNormals()
  const strands = document.createElement('canvas')
  strands.width = 512
  strands.height = 128
  const g = strands.getContext('2d')!
  rect(g, '#100f13', 0, 0, 512, 128)
  for (let i = -64; i < 576; i++) {
    g.strokeStyle = i % 3 ? '#241d1c' : '#09090e'
    g.beginPath()
    g.moveTo(i, 128)
    g.quadraticCurveTo(i - 25 + Math.cos(i * 13) * 6, 72, i - 30, 0)
    g.stroke()
  }
  const texture = new THREE.CanvasTexture(strands)
  texture.colorSpace = THREE.SRGBColorSpace
  const pelo = group(part(hair, new THREE.MeshPhysicalMaterial({ specularIntensity: 0.08, roughness: 0.95, map: texture }), 0, 0.152, 0.024))
  const crest = group(part(shell(0.041, 0.039, 0.086, 2.2).rotateZ(-0.27), paint('#251c18', 0.91), 0.012, 0.213, 0.04))
  const gold = paint('#deac4e', 0.27, 0.65)
  const rim = new THREE.TorusGeometry(0.027, 0.0025, 6, 20).scale(1, 0.8, 1)
  const frames = group(part(rim, gold, 0.033, 0.079, 0.121), part(rim, gold, -0.033, 0.079, 0.121),
    part(new THREE.BoxGeometry(0.064, 0.003, 0.004), gold, 0, 0.1, 0.121))
  return { boina, anteojos, pelo, crest, frames }
}
