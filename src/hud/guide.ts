import { calm, clamp, device, h, replay, show, sized, text } from './dom'
import type { HudState } from './types'

/** Extras opcionales de quien llama. `side`: cordón a la derecha (1) o izquierda (-1) del auto. `view`: -1 si la cámara mira al auto de frente. */
export type GuideView = NonNullable<HudState['guide']> & { side?: 1 | -1; view?: 1 | -1 }
type State = GuideView
/** Mismas condiciones que "clavado" y que el momento en que vale "¡ahí!" en src/play/job.ts. */
const INSIDE = 0.72
const STRAIGHT = 4
type G = CanvasRenderingContext2D
const CAR = { len: 4.4, wide: 1.85 }
const GAP = 7.6 // metros entre los autos vecinos
const PX = 18.5
const KERB_X = 122
const DEEP = 42
const REAR_Y = 168

export interface Guide { el: HTMLElement; set(s: State | null): void }

/** Croquis visto de arriba, como marcas de pintura en el asfalto. Se gira y espeja para que coincida con lo que ve la cámara. */
export function createGuide(): Guide {
  const cv = h('canvas', { 'aria-hidden': 'true' })
  const cm = h('b.cm.fina')
  const says = h('span.dice')
  const el = h('div.guia', { hidden: true }, cv, h('div.lectura', {}, cm, says))
  let flash = 0
  let size: [number, number] = [0, 0]
  new ResizeObserver(() => { size = [cv.clientWidth, cv.clientHeight] }).observe(cv)

  return {
    el,
    set(s) {
      show(el, s !== null)
      if (!s) { flash = 0; return }
      const now = performance.now()
      if (s.bumped) { flash = now + 380; replay(el, 'golpe') }
      const hit = now < flash
      const inside = s.progress > INSIDE
      const good = inside && !hit && s.kerb <= s.perfect && s.angle < STRAIGHT && s.bumps === 0
      el.classList.toggle('justo', good)
      if (!hit) el.classList.remove('golpe')
      const value = String(Math.max(0, Math.round(s.kerb * 100)))
      if (cm.dataset.v !== value) { cm.dataset.v = value; cm.replaceChildren(value, h('small', {}, 'cm')) }
      text(says, hit ? '¡Lo tocaste!' : good ? '¡Ahí, ahí!' : advice(s, inside))
      if (!size[0]) return
      const g = sized(cv, ...size)
      g.clearRect(0, 0, ...size)
      g.scale(size[0] / 150, size[1] / 190)
      paint(g, s, good, hit, now)
    },
  }
}

function advice(s: State, inside: boolean): string {
  if (Math.abs(s.drift) > 0.18) return s.drift * (s.view ?? 1) > 0 ? 'Quebrá a la izquierda' : 'Quebrá a la derecha'
  if (s.rear < 0.5) return 'Frená, frená'
  return inside ? 'del cordón' : 'Dale, dale'
}

function carBody(g: G, w: number, l: number) {
  g.beginPath()
  g.roundRect(-w / 2, -l / 2, w, l, [w * 0.34, w * 0.34, w * 0.2, w * 0.2])
}

function neighbour(g: G, y: number) {
  const [w, l] = [CAR.wide * PX, CAR.len * PX]
  g.save()
  g.translate(KERB_X - w / 2 - 3, y)
  carBody(g, w, l)
  g.fillStyle = 'rgba(246,238,221,.3)'; g.fill()
  g.strokeStyle = 'rgba(246,238,221,.8)'; g.lineWidth = 1.5; g.stroke()
  g.restore()
}

