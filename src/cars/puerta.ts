import * as THREE from 'three'
import { beltOf, hingeOf, type Outline, sillOf, skinAt } from './contornos'
import { clip, inset, type P2, pillow, soften, V } from './formas'
import { type Look, Soup } from './soup'

export const VINYL: Look = { color: '#3a3b3e', rough: 0.8 }
const CLOTH: Look = { color: '#6a6965', rough: 0.96 }
const PLASTIC: Look = { color: '#1a1b1d', rough: 0.6 }
export const RUBBER: Look = { color: '#0c0c0d', rough: 0.88 }
const CHROME: Look = { color: '#b9bcc0', rough: 0.22, metal: 0.9 }
const STEEL: Look = { color: '#84878b', rough: 0.4, metal: 0.8 }
const PAINT: Look = { paint: 1, rough: 0.42, metal: 0.2 }
const BLACKOUT: Look = { color: '#141517', rough: 0.55 }

const spot = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)

/** Draws on the inner side of the door: every point goes by z, height and depth from the outer skin. */
class Panel {
  constructor(readonly soup: Soup, readonly o: Outline, readonly m = new THREE.Matrix4()) {}
  /** The outer skin bulges, the lining is flat from the sill to the belt line. */
  x(y: number, depth: number) {
    const [low, high] = [sillOf(this.o), beltOf(this.o)]
    const skin = skinAt(this.o, y)
    if (depth < 0.028 || y > high) return skin - depth
    return Math.min(skin, THREE.MathUtils.lerp(skinAt(this.o, low + 0.04), skinAt(this.o, high), THREE.MathUtils.clamp((y - low) / (high - low), 0, 1))) - depth
  }
  at(z: number, y: number, depth: number) { return V(this.x(y, depth), y, z) }
  put(g: THREE.BufferGeometry, look: Look, m = new THREE.Matrix4()) { this.soup.add(g, look, this.m.clone().multiply(m)) }

  band(a: readonly P2[], da: number, b: readonly P2[], db: number, look: Look, part: (y: number) => boolean = () => true) {
    const n = a.length
    const pos = [...a.map(([z, y]) => this.at(z, y, da)), ...b.map(([z, y]) => this.at(z, y, db))].flatMap((p) => p.toArray())
    const index = a.flatMap(([, y], i) => { const j = (i + 1) % n; return part((y + a[j][1]) / 2) ? [i, j, i + n, j, j + n, i + n] : [] })
    this.put(meshOf(pos, index), look)
  }
  sheet(line: readonly P2[], depth: number, look: Look, hole: readonly P2[] = []) {
    const flat = (l: readonly P2[]) => l.map(([z, y]) => new THREE.Vector2(z, y))
    const faces = THREE.ShapeUtils.triangulateShape(flat(line), hole.length ? [flat(hole)] : [])
    this.put(meshOf([...line, ...hole].flatMap(([z, y]) => this.at(z, y, depth).toArray()), faces.flat()), look)
  }
  plate(line: readonly P2[], from: number, to: number, bevel: number, look: Look) {
    const [mid, top] = [inset(line, bevel * 0.3), inset(line, bevel)]
    this.band(line, from, mid, to - (to - from) * 0.25, look)
    this.band(mid, to - (to - from) * 0.25, top, to, look)
    this.sheet(top, to, look)
  }
  bead(line: readonly P2[], depth: number, r: number, look: Look, closed = true) {
    const path = new THREE.CatmullRomCurve3(line.map(([z, y]) => this.at(z, y, depth)), closed, 'catmullrom', 0.1)
    this.put(new THREE.TubeGeometry(path, line.length * 2, r, 4, closed), look)
  }
}
function meshOf(pos: number[], index: number[]) {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setIndex(index)
  g.computeVertexNormals()
  return g
}

const beltLine = (o: Outline) => o.pane.filter(([, y]) => y < beltOf(o) + 0.05).sort((a, b) => a[0] - b[0])

const ledge = (o: Outline, z: number) => {
  const line = beltLine(o)
  const i = Math.max(1, line.findIndex((p) => p[0] > z))
  return THREE.MathUtils.lerp(line[i - 1][1], line[i][1], THREE.MathUtils.clamp((z - line[i - 1][0]) / (line[i][0] - line[i - 1][0]), 0, 1))
}

