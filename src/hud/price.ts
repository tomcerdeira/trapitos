import type { Input } from '../core/inputTypes'
import { type Price, plata, seeded } from '../rules'
import { animate, h, sized } from './dom'
import type { PriceAsk } from './types'

const ORDER: Price[] = ['voluntad', 'tarifa', 'picante', 'partido']
const ACTIONS = ['precio1', 'precio2', 'precio3', 'precio4'] as const
const NOTE: Record<Price, { paper: string; ink: string; line: string; name: string }> = {
  voluntad: { paper: '#d9e6ef', ink: '#1c3f63', line: '#5b86ad', name: 'A voluntad' },
  tarifa: { paper: '#dcebd2', ink: '#1d4d33', line: '#5f9a6b', name: 'La tarifa' },
  picante: { paper: '#f7d9c0', ink: '#7c1d12', line: '#d9743f', name: 'Picante' },
  partido: { paper: '#f6df8f', ink: '#0b2f86', line: '#c08f12', name: 'De partido' },
}
/** Height of the bill that gets to burn: the figure stays readable until the end. */
const BURN = 0.44
const TAU = Math.PI * 2

/** Banknote guilloche: rosettes of crossing curves. */
function engrave(cv: HTMLCanvasElement, w: number, hgt: number, p: Price) {
  const g = sized(cv, w, hgt)
  const { paper, line, ink } = NOTE[p]
  g.fillStyle = paper; g.fillRect(0, 0, w, hgt)
  g.strokeStyle = line; g.lineWidth = 0.55
  g.globalAlpha = 0.5
  for (let i = 0; i < 26; i++) {
    g.beginPath()
    for (let x = 0; x <= w; x += 4) g.lineTo(x, i * 9 + Math.sin(x / 17 + i * 0.5) * 6 + Math.sin(x / 7) * 1.6)
    g.stroke()
  }
  g.globalAlpha = 0.95
  const n = { voluntad: 7, tarifa: 9, picante: 12, partido: 15 }[p]
  const [cx, cy, r] = [w * 0.5, hgt * 0.29, w * 0.36]
  g.fillStyle = paper; g.beginPath(); g.arc(cx, cy, r * 1.02, 0, TAU); g.fill()
  g.lineWidth = 0.8
  for (let k = 0; k < 9; k++) {
    g.beginPath()
    for (let i = 0; i <= 240; i++) {
      const a = (i / 240) * TAU
      const q = r * (0.42 + k * 0.045 + 0.2 * Math.sin(a * n + k * 0.35))
      g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q)
    }
    g.stroke()
  }
  g.fillStyle = ink
  g.beginPath(); g.arc(cx, cy, r * 0.27, 0, TAU); g.fill()
  g.strokeStyle = ink; g.lineWidth = 1.4; g.strokeRect(6, 6, w - 12, hgt - 12)
  g.fillStyle = paper; g.globalAlpha = 0.86
  g.fillRect(8, hgt * 0.5, w - 16, hgt * 0.5 - 9)
}

interface Slip { cut: HTMLElement; fire: HTMLCanvasElement; rag: number[]; w: number; h: number }

