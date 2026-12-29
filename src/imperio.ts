// No three or DOM.
import type { Look } from './people/wardrobe'
import { type Barrio, type BarrioId, type DailyResult, type Rng, type Save, barrioById, plata, seeded, shuffled } from './rules'

export type TrapitoId = 'rulo' | 'pocha' | 'laucha' | 'profe' | 'tito' | 'colo' | 'moni' | 'nahuel' | 'cacho' | 'gringa' | 'pipa' | 'beto' | 'chiqui' | 'mirta' | 'tano' | 'lucho' | 'susi' | 'fierro'
export type Trato = 'justo' | 'mitad' | 'apretado'
type Nivel = 1 | 2 | 3

export interface Trapito { id: TrapitoId; name: string; note: string; maña: Nivel; fuerza: Nivel; leal: number; look: Look }
export interface Esquina { barrio: BarrioId; n: 0 | 1; quien: TrapitoId | null; contra: boolean; trato: Trato; leal: number; dias: number; preso: number }
export interface Lugar { barrio: BarrioId; n: 0 | 1 }
export type Orden =
  | ({ que: 'contratar'; quien: TrapitoId } & Lugar)
  | ({ que: 'trato'; trato: Trato } & Lugar)
  | ({ que: 'echar' } & Lugar)
  | { que: 'asado' }

export const TRAPITOS: readonly Trapito[] = [
  { id: 'rulo', name: 'Rulo', note: 'Llega temprano y silba con los dedos. No falta nunca.', maña: 1, fuerza: 1, leal: 75, look: { model: 'm01', shirt: '#2f5a45', pants: '#2d3b55' } },
  { id: 'pocha', name: 'Doña Pocha', note: 'Conoce a todos los vecinos. Y a las madres de todos.', maña: 2, fuerza: 1, leal: 80, look: { model: 'f12', shirt: '#8c2f49', pants: '#39424a', hair: '#8b8780' } },
  { id: 'laucha', name: 'Laucha', note: 'Rápido para cobrar. También para desaparecer.', maña: 3, fuerza: 1, leal: 45, look: { model: 'm08', shirt: '#b98a2f', pants: '#17181b' } },
  { id: 'profe', name: 'El Profe', note: 'Daba historia. Ahora explica la tarifa con fechas.', maña: 2, fuerza: 1, leal: 70, look: { model: 'm16', shirt: '#6f93b5', pants: '#6b5f4a', hair: '#8b8780' } },
  { id: 'tito', name: 'Tito', note: 'Boxeó dos años. Habla poco porque no hace falta.', maña: 1, fuerza: 3, leal: 65, look: { model: 'm18', shirt: '#15171b', pants: '#4b4e52' } },
  { id: 'colo', name: 'El Colo', note: 'Trabajó para otra banda. Dice que eso ya pasó.', maña: 2, fuerza: 2, leal: 48, look: { model: 'm01', shirt: '#a5452f', pants: '#1c2433', hair: '#8a3d1c' } },
  { id: 'moni', name: 'Moni', note: 'Hace cuentas en el aire. Las tuyas también.', maña: 3, fuerza: 1, leal: 60, look: { model: 'f01', shirt: '#2c6e76', pants: '#17181b' } },
  { id: 'nahuel', name: 'Nahuel', note: 'Primer trabajo. Le pone más ganas que nadie.', maña: 1, fuerza: 2, leal: 85, look: { model: 'm16', shirt: '#e9e6de', pants: '#1c2433', hair: '#150f0c' } },
  { id: 'cacho', name: 'Cacho', note: 'Treinta años en la calle. Se las sabe todas.', maña: 3, fuerza: 2, leal: 55, look: { model: 'm14', shirt: '#47503a', pants: '#6b5f4a' } },
  { id: 'gringa', name: 'La Gringa', note: 'Cobra en cuatro idiomas y discute en cinco.', maña: 3, fuerza: 2, leal: 58, look: { model: 'f12', shirt: '#d9c3b0', pants: '#2d3b55', hair: '#6a4a2a' } },
  { id: 'pipa', name: 'Pipa', note: 'Siempre tiene un amigo que vende algo.', maña: 2, fuerza: 1, leal: 50, look: { model: 'm18', shirt: '#7c6a8e', pants: '#8a7a5c', hair: '#3d2616' } },
  { id: 'beto', name: 'Beto', note: 'Cuidaba la puerta de un boliche. Nadie se colaba.', maña: 1, fuerza: 3, leal: 60, look: { model: 'm14', shirt: '#1f2c4a', pants: '#17181b' } },
  { id: 'chiqui', name: 'Chiqui', note: 'Mide dos metros. El apodo se lo puso la abuela.', maña: 2, fuerza: 3, leal: 62, look: { model: 'm08', shirt: '#5a1c22', pants: '#39424a', hair: '#150f0c', tall: 1.12 } },
  { id: 'mirta', name: 'Mirta', note: 'Te guarda la plata en un sobre con tu nombre.', maña: 1, fuerza: 1, leal: 90, look: { model: 'f01', shirt: '#b8687c', pants: '#4b4e52', hair: '#8b8780' } },
  { id: 'tano', name: 'El Tano', note: 'Quiere su propia cuadra. Lo dice todo el tiempo.', maña: 3, fuerza: 3, leal: 42, look: { model: 'm16', shirt: '#5a1c22', pants: '#17181b', hair: '#2a1a10' } },
  { id: 'lucho', name: 'Lucho', note: 'Canta tangos mientras acomoda. Los turistas pagan.', maña: 2, fuerza: 1, leal: 68, look: { model: 'm01', shirt: '#8d8f92', pants: '#17181b', hair: '#150f0c' } },
  { id: 'susi', name: 'Susi', note: 'Nadie le regateó dos veces.', maña: 2, fuerza: 3, leal: 66, look: { model: 'f12', shirt: '#15171b', pants: '#1c2433', hair: '#54301c' } },
  { id: 'fierro', name: 'Fierro', note: 'Le decís una vez y lo hace. Mejor pagale bien.', maña: 2, fuerza: 3, leal: 52, look: { model: 'm18', shirt: '#2f4f4a', pants: '#6b5f4a' } },
]
export const trapito = (id: TrapitoId): Trapito => TRAPITOS.find((t) => t.id === id)!

