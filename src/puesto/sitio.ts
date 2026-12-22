import type { Box } from '../cars/types'
import type { City, Edge } from '../city/city'
import { SLOT_LEN, type Slot } from '../city/slots'
import { reachOf } from '../city/streets/footprint'
import type { Vec2 } from '../core/types'
import { estorbosCerca } from './estorbos'

/** Franja contra el cordón donde va todo: deja libre el resto de la vereda, que en la más angosta son 1.4 m. */
export const FRANJA = 0.7
/** Los modelos se dibujan centrados a 42 cm del cordón y se arriman esto. */
export const ARRIMO = 0.07
/** Largo que ocupa cada cosa en su nivel más grande: así nada cambia de lugar al mejorar. */
export const LARGO = { chori: 3.5, parlante: 1.9, perro: 1.5, conos: 3.2 } as const
export type Cosa = keyof typeof LARGO
const ALCANCE = 15
const AIRE = 0.12
const JUGADOR = 0.75
const CONO = 0.2
const ESQUINA = 12
const PREFERIDO: Record<Cosa, number> = { chori: 2.9, parlante: -2.2, perro: 1.2, conos: -5.4 }
/** Primero lo más largo: es lo que menos lugares tiene. */
const ORDEN: readonly Cosa[] = ['chori', 'parlante', 'conos', 'perro']

/** Sistema local de la vereda: x a lo largo del cordón, z del cordón hacia la pared, origen frente al jugador. */
export interface Sitio {
  giro: number
  origen: Vec2
  centro: Record<Cosa, number | null>
  conos: number[]
  /** Tramo de cordón que se pinta, en x local. */
  pintado: readonly [number, number]
}
export const alMundo = (s: Pick<Sitio, 'giro' | 'origen'>, x: number, z: number): Vec2 => {
  const [sn, cs] = [Math.sin(s.giro), Math.cos(s.giro)]
  return { x: s.origen.x + x * cs + z * sn, z: s.origen.z - x * sn + z * cs }
}

type Tramo = readonly [number, number]
const libre = (ocupado: readonly Tramo[], a: number, b: number) => ocupado.every(([p, q]) => b <= p || a >= q)

/** El centro libre más cercano al preferido. */
function buscar(ocupado: readonly Tramo[], limites: Tramo, largo: number, x: number): number | null {
  const cabe = (c: number) => c - largo / 2 >= limites[0] && c + largo / 2 <= limites[1] && libre(ocupado, c - largo / 2, c + largo / 2)
  for (let d = 0; d <= ALCANCE; d += 0.1) for (const c of [x + d, x - d]) if (cabe(c)) return c
  return null
}

export function resolver(city: City, e: Edge, at: Vec2, slots: readonly Slot[]): Sitio {
  const p = city.onEdge(e, at.x, at.z)
  const lado = p.side >= 0 ? 1 : -1
  const base = { giro: Math.atan2(-e.dz * lado, e.dx * lado), origen: city.pointOn(e, p.t, lado * (e.road / 2)) }
  const [ux, uz] = [Math.cos(base.giro), -Math.sin(base.giro)]
  const local = (q: Vec2) => (q.x - base.origen.x) * ux + (q.z - base.origen.z) * uz
  const fondo = (q: Vec2) => -(q.x - base.origen.x) * uz + (q.z - base.origen.z) * ux
  const pisa = (b: Box) => { const [z, r] = [fondo(b), reachOf(b, -uz, ux)]; return z + r > -0.1 && z - r < FRANJA }
  const ocupado: Tramo[] = estorbosCerca(city, at.x, at.z, ALCANCE + 4).filter(pisa).map((b) => { const [x, r] = [local(b), reachOf(b, ux, uz) + AIRE]; return [x - r, x + r] })
  ocupado.push([-JUGADOR, JUGADOR])
  const extremos = [ESQUINA - p.t, e.length - ESQUINA - p.t].map((t) => t * lado).sort((a, b) => a - b)
  const limites: Tramo = [Math.max(-ALCANCE, extremos[0]), Math.min(ALCANCE, extremos[1])]
  const centro = {} as Record<Cosa, number | null>
  for (const c of ORDEN) {
    const x = buscar(ocupado, limites, LARGO[c], c === 'perro' && centro.chori !== null ? centro.chori - Math.sign(centro.chori) * 2.2 : PREFERIDO[c])
    centro[c] = x
    if (x !== null) ocupado.push([x - LARGO[c] / 2 - 0.15, x + LARGO[c] / 2 + 0.15])
  }
  const mios = slots.filter((s) => s.edge === e.id && s.side === lado).map((s) => (s.t - p.t) * lado).filter((x) => Math.abs(x) < ALCANCE)
  const bordes = [...new Set(mios.flatMap((x) => [x - SLOT_LEN / 2, x + SLOT_LEN / 2]).map((x) => Math.round(x * 10) / 10))].sort((a, b) => Math.abs(a) - Math.abs(b))
  const conos: number[] = []
  for (const x of bordes) { const q = buscar(ocupado, limites, CONO * 2, x); if (q !== null && Math.abs(q - x) < 1.4) { conos.push(q); ocupado.push([q - CONO, q + CONO]) } }
  const cerca = mios.sort((a, b) => Math.abs(a) - Math.abs(b)).slice(0, 3)
  return { ...base, centro, conos, pintado: cerca.length ? [Math.min(...cerca) - SLOT_LEN / 2, Math.max(...cerca) + SLOT_LEN / 2] : [0, 0] }
}