function burn(s: Slip, f: number, t: number) {
  const n = s.rag.length - 1
  const base = f * (s.h * BURN + 12) - 6
  const edge = s.rag.map((r, i): [number, number] => [(i / n) * s.w, Math.max(0, base + r * Math.min(1, f * 8))])
  s.cut.style.clipPath = `polygon(${edge.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(',')},${s.w}px ${s.h}px,0 ${s.h}px)`
  const g = sized(s.fire, s.w + 20, s.h + 34)
  g.clearRect(0, 0, s.w + 20, s.h + 34)
  g.translate(10, 24)
  g.lineJoin = 'round'
  const stroke = (dy: number, width: number, color: string) => {
    g.beginPath()
    edge.forEach(([x, y], i) => (i ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)))
    g.strokeStyle = color; g.lineWidth = width; g.stroke()
  }
  stroke(5, 11, 'rgba(48,22,10,.5)')
  stroke(2, 5, '#1c0f0a')
  g.save()
  g.shadowColor = '#ff6a1a'; g.shadowBlur = 14
  stroke(-0.5, 2.6, '#ff7a1f')
  g.restore()
  stroke(-1, 1.1, '#fff0b0')
  for (let i = 0; i < 9; i++) {
    const life = (t * 0.7 + i * 0.37) % 1
    const [x, y] = edge[(i * 5 + 2) % edge.length]
    g.globalAlpha = 1 - life
    g.fillStyle = life < 0.4 ? '#ffe08a' : '#ff7a1f'
    g.fillRect(x + Math.sin(t * 5 + i) * 5, y - life * 26, 2, 2)
  }
}

/** Three bills in the hand, four on match day. The ones that depend on the hurry burn; the "any tip" one stays. */
export function askPrice(host: HTMLElement, q: PriceAsk, input: Input | null): { done: Promise<Price>; finish(p: Price): void; poll(): void } {
  const list = ORDER.filter((p) => q.amounts[p] !== undefined)
  const mid = (list.length - 1) / 2
  const slips: Slip[] = []
  const nodes = new Map<Price, HTMLElement>()
  const box = h(list.length > 3 ? 'div.precio.cuatro' : 'div.precio', { role: 'group', 'aria-label': '¿Cuánto le cobrás?' })
  const keys = new AbortController()
  let resolve: (p: Price) => void
  const done = new Promise<Price>((ok) => { resolve = ok })
  let over = false

  list.forEach((p, i) => {
    const art = h('canvas', { 'aria-hidden': 'true' })
    const amount = p === 'voluntad' ? 'A voluntad' : plata(q.amounts[p]!)
    const big = h(p === 'voluntad' ? 'b.fina.larga' : 'b.fina', {}, amount)
    const cut = h('div.corte', {}, art, h('div.cara', {}, h('kbd.tecla', {}, String(i + 1)), big, h('span', {}, p === 'voluntad' ? `Unos ${plata(q.amounts.voluntad)}` : NOTE[p].name)))
    const fire = h('canvas.fuego', { 'aria-hidden': 'true' })
    const el = h('button.papel', { type: 'button', onclick: () => finish(p) }, cut, p !== 'voluntad' && fire)
    el.style.setProperty('--giro', `${(i - mid) * 7}deg`)
    el.style.setProperty('--corre', `calc(${i - mid} * var(--paso))`)
    el.style.setProperty('--baja', `${Math.abs(i - mid) * 12}px`)
    el.style.setProperty('--letra', NOTE[p].ink)
    nodes.set(p, el)
    box.append(el)
    host.append(box)
    const [w, hgt] = [el.offsetWidth, el.offsetHeight]
    engrave(art, w, hgt, p)
    const rng = seeded(i * 97 + 5)
    if (p !== 'voluntad') slips.push({ cut, fire, w, h: hgt, rag: Array.from({ length: 27 }, (_, k) => Math.sin(k * 0.9 + i) * 4 + (rng() - 0.5) * 9) })
  })

  const stop = animate(q.seconds * 1000, (f) => { for (const s of slips) burn(s, f, f * q.seconds) }, () => finish('voluntad'))

  function finish(p: Price) {
    if (over) return
    over = true
    stop()
    keys.abort()
    nodes.get(p)!.classList.add('va')
    box.classList.add('elegido')
    box.inert = true
    setTimeout(() => box.remove(), 420)
    resolve(p)
  }
  addEventListener('keydown', (e) => {
    const i = ['1', '2', '3', '4'].indexOf(e.key)
    if (list[i] && !e.repeat) finish(list[i])
  }, { signal: keys.signal })

  return {
    done, finish,
    poll: () => list.forEach((p, i) => { if (input?.pressed(ACTIONS[i])) finish(p) }),
  }
}
