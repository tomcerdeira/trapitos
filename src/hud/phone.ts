import { type Barrio, SELF_EFFECT, SELF_UPS, SPOT_EFFECT, SPOT_UPS, type Save, type SelfUp, type Upgrade, barrioById, plata, spotOf, upCost } from '../rules'
import { type Prenda, ROPA, VESTIR, juntar } from '../ropa'
import { COSAS, type Cosa, abierta } from '../ventas'
import { h } from './dom'
import type { Sheets } from './sheet'
import type { Hud } from './types'

type Actions = Parameters<Hud['phone']>[2]
type Tab = 'ropa' | 'cosa' | 'self' | 'spot'
const TABS: [Tab, string][] = [['ropa', 'Ropa'], ['cosa', 'Para ofrecer'], ['self', 'Mañas'], ['spot', 'Cuadra']]
/** What you have before buying the first upgrade. */
const FIRST: Partial<Record<SelfUp, string>> = { trapo: 'Trapo roto', llantas: 'Alpargatas' }

const item = (id: string, name: string, tag: string, note: string, button: HTMLElement, extra: HTMLElement | false = false) => {
  button.dataset.id = id
  return h('li', {}, h('div', {}, h('b', {}, name), h('em', {}, tag), h('p', {}, note), extra), button)
}
const buyButton = (cost: number, money: number, what: string, onclick: () => void) => h('button.compra', { type: 'button', disabled: money < cost, onclick }, h('b', {}, plata(cost)), what)

function upgrade(u: Upgrade<string>, level: number, cost: number, money: number, effect: string, buy: () => void) {
  const max = level >= u.levels.length
  const button = max ? h('button.compra', { type: 'button', disabled: true }, 'Al máximo') : buyButton(cost, money, u.levels[level], buy)
  return item(u.id, u.name, level ? u.levels[level - 1] : FIRST[u.id as SelfUp] ?? 'Sin mejora', effect, button,
    h('div.nivel', { role: 'img', 'aria-label': `Nivel ${level} de ${u.levels.length}` }, ...u.levels.map((_, i) => h('i', { class: i < level ? 'on' : '' }))))
}
function clothes(r: Prenda, save: Save, a: Actions) {
  const own = save.ropa.includes(r.id)
  const on = save.puesta[r.zona] === r.id
  const where = Object.entries(VESTIR).filter(([, list]) => list.includes(r.id)).map(([id]) => barrioById(id as Barrio['id']).name)
  const button = own ? h('button.compra.suave', { type: 'button', onclick: () => a.wear(r.id) }, on ? 'Sacarse' : 'Ponerse') : buyButton(r.cost, save.money, 'Comprar', () => a.buy('ropa', r.id))
  return item(r.id, r.name, on ? 'Puesta' : own ? 'En el bolso' : '', r.note, button, h('p.donde', {}, `La piden en ${juntar(where)}.`))
}
function goods(c: Cosa, save: Save, a: Actions) {
  const own = save.cosas.includes(c.id)
  const open = abierta(save, c)
  const button = own ? h('button.compra', { type: 'button', disabled: true }, 'La llevás')
    : open ? buyButton(c.cost, save.money, 'Comprar', () => a.buy('cosa', c.id))
    : h('button.compra', { type: 'button', disabled: true }, `Con ${c.barrios} barrios`)
  return item(c.id, c.name, own ? 'En la bandeja' : '', c.note, button)
}

export function createPhone(sheets: Sheets): Hud['phone'] {
  let tab: Tab = 'ropa'
  const render = (save: Save, barrio: Barrio, a: Actions, open?: Tab) => {
    tab = open ?? tab
    const spot = spotOf(save, barrio.id)
    const own = save.owned.includes(barrio.id)
    const solapa = ([t, label]: [Tab, string]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === t), 'data-id': `tab-${t}`, onclick: () => { tab = t; render(save, barrio, a) } }, label)
    const self = (ids: SelfUp[]) => SELF_UPS.filter((u) => ids.includes(u.id)).map((u) => upgrade(u, save.self[u.id], upCost(u, save.self[u.id]), save.money, SELF_EFFECT[u.id], () => a.buy('self', u.id)))
    const rows: Record<Tab, () => HTMLElement[]> = {
      ropa: () => [...self(['trapo', 'llantas']), ...ROPA.map((r) => clothes(r, save, a))],
      cosa: () => COSAS.map((c) => goods(c, save, a)),
      self: () => self(['labia', 'mate', 'silbato']),
      spot: () => SPOT_UPS.map((u) => upgrade(u, spot[u.id], upCost(u, spot[u.id], barrio.mult), save.money, SPOT_EFFECT[u.id], () => a.buy('spot', u.id))),
    }
    const intro: Partial<Record<Tab, string>> = { ropa: 'Cada barrio pide su ropa. Cada prenda suma 3% de propina.', cosa: 'Se compra una vez. Después ofrecés con la E a quien estaciona o espera en la calle.' }
    const list = tab === 'spot' && !own
      ? h('p.vacio.lista', {}, 'Primero tenés que copar esta cuadra.')
      : h('ul.lista', { 'data-scroll': true }, ...(intro[tab] ? [h('li.intro', {}, intro[tab]!)] : []), ...rows[tab]())
    sheets.show({ kind: `celu-${tab}`, label: 'Celu', side: true, onEsc: a.close, toggle: 'Tab' }, h('section.hoja.celu', {},
      h('div.estado', { 'aria-hidden': 'true' }, h('span', {}, barrio.name), h('span', {}, `Día ${save.day}`)),
      h('div.cabeza', {}, h('h2.fina', {}, 'Kiosco'), h('b.fina', {}, plata(save.money))),
      h('div.solapas', { role: 'tablist' }, ...TABS.map(solapa)),
      list,
      h('button.btn.cierra', { type: 'button', onclick: a.close }, 'Guardar el celu')))
  }
  return render
}
