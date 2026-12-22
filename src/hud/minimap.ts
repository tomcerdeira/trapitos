import type { Block, City, Edge } from '../city/city'
import type { Vec2 } from '../core/types'
import { calm, clamp, h, mix, sized } from './dom'
import { KINDS, type Look } from './kinds'
import type { Blip } from './types'

/** Walking view and view with a marked route: range in metres, pixels of the 86 disc per metre, vanishing. */
const NEAR = { reach: 330, zoom: 0.62, lean: 0.0026 }
const FAR = { reach: 540, zoom: 0.45, lean: 0.0016 }
const REFRESH = 25
const TAU = Math.PI * 2
type G = CanvasRenderingContext2D

export interface Minimap { el: HTMLButtonElement; draw(c: Vec2, yaw: number, blips: readonly Blip[], route?: readonly Vec2[]): void; hours(v: number): void }

export function createMinimap(city: City): Minimap {
  const cv = h('canvas')
  const el = h('button.mini', { type: 'button', 'aria-label': 'Abrir el mapa' }, cv)
  let blocks: Block[] = []
  let roads: { e: Edge; avenue: boolean }[] = []
  let at: Vec2 = { x: Infinity, z: 0 }
  let time = 12
  let size = 0
  let far = 0
  let reach = 0
  new ResizeObserver(() => { size = cv.clientWidth }).observe(cv)

  const refresh = (c: Vec2, want: number) => {
    if (want === reach && Math.hypot(c.x - at.x, c.z - at.z) < REFRESH) return
    reach = want
    at = { x: c.x, z: c.z }
    blocks = city.blocksNear(c.x, c.z, reach)
    roads = city.edgesNear(c.x, c.z, reach).map((e) => ({ e, avenue: e.width >= 24 }))
  }

  return {
    el,
    hours(v) { time = v },
    draw(c, yaw, blips, route) {
      if (!size) return
      const on = route && route.length > 1 ? 1 : 0
      far = calm.matches || Math.abs(on - far) < 0.01 ? on : mix(far, on, 0.06)
      refresh(c, far ? FAR.reach : NEAR.reach)
      const g = sized(cv, size, size)
      const k = size / 204
      const R = 84 * k
      g.clearRect(0, 0, size, size)
      g.translate(size / 2, size / 2 + 4 * k)
      const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)]
      const z0 = mix(NEAR.zoom, FAR.zoom, far) * k
      const lean = mix(NEAR.lean, FAR.lean, far)
      /** World metres to pixels: up is where the camera looks, with a soft vanishing. */
      const put = (x: number, z: number): [number, number] => {
        const [dx, dz] = [x - c.x, z - c.z]
        const right = -dx * cos + dz * sin
        const ahead = dx * sin + dz * cos
        const s = z0 / (1 + Math.max(-150, ahead) * lean)
        return [right * s, R * 0.34 - ahead * s * 0.86]
      }
      ground(g, R)
      g.save()
      g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip()
      paintRoads(g, city, roads, put, z0)
      paintBlocks(g, blocks, put)
      if (route && on) paintRoute(g, ahead(c, route), put, k)
      const glow = g.createRadialGradient(0, 0, R * 0.62, 0, 0, R)
      glow.addColorStop(0, 'rgba(14,16,28,0)'); glow.addColorStop(1, 'rgba(14,16,28,.62)')
      g.fillStyle = glow; g.fillRect(-R, -R, R * 2, R * 2)
      g.restore()
      ring(g, R, k)
      for (const b of blips) paintBlip(g, put(b.x, b.z), KINDS[b.kind], R, k)
      player(g, R * 0.34, k)
      north(g, Math.atan2(put(c.x, c.z - 60)[1] - R * 0.34, put(c.x, c.z - 60)[0]), R, k)
      sky(g, time, R + 9 * k, k)
    },
  }
}

function ground(g: G, R: number) {
  g.fillStyle = 'rgba(18,21,33,.9)'
  g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill()
}

type Put = (x: number, z: number) => [number, number]
function paintRoads(g: G, city: City, roads: { e: Edge; avenue: boolean }[], put: Put, z0: number) {
  for (const avenue of [false, true]) {
    g.beginPath()
    let width = 0
    let n = 0
    for (const r of roads) {
      if (r.avenue !== avenue) continue
      const [a, b] = [city.nodes[r.e.a], city.nodes[r.e.b]]
      g.moveTo(...put(a.x, a.z)); g.lineTo(...put(b.x, b.z))
      width += Math.min(40, r.e.width); n++
    }
    g.lineCap = 'round'
    g.lineWidth = Math.max(2, (width / (n || 1)) * z0 * 1.15)
    g.strokeStyle = avenue ? '#d8b566' : '#737b91'
    g.stroke()
  }
}

/** What is left of the route, starting at the car: the part already driven is not drawn. */
function ahead(c: Vec2, route: readonly Vec2[]): Vec2[] {
  let best = { d: Infinity, i: 0, p: route[0] }
  for (let i = 0; i < route.length - 1; i++) {
    const [a, b] = [route[i], route[i + 1]]
    const [ux, uz] = [b.x - a.x, b.z - a.z]
    const f = clamp(((c.x - a.x) * ux + (c.z - a.z) * uz) / (ux * ux + uz * uz || 1), 0, 1)
    const p = { x: a.x + ux * f, z: a.z + uz * f }
    const d = Math.hypot(p.x - c.x, p.z - c.z)
    if (d < best.d) best = { d, i, p }
  }
  return [c, best.p, ...route.slice(best.i + 1)]
}

