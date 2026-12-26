import type { Box } from '../cars/types'
import type { City, Edge } from '../city/city'
import { SLOT_LEN, type Slot } from '../city/slots'
import { reachOf } from '../city/streets/footprint'
import type { Vec2 } from '../core/types'
import { ROOM, startNear } from '../city/streets/starts'
import { estorbosCerca } from './estorbos'

const FRANJA = 0.7
export const ARRIMO = 0.07
const LARGO = { silla: 1.8, chori: 3.5, parlante: 1.9, perro: 1.5, conos: 3.2 } as const
export type Cosa = keyof typeof LARGO
const ALCANCE = 15
const AIRE = 0.12
const JUGADOR = 0.75
const CONO = 0.2
const ESQUINA = 12
const PREFERIDO: Record<Cosa, number> = { silla: -1.8, chori: 2.9, parlante: -2.2, perro: 1.2, conos: -5.4 }
const ORDEN: readonly Cosa[] = ['chori', 'conos', 'silla', 'parlante', 'perro']

/** Local sidewalk system: x along the curb, z from the curb toward the wall, origin in front of the player. */
export interface Sitio {
  giro: number
  origen: Vec2
  centro: Record<Cosa, number | null>
  conos: number[]
  pintado: readonly [number, number]
}
export const alMundo = (s: Pick<Sitio, 'giro' | 'origen'>, x: number, z: number): Vec2 => {
  const [sn, cs] = [Math.sin(s.giro), Math.cos(s.giro)]
  return { x: s.origen.x + x * cs + z * sn, z: s.origen.z - x * sn + z * cs }
}

type Tramo = readonly [number, number]
const libre = (ocupado: readonly Tramo[], a: number, b: number) => ocupado.every(([p, q]) => b <= p || a >= q)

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
  const llegada: Tramo[] = startNear(city, base.origen).map((q) => ({ ...q, heading: base.giro, halfWidth: ROOM, halfLen: ROOM })).filter(pisa).map((b) => [local(b) - ROOM, local(b) + ROOM])
  ocupado.push([-JUGADOR, JUGADOR])
  const extremos = [ESQUINA - p.t, e.length - ESQUINA - p.t].map((t) => t * lado).sort((a, b) => a - b)
  const limites: Tramo = [Math.max(-ALCANCE, extremos[0]), Math.min(ALCANCE, extremos[1])]
  /** The start stays clear if there is room elsewhere: what the player bought must always show. */
  const lugar = (largo: number, x: number) => buscar([...ocupado, ...llegada], limites, largo, x) ?? buscar(ocupado, limites, largo, x)
  const centro = {} as Record<Cosa, number | null>
  for (const c of ORDEN) {
    const x = lugar(LARGO[c], c === 'perro' && centro.chori !== null ? centro.chori - Math.sign(centro.chori) * 2.2 : PREFERIDO[c])
    centro[c] = x
    if (x !== null) ocupado.push([x - LARGO[c] / 2 - 0.15, x + LARGO[c] / 2 + 0.15])
  }
  const mios = slots.filter((s) => s.edge === e.id && s.side === lado).map((s) => (s.t - p.t) * lado).filter((x) => Math.abs(x) < ALCANCE)
  const bordes = [...new Set(mios.flatMap((x) => [x - SLOT_LEN / 2, x + SLOT_LEN / 2]).map((x) => Math.round(x * 10) / 10))].sort((a, b) => Math.abs(a) - Math.abs(b))
  const conos: number[] = []
  for (const x of bordes) { const q = lugar(CONO * 2, x); if (q !== null && Math.abs(q - x) < 1.4) { conos.push(q); ocupado.push([q - CONO, q + CONO]) } }
  for (const x of [-1, 1, -3, 3]) {
    if (conos.length >= 4) break
    const q = lugar(CONO * 2, x)
    if (q === null) continue
    conos.push(q)
    ocupado.push([q - CONO, q + CONO])
  }
  const cerca = mios.sort((a, b) => Math.abs(a) - Math.abs(b)).slice(0, 3)
  return { ...base, centro, conos, pintado: cerca.length ? [Math.min(...cerca) - SLOT_LEN / 2, Math.max(...cerca) + SLOT_LEN / 2] : [0, 0] }
}