const PARTE: Record<Trato, number> = { justo: 0.35, mitad: 0.5, apretado: 0.7 }
export const ESQUINAS = 16
const NIGHT = 7000
const HIRE = 9500
const FIRST_DAY = 2
const GROWS_DAYS = 10
const ASADO = { leal: 12, cost: 0.5 }
const RISK_BELOW = 35
const RISK = 0.4
const RAID = 0.16
const CAJA = 0.3
const JAIL = 2
const CALM_DAYS = [3, 7] as const
export const diasDePaz = (rng: Rng): number => CALM_DAYS[0] + Math.floor(rng() * (CALM_DAYS[1] - CALM_DAYS[0] + 1))
const PAZ = 0.12
const REGALO = 5000
const PREMIO = 3000
const DESAFIOS = 7
const STREAK_BONUS = 0.25
const STREAK_DAYS = 5
const DEFENDED = 12
const BAIL = { part: 0.25, least: 12_000 }
const FAVOR = 10
const STOLE = 15

const clamp = (v: number) => Math.min(100, Math.max(0, v))
const round = (n: number) => Math.round(n / 100) * 100
const same = (a: Lugar, b: Lugar) => a.barrio === b.barrio && a.n === b.n

export const esquinaDe = (s: Save, l: Lugar): Esquina | null => s.esquinas.find((e) => same(e, l)) ?? null
export const lugares = (s: Save): Lugar[] => s.owned.flatMap((barrio) => ([0, 1] as const).map((n) => ({ barrio, n })))
export const mias = (s: Save): (Esquina & { quien: TrapitoId })[] => s.esquinas.filter((e): e is Esquina & { quien: TrapitoId } => !e.contra && e.quien !== null)
export const abreGente = (s: Save): boolean => s.day >= FIRST_DAY || s.owned.length > 1

const libreEn = (s: Save): Lugar | undefined => lugares(s).find((l) => !esquinaDe(s, l))
const empleado = (s: Save): boolean => s.esquinas.some((e) => e.quien === 'rulo')
export const puedePedir = (s: Save): boolean => s.day < FIRST_DAY && !s.rulo && !empleado(s) && !!libreEn(s)
const nueva = (l: Lugar, quien: TrapitoId): Esquina => ({ barrio: l.barrio, n: l.n, quien, contra: false, trato: 'mitad', leal: trapito(quien).leal, dias: 0, preso: 0 })

const bruto = (quien: TrapitoId, barrio: Barrio, dias: number): number =>
  NIGHT * barrio.mult * (0.7 + 0.3 * trapito(quien).maña) * (1 + Math.min(dias, GROWS_DAYS) * 0.03)
const brutoDe = (e: Esquina): number => e.quien && !e.preso ? bruto(e.quien, barrioById(e.barrio), e.dias) : 0
export const tuParte = (e: Esquina, trato = e.trato): number => round(brutoDe(e) * PARTE[trato])
export const porNoche = (s: Save): number => mias(s).reduce((sum, e) => sum + tuParte(e), 0)
const brutoTotal = (s: Save): number => mias(s).reduce((sum, e) => sum + brutoDe(e), 0)