function paintRoute(g: G, pts: Vec2[], put: Put, k: number) {
  g.beginPath()
  pts.forEach((p, i) => { const q = put(p.x, p.z); if (i) g.lineTo(...q); else g.moveTo(...q) })
  g.lineCap = g.lineJoin = 'round'
  g.strokeStyle = '#0e1019'; g.lineWidth = 9 * k; g.stroke()
  g.strokeStyle = '#5fe0ff'; g.lineWidth = 5.4 * k; g.stroke()
}

function paintBlocks(g: G, blocks: Block[], put: Put) {
  for (const park of [false, true]) {
    g.beginPath()
    for (const b of blocks) {
      if ((b.kind === 1) !== park) continue
      const p = b.pts
      for (let i = 0; i < p.length; i += 2) {
        const [x, y] = put(b.cx + p[i], b.cz + p[i + 1])
        if (i) g.lineTo(x, y)
        else g.moveTo(x, y)
      }
      g.closePath()
    }
    g.fillStyle = park ? '#3f8a55' : '#343a52'
    g.fill()
  }
}

function ring(g: G, R: number, k: number) {
  g.beginPath(); g.arc(0, 0, R, 0, TAU)
  g.strokeStyle = 'rgba(14,16,25,.9)'; g.lineWidth = 4 * k; g.stroke()
  g.strokeStyle = 'rgba(246,238,221,.92)'; g.lineWidth = 1.6 * k; g.stroke()
}

function glyph(g: G, shape: Look['shape'], r: number) {
  g.beginPath()
  if (shape === 'punto') g.arc(0, 0, r, 0, TAU)
  else if (shape === 'cuadro') g.rect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6)
  else if (shape === 'rombo') { g.moveTo(0, -r * 1.35); g.lineTo(r * 1.1, 0); g.lineTo(0, r * 1.35); g.lineTo(-r * 1.1, 0); g.closePath() }
  else { g.moveTo(0, -r * 1.2); g.lineTo(r * 1.15, r * 0.9); g.lineTo(-r * 1.15, r * 0.9); g.closePath() }
}

function paintBlip(g: G, [x, y]: [number, number], look: Look, R: number, k: number) {
  const d = Math.hypot(x, y)
  const out = d > R - 7 * k
  if (out && !look.edge) return
  g.save()
  g.lineJoin = 'round'
  if (out) {
    g.translate((x / d) * R, (y / d) * R)
    g.rotate(Math.atan2(y, x) + Math.PI / 2)
    g.beginPath(); g.moveTo(0, -8 * k); g.lineTo(7 * k, 5 * k); g.lineTo(0, 2 * k); g.lineTo(-7 * k, 5 * k); g.closePath()
  } else {
    g.translate(x, y)
    glyph(g, look.shape, (look.shape === 'rombo' ? 5.2 : 4.4) * k)
  }
  g.strokeStyle = '#0e1019'; g.lineWidth = 3 * k; g.stroke()
  g.fillStyle = look.color; g.fill()
  g.restore()
}

function player(g: G, y: number, k: number) {
  g.save()
  g.translate(0, y)
  g.beginPath(); g.moveTo(0, -9 * k); g.lineTo(7 * k, 7 * k); g.lineTo(0, 3.5 * k); g.lineTo(-7 * k, 7 * k); g.closePath()
  g.lineJoin = 'round'
  g.strokeStyle = '#0e1019'; g.lineWidth = 4 * k; g.stroke()
  g.fillStyle = '#fff'; g.fill()
  g.restore()
}

function north(g: G, a: number, R: number, k: number) {
  g.save()
  g.translate(Math.cos(a) * (R - 1), Math.sin(a) * (R - 1))
  g.beginPath(); g.arc(0, 0, 8.5 * k, 0, TAU); g.fillStyle = '#f6eedd'; g.fill()
  g.fillStyle = '#0e1019'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `800 ${Math.max(9, 11 * k)}px "Archivo Variable", sans-serif`
  g.fillText('N', 0, 0.5 * k)
  g.restore()
}

/** The sun crosses the arc from 6 to 20; then the moon does. */
function sky(g: G, hours: number, r: number, k: number) {
  const day = hours >= 6 && hours < 20
  const f = day ? (hours - 6) / 14 : ((hours - 20 + 24) % 24) / 10
  const [from, to] = [Math.PI * 1.2, Math.PI * 1.8]
  const a = from + (to - from) * clamp(f, 0, 1)
  g.lineCap = 'round'
  g.beginPath(); g.arc(0, 0, r, from, to); g.strokeStyle = 'rgba(14,16,25,.5)'; g.lineWidth = 4 * k; g.stroke()
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.6 * k; g.stroke()
  g.beginPath(); g.arc(0, 0, r, from, a); g.strokeStyle = day ? '#ffc944' : '#a9c6ff'; g.lineWidth = 2.4 * k; g.stroke()
  g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 5.5 * k, 0, TAU)
  g.fillStyle = day ? '#ffc944' : '#e6eeff'; g.fill()
  g.strokeStyle = '#0e1019'; g.lineWidth = 1.6 * k; g.stroke()
}
