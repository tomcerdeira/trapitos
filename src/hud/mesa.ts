import './mesa.css'
import { see, vista } from '../carcel/vista'
import type { Carta, Palo, Quien } from '../truco'
import deck from './baraja.webp?url'
import { clamp, h, text } from './dom'
import type { Hud, Mesa } from './types'

/** The calls always start at key 4, so a card key never turns into a call. */
const HAND = 3
const ROWS: readonly Palo[] = ['oro', 'copa', 'espada', 'basto']
const COLS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12]
const RATIO = 1.534
/** In meters. Bigger than a real card, so a phone can show it. */
const CARD = 0.2
const HIS_ROW = -0.31
const MY_ROW = 0.01
const GATHER_MS = 420
const DEAL_MS = 120
const ORDER: readonly Carta[][] = ([['1espada'], ['1basto'], ['7espada'], ['7oro'], ['3oro'], ['2oro'], ['1oro', '1copa'], ['12oro'], ['11oro'], ['10oro'], ['7copa', '7basto'], ['6oro'], ['5oro'], ['4oro']])
  .map((l) => l.map((c) => ({ n: parseInt(c), palo: c.replace(/\d+/, '') as Palo })))

interface Naipe { el: HTMLElement; face: HTMLElement; carta: Carta | null }
interface Spot { x: number; y: number; deep: number; turn: number; size: number; flat: number; z: number; down?: boolean; wait?: number }

const move = (s: Spot) => `translate(-50%, -50%) translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, ${s.deep.toFixed(1)}px) rotateX(${s.flat.toFixed(1)}deg) rotate(${s.turn}deg) scale(${s.size})`
const print = (face: HTMLElement, c: Carta) => {
  face.style.backgroundPosition = `${(COLS.indexOf(c.n) / (COLS.length - 1)) * 100}% ${(ROWS.indexOf(c.palo) / ROWS.length) * 100}%`
  face.replaceChildren(h('b.fina', {}, String(c.n)))
}
const picture = (c: Carta) => { const f = h('span.cara'); f.style.backgroundImage = `url(${deck})`; print(f, c); return f }
const fosforos = (n: number, before: number) => h('span.fosforos', { 'aria-hidden': 'true' },
  ...Array.from({ length: Math.ceil(n / 5) }, (_, g) => h('span', {}, ...Array.from({ length: Math.min(5, n - g * 5) }, (_, i) => h(g * 5 + i >= before ? 'i.nuevo' : 'i')))))

