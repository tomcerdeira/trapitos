import { h, show } from './dom'
import type { HudState } from './types'

/** Bladder: a glass that fills up and empties. */
export function createBladder() {
  const level = h('i')
  const number = h('b.fina')
  const el = h('div.vejiga', { hidden: true, role: 'meter', 'aria-label': 'Vejiga', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('div', {}, level), number)
  return {
    el,
    set(p: HudState['pee']) {
      show(el, !!p)
      if (!p) return
      const n = Math.round(p.full * 100)
      level.style.transform = `translateY(${100 - n}%)`
      if (number.textContent !== `${n}%`) { number.textContent = `${n}%`; el.setAttribute('aria-valuenow', String(n)) }
      el.classList.toggle('apuro', p.watched || (!p.peeing && p.full > 0.85))
    },
  }
}
