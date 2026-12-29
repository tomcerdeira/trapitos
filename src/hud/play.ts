import './play.css'
import type { City } from '../city/city'
import type { Input } from '../core/inputTypes'
import { plata } from '../rules'
import { calm, h, label, replay, show, text } from './dom'
import { createGuide } from './guide'
import { createMarkers } from './markers'
import { createMinimap } from './minimap'
import { createLlamada } from './llamada'
import { KEY, type Prompts, createPrompts } from './prompts'
import { createTrip } from './trip'
import { createBladder } from './vejiga'
import { createEnojo } from './enojo'
import type { Hud, HudState } from './types'
import { metaLine } from './meta'

const PLAQUE_MS = 3800
const SETTLE_MS = 500
const COUNT_MS = 700

interface Play extends Pick<Hud, 'set' | 'minimap' | 'markers'> { el: HTMLElement; top: HTMLElement; bind(i: Input): void; glow: Prompts['glow'] }

function counter(el: HTMLElement) {
  let [from, to, t0, seen] = [0, 0, 0, false]
  return (v: number) => {
    const now = performance.now()
    const f = Math.min(1, (now - t0) / COUNT_MS)
    const shown = to + (from - to) * (1 - f) ** 3
    if (v !== to) { from = seen ? shown : v; to = v; t0 = now; seen = true }
    text(el, plata(calm.matches ? to : f < 1 ? shown : to))
  }
}

const clockText = (hours: number) => {
  const m = Math.floor((((hours % 24) + 24) % 24) * 6) * 10
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`
}

function createPlaque() {
  const street = h('b.fina')
  const barrio = h('span')
  const el = h('div.placa', { 'aria-live': 'polite' }, street, barrio)
  let [shown, next, since, until] = ['', '', 0, 0]
  return {
    el,
    set(s: string, b: string) {
      const now = performance.now()
      const key = `${s}\n${b}`
      if (key !== next) { next = key; since = now }
      if (next !== shown && (now - since > SETTLE_MS || !shown)) {
        shown = next
        until = now + PLAQUE_MS
        text(street, s); text(barrio, b)
        replay(el, 'chapa')
      }
      if (now > until && el.classList.contains('chapa')) el.classList.remove('chapa')
    },
  }
}

export function createPlay(city: City, feed: HTMLElement): Play {
  const total = h('b.total.fina')
  const aim = metaLine()
  const energy = metaLine()
  energy.el.classList.add('energia')
  const today = h('span.hoy')
  const streak = h('b.racha.fina', { hidden: true })
  const lamps = [h('i'), h('i'), h('i')]
  const heat = h('div.balizas', { hidden: true, role: 'status' }, h('span', {}, 'Te buscan'), ...lamps)
  const clock = h('time.fina')
  const goal = h('p.objetivo', { hidden: true })
  const top = h('div.aviso', {}, goal)
  const plaque = createPlaque()
  const guide = createGuide()
  const prompts = createPrompts()
  const markers = createMarkers()
  const map = createMinimap(city)
  const trip = createTrip()
  const bladder = createBladder()
  const anger = createEnojo()
  const call = createLlamada(KEY.usar)
  const count = counter(total)
  const el = h('div.juego.fuera', {},
    markers.el, h('div.plata', {}, total, aim.el, energy.el, today, streak, heat, feed), top, trip.el, bladder.el, anger.el,
    map.el, h('div.lugar', {}, clock, plaque.el), prompts.extras, prompts.pc, prompts.thumbs, guide.el, call.el)
  let last: Partial<HudState> = {}

  const money = (s: HudState) => {
    count(s.money)
    if (s.today !== last.today) {
      text(today, s.today ? `${s.today > 0 ? '+' : '-'}${plata(Math.abs(s.today))} hoy` : '')
      if (last.today !== undefined) replay(today, 'sube')
    }
    if (s.combo !== last.combo) {
      show(streak, s.combo > 1)
      text(streak, `Racha de ${s.combo}`)
      if (s.combo > (last.combo ?? 0)) replay(streak, 'late')
    }
  }

  return {
    el,
    top,
    glow: prompts.glow,
    bind(i) { prompts.bind(i); i.bind(map.el, 'mapa'); i.bind(call.el, 'usar') },
    markers: markers.set,
    minimap: map.draw,
    set(s) {
      money(s)
      if (s.heat !== last.heat) {
        show(heat, s.heat > 0)
        label(heat, `La policía te busca, nivel ${s.heat} de 3`)
        lamps.forEach((l, i) => l.classList.toggle('on', i < s.heat))
      }
      if (s.objective !== last.objective) {
        show(goal, s.objective !== null)
        const [lines, old] = [(s.objective ?? '').split('\n'), (last.objective ?? '').split('\n')]
        goal.replaceChildren(...lines.map((line) => h(`span${line.startsWith('✓ ') ? '.hecho' : ''}${old.includes(line) ? '' : '.nuevo'}`, {}, line.replace('✓ ', ''))))
      }
      aim.set(s.meta ?? null)
      energy.set(s.energy == null ? null : { text: `Energía ${Math.round(s.energy * 100)}%`, k: s.energy })
      text(clock, clockText(s.hours))
      map.hours(s.hours)
      plaque.set(s.street, s.barrio)
      prompts.set(s.prompts)
      if (s.phoneless !== last.phoneless) prompts.phoneless(!!s.phoneless)
      if (s.news?.telefono !== last.news?.telefono || s.news?.mapa !== last.news?.mapa) prompts.news(s.news)
      guide.set(s.guide)
      trip.set(s.trip)
      bladder.set(s.pee)
      anger.set(s.enojo ?? null)
      call.set(s.call)
      last = s
    },
  }
}
