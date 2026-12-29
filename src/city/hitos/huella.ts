import type { Box } from '../../cars/types'
import type { Vec2 } from '../../core/types'
import type { Wall } from '../city'
import type { Kit, P2 } from './kit'
import { alMundo } from './sitios'

const CELDA = 0.35
/** Only what a walker touches: a step or a kerb is under it, an awning is over it. */
const [BAJO, ALTO] = [0.45, 1.7]
const TANDA = 400
/** `Solids` finds a box by its center, so the pieces stay short. */
const PIEZA = 14
const ERROR = 0.3

interface Celda { i: number; j: number; x0: number; x1: number; z0: number; z1: number; y: number }
type Celdas = Map<number, Celda>
const clave = (i: number, j: number) => i * 65536 + j
const LADOS: readonly P2[] = [[1, 0], [0, 1], [-1, 0], [0, -1]]
/** From a corner, the two cells ahead for each side: first the one inside the line, then the one outside. */
const DELANTE: readonly [P2, P2][] = [[[0, 0], [0, -1]], [[-1, 0], [0, 0]], [[-1, -1], [-1, 0]], [[0, -1], [-1, -1]]]

/** What is left of a triangle between BAJO and ALTO. */
function recorte(t: number[][]): number[][] {
  let l = t
  for (const [y, s] of [[BAJO, 1], [ALTO, -1]]) {
    const out: number[][] = []
    l.forEach((a, n) => {
      const b = l[(n + 1) % l.length]
      const [da, db] = [(a[1] - y) * s, (b[1] - y) * s]
      if (da >= 0) out.push(a)
      if (da * db < 0) out.push(a.map((v, e) => v + ((b[e] - v) * da) / (da - db)))
    })
    l = out
  }
  return l
}
function marcar(m: Celdas, x: number, y: number, z: number) {
  const [i, j] = [Math.floor(x / CELDA), Math.floor(z / CELDA)]
  const c = m.get(clave(i, j))
  if (!c) { m.set(clave(i, j), { i, j, x0: x, x1: x, z0: z, z1: z, y }); return }
  c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z); c.y = Math.max(c.y, y)
}
function pintar(m: Celdas, t: number[][]) {
  const largo = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[2] - a[2])
  const lados = t.map((_, n) => largo(t[(n + 1) % 3], t[(n + 2) % 3]))
  const n = lados.indexOf(Math.min(...lados))
  const [a, b, c] = [t[n], t[(n + 1) % 3], t[(n + 2) % 3]]
  const y = Math.max(a[1], b[1], c[1])
  const paso = CELDA / 2
  const pasos = Math.ceil(Math.max(largo(a, b), largo(a, c)) / paso) || 1
  for (let k = 0; k <= pasos; k++) {
    const u = k / pasos
    const [px, pz, qx, qz] = [a[0] + (b[0] - a[0]) * u, a[2] + (b[2] - a[2]) * u, a[0] + (c[0] - a[0]) * u, a[2] + (c[2] - a[2]) * u]
    const cruce = Math.ceil(Math.hypot(qx - px, qz - pz) / paso) || 1
    for (let h = 0; h <= cruce; h++) marcar(m, px + ((qx - px) * h) / cruce, y, pz + ((qz - pz) * h) / cruce)
  }
}

function* islas(m: Celdas): Generator<void, Celda[][]> {
  const vistas = new Set<Celda>()
  const out: Celda[][] = []
  let n = 0
  for (const c of m.values()) {
    if (vistas.has(c)) continue
    vistas.add(c)
    const isla = [c]
    for (const { i, j } of isla) {
      if (++n % TANDA === 0) yield
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
        const o = m.get(clave(i + di, j + dj))
        if (o && !vistas.has(o)) { vistas.add(o); isla.push(o) }
      }
    }
    out.push(isla)
  }
  return out
}

