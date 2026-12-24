import * as THREE from 'three'
import { beltOf, type Outline, outlines, sillOf, skinAt } from './contornos'
import { limbOf, loft, pillow, V } from './formas'
import { farCard, jamb, RUBBER, VINYL } from './puerta'
import { KIND, type Look, Soup } from './soup'
import type { VehicleKey } from './vehicles'

const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)
const DARK: Look = { color: '#202128', rough: 0.78 }
const TRIM: Look = { color: '#51545a', rough: 0.5, metal: 0.3 }
const CLOTH: Look = { color: '#34363b', rough: 0.95 }
const CARPET: Look = { color: '#26272a', rough: 1 }
const WEBBING: Look = { color: '#1b1b1d', rough: 0.85 }
const CHROME: Look = { color: '#b9bcc0', rough: 0.25, metal: 0.9 }
type P3 = readonly [number, number, number]

/** Cushion, back with side bolsters and headrest. `y` and `z` are the eyes of whoever sits there. */
export function seat(s: Soup, x: number, y: number, z: number, wide = 0.49) {
  const wing = (u: number) => Math.max(0, Math.abs(u) - 0.55) / 0.45
  const across = wide > 0.6 ? 10 : 8
  s.add(pillow(wide, 0.15, 0.52, [across, 2, 4], 0.055, (p, u) => {
    if (u.y > 0) p.y += wide > 0.6 ? 0.008 * Math.cos(u.x * Math.PI * 2) : 0.035 * wing(u.x) - 0.012 * (1 - u.x * u.x)
    p.y -= 0.03 * Math.max(0, u.z) ** 3
  }), CLOTH, at(x, y - 0.675, z + 0.11, -0.1))
  s.add(pillow(wide * 0.98, 0.6, 0.13, [across, 5, 2], 0.05, (p, u) => {
    p.x *= 1 - 0.16 * Math.max(0, u.y) ** 2
    if (u.z > 0) p.z += wide > 0.6 ? 0.008 * Math.cos(u.x * Math.PI * 2) : 0.045 * wing(u.x) * (1 - 0.6 * u.y * u.y) + 0.014 * Math.cos((u.y + 0.45) * 2.4)
  }), CLOTH, at(x, y - 0.36, z - 0.215, -0.19))
  for (const k of wide > 0.6 ? [-0.36, 0.36] : [0]) {
    s.add(pillow(0.25, 0.15, 0.085, [4, 3, 2], 0.038, (p, u) => { p.z -= 0.02 * u.x * u.x }), CLOTH, at(x + k * wide * 0.62, y + 0.01, z - 0.27, -0.16))
    for (const i of [-1, 1]) s.add(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 5, 1, true), CHROME, at(x + k * wide * 0.62 + i * 0.05, y - 0.08, z - 0.262, -0.16))
  }
}

/** How far down and how deep the dashboard goes, to stay behind each windshield. */
const DASH: Partial<Record<VehicleKey, readonly [drop: number, depth: number]>> = { offroad: [0.29, 0.07], minivan: [0.24, 0.45], pickup: [0.24, 0.33], fiat147: [0.23, 0.16], coupe: [0.23, 0.16], tow: [0.3, 0.1], campeones: [0.3, 0.1] }