const rearAt = (o: Outline, y: number) => Math.min(...clip(clip(o.hole, y + 0.01, -1), y - 0.01, 1).map(([z]) => z))

interface Span { belt: number; sill: number; front: number; rear: number }
const spanOf = (o: Outline): Span => {
  const belt = beltOf(o)
  const low = o.hole.filter(([, y]) => y < belt - 0.1).map(([z]) => z)
  return { belt, sill: sillOf(o), front: Math.max(...low), rear: Math.min(...low) }
}

function card(p: Panel, cranked: boolean) {
  const { belt, sill, front, rear } = spanOf(p.o)
  const mid = (front + rear) / 2, long = front - rear, tall = belt - sill
  const base = soften(inset(clip(p.o.hole, belt - 0.004, -1), 0.034), 1)
  p.plate(base, 0.03, 0.058, 0.02, VINYL)
  const cloth = soften(inset(clip(clip(base, belt - 0.05, -1), sill + tall * 0.44, 1), 0.02), 1)
  p.plate(cloth, 0.056, 0.066, 0.012, CLOTH)
  const rest = belt - tall * 0.42
  const x = p.x(rest, 0.03) + 0.03
  p.put(pillow(0.075, 0.06, long * 0.5, [3, 2, 6], 0.026, (q, u) => { q.y += 0.018 * u.z * u.z * Math.sign(u.z); q.x += 0.012 * u.z * u.z }), VINYL, spot(x - 0.09, rest, mid - long * 0.04))
  p.put(pillow(0.03, 0.012, long * 0.16, [2, 1, 4], 0.005), PLASTIC, spot(x - 0.098, rest + 0.036, mid + long * 0.1))
  const latch = belt - tall * 0.2
  p.put(pillow(0.014, 0.05, 0.12, [1, 2, 3], 0.007), PLASTIC, spot(p.x(latch, 0.062), latch, mid + long * 0.24))
  p.put(pillow(0.012, 0.022, 0.082, [1, 2, 3], 0.006), CHROME, spot(p.x(latch, 0.074), latch, mid + long * 0.235, 0, 0.12))
  if (cranked) crank(p, mid + long * 0.16, belt - tall * 0.52)
  else for (const i of [0, 1]) p.put(pillow(0.02, 0.01, 0.028, [1, 1, 1], 0.004), PLASTIC, spot(x - 0.1, rest + 0.036, mid + long * 0.21 + i * 0.036))
  speaker(p, front - long * 0.17, sill + tall * 0.27)
  const pocket: P2[] = [[mid - long * 0.34, sill + tall * 0.12], [mid + long * 0.14, sill + tall * 0.12], [mid + long * 0.12, sill + tall * 0.3], [mid - long * 0.3, sill + tall * 0.33]]
  p.plate(soften(pocket, 2), 0.056, 0.09, 0.014, VINYL)
  p.bead([[mid - long * 0.29, sill + tall * 0.322], [mid + long * 0.105, sill + tall * 0.295]], 0.083, 0.006, PLASTIC, false)
  p.put(new THREE.CylinderGeometry(0.005, 0.006, 0.05, 10), PLASTIC, spot(p.x(belt, 0.05), ledge(p.o, rear + long * 0.12) + 0.024, rear + long * 0.12))
}
function crank(p: Panel, z: number, y: number) {
  const x = p.x(y, 0.066)
  const flat = Math.PI / 2
  p.put(new THREE.CylinderGeometry(0.024, 0.027, 0.014, 12), PLASTIC, spot(x, y, z, 0, 0, flat))
  p.put(pillow(0.01, 0.02, 0.1, [1, 2, 3], 0.005), CHROME, spot(x - 0.012, y - 0.03, z - 0.032, 0.76))
  p.put(new THREE.CapsuleGeometry(0.0095, 0.02, 2, 8), PLASTIC, spot(x - 0.03, y - 0.062, z - 0.066, 0, 0, flat))
}
function speaker(p: Panel, z: number, y: number) {
  const x = p.x(y, 0.058)
  const dish = new THREE.LatheGeometry([[0, 0], [0.018, 0.004], [0.03, 0.001], [0.058, 0.007], [0.066, 0.013], [0.074, 0.012], [0.078, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 16)
  p.put(dish, PLASTIC, spot(x, y, z, 0, 0, Math.PI / 2))
  for (const r of [0.03, 0.044]) p.put(new THREE.TorusGeometry(r, 0.0016, 3, 14), STEEL, spot(x - 0.008, y, z, 0, Math.PI / 2))
}

/** `cased`: the window frame is black instead of painted. */
export function doorGeometry(o: Outline, cranked: boolean, cased: boolean): THREE.BufferGeometry {
  const s = new Soup()
  const p = new Panel(s, o)
  const { belt, sill, front } = spanOf(o)
  const edge = inset(o.hole, 0.003)
  const lip = inset(o.hole, 0.012)
  const split = belt - 0.03
  for (const [look, side] of [[PAINT, -1], [cased ? BLACKOUT : PAINT, 1]] as const) {
    const part = (y: number) => (y - split) * side > 0
    p.band(edge, 0.001, edge, 0.024, look, part)
    p.band(edge, 0.024, lip, 0.031, look, part)
    p.sheet(clip(lip, split, side), 0.031, look, side > 0 ? inset(o.pane, -0.002) : [])
  }
  p.band(inset(o.pane, -0.012), 0.033, inset(o.pane, 0.003), 0.03, BLACKOUT)
  p.band(inset(o.pane, 0.003), 0.03, inset(o.pane, 0.003), 0.002, BLACKOUT)
  p.bead(inset(o.hole, 0.02), 0.034, 0.0075, RUBBER)
  p.bead(beltLine(o), 0.012, 0.007, RUBBER, false)
  card(p, cranked)
  const y = belt - 0.2
  p.put(pillow(0.05, 0.1, 0.012, [2, 2, 1], 0.004), STEEL, spot(skinAt(o, y) - 0.03, y, rearAt(o, y) + 0.008))
  p.put(pillow(0.02, 0.03, 0.014, [1, 1, 1], 0.004), RUBBER, spot(skinAt(o, y) - 0.03, y, rearAt(o, y) + 0.005))
  for (const h of [sill + 0.13, belt - 0.12]) p.put(pillow(0.03, 0.06, 0.05, [2, 2, 2], 0.006), PAINT, spot(skinAt(o, h) - 0.045, h, front - 0.012))
  return s.build()
}

export function jamb(s: Soup, o: Outline) {
  const p = new Panel(s, o)
  const { belt, sill, front, rear } = spanOf(o)
  const step = inset(o.hole, 0.02)
  p.band(inset(o.hole, -0.003), 0.004, o.hole, 0.062, PAINT)
  p.band(o.hole, 0.062, step, 0.064, PAINT)
  p.band(step, 0.064, inset(o.hole, 0.012), 0.11, VINYL)
  p.band(inset(o.hole, 0.012), 0.11, inset(o.hole, -0.07), 0.13, VINYL, (y) => y < belt - 0.02)
  p.bead(inset(o.hole, 0.022), 0.06, 0.009, RUBBER)
  const plate = skinAt(o, sill + 0.03) - 0.092
  p.put(pillow(0.05, 0.008, (front - rear) * 0.72, [2, 1, 6], 0.003), STEEL, spot(plate, sill + 0.024, (front + rear) / 2))
  for (const i of [-1, 0, 1]) p.put(new THREE.BoxGeometry(0.004, 0.003, (front - rear) * 0.68), RUBBER, spot(plate + i * 0.012, sill + 0.029, (front + rear) / 2))
  const [, pin] = hingeOf(o)
  for (const y of [sill + 0.13, belt - 0.12]) p.put(new THREE.CylinderGeometry(0.011, 0.011, 0.075, 8), STEEL, spot(skinAt(o, y) - 0.034, y, pin))
  const y = belt - 0.2
  p.put(pillow(0.034, 0.07, 0.006, [2, 2, 1], 0.002), STEEL, spot(skinAt(o, y) - 0.036, y, rearAt(o, y) + 0.004))
  p.put(new THREE.TorusGeometry(0.014, 0.004, 4, 8, Math.PI), CHROME, spot(skinAt(o, y) - 0.034, y, rearAt(o, y) + 0.006, 0, Math.PI / 2, -Math.PI / 2))
}

const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1)
export function farCard(s: Soup, o: Outline, cranked: boolean) {
  const p = new Panel(s, o, MIRROR)
  p.sheet(inset(clip(o.hole, beltOf(o) + 0.02, -1), -0.02), 0.03, VINYL)
  p.bead(beltLine(o), 0.03, 0.009, RUBBER, false)
  card(p, cranked)
}
