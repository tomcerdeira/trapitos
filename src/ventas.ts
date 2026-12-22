// Lo que el trapito les ofrece a los conductores. Sin three ni DOM.
import type { Barrio, Rng, Save } from './rules'
import { pick } from './rules'

export type CosaId = 'vidrios' | 'chupetines' | 'gomitas' | 'panuelos' | 'cafe' | 'cargador' | 'flores' | 'paraguas'
export interface Cosa {
  id: CosaId
  name: string
  note: string
  cost: number
  /** Barrios copados que hacen falta para que te la vendan. */
  barrios: number
  /** Precio en unidades de $1.500, por el multiplicador del barrio. */
  pay: number
  /** Lo que dice quien la necesita. */
  pistas: readonly string[]
}

export const COSAS: readonly Cosa[] = [
  { id: 'chupetines', name: 'Chupetines', note: 'Un frasco. Callan a cualquier pibe.', cost: 4_000, barrios: 1, pay: 0.8, pistas: ['El nene viene a los gritos desde Ezeiza.', 'Dejé el pucho hoy. Necesito algo en la boca.', 'Le prometí algo a la nena si se portaba bien.'] },
  { id: 'vidrios', name: 'Limpiavidrios', note: 'Balde, detergente y secador. Hay que ponerle ritmo.', cost: 8_000, barrios: 1, pay: 1.7, pistas: ['Una paloma me dejó un regalo en el parabrisas.', 'Vengo de la ruta. Mirá los bichos que traigo.', 'Con el sol de frente no veo nada con este vidrio.'] },
  { id: 'gomitas', name: 'Gomitas', note: 'Bolsita de ositos. Se comparten.', cost: 9_000, barrios: 1, pay: 1.1, pistas: ['Me bajó la presión. ¿Algo con azúcar?', 'Somos cinco en el auto y nadie almorzó.', 'Tengo un cumpleaños y caigo con las manos vacías.'] },
  { id: 'panuelos', name: 'Pañuelos', note: 'Descartables. Tres por mil, de palabra.', cost: 22_000, barrios: 2, pay: 1.2, pistas: ['¡Atchís! Perdón. Los plátanos me matan.', 'Vengo de un casamiento. Lloré todo.', 'Se me volcó el agua del mate encima.'] },
  { id: 'cafe', name: 'Café del termo', note: 'Dulce y quemado. Levanta muertos.', cost: 45_000, barrios: 2, pay: 1.8, pistas: ['Dormí tres horas.', 'Tengo una reunión y se me cierran los ojos.', 'Qué frío que hace, maestro.'] },
  { id: 'cargador', name: 'Cargador de celu', note: 'Con las tres fichas. Una anda.', cost: 110_000, barrios: 3, pay: 2.6, pistas: ['Me quedé en uno por ciento.', 'El GPS me está matando la batería.', 'Tengo que transferirte y se me apaga el teléfono.'] },
  { id: 'flores', name: 'Flores', note: 'Un ramo. Perdona casi todo.', cost: 220_000, barrios: 4, pay: 3, pistas: ['Hoy es mi aniversario. Me acabo de acordar.', 'Voy a conocer a mi suegra.', 'Llego dos horas tarde a casa. Me van a matar.'] },
  { id: 'paraguas', name: 'Paraguas', note: 'Aguantan una sola tormenta.', cost: 350_000, barrios: 5, pay: 3.4, pistas: ['Salí sin mirar el pronóstico.', 'Tengo zapatos de gamuza y el cielo está negro.', 'Me acabo de hacer el pelo. Si llueve, lloro.'] },
]
export const cosa = (id: CosaId): Cosa => COSAS.find((c) => c.id === id)!
export const abierta = (s: Save, c: Cosa): boolean => s.owned.length >= c.barrios
export const precio = (b: Barrio, c: Cosa, boost: number): number => Math.round((1500 * c.pay * b.mult * boost) / 100) * 100

const DULCES: readonly CosaId[] = ['chupetines', 'gomitas']
/** Con qué probabilidad compra otra cosa que la que necesita. */
export const suerte = (need: CosaId, got: CosaId): number => need === got ? 1 : DULCES.includes(need) && DULCES.includes(got) ? 0.65 : got === 'vidrios' ? 0.3 : 0.12

/** Qué necesita este conductor: casi siempre algo que llevás, a veces algo que todavía no compraste. */
export function necesita(rng: Rng, s: Save, local: readonly CosaId[], rain: boolean): CosaId {
  const open = COSAS.filter((c) => abierta(s, c)).map((c) => c.id)
  const have = [...s.cosas, ...local.filter((c) => s.cosas.includes(c))]
  const need = pick(rng, rng() < 0.8 ? have : open)
  return rain && need === 'vidrios' ? pick(rng, s.cosas) : need
}
/** Hasta tres para ofrecer: siempre está la correcta si la tenés. */
export function bandeja(rng: Rng, s: Save, need: CosaId): CosaId[] {
  const rest = s.cosas.filter((c) => c !== need).map((c) => [rng(), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c)
  const some = [...(s.cosas.includes(need) ? [need] : []), ...rest].slice(0, 3)
  return COSAS.filter((c) => some.includes(c.id)).map((c) => c.id)
}
