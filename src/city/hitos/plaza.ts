import * as THREE from 'three'
import type { Rng } from '../../rules'
import { Kit, type P2, type P3, type Pintura, V, pintura } from './kit'
import { material } from './materiales'

/** Strokes on a 4 x 6 grid, two digits per point; `|` lifts the pen. */
const TRAZOS: Record<string, string> = {
  A: '002640|1333', B: '00063645443303|3342413000', C: '4536160501103041', D: '00062644422000', E: '46060040|0333', F: '460600|0333', G: '45361605011030414323', H: '0006|4046|0343',
  I: '2026', J: '3631201001', L: '060040', M: '0006234640', N: '00064046', O: '103041453616050110', P: '00063645443303', Q: '103041453616050110|2240', R: '00063645443303|2340',
  S: '453616050413334241301001', T: '0646|2620', U: '060110304146', V: '062046', X: '0046|0640', Y: '062346|2320', Z: '06460040', '.': '2021',
}
const PASO_LETRA = 5.5

/** Engraved capitals on a plane given by `en(x, y)`, centered on x = 0 with the baseline at `y`. */
export function inscripcion(k: Kit, texto: string, y: number, alto: number, max: number, p: Pintura, en: (x: number, y: number) => P3, grueso = 0.62): void {
  const u = alto / 6
  const ancho = Math.min(u, max / (texto.length * PASO_LETRA))
  const x0 = (-(texto.length * PASO_LETRA - 1.5) * ancho) / 2
  const r = (grueso * u) / 2
  for (const [n, l] of [...texto].entries()) for (const t of (TRAZOS[l] ?? '').split('|')) {
    const pts = (t.match(/\d\d/g) ?? []).map((q): P2 => [x0 + (n * PASO_LETRA + Number(q[0])) * ancho, y + Number(q[1]) * u])
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]]
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [dx, dy] = [((b[0] - a[0]) / d) * r, ((b[1] - a[1]) / d) * r]
      const q = (c: P2, s: number, e: number) => en(c[0] + dx * e - dy * s, c[1] + dy * e + dx * s)
      k.quad('liso', q(a, -1, -0.6), q(b, -1, 0.6), q(b, 1, 0.6), q(a, 1, -0.6), p)
    }
  }
}

const [a, b, c, na, nb, nc, q, n, t, e, w] = Array.from({ length: 11 }, () => new THREE.Vector3())
const HOJAS_POR_M2 = 80
/** Clipped hedge over a solid body: leaves lie on the surface and take its light. */
export function* cerco(k: Kit, formas: THREE.Shape[], fondo: number, y: number, verdes: readonly Pintura[], rng: Rng): Generator<void> {
  const g = new THREE.ExtrudeGeometry(formas, { depth: fondo - 0.6, bevelEnabled: true, bevelSize: 0.3, bevelOffset: -0.3, bevelThickness: 0.3, bevelSegments: 3, curveSegments: 9 }).translate(0, y, 0.3 - fondo / 2)
  k.geo('liso', g, verdes[0])
  yield
  const p = g.getAttribute('position')
  const nn = g.getAttribute('normal')
  const o = k.malla('liso')
  let hojas = 0
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2)
    na.fromBufferAttribute(nn, i); nb.fromBufferAttribute(nn, i + 1); nc.fromBufferAttribute(nn, i + 2)
    const area = t.copy(b).sub(a).cross(e.copy(c).sub(a)).length() / 2
    for (let h = area * HOJAS_POR_M2 + rng(); h > 1; h--) {
      let [u, v] = [rng(), rng()]
      if (u + v > 1) { u = 1 - u; v = 1 - v }
      q.copy(a).multiplyScalar(1 - u - v).addScaledVector(b, u).addScaledVector(c, v)
      n.copy(na).multiplyScalar(1 - u - v).addScaledVector(nb, u).addScaledVector(nc, v)
      n.x += (rng() - 0.5) * 0.9; n.y += (rng() - 0.3) * 0.9; n.z += (rng() - 0.5) * 0.9
      n.normalize()
      t.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).cross(n).normalize()
      e.crossVectors(n, t)
      const mata = Math.sin(q.x * 2.1 + q.y * 1.3) * Math.sin(q.y * 2.7 - q.z * 1.9 + q.x)
      const s = 0.055 + rng() * 0.058
      w.copy(n).multiplyScalar(0.02 + 0.06 * mata + rng() * 0.09).add(q)
      const tono = verdes[1 + Math.min(verdes.length - 2, Math.max(0, Math.floor((mata * 0.28 + 0.36 + rng() * 0.4) * (verdes.length - 1))))]
      const base = o.nv
      for (const [m, l] of [[-1, 0], [0, -0.62], [1, 0], [0, 0.62]]) k.vert(o, w.x + (t.x * m + e.x * l) * s, w.y + (t.y * m + e.y * l) * s, w.z + (t.z * m + e.z * l) * s, n.x, n.y + 0.25, n.z, 0, 0, tono)
      o.tri(base, base + 1, base + 2)
      o.tri(base, base + 2, base + 3)
      if (++hojas % 350 === 0) yield
    }
  }
  g.dispose()
}

