import type { Input } from '../core/inputTypes'
import { plata } from '../rules'
import { h } from './dom'
import { pic } from './pics'
import type { OfferAsk } from './types'

const MAX_STEP = 0.25

/** What you carry on the tray: chosen with 1, 2, 3 or a tap. With no answer, it goes away. */
export function askOffer(host: HTMLElement, q: OfferAsk, input: Input | null): { done: Promise<number | null>; finish(i: number | null): void; poll(): void } {
  const keys = new AbortController()
  let resolve: (i: number | null) => void
  const done = new Promise<number | null>((ok) => { resolve = ok })
  let over = false
  const bar = h('i')
  let left = q.seconds
  let last = performance.now()
  const title = q.title ?? '¿Qué le ofrecés?'
  const box = h(q.options.some((o) => o.price !== undefined) ? 'div.bandeja' : 'div.bandeja.dichos', { role: 'group', 'aria-label': title }, h('p', {}, title),
    h('div', {}, ...q.options.map((o, i) => h('button', { type: 'button', onclick: () => finish(i) }, h('kbd.tecla', {}, String(i + 1)), o.pic ? pic(o.pic) : null, h('b.fina', {}, o.name), o.price === undefined ? null : h('span', {}, plata(o.price))))), h('u', {}, bar))
  host.append(box)
  function finish(i: number | null) {
    if (over || (i !== null && !q.options[i])) return
    over = true
    keys.abort()
    box.remove()
    resolve(i)
  }
  addEventListener('keydown', (e) => { if (!e.repeat && !host.classList.contains('fuera') && ['1', '2', '3'].includes(e.key)) finish(Number(e.key) - 1) }, { signal: keys.signal })
  /** Runs once per frame of play. The gap of a pause does not count. */
  function poll() {
    const now = performance.now()
    left -= Math.min(MAX_STEP, (now - last) / 1000)
    last = now
    bar.style.transform = `scaleX(${Math.max(0, left / q.seconds)})`
    if (left <= 0 || q.valid?.() === false) return finish(null)
    ;(['precio1', 'precio2', 'precio3'] as const).forEach((a, i) => { if (input?.pressed(a)) finish(i) })
  }
  return { done, finish, poll }
}
