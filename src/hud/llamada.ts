import { h, show, text } from './dom'
import type { HudState } from './types'

export function createLlamada(key: string) {
  const who = h('b')
  const el = h('button.llamada', { type: 'button', hidden: true },
    h('span.pantalla', {}, h('small', {}, 'Llamada entrante'), who, h('span.atender', {}, 'Atender', h('kbd.tecla', {}, key))))
  return {
    el,
    set(caller: HudState['call']) {
      show(el, !!caller)
      if (caller) text(who, caller)
    },
  }
}