function paint(g: G, s: State, good: boolean, hit: boolean, now: number) {
  const [w, l] = [CAR.wide * PX, CAR.len * PX]
  g.save()
  g.beginPath(); g.rect(0, 0, 150, 190); g.clip()
  const [side, view] = [s.side ?? 1, s.view ?? 1]
  if (view < 0) { g.translate(150, 190); g.scale(-1, -1) }
  if (side < 0) { g.translate(150, 0); g.scale(-1, 1) }
  neighbour(g, REAR_Y + l / 2)
  neighbour(g, REAR_Y - GAP * PX - l / 2)
  slot(g, good)
  g.fillStyle = '#d9d2c2'; g.fillRect(KERB_X, 0, 4, 190)
  const walk = g.createLinearGradient(KERB_X, 0, 150, 0)
  walk.addColorStop(0, 'rgba(217,210,194,.4)'); walk.addColorStop(1, 'rgba(217,210,194,0)')
  g.fillStyle = walk; g.fillRect(KERB_X + 4, 0, 26, 190)
  const x = KERB_X - clamp(s.kerb, 0, 4.2) * PX - w / 2
  const y = REAR_Y - clamp(s.rear, 0, 12) * PX - l / 2
  g.save()
  g.translate(x, y)
  // El ángulo abre la trompa hacia la calle: la cola queda más cerca del cordón.
  g.rotate((-s.angle * Math.PI) / 180)
  const color = hit ? '#ff6a58' : good ? '#6fe3a1' : '#fff'
  carBody(g, w, l)
  g.fillStyle = color; g.fill()
  g.strokeStyle = '#0e1019'; g.lineWidth = 1.5; g.stroke()
  g.fillStyle = 'rgba(14,16,25,.78)'
  g.beginPath(); g.roundRect(-w * 0.38, -l * 0.24, w * 0.76, l * 0.15, 3); g.roundRect(-w * 0.35, l * 0.25, w * 0.7, l * 0.1, 3); g.fill()
  g.fillStyle = '#ff4a3a'; g.fillRect(-w * 0.44, l * 0.45, w * 0.24, 3); g.fillRect(w * 0.2, l * 0.45, w * 0.24, 3)
  if (!hit && Math.abs(s.drift) > 0.18) arrow(g, -Math.sign(s.drift) * side, l / 2, w, now, { side, view, key: s.drift * view > 0 ? 'A' : 'D' })
  g.restore()
  g.restore()
}

function slot(g: G, good: boolean) {
  const top = REAR_Y - GAP * PX
  g.save()
  g.fillStyle = good ? 'rgba(111,227,161,.34)' : 'rgba(255,201,68,.13)'
  g.fillRect(KERB_X - DEEP, top + 4, DEEP, GAP * PX - 8)
  g.strokeStyle = good ? '#6fe3a1' : '#ffc944'
  g.lineWidth = 2.4; g.setLineDash([7, 5])
  g.beginPath(); g.moveTo(KERB_X, top + 4); g.lineTo(KERB_X - DEEP, top + 4); g.lineTo(KERB_X - DEEP, REAR_Y - 4); g.lineTo(KERB_X, REAR_Y - 4); g.stroke()
  g.restore()
}

function arrow(g: G, dir: number, tail: number, w: number, now: number, o: { side: number; view: number; key: string }) {
  const push = calm.matches ? 0 : ((now / 420) % 1) * 5
  g.save()
  g.translate(dir * (w / 2 + 7 + push), tail - 9)
  g.scale(dir, 1)
  g.beginPath(); g.moveTo(0, -4); g.lineTo(9, -4); g.lineTo(9, -11); g.lineTo(23, 0); g.lineTo(9, 11); g.lineTo(9, 4); g.lineTo(0, 4); g.closePath()
  g.lineJoin = 'round'
  g.strokeStyle = '#0e1019'; g.lineWidth = 4; g.stroke()
  g.fillStyle = '#ffc944'; g.fill()
  if (!device.touch) {
    // Deshace flecha, espejo y giro para que la letra se lea derecha.
    g.translate(11, 0)
    g.scale(dir * o.side * o.view, o.view)
    g.fillStyle = '#0e1019'; g.font = '800 10px "Archivo Variable", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
    g.fillText(o.key, 0, 0.5)
  }
  g.restore()
}