function dashboard(s: Soup, x: number, top: number, face: number, depth: number, half: number) {
  const profile: [number, number][] = [[0.1, -0.24], [0.02, -0.225], [-0.012, -0.17], [-0.02, -0.1], [-0.024, -0.03], [-0.012, -0.004], [0.02, 0.006], [depth * 0.6, 0.004], [depth, -0.02], [depth, -0.24]]
  const steps = [-1, -0.97, -0.5, 0, 0.5, 0.97, 1]
  s.add(loft(steps.map((k) => profile.map(([dz, dy]) => V(k * half, top + dy * (Math.abs(k) === 1 ? 0.86 : 1), face + dz + 0.05 * k * k * (dz < 0.05 ? 0.4 : 0))))), DARK)
  s.add(pillow(0.3, 0.05, 0.13, [6, 1, 2], 0.022, (p, u) => { p.y -= 0.03 * u.x * u.x }), DARK, at(x, top + 0.028, face + 0.005))
  s.add(pillow(0.28, 0.12, 0.03, [4, 1, 1], 0.012), { color: '#0c0d10', rough: 0.35 }, at(x, top - 0.055, face - 0.016))
  for (const [cx, w] of [[0, 0.13], [-half * 0.84, 0.11], [half * 0.86, 0.09]] as const) {
    s.add(new THREE.BoxGeometry(w, 0.05, 0.012), { color: '#0d0e10', rough: 0.7 }, at(cx, top - 0.045, face - 0.022))
    for (const i of [-1, 0, 1]) s.add(new THREE.BoxGeometry(w * 0.9, 0.004, 0.006), TRIM, at(cx, top - 0.045 + i * 0.013, face - 0.029, 0.4))
  }
  s.add(new THREE.BoxGeometry(0.18, 0.052, 0.014), { color: '#101114', rough: 0.4 }, at(0, top - 0.108, face - 0.019))
  s.add(new THREE.BoxGeometry(0.09, 0.02, 0.003), { color: '#31667a', rough: 0.2 }, at(0, top - 0.102, face - 0.027))
  for (const k of [-1, 1]) s.add(new THREE.CylinderGeometry(0.011, 0.012, 0.014, 8).rotateX(Math.PI / 2), TRIM, at(k * 0.072, top - 0.108, face - 0.031))
  s.add(new THREE.BoxGeometry(half * 0.62, 0.11, 0.01), { color: '#282a31', rough: 0.75 }, at(-half * 0.56, top - 0.135, face - 0.013))
  s.add(new THREE.BoxGeometry(0.07, 0.012, 0.008), RUBBER, at(-half * 0.56, top - 0.095, face - 0.02))
}

function gauges(s: Soup, x: number, top: number, face: number) {
  for (const side of [-1, 1]) {
    const cx = x + side * 0.058, cy = top - 0.054
    s.add(new THREE.CircleGeometry(0.047, 18), { color: '#080e17' }, at(cx, cy, face - 0.033, 0, Math.PI))
    s.add(new THREE.TorusGeometry(0.048, 0.0025, 3, 14), CHROME, at(cx, cy, face - 0.034))
    for (let i = -4; i <= 4; i++) {
      s.add(new THREE.PlaneGeometry(0.003, 0.009), { color: i > 2 ? '#ff522e' : '#a1e9ff', kind: KIND.sign },
        at(cx, cy, face - 0.036, 0, Math.PI).multiply(new THREE.Matrix4().makeRotationZ(i * 0.54)).multiply(at(0, 0.037, 0)))
    }
    s.add(new THREE.PlaneGeometry(0.004, 0.033).translate(0, 0.016, 0).rotateZ(side * 1.1), { color: '#ff4627', kind: KIND.sign }, at(cx, cy, face - 0.038, 0, Math.PI))
  }
}

/** Top of the wheel away from the driver. The shader in material.ts turns it around this same tilt. */
export const COLUMN_TILT = 0.42
function steering(s: Soup, key: VehicleKey, x: number, y: number, z: number) {
  const hub = at(x, y - 0.338, z + 0.429, COLUMN_TILT)
  s.add(new THREE.TorusGeometry(0.16, 0.014, 6, 24), { color: '#0c0c0d', rough: 0.6, kind: KIND.steering }, hub)
  for (const angle of [0.12, Math.PI - 0.12, -Math.PI / 2]) {
    s.add(pillow(0.13, 0.03, 0.012, [2, 1, 1], 0.005, (p, u) => { p.y *= 1.15 - 0.35 * u.x; p.z += 0.012 * (1 - u.x) }).translate(0.09, 0, 0).rotateZ(angle), { color: '#17181b', rough: 0.55, kind: KIND.steering }, hub)
  }
  s.add(pillow(0.115, 0.09, 0.034, [3, 3, 1], 0.017).translate(0, -0.008, -0.002), { color: '#1c1d20', rough: 0.7, kind: KIND.steering }, hub)
  s.add(new THREE.CylinderGeometry(0.024, 0.034, key === 'offroad' ? 0.08 : 0.2, 14).rotateX(Math.PI / 2).translate(0, 0, key === 'offroad' ? 0.05 : 0.11), DARK, hub)
  for (const side of [-1, 1]) s.add(new THREE.CylinderGeometry(0.006, 0.004, 0.09, 6).rotateZ(Math.PI / 2).translate(side * 0.075, 0.02, 0.05), DARK, hub)
}