/** Clump of ornamental grass: arched blades and feathery tips. */
export function mata(k: Kit, x: number, z: number, alto: number, hoja: Pintura, espiga: Pintura | null, rng: Rng, hojas = 15, y = 0.2): void {
  const o = k.malla('liso')
  for (let i = 0; i < hojas; i++) {
    const g = rng() * Math.PI * 2
    const [s, co] = [Math.sin(g), Math.cos(g)]
    const h = alto * (0.65 + rng() * 0.45)
    const abre = h * (0.25 + rng() * 0.75)
    const an = 0.01 + rng() * 0.012
    const r0 = rng() * 0.2
    const base = o.nv
    for (const [f, l, m] of [[0, 0, 1], [0.75, 0.4, 1], [0.98 - 0.3 * (abre / h), 1, 0.1]]) for (const d of [-1, 1])
      k.vert(o, x + s * (r0 + abre * l) + co * an * m * d, y + h * f, z + co * (r0 + abre * l) - s * an * m * d, s * 0.45, 0.85, co * 0.45, 0, 0, hoja)
    for (const j of [0, 2]) { o.tri(base + j, base + j + 1, base + j + 3); o.tri(base + j, base + j + 3, base + j + 2); o.tri(base + j, base + j + 3, base + j + 1); o.tri(base + j, base + j + 2, base + j + 3) }
    if (espiga && i % 2) {
      const [p, t] = [[x + s * abre * 0.5, y + h * 0.95, z + co * abre * 0.5], [x + s * (0.06 + abre * 0.8), y + h * 1.16, z + co * (0.06 + abre * 0.8)]]
      k.quad('liso', [p[0] - co * 0.014, p[1], p[2] + s * 0.014], [p[0] + co * 0.014, p[1], p[2] - s * 0.014], [t[0] + co * 0.014, t[1], t[2] - s * 0.014], [t[0] - co * 0.014, t[1], t[2] + s * 0.014], espiga)
    }
  }
}

export interface Bandera { x: number; y: number; z: number; giro: number; ancho: number; alto: number; tipo: 'argentina' | 'ciudad' }
const CELESTE = pintura('#74acdf', 0.9, 0, '#74acdf', 0.14)
const PANO = pintura('#f6f5f0', 0.9, 0, '#f6f0e0', 0.14)
const SOL = pintura('#e0a526', 0.8)
const ESCUDO = pintura('#6f8fb0', 0.8)
const [NS, NT] = [14, 6]
const [e1, e2] = [new THREE.Vector3(), new THREE.Vector3()]

