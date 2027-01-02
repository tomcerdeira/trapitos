import './shouts.css'
import type { GameId } from '../online/socket'
import { clamp, h, show, text } from './dom'
import { KEY } from './prompts'

/** The room server sends the place in this list, so add new ones at the end and change SHOUTS there too. */
export const SHOUTS: Record<GameId, readonly string[]> = {
  'copa-la-cuadra': ['¡Vamos al medio!', '¡Cuidado atrás!', '¡Bien ahí!', '¡A llorar a la llorería!'],
  'captura-el-trapo': ['¡Pasala!', '¡Cuidá el palo!', '¡Bien ahí!', '¡A llorar a la llorería!'],
  'el-ultimo-en-la-calle': ['¡Todos contra ese!', '¡Cuidado atrás!', '¡Bien ahí!', '¡A llorar a la llorería!'],
}
export const SHOUT_KEYS = ['precio1', 'precio2', 'precio3', 'precio4'] as const
const SHOWN_MS = 2600
const EDGE = { x: 110, top: 70, bottom: 90 }

interface Spot { x: number; y: number; behind: boolean }

export function createShouts(lines: readonly string[], send: (id: number) => void) {
  const menu = h('div.gritos', { hidden: true, id: 'gritos' })
  const button = h('button.btn', { type: 'button', hidden: true, 'aria-expanded': 'false', 'aria-controls': 'gritos', onclick: () => open(!!menu.hidden) }, 'Gritar', h('kbd.tecla', {}, KEY.usar))
  const bubbles = h('div.globos')
  const live = new Map<number, { el: HTMLElement; until: number }>()

  function open(on: boolean) {
    show(menu, on)
    button.setAttribute('aria-expanded', String(on))
  }
  function pick(id: number) {
    open(false)
    send(id)
  }
  function drop(seat: number) {
    live.get(seat)?.el.remove()
    live.delete(seat)
  }
  menu.append(...lines.map((line, i) => h('button', { type: 'button', onclick: () => pick(i) }, h('kbd.tecla', {}, KEY[SHOUT_KEYS[i]]), line)))

  return {
    button,
    menu,
    bubbles,
    pick,
    toggle() { open(!!menu.hidden) },
    offer(on: boolean) {
      show(button, on)
      if (!on) open(false)
    },
    add(seat: number, what: string | undefined, name: string, color?: string) {
      if (!what) return
      drop(seat)
      const who = h('b'), line = h('span')
      who.textContent = name // a name is never translated
      text(line, what)
      const el = h('p', { role: 'status', hidden: true }, who, line)
      if (color) el.style.setProperty('--equipo', color)
      bubbles.append(el)
      live.set(seat, { el, until: performance.now() + SHOWN_MS })
    },
    place(at: (seat: number) => Spot | null) {
      for (const [seat, { el, until }] of live) {
        if (performance.now() > until) { drop(seat); continue }
        const spot = at(seat)
        show(el, !!spot)
        if (!spot) continue
        const x = clamp(spot.behind ? innerWidth - spot.x : spot.x, EDGE.x, innerWidth - EDGE.x)
        const y = spot.behind ? innerHeight - EDGE.bottom : clamp(spot.y, EDGE.top, innerHeight - EDGE.bottom)
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`
      }
    },
    clear() { for (const seat of [...live.keys()]) drop(seat) },
  }
}