export const costo = (quien: TrapitoId, barrio: Barrio): number => {
  const { maña, fuerza } = trapito(quien)
  return round(HIRE * barrio.mult * (0.4 + 0.4 * maña + 0.2 * fuerza))
}
export const hayLugar = (s: Save): boolean => abreGente(s) && lugares(s).some((l) => !esquinaDe(s, l) && s.money >= costo('rulo', barrioById(l.barrio)))
export const costoAsado = (s: Save): number => round(brutoTotal(s) * ASADO.cost)
export const costoPaz = (s: Save): number => round(Math.max(s.money * PAZ, (brutoTotal(s) || NIGHT * Math.max(...s.owned.map((id) => barrioById(id).mult))) * 0.35))
export const costoBanda = (e: Esquina): number => round((brutoDe(e) || NIGHT * barrioById(e.barrio).mult) * 1.2)

export function candidatos(s: Save, l: Lugar): Trapito[] {
  const busy = new Set(s.esquinas.map((e) => e.quien))
  const seed = s.day * 131 + [...l.barrio].reduce((sum, c) => sum + c.charCodeAt(0), 0) * 7 + l.n
  return shuffled(seeded(seed), TRAPITOS).filter((t) => !busy.has(t.id)).slice(0, 3)
}

export const animo = (leal: number): 'fiel' | 'bien' | 'raro' | 'traidor' => leal >= 70 ? 'fiel' : leal >= 50 ? 'bien' : leal >= RISK_BELOW ? 'raro' : 'traidor'
const drift = (e: Esquina & { quien: TrapitoId }): number => ({ justo: 5, mitad: 1 - trapito(e.quien).maña, apretado: -5 - trapito(e.quien).maña })[e.trato]

const change = (s: Save, l: Lugar, to: Partial<Esquina> | null): Esquina[] =>
  s.esquinas.flatMap((e) => !same(e, l) ? [e] : to ? [{ ...e, ...to }] : [])

export function ordenar(s: Save, o: Orden): Partial<Save> | null {
  if (o.que === 'asado') {
    const cost = costoAsado(s)
    if (!cost || s.asado === s.day || s.money < cost) return null
    return { money: s.money - cost, asado: s.day, esquinas: s.esquinas.map((e) => e.contra ? e : { ...e, leal: clamp(e.leal + ASADO.leal) }) }
  }
  const at = esquinaDe(s, o)
  if (o.que === 'contratar') {
    const cost = costo(o.quien, barrioById(o.barrio))
    if (at || !abreGente(s) || !s.owned.includes(o.barrio) || s.money < cost || s.esquinas.some((e) => e.quien === o.quien)) return null
    return { money: s.money - cost, esquinas: [...s.esquinas, nueva(o, o.quien)] }
  }
  if (!at || at.contra) return null
  return { esquinas: change(s, o, o.que === 'echar' ? null : { trato: o.trato }) }
}

export interface Novedad { que: 'traicion' | 'preso'; quien: TrapitoId; barrio: BarrioId }
export interface Noche { patch: Partial<Save>; total: number; pasó: Novedad[] }

export function noche(s: Save, rng: Rng): Noche {
  let total = 0
  const pasó: Novedad[] = []
  const esquinas = s.esquinas.map((e): Esquina => {
    if (e.contra || !e.quien) return e
    if (e.preso) return { ...e, preso: e.preso - 1 }
    const { quien, barrio } = e
    if (e.leal < RISK_BELOW && rng() < ((RISK_BELOW - e.leal) / RISK_BELOW) * RISK) {
      pasó.push({ que: 'traicion', quien, barrio })
      return { ...e, contra: true }
    }
    total += round(tuParte(e) * (0.85 + rng() * 0.3))
    const raided = s.bronca && rng() < RAID
    if (raided) pasó.push({ que: 'preso', quien, barrio })
    return { ...e, dias: e.dias + 1, preso: raided ? JAIL : 0, leal: clamp(e.leal + drift({ ...e, quien }) - (raided ? 10 : 0)) }
  })
  // A traitor also takes part of what the others made that night.
  total = round(total * (1 - CAJA) ** pasó.filter((n) => n.que === 'traicion').length)
  const place = s.rulo === 'mañana' && !empleado(s) ? libreEn(s) : undefined
  return { total, pasó, patch: { esquinas: place ? [...esquinas, nueva(place, 'rulo')] : esquinas, rulo: place ? 'llega' : null, calma: Math.max(0, s.calma - 1), money: s.money + total, total: s.total + total } }
}

