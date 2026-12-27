import './phone.css'
import { type Barrio, SELF_EFFECT, SELF_UPS, SPOT_EFFECT, SPOT_UPS, type Save, type SelfUp, type Upgrade, barrioById, perdidasHoy, plata, spotOf, upCost } from '../rules'
import type { Lugar } from '../imperio'
import type { Llamado } from '../sabor'
import { type Prenda, ROPA, VESTIR, juntar } from '../ropa'
import { BOTIN, COSAS, type Botin, type Cosa, abierta } from '../ventas'
import { withBackup } from '../backup'
import { h } from './dom'
import { fitting } from './fitting'
import { albumCover, albumName, scrapbook } from './scrapbook'
import { gentePage } from './gente'
import { perdidasPage } from './perdidas'
import { pic, placeUrl } from './pics'
import type { Sheets } from './sheet'
import type { Compra, Hud } from './types'

type Actions = Parameters<Hud['phone']>[2]
type Shop = Exclude<Compra, 'gente'>
interface Button { text: string; what?: string; soft?: boolean; onclick?: () => void }
interface Item { id: string; name: string; tag: string; note: string; pic: string; button: Button; where?: string; levels?: { names: string[]; at: number } }

const SHOPS: Record<Shop, { name: string; pic: string; intro?: string }> = {
  ropa: { name: 'Ropa', pic: 'app-ropa', intro: 'Cada barrio pide su ropa. Cada prenda suma 3% de propina.' },
  cosa: { name: 'Para ofrecer', pic: 'chupetines', intro: 'Se compra una vez. Después ofrecés con la E a quien estaciona o espera en la calle.' },
  self: { name: 'Mañas', pic: 'mate-2' },
  spot: { name: 'Cuadra', pic: 'conos-1' },
}
const FIRST: Partial<Record<SelfUp, string>> = { trapo: 'Trapo roto', llantas: 'Alpargatas' }

export const price = (cost: number, money: number, what: string, buy: () => void): Button => ({ text: plata(cost), what, onclick: money < cost ? undefined : buy })

function upgrade(u: Upgrade<string>, at: number, cost: number, money: number, note: string, buy: () => void): Item {
  const names = u.levels
  const max = at >= names.length
  return {
    id: u.id, name: u.name, note, tag: at ? names[at - 1] : FIRST[u.id as SelfUp] ?? 'Sin mejora', levels: { names, at },
    pic: levelPic(u.id, names.length, Math.min(at + 1, names.length)),
    button: max ? { text: 'Al máximo' } : price(cost, money, names[at], buy),
  }
}
const levelPic = (id: string, of: number, n: number) => of > 1 ? `${id}-${n}` : id

function garment(r: Prenda, save: Save, a: Actions): Item {
  const own = save.ropa.includes(r.id)
  const on = save.puesta[r.zona] === r.id
  const where = Object.entries(VESTIR).filter(([, list]) => list.includes(r.id)).map(([id]) => barrioById(id as Barrio['id']).name)
  return {
    id: r.id, name: r.name, note: r.note, pic: r.id, tag: on ? 'Puesta' : own ? 'En el bolso' : '', where: r.regalo ?? `La piden en ${juntar(where)}.`,
    button: own ? { text: on ? 'Sacarse' : 'Ponerse', soft: true, onclick: () => a.wear(r.id) } : price(r.cost, save.money, 'Comprar', () => a.buy('ropa', r.id)),
  }
}
function goods(c: Cosa, save: Save, a: Actions): Item {
  const own = save.cosas.includes(c.id)
  return {
    id: c.id, name: c.name, note: c.note, pic: c.id, tag: own ? 'En la bandeja' : '',
    button: own ? { text: 'La llevás' } : abierta(save, c) ? price(c.cost, save.money, 'Comprar', () => a.buy('cosa', c.id)) : { text: `Con ${c.barrios} barrios` },
  }
}
function stolen(b: Botin, save: Save): Item {
  const n = save.botin.filter((id) => id === b.id).length
  return { id: b.id, name: b.name, note: b.note, pic: b.id, tag: n > 1 ? `x${n}` : 'Del vidrio roto', button: { text: 'Se vende una vez' } }
}