export function createMesa(host: HTMLElement, covered: () => boolean): Hud['mesa'] {
  let el: HTMLElement | null = null
  let life = new AbortController()
  let act: (HTMLElement | undefined)[] = []
  let mine: Naipe[] = []
  let his: Naipe[] = []
  let now: Mesa | null = null
  let pick: ((i: Carta) => void) | null = null
  let busy = false
  let timer = 0
  let score: readonly [number, number] = [0, 0]
  let said: Mesa['dice'] = null
  const [points, turn, calls, bubble, news, stack] = [h('p'), h('small'), h('div.cantos'), h('p.globo', { role: 'status' }), h('p.anuncio', { role: 'status' }), h('div.mazo', { 'aria-hidden': 'true' })]
  stack.style.backgroundImage = `url(${deck})`

  function naipe(own: boolean, i: number): Naipe {
    const face = h('span.cara')
    const back = h('span.cara.dorso')
    for (const f of [face, back]) f.style.backgroundImage = `url(${deck})`
    const body = h('span.cuerpo', {}, face, back)
    const n: Naipe = { face, carta: null, el: own ? h('button.naipe.mia', { type: 'button', onclick: () => { if (n.carta) pick?.(n.carta) } }, body, h('kbd.tecla', {}, String(i + 1))) : h('span.naipe', { 'aria-hidden': 'true' }, body) }
    return n
  }
  function open() {
    mine = Array.from({ length: HAND }, (_, i) => naipe(true, i))
    his = Array.from({ length: HAND }, (_, i) => naipe(false, i))
    const help = h('details.orden', {}, h('summary', {}, '¿Cómo se juega?'), h('div', {},
      h('p', {}, 'Cada mano tiene tres vueltas. Gana la mano quien gana dos.'), h('p', {}, 'Truco sube lo que vale la mano. Envido apuesta a tus dos cartas del mismo palo.'),
      h('p', {}, 'De la más fuerte a la más débil:'), h('ol', {}, ...ORDER.map((l) => h('li', {}, ...l.map(picture))))))
    el = h('section.mesa', { 'aria-label': 'Truco' }, stack, ...his.map((n) => n.el), ...mine.map((n) => n.el), h('header', {}, points, turn), bubble, news, calls, help)
    host.append(el)
    life = new AbortController()
    const { signal } = life
    addEventListener('keydown', (e) => { if (!e.repeat && !covered() && !e.metaKey && !e.ctrlKey && !e.altKey) act[Number(e.key) - 1]?.click() }, { signal })
    addEventListener('resize', () => { if (now) arrange(now) }, { signal })
  }
  function close() {
    life.abort()
    clearTimeout(timer)
    el?.remove()
    el = now = pick = said = null
    busy = false
    act = []
    score = [0, 0]
  }

  function put({ el: card }: Naipe, s: Spot) {
    card.style.transitionDelay = `${s.wait ?? 0}ms`
    card.style.setProperty('--espera', `${s.wait ?? 0}ms`)
    card.style.zIndex = String(s.z)
    card.style.transform = move(s)
    card.classList.toggle('tapada', !!s.down)
  }
  /** Where every card goes. The browser moves them there. */
  function arrange(m: Mesa, gathered = false, dealing = false) {
    const [W, H] = [el!.clientWidth, el!.clientHeight]
    const upright = W < H
    const w = clamp(Math.min(H * 0.165, W * 0.225), 56, 122)
    const tall = w * RATIO
    const eye = vista(W / H)
    const lens = H / 2 / Math.tan((eye.fov * Math.PI) / 360)
    el!.style.setProperty('--carta', `${w}px`)
    el!.style.perspective = `${lens}px`
    /** A point of the table, in meters, turned into the same point for the browser. */
    const on = (x: number, y: number, z: number) => { const p = see(eye, x, y, z); const k = w / CARD; return { x: W / 2 + p.x * k, y: H / 2 - p.y * k, deep: lens - p.far * k } }
    const flat = 90 - (eye.pitch * 180) / Math.PI
    const home: Spot = { ...on(upright ? 0.37 : 0.56, 0.02, upright ? -0.38 : -0.2), turn: 7, size: 0.9, flat, z: 1, down: true }
    stack.style.transform = move(home)
    if (gathered) return [...mine, ...his].forEach((n, i) => put(n, { ...home, wait: i * 25 }))
    const wait = (q: Quien, i: number) => (dealing ? (i * 2 + (q === m.reparte ? 1 : 0)) * DEAL_MS : 0)
    const left = [mine.filter((n) => m.mias.includes(n.carta!)), his.filter((n) => !n.carta)] as const
    const hand = H - tall * 0.5 - (upright ? 66 : H < 460 ? 10 : 24)
    left[0].forEach((n, i) => { const k = i - (left[0].length - 1) / 2; put(n, { x: W / 2 + k * w * 0.94, y: hand + k * k * w * 0.07, deep: 0, turn: k * 6, size: 1, flat: 0, z: 20 + i, wait: wait(0, i) }) })
    left[1].forEach((n, i) => { const k = i - (left[1].length - 1) / 2; put(n, { ...on(k * 0.06, 0.17 - k * k * 0.01, -0.43), turn: k * 13, size: 0.62, flat: 0, z: 2 + i, down: true, wait: wait(1, i) }) })
    const [first, gap] = upright ? [-0.29, 0.222] : [-0.26, 0.26]
    m.mesa.forEach((l, q) => l.forEach((c, i) => {
      const n = (q ? his : mine).find((x) => x.carta === c)
      if (!n) return
      const won = i < m.vueltas.length ? m.vueltas[i] : null
      put(n, { ...on(first + i * gap, 0.005, q ? HIS_ROW : MY_ROW), turn: ((c.n * 7 + i * 5) % 9) - 4, size: 1, flat, z: 5 + i + (q ? 0 : 3) })
      n.el.classList.add('puesta')
      n.el.classList.toggle('pierde', won !== null && won !== q)
      n.el.classList.toggle('gana', won === q)
    }))
  }
  function deal(m: Mesa) {
    if (!el || now !== m) return
    for (const n of his) n.carta = null
    mine.forEach((n, i) => { n.carta = m.dadas[i]; print(n.face, n.carta); n.el.setAttribute('aria-label', `${n.carta.n} de ${n.carta.palo}`) })
    for (const n of [...mine, ...his]) n.el.classList.remove('puesta', 'gana', 'pierde')
    void el.offsetWidth
    el.classList.remove('quieta')
    arrange(m, false, true)
    timer = window.setTimeout(() => { busy = false; if (now) controls(now) }, DEAL_MS * 6 + 320)
  }

  function controls(m: Mesa) {
    const free = !busy
    for (const n of mine) n.el.toggleAttribute('disabled', !free || !m.tiro || !m.mias.includes(n.carta!))
    const buttons = busy ? [] : m.cantos.map((o, i) => h(o.jugada.que === 'quiero' ? 'button.btn.lleno' : 'button.btn', { type: 'button', onclick: () => play?.(o.jugada) }, h('kbd.tecla', {}, String(HAND + i + 1)), h('span', {}, o.label), o.note ? h('small', {}, o.note) : null))
    calls.replaceChildren(...buttons)
    el!.classList.toggle('espera', busy || !(m.tiro || m.cantos.length))
    act = [...mine.map((n) => n.el), ...buttons]
  }
  let play: Parameters<Hud['mesa']>[1]

  return (m, onPlay) => {
    if (!m) return close()
    const fresh = !el
    if (!el) open()
    const dealt = m.ronda !== now?.ronda
    now = m
    play = onPlay
    pick = (c) => onPlay?.({ que: 'carta', i: m.mias.indexOf(c) })
    for (const c of m.mesa[1]) if (!his.some((n) => n.carta === c)) { const n = his.filter((x) => !x.carta).at(-1); if (n) { n.carta = c; print(n.face, c) } }

    points.replaceChildren(h('span', {}, 'Vos'), h('b.fina', {}, String(m.puntos[0])), fosforos(m.puntos[0], score[0]), h('span', {}, 'El Tuerto'), h('b.fina', {}, String(m.puntos[1])), fosforos(m.puntos[1], score[1]))
    score = m.puntos
    turn.replaceChildren(h('span', {}, m.mano), m.vale > 1 ? h('b', {}, `Vale ${m.vale}`) : '')
    if (m.dice !== said) {
      said = m.dice
      bubble.className = ''
      text(bubble, said?.line ?? '')
      void bubble.offsetWidth
      bubble.className = said ? `globo ${said.de ? 'suyo' : 'mio'}${said.fuerte ? ' fuerte' : ''}` : 'globo'
      bubble.hidden = !said
    }
    news.hidden = !m.aviso
    if (m.aviso) { news.classList.toggle('arriba', m.mias.length > 1); text(news, m.aviso); news.classList.remove('entra'); void news.offsetWidth; news.classList.add('entra') }

    if (dealt) {
      busy = true
      clearTimeout(timer)
      el!.classList.toggle('quieta', fresh)
      arrange(m, true)
      timer = window.setTimeout(() => deal(m), fresh ? 60 : GATHER_MS)
    } else if (!busy) arrange(m)
    controls(m)
  }
}