export type Suceso = { que: 'comisario' } | { que: 'ataque'; en: Lugar }
export function sucesoDe(s: Save, rng: Rng): Suceso | null {
  const crew = mias(s)
  const list = crew.filter((e) => !e.preso)
  if (s.day < FIRST_DAY || s.suceso === s.day || (crew.length && !list.length)) return null
  if (!s.calma && (!s.bronca || rng() < 0.4)) return { que: 'comisario' }
  if (!list.length || rng() > Math.min(0.7, 0.25 + 0.04 * list.length)) return null
  const { barrio, n } = list[Math.floor(rng() * list.length)]
  return { que: 'ataque', en: { barrio, n } }
}
export const aguanta = (e: Esquina & { quien: TrapitoId }, rng: Rng): boolean => rng() < 0.2 + 0.2 * trapito(e.quien).fuerza + e.leal / 500
export const regatea = (labia: number, rng: Rng): boolean => rng() < 0.3 + 0.12 * labia
export const pagarPaz = (s: Save, cost: number, days: number): Partial<Save> => ({ calma: days, bronca: false, money: Math.max(0, s.money - cost) })

export const fianza = (s: Save, barrio: Barrio): number => round(Math.max(s.money * BAIL.part, BAIL.least * barrio.mult))
export const ayudaPara = (s: Save): (Esquina & { quien: TrapitoId }) | null => mias(s).filter((e) => !e.preso).sort((a, b) => b.leal - a.leal)[0] ?? null
export const traeFianza = (leal: number, rng: Rng): boolean => rng() < leal / 100
export const visito = (s: Save, l: Lugar): Partial<Save> => ({ esquinas: change(s, l, { leal: clamp((esquinaDe(s, l)?.leal ?? 0) - FAVOR) }) })
export const traicionado = (s: Save, l: Lugar): Partial<Save> => ({ esquinas: change(s, l, { leal: clamp((esquinaDe(s, l)?.leal ?? 0) - STOLE) }) })

export const defendida = (s: Save, l: Lugar): Partial<Save> => ({ esquinas: change(s, l, { leal: clamp((esquinaDe(s, l)?.leal ?? 0) + DEFENDED) }) })
export const perdida = (s: Save, l: Lugar): Partial<Save> => ({ esquinas: change(s, l, { quien: null, contra: true }) })
export const libre = (s: Save, l: Lugar): Partial<Save> => ({ esquinas: change(s, l, null) })

const porRacha = (racha: number): number => 1 + STREAK_BONUS * (Math.min(racha, STREAK_DAYS) - 1)
const guardan = (s: Save, racha: number): number => round((REGALO + porNoche(s)) * porRacha(racha))
const rachaHoy = (s: Save, today: number): number => s.visto === today ? s.racha : s.visto === today - 1 ? s.racha + 1 : 1
export const caja = (s: Save, today: number): Partial<Save> => {
  if (s.visto === today) return {}
  const racha = rachaHoy(s, today)
  const paid = s.visto && s.visto < today ? guardan(s, racha) : 0
  return { visto: today, racha, money: s.money + paid, total: s.total + paid }
}

export const premio = (s: Save, n: number): number => n <= (s.daily?.n ?? 0) ? 0 : round(PREMIO * Math.max(...s.owned.map((id) => barrioById(id).mult)) * porRacha(rachaHoy(s, n)))
export function terminarDesafio(s: Save, d: DailyResult): Partial<Save> {
  const paid = premio(s, d.n)
  return paid ? { daily: d, desafios: [d, ...s.desafios].slice(0, DESAFIOS), money: s.money + paid, total: s.total + paid } : {}
}

export function volver(s: Save, today: number): string | null {
  if (!s.visto || s.visto > today) return null
  if (s.visto < today) return `Te guardaron ${plata(caja(s, today).money! - s.money)}. Entrá a buscarlos.`
  return `Racha: ${s.racha} ${s.racha === 1 ? 'día' : 'días'}. Si mañana volvés al juego, te guardan ${plata(guardan(s, s.racha + 1))}.`
}

/** Saves from before the corners: each helper becomes two people, so the income stays the same. */
export function heredar(ayudantes: readonly BarrioId[]): Esquina[] {
  const crew = [...TRAPITOS].sort((a, b) => b.leal - a.leal)
  return ayudantes.flatMap((barrio, i) => ([0, 1] as const).map((n): Esquina => ({ barrio, n, quien: crew[i * 2 + n].id, contra: false, trato: 'mitad', leal: 80, dias: 0, preso: 0 })))
}