function stock(shop: Shop, save: Save, barrio: Barrio, a: Actions): Item[] {
  const spot = spotOf(save, barrio.id)
  const self = (ids: SelfUp[]) => SELF_UPS.filter((u) => ids.includes(u.id)).map((u) => upgrade(u, save.self[u.id], upCost(u, save.self[u.id]), save.money, SELF_EFFECT[u.id], () => a.buy('self', u.id)))
  if (shop === 'ropa') return [...self(['trapo', 'llantas']), ...ROPA.filter((r) => !r.regalo || save.ropa.includes(r.id)).map((r) => garment(r, save, a))]
  if (shop === 'cosa') return [...BOTIN.filter((b) => save.botin.includes(b.id)).map((b) => stolen(b, save)), ...COSAS.map((c) => goods(c, save, a))]
  if (shop === 'self') return self(['labia', 'mate', 'silbato'])
  if (!save.owned.includes(barrio.id)) return []
  return SPOT_UPS.map((u) => upgrade(u, spot[u.id], upCost(u, spot[u.id], barrio.mult), save.money, SPOT_EFFECT[u.id], () => a.buy('spot', u.id)))
}

export const buyButton = ({ id, name, button: b }: Pick<Item, 'id' | 'name' | 'button'>) => h(b.soft ? 'button.compra.suave' : 'button.compra', { type: 'button', disabled: !b.onclick, 'data-id': id, ...(b.onclick && { onclick: b.onclick }) },
  h('b', {}, b.text), b.what ? h('span', {}, b.what) : null, h('span.lector', {}, name))
const levelBar = ({ levels: l }: Item) => l ? h('div.nivel', { role: 'img', 'aria-label': `Nivel ${l.at} de ${l.names.length}` }, ...l.names.map((_, i) => h('i', { class: i < l.at ? 'on' : '' }))) : null

const tile = (item: Item, open: () => void) => h('li', {},
  h('button.ficha', { type: 'button', 'data-id': `ver-${item.id}`, onclick: open }, h('span.cuadro', {}, pic(item.pic), item.tag && !item.levels ? h('em', {}, item.tag) : null), h('b', {}, item.name), item.where ? h('small', {}, item.where) : null),
  levelBar(item), buyButton(item))

const product = (item: Item, preview: HTMLElement | null) => h('div.producto', { 'data-scroll': true },
  preview ?? h('div.cuadro', {}, pic(item.pic)),
  h('h2', {}, item.name), item.tag ? h('em', {}, item.tag) : null, h('p', {}, item.note), item.where ? h('p.donde', {}, item.where) : null,
  item.levels && item.levels.names.length > 1 ? h('ol.escalera', { 'aria-label': `Nivel ${item.levels.at} de ${item.levels.names.length}` }, ...item.levels.names.map((name, i) => h('li', { class: i < item.levels!.at ? 'on' : '' }, h('span.cuadro', {}, pic(levelPic(item.id, item.levels!.names.length, i + 1))), h('span', {}, name)))) : null)

