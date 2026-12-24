import { abajo, type Acorde, acordes, con, conducir, despejar, frase, grave, type Nota, type Tema, ubicarSeccion } from './armonia'
import { ACORDES_ESTRIBILLO, ACORDES_ESTROFA, congas, crearCumbia, ESTRIBILLO, ESTROFA, guira, LA_MENOR, linea, repique } from './cumbia'
import { crearBolero, crearCierre, crearComparsa, crearFiesta, crearManejo, crearMapa, crearPersecucion, crearSigilo } from './animos'
import { crearChacarera } from './barrios/mataderos'
import { crearElectrotango } from './barrios/madero'
import { crearMurga } from './barrios/nunez'
import { crearFinal } from './barrios/obelisco'
import { crearCasa } from './barrios/palermo'
import { crearVals } from './barrios/recoleta'
import { crearMilonga } from './barrios/santelmo'
import { crearTango } from './tango'
import type { BarrioId } from '../rules'
import type { Rng } from './dsp'

const LENTO = frase(`A4.4 C5.4 ~E5.8 | E5.2 D5.4 C5.2 D5.4 E5.4 | ~F5.10 E5.2 D5.4 | E5.12 -.4 | A4.4 C5.4 ~F5.8 | E5.4 D5.4 B4.4 D5.4 | ~G#5.8 F5.4 E5.4 | A4.12 -.4`)
const ACORDES_LENTO = acordes('Am9 Fmaj7 Dm9 Am7 Fmaj7 G E7 Am7')
interface Parte { largo: number; acordes: readonly Acorde[]; canto: Nota[][] | null; modo: 'solo' | 'entra' | 'fiesta' | 'canto' }
const PORTADA: readonly Parte[] = [
  { largo: 2, acordes: ACORDES_LENTO, canto: null, modo: 'solo' },
  { largo: 8, acordes: ACORDES_LENTO, canto: LENTO, modo: 'solo' }, { largo: 8, acordes: ACORDES_ESTROFA, canto: ESTROFA, modo: 'entra' }, { largo: 8, acordes: ACORDES_ESTRIBILLO, canto: ESTRIBILLO, modo: 'fiesta' },
  { largo: 8, acordes: ACORDES_ESTROFA, canto: ESTROFA, modo: 'canto' }, { largo: 8, acordes: ACORDES_ESTRIBILLO, canto: ESTRIBILLO, modo: 'fiesta' }, { largo: 4, acordes: ACORDES_LENTO, canto: LENTO, modo: 'solo' },
]
function crearPortada(): Tema {
  let voces: number[] = []
  return {
    bpm: 90, swing: 0.02, nivel: 1.12,
    compas(n, r) {
      const { s, k, proxima } = ubicarSeccion(PORTADA, n), a = s.acordes[k % 8], sigue = k + 1 < s.largo ? s.acordes[(k + 1) % 8] : proxima.acordes[0], c = s.canto?.[k % 8] ?? []
      voces = conducir(voces, a, 62, s.modo === 'solo' ? 4 : 3)
      const notas = despejar(voces.map((m): Nota => ({ i: 'cuerdas', t: 0, m, d: 3.95, v: s.modo === 'solo' ? 0.36 : 0.28 })), c)
      if (s.modo === 'solo') return [...notas, ...despejar(arpegio(voces, k, r), c), { i: 'contrabajo', t: 0, m: grave(a.bajo, 28), d: 3.6, v: 0.7 }, ...con(c, 'bandoneon', 0.86), ...(k === s.largo - 1 && proxima.modo !== 'solo' ? [{ i: 'subida', t: 4 - 1.85 * 1.5, v: 0.45 } as Nota] : [])]
      notas.push(...guira(r, 0.75), ...linea(a, sigue, r, k % 2))
      notas.push(...despejar([0, 1.5, 3].flatMap((t) => voces.map((m): Nota => ({ i: 'piano', t, m: m + 12, d: 0.5, v: t ? 0.3 : 0.4 }))), c))
      if (s.modo === 'entra') return [...notas, ...con(c, 'bandoneon'), ...(k > 3 ? congas(r, 0.65) : []), ...(k === 7 ? repique(0) : [])]
      notas.push(...congas(r, 0.75), { i: 'bombo', t: 0, v: 0.8 }, { i: 'bombo', t: 2, v: 0.65 })
      if (k === 0) notas.push({ i: 'platillo', t: 0, v: 0.5 })
      if (k % 4 === 3) notas.push(...repique(n >> 2))
      return s.modo === 'fiesta' ? [...notas, ...con(c, 'keytar', 0.9), ...con(c, 'bandoneon', 0.6), ...abajo(c, a, LA_MENOR, 'bandoneon', 0.55)] : [...notas, ...con(c, k < 4 ? 'keytar' : 'bandoneon', 0.95)]
    },
  }
}
function arpegio(voces: readonly number[], k: number, r: Rng): Nota[] {
  const alto = [...voces, voces[0] + 12, voces[1] + 12, voces[2] + 12]
  return Array.from({ length: 8 }, (_, j): Nota => ({ i: 'piano', t: j / 2, m: alto[[0, 2, 4, 5, 3, 6, 4, 2][(j + (k % 2) * 3) % 8] % alto.length], d: 1.8, v: 0.36 + 0.14 * r() }))
}

