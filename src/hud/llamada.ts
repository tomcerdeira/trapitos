import { h, show, text } from './dom'
import type { HudState } from './types'

export function createLlamada(key: string) {
  const what = h('small')
  const who = h('b')
  const says = h('p')
  const answer = h('span.atender', {}, 'Atender', h('kbd.tecla', {}, key))
  const el = h('button.llamada', { type: 'button', hidden: true }, h('span.pantalla', {}, what, who, says, answer))
  return {
    el,
    set(call: HudState['call']) {
      show(el, !!call)
      if (!call) return
      el.classList.toggle('mensaje', !!call.says)
      show(says, !!call.says)
      show(answer, !call.says)
      text(what, call.says ? 'Mensaje' : 'Llamada entrante')
      text(who, call.who)
      text(says, call.says ?? '')
    },
  }
}