export function createPhone(sheets: Sheets): Hud['phone'] {
  let shop: Compra | 'album' | 'llamadas' | null = null
  let seen: string | null = null
  let scrolls: Record<string, number> = {}

  const render = (save: Save, barrio: Barrio, given: Actions, open?: Compra) => {
    if (open) [shop, seen] = [open, null]
    const leave = (then: () => void) => () => { [shop, seen, scrolls] = [null, null, {}]; then() }
    const a = { ...given, close: leave(given.close), map: leave(given.map), photo: leave(given.photo), fight: (l: Lugar) => leave(() => given.fight(l))(), call: (c: Llamado) => leave(() => given.call(c))() }
    const go = (to: typeof shop, item: string | null, focus = '') => {
      const list = document.querySelector('.celu [data-scroll]')
      scrolls = { ...scrolls, [`${shop}/${seen}`]: list?.scrollTop ?? 0 }
      ;[shop, seen] = [to, item]
      render(save, barrio, given)
      const body = document.querySelector<HTMLElement>('.celu')!
      body.classList.add(focus ? 'vuelve' : 'entra')
      const now = body.querySelector('[data-scroll]')
      if (now) now.scrollTop = focus ? scrolls[`${to}/${item}`] ?? 0 : 0
      const target = body.querySelector<HTMLElement>(focus ? `[data-id="${focus}"]` : to === 'gente' ? '.lista button, .trato [aria-pressed="true"], .pie button' : to === 'llamadas' ? '.lista button' : item ? '.pie button:not(:disabled)' : '.ficha')
      ;(target ?? body.querySelector<HTMLElement>('.probador button') ?? body.querySelector<HTMLElement>('.barra button'))?.focus({ preventScroll: true })
    }

    const app = (id: string, name: string, image: string | HTMLElement, onclick: () => void, count = 0) => h('button.app', { type: 'button', 'data-id': `app-${id}`, onclick, ...(count && { 'aria-label': `${name}: ${count} ${count === 1 ? 'perdida' : 'perdidas'}` }) }, h('span', { class: `icono i-${id}` }, typeof image === 'string' ? pic(image) : image, count > 0 && h('b.cuantas', {}, String(count))), name)
    const home = () => h('div.inicio', {},
      h('div.reloj', {}, h('span', {}, barrio.name), h('b', {}, `Día ${save.day}`)),
      h('div.billetera', {}, h('span', {}, 'Billetera'), h('b', {}, plata(save.money))),
      h('div.apps', {}, ...(Object.keys(SHOPS) as Shop[]).map((s) => app(s, SHOPS[s].name, SHOPS[s].pic, () => go(s, null)))),
      h('div.apps.muelle', {}, app('mapa', 'Mapa', 'app-mapa', a.map), app('gente', 'Gente', 'app-gente', () => go('gente', null)), app('llamadas', 'Llamadas', 'celu', () => go('llamadas', null), perdidasHoy(save).length), app('foto', 'Foto', 'app-camara', a.photo), app('album', albumName, albumCover(), () => go('album', null))),
      h('button.btn.cierra', { type: 'button', onclick: a.close }, 'Guardar el celu'))

    const bar = (back: () => void) => h('div.barra', {},
      h('button.redondo', { type: 'button', 'aria-label': 'Volver', 'data-id': 'volver', onclick: back }, '‹'),
      h('b.saldo', {}, plata(save.money)),
      h('button.redondo', { type: 'button', 'aria-label': 'Guardar el celu', 'data-id': 'cerrar', onclick: a.close }, '×'))
    const people = () => {
      const { body, foot } = gentePage(save, seen, a, (id) => go('gente', id))
      return h('div.adentro', {}, bar(() => seen ? go('gente', null, `ver-${seen}`) : go(null, null, 'app-gente')), body, foot)
    }
    const inside = (s: Shop) => {
      const items = stock(s, save, barrio, a)
      const item = items.find((i) => i.id === seen)
      const { name, intro, pic: image } = SHOPS[s]
      return h('div.adentro', {},
        bar(() => item ? go(s, null, `ver-${item.id}`) : go(null, null, `app-${s}`)),
        item ? product(item, s === 'ropa' ? fitting(save, item.id, item.name) : null) : h('div.lista', { 'data-scroll': true }, h('h2', {}, name), intro ? h('p', {}, intro) : null,
          items.length ? h('ul', {}, ...items.map((i) => tile(i, () => go(s, i.id)))) : h('div.vacio', {}, pic(image), h('p', {}, 'Primero tenés que copar esta cuadra.'))),
        item ? h('div.pie', {}, buyButton(item)) : null)
    }

    const sideways = (key: string) => {
      const step = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0
      const here = document.activeElement
      if (!step) return
      const arrows = document.querySelectorAll<HTMLButtonElement>('.celu .probador .redondo')
      if (arrows.length) return arrows[step < 0 ? 0 : 1].click()
      if (shop === 'album') {
        const selected = document.querySelector('.celu .tira [aria-pressed=true]')
        const next = step < 0 ? selected?.previousElementSibling : selected?.nextElementSibling
        if (next instanceof HTMLButtonElement) next.click()
        return
      }
      const alike = [...document.querySelectorAll<HTMLButtonElement>(`.celu button.${here instanceof HTMLButtonElement ? here.classList[0] : shop ? 'ficha' : 'app'}:not(:disabled)`)]
      alike[Math.max(0, alike.findIndex((b) => b === here) + step)]?.focus()
    }

    const had = document.activeElement?.closest<HTMLElement>('.celu [data-id]')?.dataset.id
    const phone = h('section.hoja.celu', {}, h('div.estado', { 'aria-hidden': 'true' }, h('span', {}, `Día ${save.day}`), h('span', {}, barrio.name)), shop === 'gente' ? people() : shop === 'llamadas' ? h('div.adentro', {}, bar(() => go(null, null, 'app-llamadas')), perdidasPage(save, a.call)) : shop === 'album' ? scrapbook(save, () => go(null, null, 'app-album'), a.close) : shop ? inside(shop) : home())
    if (!shop) withBackup(placeUrl(barrio.id), (url) => { phone.style.backgroundImage = `url("${url}")` })
    sheets.show({ kind: 'celu', label: shop === 'gente' ? 'Tu gente' : shop === 'llamadas' ? 'Llamadas' : shop === 'album' ? albumName : shop ? SHOPS[shop].name : 'Celu', side: true, onEsc: a.close, toggle: 'Tab', onKey: sideways }, phone)
    if (had && document.activeElement === phone) (phone.querySelector<HTMLElement>(`[data-id="ver-${had}"]`) ?? phone.querySelector<HTMLElement>('[data-id="volver"]'))?.focus({ preventScroll: true })
  }
  return render
}