/** The outer line of an island, with the outside at (dz, -dx) like a block. Closed holes are filled. */
function contornoDe(isla: Celda[]): P2[] {
  const llenas = new Set(isla.map((c) => clave(c.i, c.j)))
  const primera = isla.reduce((a, b) => (b.j < a.j || (b.j === a.j && b.i < a.i) ? b : a))
  const llena = (i: number, j: number) => llenas.has(clave(i, j))
  const out: P2[] = []
  let [i, j, d] = [primera.i, primera.j, 0]
  do {
    out.push([i, j])
    const [dx, dz] = LADOS[d]
    ;[i, j] = [i + dx, j + dz]
    const [dentro, fuera] = DELANTE[d]
    if (llena(i + fuera[0], j + fuera[1])) d = (d + 3) % 4
    else if (!llena(i + dentro[0], j + dentro[1])) d = (d + 1) % 4
  } while (i !== primera.i || j !== primera.j || d !== 0)
  return out.map(([a, b]) => [a * CELDA, b * CELDA])
}
function simple(l: P2[]): P2[] {
  const corte = (a: number, b: number): P2[] => {
    const [p, q] = [l[a], l[b % l.length]]
    const largo = Math.hypot(q[0] - p[0], q[1] - p[1])
    let [lejos, en] = [ERROR, -1]
    for (let n = a + 1; n < b; n++) {
      const [x, z] = [l[n][0] - p[0], l[n][1] - p[1]]
      const d = largo ? Math.abs(x * (q[1] - p[1]) - z * (q[0] - p[0])) / largo : Math.hypot(x, z)
      if (d > lejos) { lejos = d; en = n }
    }
    return en < 0 ? [p] : [...corte(a, en), ...corte(en, b)]
  }
  return corte(0, l.length)
}

function* cajas(m: Celdas, s: Vec2 & { giro: number }): Generator<void, Box[]> {
  const libres = new Set([...m.values()].sort((a, b) => a.i - b.i || a.j - b.j))
  const out: Box[] = []
  for (const c of libres) {
    if (out.length % 50 === 0) yield
    const libre = (i: number, j: number) => { const o = m.get(clave(i, j)); return o && libres.has(o) ? o : null }
    let [w, h] = [1, 1]
    while (h < PIEZA && libre(c.i, c.j + h)) h++
    const fila = (i: number) => Array.from({ length: h }, (_, n) => libre(i, c.j + n))
    while (w < PIEZA && fila(c.i + w).every(Boolean)) w++
    const suyas = Array.from({ length: w }, (_, n) => fila(c.i + n)).flat() as Celda[]
    for (const o of suyas) libres.delete(o)
    const [x0, x1] = [Math.min(...suyas.map((o) => o.x0)), Math.max(...suyas.map((o) => o.x1))]
    const [z0, z1] = [Math.min(...suyas.map((o) => o.z0)), Math.max(...suyas.map((o) => o.z1))]
    const top = Math.max(...suyas.map((o) => o.y))
    out.push({ ...alMundo(s, (x0 + x1) / 2, (z0 + z1) / 2), heading: s.giro, halfWidth: Math.max(0.05, (x1 - x0) / 2), halfLen: Math.max(0.05, (z1 - z0) / 2), ...(top < ALTO - 0.01 && { top, low: top < 1.3 }) })
  }
  return out
}

/** Where the model stops a walker: long walls as polygons, and the small and the low things as boxes. */
export function* huella(k: Kit, s: Vec2 & { giro: number }): Generator<void, { muros: Wall[]; cajas: Box[] }> {
  const m: Celdas = new Map()
  for (const { p, i, ni } of k.claves.map((c) => k.malla(c))) for (let n = 0; n < ni; n += 3) {
    if (n % TANDA === 0) yield
    const [a, b, c] = [i[n] * 3, i[n + 1] * 3, i[n + 2] * 3]
    const [ya, yb, yc] = [p[a + 1], p[b + 1], p[c + 1]]
    if ((ya < BAJO && yb < BAJO && yc < BAJO) || (ya > ALTO && yb > ALTO && yc > ALTO)) continue
    const l = recorte([a, b, c].map((v) => [p[v], p[v + 1], p[v + 2]]))
    for (let v = 2; v < l.length; v++) pintar(m, [l[0], l[v - 1], l[v]])
  }
  yield
  const altas: Celdas = new Map([...m].filter(([, c]) => c.y > ALTO - 0.01))
  const muros: Wall[] = []
  for (const isla of yield* islas(altas)) {
    const ancho = (e: 'i' | 'j') => isla.reduce((n, c) => Math.max(n, c[e]), -Infinity) - isla.reduce((n, c) => Math.min(n, c[e]), Infinity)
    if (Math.max(ancho('i'), ancho('j')) < PIEZA) continue
    for (const c of isla) m.delete(clave(c.i, c.j))
    const pts = simple(contornoDe(isla)).map(([x, z]) => alMundo(s, x, z))
    const [cx, cz] = [pts.reduce((n, q) => n + q.x, 0) / pts.length, pts.reduce((n, q) => n + q.z, 0) / pts.length]
    muros.push({ cx, cz, radius: Math.max(...pts.map((q) => Math.hypot(q.x - cx, q.z - cz))), pts: Float32Array.from(pts.flatMap((q) => [q.x - cx, q.z - cz])) })
    yield
  }
  return { muros, cajas: yield* cajas(m, s) }
}
