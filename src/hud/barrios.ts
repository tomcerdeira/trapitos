import './barrios.css'
import { BARRIOS, type BarrioId, type Save, barrioById, plata } from '../rules'
import { VESTIR, falta, nombres, puedeIr, traba } from '../ropa'
import { NEW_HERE } from './news'
import { clamp, h, text } from './dom'
import type { Hud } from './types'

type Actions = NonNullable<Parameters<Hud['cityMap']>[1]>
interface Tag { id: BarrioId; el: HTMLElement; stem: HTMLElement; tip: HTMLElement; w: number; h: number; dx: number; dy: number; x: number; y: number }

const GAP = 6
/** Possible places around the point: above, beside and farther and farther out. In multiples of the size. */
const SPOTS: [number, number][] = [
  [0, -1], [0.62, -0.9], [-0.62, -0.9], [0.68, 0.1], [-0.68, 0.1], [0, 0.9], [0, -2.1], [0.8, -1.9], [-0.8, -1.9],
  [0.95, 1.1], [-0.95, 1.1], [0, 2], [0, -3.2], [1.15, -2.9], [-1.15, -2.9], [1.3, 0], [-1.3, 0], [0, 3.1], [-1.2, 2.4], [1.2, 2.4], [-1.6, -1.2], [0, -4.4],
]

export interface BarrioMap { el: HTMLElement; open(save: Save, a: Actions): void; place: Hud['placeBarrios'] }

