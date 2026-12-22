import * as THREE from 'three'
import type { Puesta } from '../ropa'

// La ropa se pinta sobre la textura del cuerpo. Medido en el modelo, con v hacia abajo:
// piernas a los costados arriba (cintura 0.06, rodilla 0.25, tobillo 0.40), mangas abajo (hombro 0.45, codo 0.62, muñeca 0.79),
// espalda en el centro arriba y cabeza abajo, pecho en el centro abajo.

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

/** Dueño de la textura, el relieve y el grosor de brazos y piernas del jugador. */
export class Outfit {
  private base: ImageData
  private bump: ImageData
  private g: CanvasRenderingContext2D
  private bumpG: CanvasRenderingContext2D
  private map: THREE.CanvasTexture
  private normal: THREE.CanvasTexture
  private rest: Float32Array
  private shape: THREE.BufferAttribute
  private last = ''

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
    mesh.geometry = mesh.geometry.clone()
    const p = mesh.geometry.attributes.position
    this.rest = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) this.rest.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
    this.shape = new THREE.BufferAttribute(this.rest.slice(), 3)
    this.hideTag()
    mesh.geometry.setAttribute('position', this.shape)
  }

  /** El tirador del cierre usa el mismo dibujo que el cuello y quedaba color piel: pasa a usar el de la panza. */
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
    DETAIL[p.torso ?? 'rota']?.(g)
    DETAIL[p.piernas ?? 'shorts']?.(g)
    g.restore()
    this.map.needsUpdate = true
    this.flatten(k)
    this.slim(k)
  }

  /** Tiñe cada zona y conserva las arrugas de la tela original. */
  private paint(k: Look) {
    const { width: W, height: H, data: src } = this.base
    const out = this.g.createImageData(W, H)
    const d = out.data
    const lum = (x: number, y: number) => { const i = (y * W + x) * 4; return (src[i] + src[i + 1] * 2 + src[i + 2]) / 4 }
    /** Arrugas de una pierna, espejadas, para el pecho: ahí el original trae el chaleco. */
    const fold = (u: number, v: number) => lum(Math.floor((0.04 + 0.2 * mirror(u / 0.2)) * W), Math.floor((0.13 + 0.25 * mirror(v / 0.25)) * H)) / 74
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4
      const [u, v] = [(x + 0.5) / W, (y + 0.5) / H]
      const z = zoneOf(u, v)
      d[i + 3] = 255
      let c: RGB
      let s = 1
      if (z === 'mano') { d[i] = src[i] * 0.674; d[i + 1] = src[i + 1] * 0.604; d[i + 2] = src[i + 2] * 0.542; continue }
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

  /** La piel y las prendas lisas no llevan el relieve de la campera. */
  private flatten(k: Look) {
    const { width: W, height: H, data: src } = this.bump
    const out = this.bumpG.createImageData(W, H)
    const d = out.data
    d.set(src)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [u, v] = [(x + 0.5) / W, (y + 0.5) / H]
      const z = zoneOf(u, v)
      const flat = z === 'pierna' ? v > k.hem : z === 'manga' ? v > k.sleeve : z === 'torso' && !!k.torso
      if (flat) d.set(z === 'torso' ? src.subarray((Math.floor((0.13 + 0.25 * mirror(v / 0.25)) * H) * W + Math.floor((0.04 + 0.2 * mirror(u / 0.2)) * W)) * 4).slice(0, 3) : [128, 128, 255], (y * W + x) * 4)
    }
    this.bumpG.putImageData(out, 0, 0)
    this.normal.needsUpdate = true
  }

  /** Sin tela encima, brazos y pantorrillas son más finos que la ropa del modelo. */
  private slim(k: Look) {
    const { uv, normal } = this.mesh.geometry.attributes
    const a = this.shape.array as Float32Array
    const ease = THREE.MathUtils.smoothstep
    for (let i = 0; i < uv.count; i++) {
      const [u, v] = [uv.getX(i), uv.getY(i)]
      const z = zoneOf(u, v)
      const by = z === 'pierna' ? 0.03 * ease(v, k.hem - 0.005, k.hem + 0.03) : z === 'manga' ? 0.021 * ease(v, k.sleeve - 0.005, k.sleeve + 0.03) : 0
      a[i * 3] = this.rest[i * 3] - normal.getX(i) * by
      a[i * 3 + 1] = this.rest[i * 3 + 1] - normal.getY(i) * by
      a[i * 3 + 2] = this.rest[i * 3 + 2] - normal.getZ(i) * by
    }
    this.shape.needsUpdate = true
  }
}

/** La cabeza del modelo trae gorra. Sin comprarla, la visera se esconde y la copa pasa a ser pelo corto. */
export class Head {
  private g: CanvasRenderingContext2D
  private map: THREE.CanvasTexture
  private rest: Float32Array
  private shape: THREE.BufferAttribute
  private hair: HTMLCanvasElement
  private last: boolean | null = null
  private rough: number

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
    m.map = this.map
    mesh.geometry = mesh.geometry.clone()
    const p = mesh.geometry.attributes.position
    this.rest = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) this.rest.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3)
    this.shape = new THREE.BufferAttribute(this.rest.slice(), 3)
    mesh.geometry.setAttribute('position', this.shape)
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

// ---------- Detalles, en coordenadas 0 a 1 de la textura ----------

type Pen = CanvasRenderingContext2D
const rect = (g: Pen, color: string, x: number, y: number, w: number, h: number) => { g.fillStyle = color; g.fillRect(x, y, w, h) }
const poly = (g: Pen, color: string, ...p: number[]) => { g.fillStyle = color; g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.fill() }
const dot = (g: Pen, color: string, x: number, y: number, r: number, ry = r) => { g.fillStyle = color; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); g.fill() }
/** La espalda está cabeza abajo en la textura. */
const back = (g: Pen, draw: () => void) => { g.save(); g.translate(0.512, 0.23); g.rotate(Math.PI); draw(); g.restore() }
/** La tipografía no admite cuerpos menores a un píxel: se escribe en una escala mil veces mayor. */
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
    // Rota pero limpia de tanto lavarla: manchas suaves y agujeros con borde deshilachado.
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
    // Lentejuelas: cada una brilla distinto.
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

// ---------- Cabeza ----------

const paint = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const part = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o }
/** Casquete elipsoidal: ancho, alto y fondo. */
const shell = (w: number, h: number, d: number, down = Math.PI / 2) => new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, down).scale(w, h, d)

/** Origen en el hueso de la cabeza, frente +z, medidas en metros. */
export function makeHats(): Record<'boina' | 'anteojos' | 'pelo', THREE.Group> {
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
  // Debajo de la gorra el modelo está hueco: esto es el nacimiento del pelo.
  const pelo = group(part(shell(0.078, 0.07, 0.081), paint('#120e0c', 1), 0.004, 0.13, 0.028))
  return { boina, anteojos, pelo }
}
