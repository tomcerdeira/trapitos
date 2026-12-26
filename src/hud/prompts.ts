import type { Action, Input } from '../core/inputTypes'
import { h, show, text } from './dom'
import type { HudState } from './types'

export const KEY: Record<Action, string> = {
  silbar: 'Q', usar: 'E', ahi: 'Espacio', correr: 'Shift', latigazo: 'F', mapa: 'M', telefono: 'Tab',
  pausa: 'Esc', foto: 'P', precio1: '1', precio2: '2', precio3: '3', precio4: '4', mirar: 'V',
}
type Fija = 'telefono' | 'mapa' | 'foto' | 'pausa'
const LABEL: Record<Fija, string> = { telefono: 'Celu', mapa: 'Mapa', foto: 'Foto', pausa: 'Pausa' }
const ACTIONS = Object.keys(KEY) as Action[]

export interface Prompts { pc: HTMLElement; thumbs: HTMLElement; extras: HTMLElement; bind(i: Input): void; set(p: HudState['prompts']): void; glow(a: Action | null): void; news(n: HudState['news']): void; phoneless(on: boolean): void }

export function createPrompts(): Prompts {
  const now = h('section')
  const fixed = Object.fromEntries((['telefono', 'mapa', 'foto', 'pausa'] as const).map((a) => [a, h('span', {}, h('kbd.tecla', {}, KEY[a]), LABEL[a])])) as Record<Fija, HTMLElement>
  const pc = h('div.acciones-pc', {}, now, h('p.siempre', {}, ...Object.values(fixed)))
  const buttons = new Map(ACTIONS.map((a) => [a, h('button', { type: 'button', hidden: true })]))
  const thumbs = h('div.dedos', {}, ...buttons.values())
  const extra = (label: string) => h('button', { type: 'button' }, label)
  const always = { telefono: extra('Celu'), mapa: extra('Mapa'), foto: extra('Foto'), pausa: extra('Pausa') }
  for (const a of ['telefono', 'mapa', 'foto'] as const) { always[a].className = 'prescinde'; always[a].dataset.a = a }
  const extras = h('div.extras', {}, ...Object.values(always))
  let last = ''

  return {
    glow(a) { for (const [k, el] of [...buttons, ...Object.entries(always)]) el.classList.toggle('late-ahora', k === a) },
    news(n) { for (const a of ['telefono', 'mapa'] as const) for (const el of [fixed[a], always[a]]) el.classList.toggle('hay', !!n?.[a]) },
    phoneless(on) { extras.classList.toggle('sin-celu', on) },
    pc, thumbs, extras,
    bind(input) {
      for (const [a, el] of buttons) input.bind(el, a)
      for (const [a, el] of Object.entries(always)) input.bind(el, a as Action)
    },
    set(list) {
      const key = list.map((p) => `${p.action}:${p.label}:${p.thumb}`).join('|')
      if (key === last) return
      last = key
      const keys = list.filter((p) => !p.thumb)
      now.replaceChildren(...[...keys].reverse().map((p) => h('div', { class: p === keys[0] ? 'uno' : '' }, h('span', {}, p.label), h('kbd.tecla', {}, KEY[p.action]))))
      const thumbList = list.filter((p) => !(p.action in always)).slice(0, 4)
      for (const [a, el] of buttons) {
        const i = thumbList.findIndex((p) => p.action === a)
        show(el, i >= 0)
        if (i < 0) continue
        el.dataset.p = String(thumbList[i].thumb ? Math.max(1, i) : i)
        text(el, thumbList[i].label)
      }
    },
  }
}
