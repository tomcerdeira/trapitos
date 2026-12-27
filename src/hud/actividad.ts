import { h } from './dom'
import type { Hud } from './types'

const KEPT = 5

type Tone = Parameters<Hud['shout']>[1]
interface Actividad { el: HTMLElement; add(title: string, line?: string, tone?: Tone | 'voz'): void; clear(): void }

export function createActividad(): Actividad {
  const el = h('ul.actividad', { 'aria-label': 'Actividad' })
  let last = ''
  return {
    el,
    add(title, line = '', tone = 'voz') {
      const key = `${title}\n${line}`
      if (key === last) return
      last = key
      el.prepend(h(`li.${tone === 'plata' ? 'plata-t' : tone}`, {}, !!title && h('b', {}, title), title && line ? ' ' : null, line || null))
      while (el.children.length > KEPT) el.lastElementChild!.remove()
    },
    clear() { last = ''; el.replaceChildren() },
  }
}
