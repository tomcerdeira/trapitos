// No three or DOM. Truco for two, without flor and without falta envido.
import { type Rng, shuffled } from './rules'

export type Palo = 'espada' | 'basto' | 'oro' | 'copa'
export interface Carta { n: number; palo: Palo }
/** 0 is the player. */
export type Quien = 0 | 1
export type Jugada = { que: 'carta'; i: number } | { que: 'sube' | 'envido' | 'real' | 'quiero' | 'no' }
type Par<T> = readonly [T, T]
interface Truco { que: 'truco'; de: Quien; vale: number }
interface Envido { que: 'envido'; de: Quien; cantos: readonly number[]; debajo: Truco | null }
export interface Mano {
  mano: Quien
  dadas: Par<readonly Carta[]>
  cartas: Par<readonly Carta[]>
  mesa: Par<readonly Carta[]>
  turno: Quien
  vale: number
  /** Who may raise. Null: both. */
  sube: Quien | null
  canto: Truco | Envido | null
  envido: { gana: Quien; puntos: number; tantos: Par<number> | null } | null
  puntos: Par<number>
  gana: Quien | null
}

const PALOS: readonly Palo[] = ['espada', 'basto', 'oro', 'copa']
const MAZO: readonly Carta[] = PALOS.flatMap((palo) => [1, 2, 3, 4, 5, 6, 7, 10, 11, 12].map((n) => ({ n, palo })))
const BRAVAS: readonly string[] = ['7oro', '7espada', '1basto', '1espada']
const COMUNES = [4, 5, 6, 7, 10, 11, 12, 1, 2, 3]
const ENVIDO = 2
const REAL = 3
const VALE_CUATRO = 4

export const otro = (q: Quien): Quien => (q ? 0 : 1)
const id = (c: Carta) => `${c.n}${c.palo}`
const con = <T>(p: Par<T>, q: Quien, v: T): Par<T> => (q ? [p[0], v] : [v, p[1]])
const suma = (l: readonly number[]) => l.reduce((a, b) => a + b, 0)

export const fuerza = (c: Carta): number => { const i = BRAVAS.indexOf(id(c)); return i < 0 ? COMUNES.indexOf(c.n) : COMUNES.length + i }
export function tantos(cartas: readonly Carta[]): number {
  const v = (c: Carta) => (c.n > 7 ? 0 : c.n)
  return Math.max(...cartas.flatMap((a, i) => [v(a), ...cartas.slice(i + 1).filter((b) => b.palo === a.palo).map((b) => 20 + v(a) + v(b))]))
}
/** Who won each round. Null is a tie. */
export const vueltas = (mesa: Mano['mesa']): (Quien | null)[] =>
  Array.from({ length: Math.min(mesa[0].length, mesa[1].length) }, (_, i) => { const d = fuerza(mesa[0][i]) - fuerza(mesa[1][i]); return d ? (d > 0 ? 0 : 1) : null })

function ganador(v: readonly (Quien | null)[], mano: Quien): Quien | null {
  const [a, b, c] = v
  if (v.length < 2) return null
  if (a === null && b !== null) return b
  if (a !== null && (b === a || b === null)) return a
  return v.length < 3 ? null : c ?? a ?? mano
}

export function repartir(rng: Rng, mano: Quien): Mano {
  const mazo = shuffled(rng, MAZO)
  const dadas: Mano['dadas'] = [mazo.slice(0, 3), mazo.slice(3, 6)]
  return { mano, dadas, cartas: dadas, mesa: [[], []], turno: mano, vale: 1, sube: null, canto: null, envido: null, puntos: [0, 0], gana: null }
}

export const leToca = (m: Mano): Quien => (m.canto ? otro(m.canto.de) : m.turno)
export function posibles(m: Mano, q: Quien): Jugada[] {
  if (m.gana !== null || leToca(m) !== q) return []
  const { canto } = m
  const tanto: Jugada[] = !m.envido && m.vale === 1 && (canto?.que === 'envido' || !m.mesa[q].length) ? [{ que: 'envido' }, { que: 'real' }] : []
  if (canto?.que === 'envido') return [{ que: 'quiero' }, { que: 'no' }, ...tanto.filter((j) => (j.que === 'envido' ? canto.cantos.length === 1 && canto.cantos[0] === ENVIDO : !canto.cantos.includes(REAL)))]
  if (canto) return [{ que: 'quiero' }, { que: 'no' }, ...(canto.vale < VALE_CUATRO ? [{ que: 'sube' } as const] : []), ...tanto]
  return [...m.cartas[q].map((_, i) => ({ que: 'carta', i }) as const), ...(m.vale < VALE_CUATRO && m.sube !== otro(q) ? [{ que: 'sube' } as const] : []), ...tanto]
}

