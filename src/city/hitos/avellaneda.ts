import type { Box } from '../../cars/types'
import { seeded } from '../../rules'
import type { Block, City } from '../city'
import { contorno } from '../terrain/lugares'
import { viguita } from './hierros'
import { type Kit, type P2, type P3, V, deUna, pintura } from './kit'
import { HORMIGON, PASTO } from './paleta'
import type { Hito } from './sitios'
import { ANCHO, MEDIO, NORTE, PUENTE, type Punto, RASANTE, SUR, bajoRampa } from './traza'

const ROJO = pintura('#a03222', 0.62, 0.1)
const ACERO = pintura('#59616a', 0.5, 0.4)
const CALZADA = pintura('#3d3e40', 0.95)
const ASFALTO = pintura('#b9b9b9', 1)
const RAYA = pintura('#d9d4c4', 0.9)
const CEMENTO = pintura('#aba699', 1)
const CESPED = pintura('#5f6b3a', 1)
const FAROL = pintura('#fff0d0', 0.4, 0, '#ffcf8a', 8)
const TORRE = 36.5
const PLANO = 8.4
const TOPE = 27
const CORDON = 43
const PANOS = 10
/** Half of the part that goes up to let ships through. */
const MOVIL = 30
const arriba = (x: number) => 48.2 + 6.8 * (1 - (x / MEDIO) ** 2)

function* torre(k: Kit, x: number, fino: boolean): Generator<void> {
  const piedra = fino ? 'concrete' : 'liso'
  k.caja(piedra, x, 6.8, 0, 11, 24.6, 14, CEMENTO).caja(piedra, x, -3, 0, 14, 6, 23, CEMENTO)
  for (const z of [-1, 1]) k.caja(piedra, x, 11, z * 8.6, 12, 32, 3.6, CEMENTO).caja(piedra, x, TOPE + 0.2, z * 8.6, 12.6, 0.5, 4.2, HORMIGON)
  yield
  const niveles = [TOPE, 32.4, 37.8, CORDON]
  const p = (y: number, i: number, z: number) => V(x + i * (4.6 - ((y - TOPE) / (CORDON - TOPE)) * 0.8), y, z * PLANO)
  for (const z of [-1, 1]) {
    for (const i of [-1, 1]) k.barra('liso', p(TOPE, i, z), p(CORDON, i, z), 0.8, ROJO)
    for (let q = 0; q < niveles.length - 1; q++) {
      const [y0, y1] = [niveles[q], niveles[q + 1]]
      k.barra('liso', p(y1, -1, z), p(y1, 1, z), 0.45, ROJO)
      for (const s of [-1, 1]) {
        if (fino) viguita(k, p(y0, -s, z), p(y1, s, z), 0.45, ROJO, 0.9)
        else k.barra('liso', p(y0, -s, z), p(y1, s, z), 0.28, ROJO)
      }
      yield
    }
  }
  for (const i of [-1, 1]) {
    k.barra('liso', p(CORDON, i, -1), p(CORDON, i, 1), 0.6, ROJO, 1.4).barra('liso', p(37.8, i, -1), p(37.8, i, 1), 0.4, ROJO, 0.7)
    for (const s of [-1, 1]) k.barra('liso', p(37.8, i, -s), V(p(CORDON, i, 0).x, CORDON, 0), 0.3, ROJO)
  }
  k.caja('liso', x, 40.6, 0, 3, 3.4, 12.6, CEMENTO)
  yield
}

