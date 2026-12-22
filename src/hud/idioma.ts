import { EN, PATTERNS } from './en'

const KEY = 'trapitos-idioma'
const CACHE_MAX = 2000

function chosen(): 'es' | 'en' {
  try {
    const saved = localStorage.getItem(KEY)
    if (saved === 'es' || saved === 'en') return saved
  } catch (e) { console.warn('No se pudo leer el idioma', e) }
  return navigator.language.startsWith('es') ? 'es' : 'en'
}

/** Idioma de los menús. El audio y lo que dicen los conductores quedan en castellano. */
export const LANG = chosen()
document.documentElement.lang = LANG === 'es' ? 'es-AR' : 'en'

/** Solo en desarrollo: lo que se mostró sin traducción. */
const missing: Set<string> | null = LANG === 'en' && import.meta.env.DEV ? new Set() : null
if (missing) (window as Window & { __sinEN?: Set<string> }).__sinEN = missing

function lookup(s: string): string {
  if (Object.hasOwn(EN, s)) return EN[s]
  for (const [re, fn] of PATTERNS) {
    const m = re.exec(s)
    if (m) return fn(...m.slice(1).map((g) => (g === undefined ? '' : g === s ? g : t(g))))
  }
  if (/\p{L}/u.test(s)) missing?.add(s)
  return s
}

const cache = new Map<string, string>()

/** Traduce un texto en castellano. Lo que no está en la tabla sale igual. */
export function t(s: string): string {
  if (LANG === 'es') return s
  let out = cache.get(s)
  if (out !== undefined) return out
  // En inglés los miles van con coma.
  out = lookup(s).replace(/\$\d{1,3}(?:\.\d{3})+/g, (n) => n.replaceAll('.', ','))
  if (cache.size >= CACHE_MAX) cache.clear()
  cache.set(s, out)
  return out
}

export function switchLang(): void {
  try { localStorage.setItem(KEY, LANG === 'es' ? 'en' : 'es') } catch (e) { console.warn('No se pudo guardar el idioma', e) }
  location.reload()
}
