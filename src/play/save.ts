import { VESTIR, vestirPara } from '../ropa'
import { type Save, newSave } from '../rules'

const KEY = 'trapitos-v1'

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Save> | null
    const base = newSave()
    if (!raw) return base
    const save = { ...base, ...raw, self: { ...base.self, ...raw.self } }
    if (raw.ropa) return save
    // Partida de antes de la ropa: ya tiene lo que piden sus barrios.
    const dressed = { ...save, ropa: [...new Set(save.owned.flatMap((b) => VESTIR[b]))] }
    return { ...dressed, puesta: vestirPara(dressed, save.owned.at(-1) ?? 'boca') }
  } catch (e) {
    console.warn('Partida ilegible, arranca de cero', e)
    return newSave()
  }
}
export function writeSave(s: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) { console.warn('No se pudo guardar la partida', e) }
}