const OBSTINADOS = [[38, 38, 39, 38, 0, 38, 41, 38], [38, 38, 39, 38, 0, 44, 41, 39], [38, 0, 38, 39, 38, 0, 45, 44], [36, 36, 38, 36, 0, 39, 38, 36]] as const
const FILOS = acordes('Dm Dm Edim Dm Gm Dm C#dim A7b9')
function crearTension(): Tema {
  let voces: number[] = []
  return {
    bpm: 126, swing: 0, nivel: 1.25,
    compas(n, r) {
      const k = n % 8, fase = Math.min(3, Math.floor(n / 8) % 5), a = FILOS[k], o = OBSTINADOS[(Math.floor(n / 4) + fase) % 4], notas: Nota[] = []
      const hueco = n % 32 === 31
      voces = conducir(voces, a, 62, 3)
      for (let j = 0; j < 8; j++) if (o[j] && !(hueco && j > 3)) { notas.push({ i: 'bajo', t: j / 2, m: o[j], d: 0.36, v: j % 4 ? 0.62 : 0.85 }); if (fase > 1 && r() < 0.5) notas.push({ i: 'bajo', t: j / 2 + 0.25, m: o[j], d: 0.18, v: 0.42 }) }
      for (const t of [0, 2]) notas.push({ i: 'sub', t, m: 26, v: 0.6 })
      const pulsos = fase > 1 ? 16 : 8
      for (let j = 0; j < pulsos; j++) if (j % 2 === 0 || r() < 0.7) notas.push({ i: 'tic', t: (j * 4) / pulsos, v: j % 2 ? 0.3 : 0.45 })
      for (let j = 0; j < 16; j++) if (j % 2 === 0 || fase) notas.push({ i: 'escobilla0', t: j / 4, v: (j % 4 === 2 ? 0.6 : 0.34) + 0.06 * fase })
      for (const m of voces) notas.push({ i: 'cuerdas', t: 0, m: m + (k > 5 ? 12 : 0), d: 3.95, v: 0.3 + 0.05 * k * (fase > 0 ? 1 : 0.4) })
      if (fase > 0 && k % 2 === 1) for (const t of [0, 1.5, 3]) for (const m of voces) notas.push({ i: 'bandoneon', t, m: m + 12, d: 0.28, v: t ? 0.72 : 0.9 })
      if (fase > 1) notas.push({ i: 'bombo', t: 0, v: 0.9 }, { i: 'bombo', t: 1.5, v: 0.6 }, { i: 'bombo', t: 3, v: 0.75 }, { i: 'congaSlap', t: 1, v: 0.6 }, { i: 'congaSlap', t: 2.5, v: 0.5 }, { i: 'tumba', t: 3.5, v: 0.6 })
      if (k === 7) notas.push(...repique(n >> 3), { i: 'subida', t: 0, v: 0.5 })
      if (k === 0 && fase) notas.push({ i: 'platillo', t: 0, v: 0.45 })
      return notas
    },
  }
}

export const TEMAS = { titulo: crearPortada, tension: crearTension, persecucion: crearPersecucion, novia: crearBolero, mapa: crearMapa, cierre: crearCierre, manejo: crearManejo, sigilo: crearSigilo } as const
/** Music that comes from a place in the street. */
export const BANDAS = {
  tango: crearTango, folclore: () => crearChacarera(false), cumbia: () => crearCumbia(false), murga: () => crearMurga(false), vals: () => crearVals(false), fiesta: crearFiesta, comparsa: crearComparsa,
} as const
export type Banda = keyof typeof BANDAS
export const CALLES: Record<BarrioId, (noche: boolean) => Tema> = {
  boca: crearCumbia, mataderos: crearChacarera, santelmo: (noche) => (noche ? crearTango() : crearMilonga()), palermo: crearCasa,
  nunez: crearMurga, recoleta: crearVals, madero: crearElectrotango, obelisco: crearFinal,
}