const cobrar = (m: Mano, q: Quien, n: number): Mano => ({ ...m, puntos: con(m.puntos, q, m.puntos[q] + n) })

export function jugar(m: Mano, q: Quien, j: Jugada): Mano {
  const { canto } = m
  if (j.que === 'carta') {
    const mesa = con(m.mesa, q, [...m.mesa[q], m.cartas[q][j.i]])
    const next = { ...m, mesa, cartas: con(m.cartas, q, m.cartas[q].filter((_, i) => i !== j.i)) }
    if (mesa[0].length !== mesa[1].length) return { ...next, turno: otro(q) }
    const v = vueltas(mesa)
    const gana = ganador(v, m.mano)
    return gana === null ? { ...next, turno: v.at(-1) ?? m.mano } : { ...cobrar(next, gana, m.vale), gana }
  }
  if (j.que === 'envido' || j.que === 'real') {
    const n = j.que === 'real' ? REAL : ENVIDO
    return { ...m, canto: canto?.que === 'envido' ? { ...canto, de: q, cantos: [...canto.cantos, n] } : { que: 'envido', de: q, cantos: [n], debajo: canto } }
  }
  if (j.que === 'sube') {
    const vale = canto?.que === 'truco' ? canto.vale : m.vale
    return { ...m, vale, canto: { que: 'truco', de: q, vale: vale + 1 } }
  }
  if (!canto) return m
  if (canto.que === 'envido') {
    const [a, b] = [tantos(m.dadas[0]), tantos(m.dadas[1])]
    const gana = j.que === 'no' ? canto.de : a === b ? m.mano : a > b ? 0 : 1
    const puntos = j.que === 'quiero' ? suma(canto.cantos) : Math.max(1, suma(canto.cantos.slice(0, -1)))
    return { ...cobrar(m, gana, puntos), canto: canto.debajo, envido: { gana, puntos, tantos: j.que === 'quiero' ? [a, b] : null } }
  }
  return j.que === 'quiero' ? { ...m, vale: canto.vale, sube: q, canto: null } : { ...cobrar(m, canto.de, m.vale), canto: null, gana: canto.de }
}

// --- The rival. It only knows its own cards and the ones on the table. ---

const PRUEBAS = 120
function simple(m: Mano): Jugada {
  const q = m.turno
  const list = m.cartas[q].map((c, i) => ({ i, f: fuerza(c) })).sort((a, b) => a.f - b.f)
  const rival = m.mesa[otro(q)][m.mesa[q].length]
  return { que: 'carta', i: (rival ? list.find((c) => c.f > fuerza(rival)) ?? list[0] : list.at(-1)!).i }
}
function chance(m: Mano, q: Quien, rng: Rng): number {
  const seen = new Set([...m.dadas[q], ...m.mesa[otro(q)]].map(id))
  const rest = MAZO.filter((c) => !seen.has(id(c)))
  let won = 0
  for (let k = 0; k < PRUEBAS; k++) {
    let x: Mano = { ...m, canto: null, cartas: con(m.cartas, otro(q), shuffled(rng, rest).slice(0, m.cartas[otro(q)].length)) }
    while (x.gana === null) x = jugar(x, x.turno, simple(x))
    if (x.gana === q) won++
  }
  return won / PRUEBAS
}
export function pensar(m: Mano, q: Quien, rng: Rng): Jugada {
  const can = posibles(m, q)
  const has = (que: Jugada['que']) => can.some((j) => j.que === que)
  const t = tantos(m.dadas[q])
  if (m.canto?.que === 'envido') {
    if (t >= 31 && has('real')) return { que: 'real' }
    const n = suma(m.canto.cantos)
    return { que: t >= (n > 4 ? 30 : n > 2 ? 28 : 26) || rng() < 0.08 ? 'quiero' : 'no' }
  }
  if (has('envido') && (t >= 27 ? rng() < 0.8 : rng() < 0.08)) return { que: t >= 31 ? 'real' : 'envido' }
  const p = m.gana === null ? chance(m, q, rng) : 0
  if (m.canto) return { que: has('sube') && p > 0.75 && rng() < 0.7 ? 'sube' : p > 0.36 || rng() < 0.08 ? 'quiero' : 'no' }
  if (has('sube') && (p > 0.68 ? rng() < 0.6 : rng() < 0.06)) return { que: 'sube' }
  const options = m.cartas[q].map((c, i) => ({ i, f: fuerza(c), p: chance(jugar(m, q, { que: 'carta', i }), q, rng) }))
  return { que: 'carta', i: options.reduce((a, b) => (b.p > a.p + 0.03 || (Math.abs(b.p - a.p) <= 0.03 && b.f < a.f) ? b : a)).i }
}
