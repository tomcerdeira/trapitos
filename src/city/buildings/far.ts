import { seeded } from '../../rules'
import { type Poly, at, triangulate } from './geom'
import type { BlockPlan, Mass } from './plan'
import { ROOF, STYLE } from './styles'

/** Cajas de 8 vértices para la ciudad lejana. Posiciones en decímetros. `wall.w` = tipo de techo * 16 + azar, `roof.w` = rumbo. */
export interface FarData { pos: Int16Array; wall: Uint8Array; roof: Uint8Array; boxes: number; /** Cajas de la versión simple, a continuación de las otras. */ coarse: number; /** Cajas para más de 5 km. */ ultra: number; radius: number; y: number }
export const FAR_YARD = 8
export const FAR_LEAF = 9
/** Tope de cajas por celda, sumadas las tres versiones. */
const FAR_MAX = 16000

const quadOf = (p: Poly): Poly => {
  const n = p.length / 2
  if (n === 4) return p
  if (n === 3) return [...p, p[4], p[5]]
  const mid = Math.floor((n - 1) / 2)
  const [tip, tip2] = [at(p, mid), at(p, n % 2 ? mid + 1 : mid)]
  const [a, c, d] = [at(p, 0), at(p, n - 2), at(p, n - 1)]
  return [...a, (tip[0] + tip2[0]) / 2, (tip[1] + tip2[1]) / 2, ...c, ...d]
}

/** Une lotes vecinos de altura parecida: de lejos se dibujan como uno. */
function merge(masses: Mass[], span: number, step: number): Mass[] {
  const out: Mass[] = []
  for (const m of masses) {
    const last = out[out.length - 1]
    const joined = last?.row && m.row && last.style !== STYLE.vidrio && Math.abs(last.top - m.top) < step && Math.hypot(last.poly[2] - m.poly[0], last.poly[3] - m.poly[1]) < 0.1 && Math.hypot(m.poly[2] - last.poly[0], m.poly[3] - last.poly[1]) < span
    if (joined) out[out.length - 1] = { ...last, top: (last.top + m.top) / 2, poly: [last.poly[0], last.poly[1], m.poly[2], m.poly[3], m.poly[4], m.poly[5], last.poly[6], last.poly[7]], ...(m.seed % 2 ? { roof: m.roof, roofKind: m.roofKind, wall: m.wall } : {}) }
    else out.push(m)
  }
  return out
}

export class FarBuilder {
  private pos: number[] = []
  private wall: number[] = []
  private roof: number[] = []
  boxes = 0
  private coarse = 0
  private ultra = 0
  constructor(private readonly cx: number, private readonly cz: number) {}

  private box(p: Poly, y0: number, y1: number, taper: number, wall: number, roof: number, kind: number, seed: number, angle: number) {
    if (this.boxes >= FAR_MAX) return // de lejos, mejor que falten unos volúmenes que toda la celda
    this.boxes++
    const [mx, mz] = [(p[0] + p[2] + p[4] + p[6]) / 4, (p[1] + p[3] + p[5] + p[7]) / 4]
    for (const [y, k] of [[y0, 1], [y1, taper]]) for (let i = 0; i < 4; i++) {
      this.pos.push((mx + (p[i * 2] - mx) * k) * 10, y * 10, (mz + (p[i * 2 + 1] - mz) * k) * 10, 1)
      this.wall.push(wall >> 16, (wall >> 8) & 255, wall & 255, kind * 16 + (seed & 15))
      this.roof.push(roof >> 16, (roof >> 8) & 255, roof & 255, Math.round((angle / Math.PI + 2) * 256) & 255)
    }
  }
  add(b: BlockPlan) {
    this.masses(b, merge(b.masses, 36, 4.5))
    const [ox, oz] = [b.cx - this.cx, b.cz - this.cz]
    const rng = seeded(b.id + 5)
    for (const [x, z, r] of b.trees.slice(0, Math.ceil(b.trees.length * 0.35))) {
      const s = r * 1.15
      this.box([x - s + ox, z - s + oz, x + s + ox, z - s + oz, x + s + ox, z + s + oz, x - s + ox, z + s + oz], 0.5, r * 2.3 + 1, 0.55, 0x52663a, 0x5a6d3c, FAR_LEAF, Math.floor(rng() * 255), rng() * 1.5)
    }
  }
  /** Versión para el horizonte: un volumen por cuadra, sin árboles. Va después de todas las `add`. */
  addCoarse(b: BlockPlan) {
    const before = this.boxes
    this.masses(b, merge(b.masses, 110, 14))
    this.coarse += this.boxes - before
  }
  /** Un volumen por lado de manzana. */
  addUltra(b: BlockPlan) {
    const before = this.boxes
    this.masses(b, merge(b.masses, 400, 30))
    this.ultra += this.boxes - before
  }
  private masses(b: BlockPlan, list: Mass[]) {
    const [ox, oz] = [b.cx - this.cx, b.cz - this.cz]
    const move = (p: Poly): Poly => p.map((v, i) => v + (i % 2 ? oz : ox))
    const { outline, angle, green } = b.yard
    const yard = (p: Poly) => this.box(move(p), 0, 0.12, 1, 0x8d877c, Math.min(255, Math.round(green * 150)) << 16, FAR_YARD, b.id % 251, angle)
    if (outline.length === 8) yard(outline)
    else { const t = triangulate(outline); for (let i = 0; i < t.length; i += 3) yard(quadOf([...at(outline, t[i]), ...at(outline, t[i + 1]), ...at(outline, t[i + 2])])) }
    for (const m of list) {
      const [ax, az, bx, bz] = m.poly
      this.box(move(quadOf(m.poly)), m.base, m.top, 1, m.wall, m.roof, m.roofKind === ROOF.pizarra ? ROOF.membrana : m.roofKind, m.seed, Math.atan2(bz - az, bx - ax))
    }
  }
  finish(): FarData {
    const pos = Int16Array.from(this.pos)
    let [r, y] = [0, 0]
    for (let i = 0; i < pos.length; i += 4) { r = Math.max(r, Math.hypot(pos[i], pos[i + 2])); y = Math.max(y, pos[i + 1]) }
    return { pos, wall: Uint8Array.from(this.wall), roof: Uint8Array.from(this.roof), boxes: this.boxes - this.coarse - this.ultra, coarse: this.coarse, ultra: this.ultra, radius: r / 10, y: y / 10 }
  }
}
/** Índice común a todas las celdas lejanas. */
export function farIndex(): Uint32Array {
  const cube = [1, 0, 4, 1, 4, 5, 2, 1, 5, 2, 5, 6, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4, 4, 6, 5, 4, 7, 6]
  return Uint32Array.from({ length: FAR_MAX * 30 }, (_, i) => Math.floor(i / 30) * 8 + cube[i % 30])
}