function* reticulado(k: Kit, fino: boolean): Generator<void> {
  const xs = Array.from({ length: PANOS + 1 }, (_, i) => -MEDIO + (i * MEDIO * 2) / PANOS)
  for (const z of [-PLANO, PLANO]) {
    k.barra('liso', V(-MEDIO, CORDON + 0.5, z), V(MEDIO, CORDON + 0.5, z), 0.6, ROJO, 0.8)
    for (const [i, x] of xs.entries()) {
      k.barra('liso', V(x, CORDON + 0.5, z), V(x, arriba(x), z), 0.42, ROJO)
      if (i === PANOS) break
      const x1 = xs[i + 1]
      const [bajo, alto] = i % 2 ? [x1, x] : [x, x1]
      k.barra('liso', V(x, arriba(x), z), V(x1, arriba(x1), z), 0.6, ROJO, 0.7).barra('liso', V(bajo, CORDON + 0.5, z), V(alto, arriba(alto), z), 0.42, ROJO)
      if (fino) viguita(k, V(alto, CORDON + 0.5, z), V((bajo + alto) / 2, (CORDON + 0.5 + arriba((bajo + alto) / 2)) / 2, z), 0.35, ROJO)
      yield
    }
    if (!fino) continue
    for (let i = 0; i < 48; i++) {
      const [a, b] = [-MEDIO + (i * MEDIO) / 24, -MEDIO + ((i + 1) * MEDIO) / 24]
      k.barra('liso', V(a, arriba(a) + 0.3, z), V(a, arriba(a) + 1.4, z), 0.05, ROJO).barra('liso', V(a, arriba(a) + 1.4, z), V(b, arriba(b) + 1.4, z), 0.06, ROJO)
    }
    for (const x of [-38, -20, 20, 38]) k.tubo('liso', V(x, arriba(x) + 0.7, z - 0.25), V(x, arriba(x) + 0.7, z + 0.25), 1.1, ROJO, 16, 1.1, true)
    yield
  }
  for (const [i, x] of xs.entries()) {
    k.barra('liso', V(x, arriba(x), -PLANO), V(x, arriba(x), PLANO), 0.34, ROJO).barra('liso', V(x, CORDON + 0.5, -PLANO), V(x, CORDON + 0.5, PLANO), 0.34, ROJO)
    if (i < PANOS) k.barra('liso', V(x, arriba(x), i % 2 ? PLANO : -PLANO), V(xs[i + 1], arriba(xs[i + 1]), i % 2 ? -PLANO : PLANO), 0.22, ROJO)
  }
  yield
}

function movil(k: Kit, fino: boolean) {
  k.caja('liso', 0, RASANTE - 0.3, 0, MOVIL * 2, 0.6, ANCHO, CALZADA)
  for (const z of [-1, 1]) {
    k.caja('liso', 0, RASANTE - 0.5, z * (ANCHO / 2 + 0.2), MOVIL * 2, 2.8, 0.4, ROJO)
    for (const x of [-11, 11]) k.barra('liso', V(x, RASANTE - 0.8, z * PLANO), V(x, 34, z * PLANO), 0.7, ROJO).barra('liso', V(x, 34, z * PLANO), V(x, CORDON + 0.5, z * PLANO), 0.44, ACERO)
    for (const x of [-11, 11]) k.barra('liso', V(x, RASANTE - 0.8, z * ANCHO * 0.5), V(x, RASANTE - 0.8, z * PLANO), 0.5, ROJO)
  }
  for (let x = -MOVIL + 3; x < MOVIL; x += 6) k.barra('liso', V(x, RASANTE - 1.1, -ANCHO / 2), V(x, RASANTE - 1.1, ANCHO / 2), 0.35, ROJO, 1)
  for (const s of [-1, 1]) k.caja(fino ? 'concrete' : 'liso', (s * (MOVIL + MEDIO)) / 2, RASANTE - 0.7, 0, MEDIO - MOVIL, 1.4, ANCHO + 0.8, CEMENTO)
  if (!fino) return
  k.caja('asphalt', 0, RASANTE + 0.02, 0, MEDIO * 2, 0.04, ANCHO - 0.6, ASFALTO, 'Y')
  for (const z of [-1, 1]) {
    for (const y of [1.25, 1.6]) k.barra('liso', V(-MEDIO, RASANTE + y, z * (ANCHO / 2 + 0.2)), V(MEDIO, RASANTE + y, z * (ANCHO / 2 + 0.2)), 0.07, ROJO)
    for (let x = -MEDIO; x <= MEDIO; x += 2) k.barra('liso', V(x, RASANTE, z * (ANCHO / 2 + 0.2)), V(x, RASANTE + 1.6, z * (ANCHO / 2 + 0.2)), 0.08, ROJO)
  }
}