function mirror(s: Soup, y: number, z: number) {
  s.add(pillow(0.21, 0.064, 0.03, [4, 2, 1], 0.014), DARK, at(0, y + 0.03, z + 0.29))
  s.add(new THREE.PlaneGeometry(0.185, 0.046), { color: '#a7bec4', rough: 0.05, metal: 0.9 }, at(0, y + 0.03, z + 0.2735, 0, Math.PI))
  s.add(new THREE.CylinderGeometry(0.0015, 0.0015, 0.11, 5), DARK, at(0, y - 0.05, z + 0.29))
  for (const i of [-1, 0, 1]) s.add(new THREE.BoxGeometry(0.098, 0.02, 0.005), { color: i ? '#60b1e0' : '#fdf7e8' }, at(0, y - 0.125 + i * 0.02, z + 0.29))
  s.add(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 12).rotateX(Math.PI / 2), { color: '#fbbb28' }, at(0, y - 0.125, z + 0.29))
}

export function cabin(s: Soup, key: VehicleKey, [x, y, z]: P3, width: number) {
  const [drop, depth] = DASH[key] ?? [0.23, 0.34]
  const [top, face] = [y - drop, z + 0.52]
  const upholstered = ['taxi', 'p405', 'limo'].includes(key)
  steering(s, key, x, y, z)
  if (key !== 'truck') {
    const o = outlines[key]
    dashboard(s, x, top, face, depth, o ? skinAt(o, beltOf(o) - 0.04) - 0.15 : width * 0.4)
    gauges(s, x, top, face)
    for (const side of upholstered ? [] : [-1, 1]) seat(s, side * x, y, z)
    if (!o) s.add(new THREE.BoxGeometry(width * 0.78, 0.045, 1.3), CARPET, at(0, Math.max(0.22, y - 0.95), z + 0.02))
    else {
      sides(s, o)
      if (!upholstered) backRow(s, key, o, [x, y, z])
    }
  }
  if (key === 'sport') return
  mirror(s, y, key === 'truck' ? z + 0.46 : z)
  if (key === 'fiat147') rearSpeakers(s)
}

const seatless: readonly VehicleKey[] = ['pickup', 'sport']
const boxy: readonly VehicleKey[] = ['minivan', 'offroad']
function backRow(s: Soup, key: VehicleKey, o: Outline, [, y, z]: P3) {
  const [belt, ground, rear] = [beltOf(o), sillOf(o) - 0.03, o.ends[0]]
  const half = skinAt(o, belt - 0.1) - 0.06
  const slab = (from: number, to: number, h: number) => s.add(new THREE.BoxGeometry(half * 2, 0.04, to - from), CARPET, at(0, h, (from + to) / 2))
  slab(rear, o.ends[1] - 0.1, ground)
  if (seatless.includes(key)) { s.add(new THREE.BoxGeometry(half * 2, belt - ground, 0.03), VINYL, at(0, (belt + ground) / 2, rear + 0.05)); return }
  const row = z - 0.92
  seat(s, 0, y, row, half * 1.62)
  if (key !== 'fiat147') slab(rear + 0.04, row - 0.27, belt - (boxy.includes(key) ? 0.3 : 0.03))
}
function sides(s: Soup, o: Outline) {
  const [front, rear] = [Math.max(...o.hole.map(([q]) => q)) - 0.012, o.ends[0] + 0.05]
  const [low, belt] = [sillOf(o) - 0.02, beltOf(o)]
  const rows = [[low, 0.05], [low + (belt - low) * 0.35, 0.05], [low + (belt - low) * 0.75, 0.05], [belt - 0.03, 0.05], [belt - 0.012, 0.035], [belt - 0.01, 0.004]]
  const line = rows.map(([h, deep]) => [skinAt(o, h) - deep, h])
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(line.flatMap(([x, h]) => [x, h, front, x, h, rear]), 3))
    .setIndex(line.slice(1).flatMap((_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]))
  g.computeVertexNormals()
  for (const side of [-1, 1]) s.add(g, VINYL, new THREE.Matrix4().makeScale(side, 1, 1))
}

