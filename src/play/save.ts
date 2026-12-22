import { type Save, newSave } from '../rules'

const KEY = 'trapitos-v1'

export function loadSave(): Save {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Save> | null
    const base = newSave()
    return raw ? { ...base, ...raw, self: { ...base.self, ...raw.self } } : base
  } catch (e) {
    console.warn('Partida ilegible, arranca de cero', e)
    return newSave()
  }
}
export function writeSave(s: Save): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch (e) { console.warn('No se pudo guardar la partida', e) }
}