export function puenteAvellaneda(_city: City): Hito {
  const giro = Math.atan2(-PUENTE.dz, PUENTE.dx)
  return {
    id: 'puente-avellaneda', x: PUENTE.x, z: PUENTE.z, giro, radio: 55, hundido: true, manzanas: [],
    lejos(k) {
      for (const g of [torre(k, -TORRE, false), torre(k, TORRE, false), reticulado(k, false)]) deUna(g)
      movil(k, false)
      k.bano(new Map(), '#ffb765', (_x, y) => (y > 1 ? 0.5 : 0))
    },
    *cerca(k) {
      for (const x of [-TORRE, TORRE]) yield* torre(k, x, true)
      yield* reticulado(k, true)
      movil(k, true)
      yield
      yield* k.banoPartes(new Map(), '#ffb765', (_x, y) => (y > 1 ? 0.5 : 0))
    },
  }
}

/** The block where the north ramp comes down: a green yard with no buildings. */
const llegada = (city: City): Block => { const p = NORTE[NORTE.length - 9]; return city.blocksNear(p.x, p.z, 5).find((b) => city.toBlock(b, p.x, p.z).dist < 0)! }

const COLUMNA = 0.8
const TRAMO = 22
const PARED = 0.5
/** A pair of columns: how far each one stands from the road line. */
interface Portico { p: Punto; lados: [number, number] }

/** Columns every 22 m, moved along the ramp until they clear the streets, and pressed against the buildings. */
function porticos(city: City, ramal: readonly Punto[]): Portico[] {
  const en = (p: Punto, d: number) => ({ x: p.x - p.dz * d, z: p.z + p.dx * d })
  const libre = (p: Punto) => [-1, 0, 1].every((k) => {
    const q = en(p, k * (ANCHO / 2))
    return city.edgesNear(q.x, q.z, 30).every((e) => Math.abs(e.dx * p.dx + e.dz * p.dz) > 0.85 || city.onEdge(e, q.x, q.z).dist > e.width / 2 + 1)
  })
  const apoyo = (p: Punto, lado: number) => {
    for (let d = ANCHO / 2 + 2; d > 4; d -= 0.1) {
      const q = en(p, lado * d)
      if (city.blocksNear(q.x, q.z, 6).every((b) => city.toBlock(b, q.x, q.z).dist > COLUMNA / 2 + PARED || b === fin)) return Math.min(d, ANCHO / 2 - 0.4)
    }
    return 4
  }
  const fin = llegada(city)
  const out: Portico[] = []
  let desde = 0
  for (const p of ramal) {
    if (p.s - desde < TRAMO - 3 || p.y < 2.6 || !libre(p)) continue
    out.push({ p, lados: [apoyo(p, -1), apoyo(p, 1)] })
    desde = p.s
  }
  return out
}


function* rampa(k: Kit, ramal: readonly Punto[], apoyos: readonly Portico[], o: { x: number; z: number }, fino: boolean): Generator<void> {
  const en = (p: Punto, d: number, y: number): P3 => [p.x - p.dz * d - o.x, Math.max(0, p.y + y), p.z + p.dx * d - o.z]
  const piedra = fino ? 'concrete' : 'liso'
  const paso = fino ? 1 : 3
  const perfil: [number, number][] = [[-ANCHO / 2, 0.85], [-ANCHO / 2, -0.55], [-ANCHO / 2 + 1.3, -0.65], [-ANCHO / 2 + 1.3, -1.7], [ANCHO / 2 - 1.3, -1.7], [ANCHO / 2 - 1.3, -0.65], [ANCHO / 2, -0.55], [ANCHO / 2, 0.85], [ANCHO / 2 - 0.25, 0.85], [ANCHO / 2 - 0.25, 0], [-ANCHO / 2 + 0.25, 0], [-ANCHO / 2 + 0.25, 0.85]]
  const puntos = ramal.filter((_, i) => i % paso === 0 || i === ramal.length - 1)
  for (let i = 0; i < puntos.length - 1; i++) {
    const [a, b] = [puntos[i], puntos[i + 1]]
    perfil.forEach(([d, y], j) => {
      const [d1, y1] = perfil[(j + 1) % perfil.length]
      const suelo = j === 9
      k.quad(suelo && fino ? 'asphalt' : piedra, en(a, d, y), en(b, d, y), en(b, d1, y1), en(a, d1, y1), suelo ? (fino ? ASFALTO : CALZADA) : CEMENTO)
    })
    // Where the ramp is too low to walk under, a wall closes it.
    if (a.y < 3.2) for (const s of [-1, 1]) {
      const q = [en(a, s * (ANCHO / 2 - 0.1), -20), en(b, s * (ANCHO / 2 - 0.1), -20), en(b, s * (ANCHO / 2 - 0.1), -0.5), en(a, s * (ANCHO / 2 - 0.1), -0.5)] as const
      if (s > 0) k.quad(piedra, q[1], q[0], q[3], q[2], CEMENTO)
      else k.quad(piedra, q[0], q[1], q[2], q[3], CEMENTO)
    }
    if (fino) for (const d of [-0.18, 0.18]) k.quad('liso', en(a, d - 0.06, 0.02), en(a, d + 0.06, 0.02), en(b, d + 0.06, 0.02), en(b, d - 0.06, 0.02), RAYA)
    if (fino && i % 5 === 2) for (const s of [-1, 1]) {
      const [x, y, z] = en(a, s * (ANCHO / 2 - 0.15), 0.8)
      const [px, , pz] = en(a, s * (ANCHO / 2 - 1.6), 0.8)
      k.barra('liso', V(x, y, z), V(x, y + 7, z), 0.14, ACERO).barra('liso', V(x, y + 7, z), V(px, y + 7.3, pz), 0.1, ACERO).caja('liso', px, y + 7.25, pz, 0.45, 0.14, 0.45, FAROL)
    }
    if (i % 4 === 3) yield
  }
  for (const { p, lados } of apoyos) {
    const alto = p.y - 1.7
    const giro = Math.atan2(-p.dz, p.dx)
    k.en(p.x - o.x, 0, p.z - o.z, giro, () => {
      k.caja(piedra, 0, alto - 0.5, (lados[1] - lados[0]) / 2, 1.1, 1, lados[0] + lados[1] + COLUMNA, CEMENTO)
      for (const [i, d] of lados.entries()) k.caja(piedra, 0, alto / 2 - 0.5, (i ? 1 : -1) * d, COLUMNA, alto, COLUMNA, CEMENTO, 'XxZz')
    })
    yield
  }
}

