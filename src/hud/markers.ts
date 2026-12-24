import { clamp, device, h, show, text } from './dom'
import { KINDS, type Kind } from './kinds'
import type { Marker } from './types'

const SHAPE = {
  punto: 'M13 1a11 11 0 0 1 11 11c0 7-7 12-11 19C9 24 2 19 2 12A11 11 0 0 1 13 1Z',
  cuadro: 'M3 1h20v20h-6l-4 9-4-9H3Z',
  rombo: 'M13 0l12 13-12 18L1 13Z',
  triangulo: 'M1 3h24L13 31Z',
} as const
/** Who wins when two overlap. */
const RANK: Record<Kind, number> = { chorro: 9, policia: 8, grua: 7, jefe: 6, novia: 5.5, cliente: 5, mision: 4, lugar: 3, kiosco: 2, busca: 1 }
/** The ones that matter even when out of frame. */
const EDGE: ReadonlySet<Kind> = new Set(['chorro', 'policia', 'grua', 'cliente', 'jefe', 'novia'])
const BOX = { w: 54, h: 76 }
const SHIFTS: [number, number][] = [[0, 0], [BOX.w, 0], [-BOX.w, 0], [0, -BOX.h]]

interface Item { el: HTMLElement; label: HTMLElement; dist: HTMLElement; arrow: HTMLElement; shift: number }
interface Spot { x: number; y: number }

/** Free frame of the interface: the notices of what was left outside rest there. */
function frame() {
  const [w, hgt] = [innerWidth, innerHeight]
  if (device.compact && w > hgt) return { l: 168, r: w - 236, t: 110, b: hgt - 34 }
  if (device.compact) return { l: 34, r: w - 34, t: 324, b: hgt - 250 }
  return { l: 40, r: w - 40, t: 180, b: hgt - 230 }
}

/** Point of the frame towards what is out of view, and the angle for the arrow. */
function toEdge(m: Marker): Spot & { angle: number } {
  const f = frame()
  const [cx, cy] = [(f.l + f.r) / 2, (f.t + f.b) / 2]
  // Behind the camera the projection comes out mirrored.
  const k = m.behind ? -1 : 1
  let [dx, dy] = [(m.x - innerWidth / 2) * k, (m.y - innerHeight / 2) * k]
  if (!dx && !dy) dy = 1
  const s = Math.min((f.r - f.l) / 2 / Math.abs(dx || 1e-6), (f.b - f.t) / 2 / Math.abs(dy || 1e-6))
  dx *= s; dy *= s
  return { x: cx + dx, y: cy + dy, angle: Math.atan2(dy, dx) }
}

export function createMarkers() {
  const el = h('div.marcas')
  const live = new Map<string, Item>()

  const make = (kind: Kind): Item => {
    const look = KINDS[kind]
    const [label, dist, pin, arrow] = [h('b'), h('span'), h('i'), h('u')]
    pin.innerHTML = `<svg viewBox="0 0 26 32" aria-hidden="true"><path d="${SHAPE[look.shape]}" fill="${look.color}" stroke="#0e1019" stroke-width="2" stroke-linejoin="round"/><circle cx="13" cy="12" r="4" fill="#0e1019"/></svg>`
    arrow.style.setProperty('--color', look.color)
    pin.append(arrow)
    const node = h('div.marca3d', {}, label, pin, dist)
    el.append(node)
    return { el: node, label, dist, arrow, shift: 0 }
  }

  /** First free offset; the one from the previous frame goes first so they don't jump. */
  const settle = (it: Item, p: Spot, placed: Spot[]): Spot | null => {
    for (const i of [it.shift, 0, 1, 2, 3]) {
      const q = { x: p.x + SHIFTS[i][0], y: p.y + SHIFTS[i][1] }
      if ((i === 3 && q.y < frame().t) || q.x < 24 || q.x > innerWidth - 24 || placed.some((o) => Math.abs(o.x - q.x) < BOX.w - 4 && Math.abs(o.y - q.y) < BOX.h - 4)) continue
      it.shift = i
      return q
    }
    return null
  }

  return {
    el,
    set(list: readonly Marker[]) {
      const keep = new Set<string>()
      const placed: Spot[] = []
      const order = [...list].sort((a, b) => RANK[b.kind] - RANK[a.kind] || (a.dist ?? 0) - (b.dist ?? 0))
      for (const m of order) {
        const off = m.behind || m.visible === false || m.x < 0 || m.y < 0 || m.x > innerWidth || m.y > innerHeight
        if (off && !EDGE.has(m.kind)) continue
        const key = `${m.kind}:${m.id}`
        keep.add(key)
        const it = live.get(key) ?? make(m.kind)
        live.set(key, it)
        const edge = off ? toEdge(m) : null
        const at = settle(it, edge ?? { x: clamp(m.x, 34, innerWidth - 34), y: clamp(m.y, 110, innerHeight - 50) }, placed)
        show(it.el, at !== null)
        if (!at) continue
        placed.push(at)
        text(it.label, off ? '' : m.label ?? '')
        text(it.dist, m.dist === undefined ? '' : `${Math.round(m.dist)} m`)
        it.el.classList.toggle('borde', off)
        if (edge) it.arrow.style.transform = `rotate(${edge.angle.toFixed(2)}rad) translateX(25px)`
        it.el.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px) translate(-50%, -100%)`
      }
      for (const [key, it] of live) if (!keep.has(key)) { it.el.remove(); live.delete(key) }
    },
  }
}
