import './perdidas.css'
import { type Save, perdidasHoy } from '../rules'
import type { Llamado } from '../sabor'
import { h } from './dom'
import { pic } from './pics'

export function perdidasPage(s: Save, back: (c: Llamado) => void): HTMLElement {
  const list = perdidasHoy(s)
  return h('div.lista', { 'data-scroll': true }, h('h2', {}, 'Llamadas'), list.length
    ? h('ul.perdidas', {}, ...list.map(({ call }) => h('li', {},
      h('div.quien', {}, h('b', {}, call.who), h('small', {}, 'Llamada perdida')),
      h('button.compra', { type: 'button', 'data-id': `llama-${call.who}`, onclick: () => back(call) }, h('b', {}, 'Llamar'), h('span.lector', {}, call.who)))))
    : h('div.vacio.perdidas', {}, pic('celu'), h('p', {}, 'No tenés llamadas perdidas.')))
}