function patio(k: Kit, b: Block, o: { x: number; z: number }, fino: boolean) {
  k.piso(fino ? 'grass' : 'liso', contorno(b).map(([x, z]): P2 => [x - o.x, z - o.z]), 0.17, fino ? PASTO : CESPED)
}
function arboles(k: Kit, city: City, b: Block, o: { x: number; z: number }) {
  const rng = seeded(1940)
  for (let i = 0; i < 90; i++) {
    const [x, z] = [b.cx + (rng() - 0.5) * 90, b.cz + (rng() - 0.5) * 90]
    if (city.toBlock(b, x, z).dist > -3 || bajoRampa(x, z, 4) !== null || k.arboles.some((a) => Math.hypot(a.x + o.x - x, a.z + o.z - z) < 8)) continue
    k.arbol(x - o.x, z - o.z, 7 + rng() * 3, 'platano')
  }
}

const ramal = (id: string, puntos: readonly Punto[], conLuces: boolean) => (city: City): Hito => {
  const o = puntos[puntos.length >> 1]
  const apoyos = porticos(city, puntos)
  const fin = llegada(city)
  return {
    id, x: o.x, z: o.z, giro: 0, radio: Math.max(...puntos.map((p) => Math.hypot(p.x - o.x, p.z - o.z))), cercania: 0.6, manzanas: conLuces ? [fin] : [],
    luces: conLuces ? apoyos.map(({ p }) => ({ x: p.x, z: p.z, radius: 17, color: '#ffb35e', power: 0.8 })) : [],
    lejos(k) {
      deUna(rampa(k, puntos, apoyos, o, false))
      if (conLuces) patio(k, fin, o, false)
    },
    *cerca(k) {
      yield* rampa(k, puntos, apoyos, o, true)
      if (!conLuces) return
      patio(k, fin, o, true)
      arboles(k, city, fin, o)
      yield
    },
  }
}
export const rampaNorte = ramal('rampa-norte', NORTE, true)
export const rampaSur = ramal('rampa-sur', SUR, false)

/** The columns that stand on the sidewalks, so that people walk around them. */
export function columnas(city: City): Box[] {
  return porticos(city, NORTE).flatMap(({ p, lados }) => lados.map((d, i) => ({ x: p.x - p.dz * d * (i ? 1 : -1), z: p.z + p.dx * d * (i ? 1 : -1), heading: Math.atan2(p.dx, p.dz), halfWidth: COLUMNA / 2, halfLen: COLUMNA / 2 })))
}
