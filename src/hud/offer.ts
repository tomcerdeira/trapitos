import type { Input } from '../core/inputTypes'
import { plata } from '../rules'
import { h } from './dom'
import { pic } from './pics'
import type { OfferAsk } from './types'

/** What you carry on the tray: chosen with 1, 2, 3 or a tap. With no answer, it goes away. */
export function askOffer(host: HTMLElement, q: OfferAsk, input: Input | null): { done: Promise<number | null>; finish(i: number | null): void; poll(): void } {
  const keys = new AbortController()
  let resolve: (i: number | null) => void
  const done = new Promise<number | null>((ok) => { resolve = ok })
  let over = false
  const bar = h('i')
  bar.style.animationDuration = `${q.seconds}s`
  const title = q.title ?? '¿Qué le ofrecés?'
  const box = h('div.bandeja', { role: 'group', 'aria-label': title }, h('p', {}, title),
    h('div', {}, ...q.options.map((o, i) => h('button', { type: 'button', onclick: () => finish(i) }, h('kbd.tecla', {}, String(i + 1)), o.pic ? pic(o.pic) : null, h('b.fina', {}, o.name), h('span', {}, plata(o.price))))), h('u', {}, bar))
  host.append(box)
  const timer = setTimeout(() => finish(null), q.seconds * 1000)
  function finish(i: number | null) {
    if (over || (i !== null && !q.options[i])) return
    over = true
    clearTimeout(timer)
    keys.abort()
    box.remove()
    resolve(i)
  }
  addEventListener('keydown', (e) => { if (!e.repeat && ['1', '2', '3'].includes(e.key)) finish(Number(e.key) - 1) }, { signal: keys.signal })
  return { done, finish, poll: () => { if (q.valid?.() === false) finish(null); (['precio1', 'precio2', 'precio3'] as const).forEach((a, i) => { if (input?.pressed(a)) finish(i) }) } }
}