export function createBarrioMap(): BarrioMap {
  const labels = h('div')
  const foot = h('div.pie-mapa')
  const cash = h('b.fina')
  let actions: Actions | null = null
  const top = h('div.arriba', {}, cash, h('button.btn', { type: 'button', onclick: () => actions?.close() }, 'Volver a la calle'))
  const el = h('section.mapa', { hidden: true, 'aria-label': 'Mapa de la ciudad' },
    labels, top, foot)
  let tags: Tag[] = []
  let selected: BarrioId = 'boca'
  let area = { top: 0, bottom: 0, w: 0 }

  const state = (save: Save, id: BarrioId) => {
    const b = barrioById(id)
    if (save.owned.includes(id)) return 'Tu cuadra'
    return puedeIr(save, id) ? `Copar por ${plata(b.cost)}` : save.money >= b.cost ? `Falta ropa, ${plata(b.cost)}` : `Cerrada, ${plata(b.cost)}`
  }

  const detail = (save: Save) => {
    const b = barrioById(selected)
    const own = save.owned.includes(b.id)
    const block = traba(save, b.id)
    const dress = VESTIR[b.id].length > 0 && h('p.vestir', {}, 'Se entra con: ', ...VESTIR[b.id].map((r) => h('span', { class: save.ropa.includes(r) ? 'tiene' : '' }, nombres([r]))))
    const deal = own ? 'La cuadra es tuya. El viaje es gratis.'
      : block ? `${block}${falta(save, b.id).length ? ' La ropa se compra en el celu.' : ''} Las propinas valen ${b.mult.toLocaleString('es-AR')} veces más.`
      : `Pagás la entrada y le ganás al jefe. Las propinas valen ${b.mult.toLocaleString('es-AR')} veces más.`
    foot.replaceChildren(
      h('div', { 'aria-live': 'polite' }, h('h2.fina', {}, b.name), h('p', {}, b.blurb), h('p.nuevo', {}, NEW_HERE[b.id]), dress, h('p.trato', {}, deal)),
      h('button.btn.lleno.ir', { type: 'button', disabled: !!block, onclick: () => actions?.travel(b.id) }, own ? 'Ir' : `Copar por ${plata(b.cost)}`))
  }

  const measure = () => {
    for (const t of tags) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight }
    area = { top: top.getBoundingClientRect().bottom + 6, bottom: foot.getBoundingClientRect().top - 6, w: innerWidth }
  }
  addEventListener('resize', () => { if (!el.hidden) measure() })
  addEventListener('keydown', (e) => { if (!el.hidden && !e.repeat && (e.key === 'Escape' || e.code === 'KeyM')) actions?.close() })

  const free = (t: Tag, x: number, y: number, done: Tag[], gap = GAP) =>
    x >= 8 && x + t.w <= area.w - 8 && y >= area.top && y + t.h <= area.bottom &&
    done.every((o) => x + t.w + gap < o.x || o.x + o.w + gap < x || y + t.h + gap < o.y || o.y + o.h + gap < y)

  /** When everything around is taken, the nearest free gap on the screen. */
  const scan = (t: Tag, px: number, py: number, done: Tag[]) => {
    let best = { x: clamp(px - t.w / 2, 8, area.w - t.w - 8), y: clamp(py - t.h, area.top, area.bottom - t.h) }
    let near = Infinity
    for (let y = area.top; y + t.h <= area.bottom; y += 10) for (let x = 8; x + t.w <= area.w - 8; x += 14) {
      const d = Math.hypot(x + t.w / 2 - px, y + t.h / 2 - py)
      if (d < near && free(t, x, y, done)) { near = d; best = { x, y } }
    }
    return best
  }

  const settle = (t: Tag, px: number, py: number, done: Tag[]) => {
    const spot = ([a, b]: [number, number]) => ({ x: px - t.w / 2 + a * t.w, y: py - t.h / 2 + b * (t.h + 8) })
    const home = spot(SPOTS[0])
    if (free(t, home.x, home.y, done, GAP * 3)) return home
    // The previous position has priority: the labels don't jump while the camera turns.
    const kept = { x: px + t.dx, y: py + t.dy }
    if ((t.dx || t.dy) && free(t, kept.x, kept.y, done)) return kept
    return SPOTS.map(spot).find((p) => free(t, p.x, p.y, done)) ?? scan(t, px, py, done)
  }

  return {
    el,
    open(save, a) {
      const fresh = el.hidden
      actions = a
      if (fresh) selected = save.owned.at(-1) ?? 'boca'
      text(cash, plata(save.money))
      el.hidden = false
      labels.replaceChildren()
      tags = BARRIOS.map((b, i) => {
        const node = h('button.etiqueta', { type: 'button', onclick: () => {
          selected = b.id
          tags.forEach((t) => t.el.classList.toggle('sel', t.id === selected))
          detail(save)
          measure()
          actions?.select(b.id)
        } }, h('b.fina', {}, b.name), h('span', {}, state(save, b.id)))
        node.classList.toggle('mia', save.owned.includes(b.id))
        node.classList.toggle('cerrada', !puedeIr(save, b.id))
        node.classList.toggle('sel', b.id === selected)
        const stem = h('div.tallo')
        const tip = h('div.punta')
        labels.append(stem, tip)
        return { id: b.id, el: node, stem, tip, w: 0, h: 0, dx: tags[i]?.dx ?? 0, dy: tags[i]?.dy ?? 0, x: 0, y: 0 }
      })
      labels.append(...tags.map((t) => t.el))
      detail(save)
      measure()
      if (fresh) foot.querySelector('button')?.focus({ preventScroll: true })
    },
    place(at) {
      if (el.hidden) return
      const done: Tag[] = []
      for (const t of tags) {
        const raw = at(t.id)
        // Out of frame the label sticks to the edge: otherwise you could not travel to that barrio.
        const p = raw.visible ? raw : { x: clamp(raw.x, 8, area.w - 8), y: clamp(raw.y, area.top, area.bottom) }
        t.stem.style.visibility = t.tip.style.visibility = raw.visible ? 'visible' : 'hidden'
        const q = settle(t, p.x, p.y, done)
        t.x = q.x; t.y = q.y; t.dx = q.x - p.x; t.dy = q.y - p.y
        done.push(t)
        t.el.style.transform = `translate(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px)`
        const [sx, sy] = [clamp(p.x, q.x + 10, q.x + t.w - 10), clamp(p.y, q.y, q.y + t.h)]
        const [dx, dy] = [p.x - sx, p.y - sy]
        t.tip.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`
        t.stem.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) rotate(${Math.atan2(-dx, dy).toFixed(3)}rad) scaleY(${Math.hypot(dx, dy).toFixed(1)})`
      }
    },
  }
}
