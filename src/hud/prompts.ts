import type { Action, Input } from '../core/inputTypes'
import { h, show, text } from './dom'
import type { HudState } from './types'

/** Solo para dibujar la tecla: quien manda es src/core/input.ts. */
const KEY: Record<Action, string> = {
  silbar: 'Q', usar: 'E', ahi: 'Espacio', correr: 'Shift', latigazo: 'F', mapa: 'M', telefono: 'Tab',
  pausa: 'Esc', foto: 'P', precio1: '1', precio2: '2', precio3: '3',
}
const ACTIONS = Object.keys(KEY) as Action[]

export interface Prompts { pc: HTMLElement; thumbs: HTMLElement; extras: HTMLElement; bind(i: Input): void; set(p: HudState['prompts']): void; glow(a: Action | null): void }

export function createPrompts(): Prompts {
  const pc = h('div.acciones-pc')
  // Un botón fijo por acción: Input.bind no tiene cómo soltarse.
  const buttons = new Map(ACTIONS.map((a) => [a, h('button', { type: 'button', hidden: true })]))
  const thumbs = h('div.dedos', {}, ...buttons.values())
  const extra = (label: string) => h('button', { type: 'button' }, label)
  const always = { telefono: extra('Celu'), foto: extra('Foto'), pausa: extra('Pausa') }
  always.telefono.className = always.foto.className = 'prescinde'
  const extras = h('div.extras', {}, ...Object.values(always))
  let last = ''

  return {
    glow(a) { for (const [k, el] of buttons) el.classList.toggle('late-ahora', k === a) },
    pc, thumbs, extras,
    bind(input) {
      for (const [a, el] of buttons) input.bind(el, a)
      for (const [a, el] of Object.entries(always)) input.bind(el, a as Action)
    },
    set(list) {
      const key = list.map((p) => `${p.action}:${p.label}`).join('|')
      if (key === last) return
      last = key
      pc.replaceChildren(...[...list].reverse().map((p) => h('div', { class: p === list[0] ? 'uno' : '' }, h('span', {}, p.label), h('kbd.tecla', {}, KEY[p.action]))))
      const thumbList = list.filter((p) => !(p.action in always) && p.action !== 'mapa').slice(0, 4)
      for (const [a, el] of buttons) {
        const i = thumbList.findIndex((p) => p.action === a)
        show(el, i >= 0)
        if (i < 0) continue
        el.dataset.p = String(i)
        text(el, thumbList[i].label)
      }
    },
  }
}
