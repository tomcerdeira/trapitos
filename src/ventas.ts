// What the trapito offers drivers. No three or DOM.
import type { Barrio, Rng, Save } from './rules'
import { pick } from './rules'

export type CosaId = 'vidrios' | 'chupetines' | 'gomitas' | 'panuelos' | 'cafe' | 'cargador' | 'flores' | 'paraguas'
export type BotinId = 'estereo' | 'celu' | 'campera' | 'termo' | 'guitarra' | 'herramientas' | 'pelota' | 'matafuego' | 'empanada'
export type VentaId = CosaId | BotinId
export interface Venta {
  id: VentaId
  name: string
  note: string
  /** Price in units of $1.500, times the barrio multiplier. */
  pay: number
  /** What the one who needs it says. */
  pistas: readonly string[]
}
export interface Cosa extends Venta {
  id: CosaId
  cost: number
  /** Barrios taken over that are needed before they sell it to you. */
  barrios: number
}
export interface Botin extends Venta {
  id: BotinId
  /** How often it is left inside a car, against the others. */
  hay: number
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
/** Out of a broken window. Each one is sold once. */
export const BOTIN: readonly Botin[] = [
  { id: 'estereo', name: 'Estéreo', note: 'Con los cables colgando. Todavía busca la radio.', hay: 3, pay: 3.6, pistas: ['Me afanaron el estéreo la semana pasada.', 'Manejo en silencio hace un mes. Me escucho pensar.'] },
  { id: 'celu', name: 'Celu usado', note: 'Suena cada tanto. Dice "Mamá".', hay: 2, pay: 5.2, pistas: ['Se me cayó el teléfono al inodoro.', 'Necesito un celu barato para mi vieja.'] },
  { id: 'campera', name: 'Campera de cuero', note: 'Huele a perfume ajeno.', hay: 2, pay: 4.4, pistas: ['Salí en remera y refrescó.', 'Tengo una cita y vengo vestido de oficina.'] },
  { id: 'termo', name: 'Termo de acero', note: 'Tapa cebadora. El agua sigue caliente.', hay: 3, pay: 2.6, pistas: ['Tengo el mate, la yerba y nada de agua.', 'Se me rompió el termo en la ruta. Lloré.'] },
  { id: 'guitarra', name: 'Guitarra', note: 'Le falta afinar. A vos también.', hay: 1, pay: 6.4, pistas: ['Hoy toco en una peña y me olvidé la guitarra.', 'Mi hijo quiere ser músico. Que Dios me ayude.'] },
  { id: 'herramientas', name: 'Caja de herramientas', note: 'Completa, menos la llave del diez.', hay: 2, pay: 3.8, pistas: ['Vengo haciendo un ruidito raro abajo del capó.', 'Prometí arreglar la canilla hoy. No tengo ni un destornillador.'] },
  { id: 'pelota', name: 'Pelota', note: 'Firmada por alguien. No se entiende quién.', hay: 3, pay: 2.2, pistas: ['Hay fulbito a las ocho y nadie llevó pelota.', 'Es el cumple de mi ahijado y juega de nueve.'] },
  { id: 'matafuego', name: 'Matafuego', note: 'Vencido en 2019. De lejos no se nota.', hay: 3, pay: 1.8, pistas: ['Tengo la verificación técnica y me falta el matafuego.', 'Sale humito del motor. ¿Es normal?'] },
  { id: 'empanada', name: 'Empanada de ayer', note: 'De carne. Creemos.', hay: 1, pay: 0.6, pistas: ['No como desde anoche. Lo que sea.', 'Tengo tanta hambre que me como el volante.'] },
]
const VENTAS: readonly Venta[] = [...COSAS, ...BOTIN]
export const venta = (id: VentaId): Venta => VENTAS.find((v) => v.id === id)!
export const robado = (id: VentaId): id is BotinId => BOTIN.some((b) => b.id === id)
/** Everything there is to offer, without repeats. */
export const lleva = (s: Save): VentaId[] => [...s.cosas, ...new Set(s.botin)]
/** Three different things in sight inside a car. */
export const adentro = (rng: Rng): Botin[] => BOTIN.map((b) => ({ b, k: rng() ** (1 / b.hay) })).sort((x, y) => y.k - x.k).slice(0, 3).map(({ b }) => b)
export const sinUno = (botin: readonly BotinId[], id: BotinId): BotinId[] => botin.filter((_, i) => i !== botin.indexOf(id))

export const cosa = (id: CosaId): Cosa => COSAS.find((c) => c.id === id)!
export const abierta = (s: Save, c: Cosa): boolean => s.owned.length >= c.barrios
export const precio = (b: Barrio, c: Venta, boost: number): number => Math.round((1500 * c.pay * b.mult * boost) / 100) * 100

const DULCES: readonly VentaId[] = ['chupetines', 'gomitas']
/** Probability of buying something other than what they need. */
export const suerte = (need: VentaId, got: VentaId): number => need === got ? 1 : DULCES.includes(need) && DULCES.includes(got) ? 0.65 : got === 'vidrios' || robado(got) ? 0.3 : 0.12

/** What this driver needs: almost always something you carry, sometimes something you have not bought yet. */
export function necesita(rng: Rng, s: Save, local: readonly CosaId[], rain: boolean): VentaId {
  if (s.botin.length && (!s.cosas.length || rng() < 0.5)) return pick(rng, [...new Set(s.botin)])
  const open = COSAS.filter((c) => abierta(s, c)).map((c) => c.id)
  const have = [...s.cosas, ...local.filter((c) => s.cosas.includes(c))]
  const need = pick(rng, rng() < 0.8 ? have : open)
  return rain && need === 'vidrios' ? pick(rng, s.cosas) : need
}
/** Up to three to offer: the right one is always there if you have it. */
export function bandeja(rng: Rng, s: Save, need: VentaId): VentaId[] {
  const all = lleva(s)
  const rest = all.filter((c) => c !== need).map((c) => [rng(), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c)
  const some = [...(all.includes(need) ? [need] : []), ...rest].slice(0, 3)
  return VENTAS.filter((v) => some.includes(v.id)).map((v) => v.id)
}
