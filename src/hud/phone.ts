import { type Barrio, SELF_EFFECT, SELF_UPS, SPOT_EFFECT, SPOT_UPS, type Save, type SelfUp, type SpotUp, type Upgrade, plata, spotOf, upCost } from '../rules'
import { h } from './dom'
import type { Sheets } from './sheet'
import type { Hud } from './types'

type Actions = Parameters<Hud['phone']>[2]
type Tab = 'self' | 'spot'

function row(u: Upgrade<string>, level: number, cost: number, money: number, effect: string, id: string, buy: () => void) {
  const max = level >= u.levels.length
  const info = h('div', {},
    h('b', {}, u.name), h('em', {}, level ? u.levels[level - 1] : 'Sin mejora'), h('p', {}, effect),
    h('div.nivel', { role: 'img', 'aria-label': `Nivel ${level} de ${u.levels.length}` }, ...u.levels.map((_, i) => h('i', { class: i < level ? 'on' : '' }))))
  const button = h('button.compra', { type: 'button', disabled: max || money < cost, 'data-id': id, onclick: buy },
    ...(max ? ['Al máximo'] : [h('b', {}, plata(cost)), u.levels[level]]))
  return h('li', {}, info, button)
}

export function createPhone(sheets: Sheets): Hud['phone'] {
  let tab: Tab = 'self'
  const render = (save: Save, barrio: Barrio, a: Actions) => {
    const spot = spotOf(save, barrio.id)
    const own = save.owned.includes(barrio.id)
    const pick = (t: Tab) => () => { tab = t; render(save, barrio, a) }
    const solapa = (t: Tab, label: string) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === t), 'data-id': `tab-${t}`, onclick: pick(t) }, label)
    const rows = tab === 'self'
      ? SELF_UPS.map((u) => row(u, save.self[u.id], upCost(u, save.self[u.id]), save.money, SELF_EFFECT[u.id], u.id, () => a.buy('self', u.id as SelfUp)))
      : SPOT_UPS.map((u) => row(u, spot[u.id], upCost(u, spot[u.id], barrio.mult), save.money, SPOT_EFFECT[u.id], u.id, () => a.buy('spot', u.id as SpotUp)))
    const list = tab === 'spot' && !own
      ? h('p.vacio.lista', {}, 'Primero tenés que copar esta cuadra.')
      : h('ul.lista', { 'data-scroll': true }, ...rows)
    sheets.show({ kind: `celu-${tab}`, label: 'Mejoras', side: true, onEsc: a.close }, h('section.hoja.celu', {},
      h('div.estado', { 'aria-hidden': 'true' }, h('span', {}, 'Kiosco'), h('span', {}, `Día ${save.day}`)),
      h('div.cabeza', {}, h('h2.fina', {}, 'Mejoras'), h('b.fina', {}, plata(save.money))),
      h('div.solapas', { role: 'tablist' }, solapa('self', 'Vos'), solapa('spot', `Tu cuadra en ${barrio.name}`)),
      list,
      h('button.btn.cierra', { type: 'button', onclick: a.close }, 'Guardar el celu')))
  }
  return render
}
