import { logradas } from '../hazanas'
import { heredar } from '../imperio'
import { VESTIR, vestirPara } from '../ropa'
import { type BarrioId, type Save, newSave } from '../rules'
import { inherited } from './tutorial'

const KEY = 'trapitos-v1'
/** The text this tab read or wrote last. Any other text is from another tab. */
let mine: string | null = null
type Raw = Partial<Save> & { ayudantes?: BarrioId[] }

/** Saves from before the feats: what they already reached counts, with no message. */
const withFeats = (s: Save, old: boolean): Save => old ? { ...s, hazanas: logradas(s, new Date()) } : s

export function loadSave(): Save {
  try {
    mine = localStorage.getItem(KEY)
    const found = JSON.parse(mine ?? 'null') as Raw | null
    const base = newSave()
    if (!found) return base
    const { ayudantes = [], ...raw } = found
    const save: Save = { ...base, esquinas: heredar(ayudantes), novedad: 0, tutorial: inherited(raw.total ?? 0, raw.owned?.length ?? 1), desafios: raw.daily ? [raw.daily] : [], ...raw, self: { ...base.self, ...raw.self }, volumen: { ...base.volumen, ...raw.volumen } }
    if (raw.ropa) return withFeats(save, !raw.hazanas)
    // Save from before the clothes: already has what its barrios require.
    const dressed = { ...save, ropa: [...new Set(save.owned.flatMap((b) => VESTIR[b]))] }
    return withFeats({ ...dressed, puesta: vestirPara(dressed, save.owned.at(-1) ?? 'boca') }, !raw.hazanas)
  } catch (e) {
    console.warn('Partida ilegible, arranca de cero', e)
    return newSave()
  }
}
export function takenOver(): boolean {
  try { const now = localStorage.getItem(KEY); return now !== null && now !== mine } catch { return false }
}
export function writeSave(s: Save): 'bien' | 'ajena' | 'falla' {
  if (takenOver()) return 'ajena'
  try {
    const next = JSON.stringify(s)
    localStorage.setItem(KEY, next)
    mine = next
    return 'bien'
  } catch (e) { console.warn('No se pudo guardar la partida', e); return 'falla' }
}