/** The simple models carry a painted deck at window height and block seats. This takes them out to make room for the cabin. */
export function gut(g: THREE.BufferGeometry, fit: THREE.Matrix4, o: Outline, height: number): THREE.BufferGeometry {
  const flat = g.toNonIndexed()
  const p = flat.attributes.position
  const belt = beltOf(o)
  const v = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
  const front = Math.max(...o.hole.map(([z]) => z))
  const kept: number[] = []
  for (let i = 0; i < p.count; i += 3) {
    v.forEach((q, k) => q.fromBufferAttribute(p, i + k).applyMatrix4(fit))
    const within = v.every((q) => q.z < o.ends[1] + 0.01 && q.z > o.ends[0] - 0.02 && q.y > belt - 0.5)
    const middle = v.every((q) => q.z < front - 0.05 && q.z > o.ends[0] + 0.35)
    const buried = v.every((q) => Math.abs(q.x) < skinAt(o, q.y) - 0.04 && q.y < height - 0.13 && q.z > o.ends[0] + 0.35)
    const level = v.every((q) => Math.abs(q.y - belt) < 0.13 && Math.abs(q.y - v[0].y) < 0.07)
    const deck = level && (middle ? v.some((q) => Math.abs(q.x) < skinAt(o, q.y) - 0.08) : Math.abs(v[0].x + v[1].x + v[2].x) / 3 < skinAt(o, v[0].y) - 0.22)
    if (!within || !(buried || deck)) kept.push(i, i + 1, i + 2)
  }
  return flat.setIndex(kept)
}

/** The truck brings its own wheel, fixed to the cab. The one that turns takes its place. */
export function unwheel(g: THREE.BufferGeometry, fit: THREE.Matrix4, [x, y, z]: P3): THREE.BufferGeometry {
  const flat = g.toNonIndexed()
  const p = flat.attributes.position
  const [q, hub] = [V(0, 0, 0), V(x, y - 0.338, z + 0.429)]
  const near = (i: number) => { q.fromBufferAttribute(p, i).applyMatrix4(fit).sub(hub); return Math.abs(q.x) < 0.21 && Math.abs(q.y) < 0.18 && Math.abs(q.z + 0.02 - q.y * 0.45) < 0.07 }
  return flat.setIndex(Array.from({ length: p.count }, (_, i) => i).filter((i) => ![0, 1, 2].every((k) => near(i - (i % 3) + k))))
}

function rearSpeakers(s: Soup) {
  s.add(pillow(1.04, 0.1, 0.34, [4, 2, 3], 0.03), CARPET, at(0, 0.86, -1.11))
  const cone = [[0, 0.012], [0.03, 0.016], [0.034, 0.004], [0.095, 0.03], [0.11, 0.038], [0.122, 0.03], [0.138, 0.028], [0.14, 0]].map(([r, h]) => new THREE.Vector2(r, h))
  for (const side of [-1, 1]) {
    s.add(new THREE.LatheGeometry(cone, 18), { color: '#17181c', rough: 0.6 }, at(side * 0.29, 0.91, -1.1))
    s.add(new THREE.TorusGeometry(0.118, 0.005, 4, 18), { color: '#8e3524', rough: 0.4 }, at(side * 0.29, 0.945, -1.1, Math.PI / 2))
  }
}

function belt(s: Soup, o: Outline, side: number, [x, y, z]: P3) {
  const rear = Math.min(...o.hole.filter(([, h]) => h < beltOf(o)).map(([q]) => q))
  const high = Math.min(y + 0.06, Math.max(...o.hole.map(([, h]) => h)) - 0.07)
  const wall = (h: number) => skinAt(o, h) - 0.13
  const back = Math.min(rear - 0.02, z - 0.3)
  const low = sillOf(o) + 0.12
  const line = [V(side * wall(high), high, back), V(side * (wall(y - 0.3) - 0.012), y - 0.3, back + 0.02), V(side * (wall(y - 0.6) - 0.01), y - 0.6, back + 0.03), V(side * wall(low), low, back + 0.01)]
  s.add(limbOf(new THREE.CatmullRomCurve3(line).getPoints(8).map((p) => ({ at: p, w: 0.0235, d: 0.0015 })), 6, V(0, 0, 1)), WEBBING)
  s.add(pillow(0.02, 0.05, 0.075, [1, 1, 2], 0.009), DARK, at(side * (wall(high) - 0.002), high, back))
  s.add(pillow(0.012, 0.05, 0.04, [1, 2, 2], 0.005), CHROME, at(side * (wall(y - 0.42) - 0.018), y - 0.42, back + 0.024))
  s.add(pillow(0.022, 0.13, 0.03, [1, 2, 1], 0.009), DARK, at(side * (x - 0.262), y - 0.62, z - 0.1, -0.25))
  s.add(pillow(0.024, 0.026, 0.032, [1, 1, 1], 0.008), { color: '#8f2a20', rough: 0.5 }, at(side * (x - 0.262), y - 0.555, z - 0.117, -0.25))
}

