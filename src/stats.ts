import { type EventName, EVENTS } from './events'
import { device } from './hud/dom'
import { mias } from './imperio'
import { origin } from './origen'
import { finished } from './play/tutorial'
import type { Save } from './rules'

const KEY = 'trapitos-cuenta'
interface Sent { day: string; events: readonly EventName[] }

const today = () => new Date().toDateString()

/** null: no storage. Then nothing is counted, or each visit would count again. */
function load(): Sent | null {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Sent> | null
    return { day: typeof raw?.day === 'string' ? raw.day : '', events: Array.isArray(raw?.events) ? raw.events : [] }
  } catch (e) { console.warn('No se cuenta nada', e); return null }
}
let sent = load()

/** Steps wait here, so several go in one request. They are saved only when sent: a page that dies counts them again. */
const WAIT_MS = 30_000
let waiting: EventName[] = []
let timer = 0

function send(more: readonly EventName[], keep: Sent) {
  const events = [...waiting, ...more]
  waiting = []
  clearTimeout(timer)
  timer = 0
  try { localStorage.setItem(KEY, JSON.stringify(keep)) } catch (e) { console.warn('No se cuenta nada', e); sent = null; return }
  sent = keep
  if (events.length && import.meta.env.PROD) navigator.sendBeacon('/api/stats', JSON.stringify(events))
}

const reached = (s: Save): EventName[] => EVENTS.filter((e) => {
  const [what, n] = e.split('-')
  switch (what) {
    case 'cobra': return s.total > 0
    case 'termina': return finished(s)
    case 'dia': return s.day >= Number(n)
    case 'barrio': return s.owned.length >= Number(n)
    case 'vende': return s.cosas.length > 0
    case 'ropa': return s.ropa.some((id) => id !== 'navidad')
    case 'desafio': return s.daily !== null
    case 'gente': return mias(s).length >= Number(n)
    case 'traicion': return s.esquinas.some((c) => c.contra && c.quien !== null)
    case 'banda': return s.esquinas.some((c) => c.contra && c.quien === null)
    case 'racha': return s.racha >= Number(n)
    default: return false
  }
})

export function countVisit(s: Save): void {
  if (!sent || sent.day === today()) return
  const first = !sent.day
  const fresh = first && s.total === 0 && s.day === 1
  send(fresh ? ['nuevo', device.touch ? 'celular' : 'compu', origin()] : ['vuelve'], { day: today(), events: first ? [...reached(s), ...(fresh ? [] : ['juega' as const])] : sent.events })
}

const PLAYING = 'trapitos-jugando'
const mark = () => { try { sessionStorage.setItem(PLAYING, '1') } catch (e) { console.warn('No se cuentan las recargas', e) } }
const unmark = () => { try { sessionStorage.removeItem(PLAYING) } catch (e) { console.warn('No se cuentan las recargas', e) } }
const backAgain = (e: PageTransitionEvent) => { if (e.persisted) mark() }

/** From here on, a page that ends without pagehide was killed by the browser. */
export function watchReload(): void {
  mark()
  addEventListener('pagehide', unmark)
  addEventListener('pageshow', backAgain)
}

/** Counts each time, not once per browser: the number must fall when the game uses less memory. */
export function countReload(): void {
  try { if (sent && sessionStorage.getItem(PLAYING)) send(['recarga'], sent) } catch (e) { console.warn('No se cuentan las recargas', e) }
  unmark()
}

export function countProgress(s: Save): void { count(...reached(s)) }

/** Each step counts once per browser. No name, no id: only the step leaves the browser. */
export function count(...events: EventName[]): void {
  if (!sent) return
  const fresh = events.filter((e) => !sent!.events.includes(e))
  if (!fresh.length) return
  sent = { ...sent, events: [...sent.events, ...fresh] }
  waiting = [...waiting, ...fresh]
  timer ||= setTimeout(flush, WAIT_MS)
}

function flush() { if (sent && waiting.length) send([], sent) }
addEventListener('pagehide', flush)
document.addEventListener('visibilitychange', () => { if (document.hidden) flush() })
