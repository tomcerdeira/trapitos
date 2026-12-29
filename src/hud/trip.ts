import { clamp, h, show, text } from './dom'
import type { HudState } from './types'

export const URGENT = 10

const SOON = 35
const far = (m: number) => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`

export function createTrip() {
  const time = h('b.fina')
  const left = h('i')
  const meters = h('span')
  const state = h('span.estado-auto')
  const body = h('i')
  const bodyBar = h('u', {}, body)
  const arrow = h('b', { 'aria-hidden': 'true' })
  const where = h('span')
  const turn = h('div.giro', { hidden: true }, arrow, where)
  const el = h('div.viaje', { hidden: true, role: 'timer' },
    turn,
    h('div', {}, time, h('u', {}, left)),
    h('div', {}, meters, state, bodyBar))
  return {
    el,
    set(t: HudState['trip']) {
      show(el, !!t)
      if (!t) return
      const s = Math.max(0, Math.ceil(t.left))
      const ok = 1 - clamp(t.damage ?? 0, 0, 1)
      text(time, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`)
      text(meters, far(t.meters))
      show(turn, !!t.turn)
      if (t.turn) {
        text(arrow, t.turn.side > 0 ? '↱' : '↰')
        text(where, `${far(t.turn.meters)} · ${t.turn.street}`)
        turn.classList.toggle('ya', t.turn.meters < SOON)
      }
      show(bodyBar, t.damage !== undefined)
      text(state, t.damage === undefined ? 'Hasta el auto' : ok > 0.99 ? 'Sin un rayón' : `Auto al ${Math.round(ok * 100)}%`)
      left.style.transform = `scaleX(${clamp(t.left / (t.total || 1), 0, 1).toFixed(3)})`
      body.style.transform = `scaleX(${ok.toFixed(3)})`
      el.classList.toggle('apuro', t.left < URGENT)
      el.classList.toggle('roto', ok < 0.5)
    },
  }
}