/** Cloth point: `s` along the fly, `v` from bottom to top. */
function tela(b: Bandera, s: number, v: number, tt: number, lado: number): P3 {
  const onda = Math.sin(s * 7.5 - tt * 4.2 + v * 1.1) * 0.13 * Math.min(1, s * 2.2) + Math.sin(s * 3.1 - tt * 2.3 - v) * 0.09 * s
  const cae = s * s * 0.24 + Math.sin(tt * 1.3 + s * 2) * 0.025 * s
  return [(s * 0.94 + 0.02) * b.ancho, (v - cae * (1.25 - v * 0.4)) * b.alto, onda * b.ancho * 0.7 + lado * 0.012]
}
export function banderaQuieta(k: Kit, f: Bandera, tt = 1.1, ns = 6, nt = 3): void {
  k.en(f.x, f.y, f.z, f.giro, () => {
    for (const lado of [1, -1]) {
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const at = (di: number, dj: number) => tela(f, (i + di) / ns, (j + dj) / nt, tt, lado)
        const franja = Math.floor(((j + 0.5) / nt) * 3)
        const p = f.tipo === 'argentina' && franja !== 1 ? CELESTE : PANO
        const o = k.malla('liso')
        const base = o.nv
        for (const [di, dj] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const [m, d, u] = [at(di, dj), at(di + 0.1, dj), at(di, dj + 0.1)]
          const nor = e1.set(d[0] - m[0], d[1] - m[1], d[2] - m[2]).cross(e2.set(u[0] - m[0], u[1] - m[1], u[2] - m[2])).multiplyScalar(lado)
          k.vert(o, m[0], m[1], m[2], nor.x, nor.y, nor.z, 0, 0, p)
        }
        if (lado > 0) { o.tri(base, base + 1, base + 2); o.tri(base, base + 2, base + 3) } else { o.tri(base, base + 2, base + 1); o.tri(base, base + 3, base + 2) }
      }
      const [r, puntas] = f.tipo === 'argentina' ? [0.105, 32] : [0.17, 10]
      const o = k.malla('liso')
      const p = f.tipo === 'argentina' ? SOL : ESCUDO
      const base = o.nv
      const punto = (rr: number, g: number) => { const m = tela(f, 0.5 + (Math.sin(g) * rr * f.alto) / f.ancho, 0.5 + Math.cos(g) * rr, tt, lado * 5); k.vert(o, m[0], m[1], m[2], 0, 0, lado, 0, 0, p) }
      punto(0, 0)
      for (let i = 0; i <= puntas; i++) punto(f.tipo === 'argentina' && i % 2 ? r * 0.6 : r, (i / puntas) * Math.PI * 2)
      for (let i = 1; i <= puntas; i++) if (lado > 0) o.tri(base, base + i + 1, base + i); else o.tri(base, base + i, base + i + 1)
    }
  })
}
/** The same flags, moved by the wind. */
export function banderasVivas(grupo: THREE.Group, banderas: readonly Bandera[]): (tt: number) => void {
  const k = new Kit()
  const m = k.malla('liso')
  const armar = (tt: number) => { m.nv = m.ni = 0; for (const f of banderas) banderaQuieta(k, f, tt + f.x, NS, NT) }
  armar(0)
  const g = m.geometria()
  g.computeBoundingSphere()
  g.boundingSphere!.radius += 1
  const o = new THREE.Mesh(g, material('liso'))
  o.castShadow = true
  grupo.add(o)
  let antes = -1
  return (tt) => {
    if (tt - antes < 1 / 40 && tt >= antes) return
    antes = tt
    armar(tt)
    for (const q of ['position', 'normal']) (g.getAttribute(q) as THREE.BufferAttribute).needsUpdate = true
  }
}

const MASTIL = pintura('#d5d8d8', 0.4, 0.5)
export function mastil(k: Kit, x: number, z: number, alto: number, blanco: Pintura, seg = 10): void {
  for (let q = 0; q < 4; q++) k.en(x, 0.2, z, (q * Math.PI) / 2, () => k.quad('liso', [-0.95, 0, 0.95], [0.95, 0, 0.95], [0.42, 1.15, 0.42], [-0.42, 1.15, 0.42], blanco))
  k.caja('liso', x, 1.35, z, 0.84, 0.02, 0.84, blanco, 'Y')
  k.tubo('liso', V(x, 1.2, z), V(x, alto * 0.45, z), 0.13, MASTIL, seg, 0.12).tubo('liso', V(x, alto * 0.45, z), V(x, alto, z), 0.095, MASTIL, seg, 0.06)
  k.torno('liso', [[0.001, 0], [0.13, 0.08], [0.13, 0.17], [0.001, 0.25]], x, alto, z, SOL, Math.max(5, seg - 2), true)
}

/** Part of a polygon with z on one side of a line. */
export function mitad(pts: readonly P2[], z0: number, signo: number): P2[] {
  return pts.flatMap((p, i): P2[] => {
    const s = pts[(i + 1) % pts.length]
    const [da, db] = [(p[1] - z0) * signo, (s[1] - z0) * signo]
    const corte: P2 = [p[0] + ((s[0] - p[0]) * da) / (da - db || 1), z0]
    return [...(da >= 0 ? [p] : []), ...(da * db < 0 ? [corte] : [])]
  })
}