function floor(s: Soup, o: Outline, [x, , z]: P3) {
  const ground = sillOf(o) - 0.012
  const half = skinAt(o, sillOf(o) + 0.02) - 0.12
  const line: [number, number][] = [[z - 0.75, ground + 0.02], [z - 0.4, ground], [z + 0.5, ground], [z + 0.68, ground + 0.03], [z + 0.92, ground + 0.26], [z + 1.02, beltOf(o) - 0.14]]
  const under = [...line].reverse().map(([a, b]): [number, number] => [a, b - 0.02])
  s.add(loft([-1, 1].map((k) => [...line, ...under].map(([a, b]) => V(k * half, b, a)))), CARPET)
  s.add(limbOf([-0.7, -0.35, 0, 0.35, 0.62, 0.8].map((d, i) => ({ at: V(0, ground + (i > 4 ? 0.03 : 0), z + d), w: 0.085, d: 0.11 + 0.012 * i })), 12), CARPET)
  for (const side of [-1, 1]) {
    const [mx, mz] = [side * (x + 0.02), z + 0.5]
    s.add(pillow(0.36, 0.014, 0.44, [2, 1, 2], 0.006), RUBBER, at(mx, ground + 0.01, mz - 0.02, -0.05))
    for (let i = -4; i <= 4; i++) s.add(new THREE.BoxGeometry(0.3, 0.005, 0.012), RUBBER, at(mx, ground + 0.019 + i * 0.002, mz - 0.02 + i * 0.043, -0.05))
  }
  for (const [px, wide] of [[0.1, 0.05], [0.0, 0.05], [-0.09, 0.04]] as const) {
    s.add(pillow(wide, 0.062, 0.012, [2, 2, 1], 0.005), RUBBER, at(x + px, ground + 0.16, z + 0.7, 0.55))
    s.add(limbOf([V(x + px, ground + 0.16, z + 0.71), V(x + px, ground + 0.26, z + 0.78), V(x + px, ground + 0.38, z + 0.76)].map((p) => ({ at: p, w: 0.008, d: 0.005 })), 6), TRIM)
  }
}

function levers(s: Soup, o: Outline, [, y, z]: P3) {
  const ground = sillOf(o) + 0.1
  const knob = Math.max(ground + 0.2, y - 0.52)
  s.add(limbOf([0, 0.35, 0.5, 0.75, 1].map((t, i) => ({ at: V(0, ground + t * 0.1, z + 0.3 - t * 0.012), w: [0.062, 0.05, 0.046, 0.026, 0.012][i], d: [0.07, 0.056, 0.05, 0.027, 0.012][i] })), 11), { color: '#1d1d1f', rough: 0.7 })
  s.add(limbOf([V(0, ground + 0.09, z + 0.288), V(0, knob - 0.02, z + 0.262)].map((p) => ({ at: p, w: 0.006, d: 0.006 })), 8), CHROME)
  s.add(new THREE.SphereGeometry(0.024, 10, 7).scale(1, 1.2, 1), { color: '#101012', rough: 0.35 }, at(0, knob, z + 0.26))
  s.add(limbOf([0, 0.2, 0.7, 0.9, 1].map((t, i) => ({ at: V(0, ground + 0.03 + t * 0.07, z + 0.0 + t * 0.22), w: [0.012, 0.012, 0.015, 0.015, 0.006][i], d: [0.01, 0.01, 0.014, 0.014, 0.006][i] })), 8), VINYL)
}

function visors(s: Soup, o: Outline, [x, y]: P3) {
  const top = Math.max(...o.hole.map(([, h]) => h))
  const front = Math.max(...o.pane.filter(([, h]) => h > top - 0.08).map(([q]) => q))
  if (top < y + 0.1) return
  for (const side of [-1, 1]) s.add(pillow(0.3, 0.012, 0.13, [4, 1, 3], 0.005), { color: '#8d8a83', rough: 0.95 }, at(side * x, top - 0.05, front - 0.13, 0.12))
}

export function cabinGeometry(key: VehicleKey, o: Outline, place: P3, cranked: boolean): THREE.BufferGeometry {
  const s = new Soup()
  jamb(s, o)
  farCard(s, o, cranked)
  for (const side of [-1, 1]) belt(s, o, side, place)
  if (key !== 'truck') { floor(s, o, place); levers(s, o, place) }
  visors(s, o, place)
  return s.build()
}
