import type { Meta } from '../ropa'
import { h, show, text } from './dom'

/** "Mataderos: $12.000 de $60.000" with its bar. */
export function metaLine(): { el: HTMLElement; set(m: Meta | null): void } {
  const what = h('span')
  const fill = h('i')
  const el = h('div.meta', { hidden: true }, what, h('div', { 'aria-hidden': 'true' }, fill))
  return {
    el,
    set(m) {
      show(el, !!m)
      if (!m) return
      text(what, m.text)
      fill.style.width = `${m.k * 100}%`
    },
  }
}
