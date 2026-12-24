import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Atlas } from './atlas'
import { bust, limb } from './bust'
import { KIND, Soup } from './soup'

const at = (x: number, y: number, z: number, rx = 0, ry = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, y, z)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

function board(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')!
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  draw(g)
  return c
}
const face = (w: number, h: number) => {
  const g = new THREE.PlaneGeometry(w, h)
  g.attributes.uv.array.forEach((_, i, a) => { if (i % 2) a[i] = 1 - a[i] })
  return g
}

export function taxiSign(s: Soup, atlas: Atlas) {
  const cell = atlas.cell(board(256, 96, (g) => { g.fillStyle = '#f7e6a6'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#141414'; g.font = '900 78px "Archivo Variable", sans-serif'; g.fillText('TAXI', 128, 53, 236) }))
  s.add(new RoundedBoxGeometry(0.56, 0.17, 0.14, 3, 0.04), { color: '#ead27a', rough: 0.35, kind: KIND.sign }, at(0, 1.51, 0.1))
  for (const k of [1, -1]) s.add(face(0.48, 0.13), { rough: 0.35, kind: KIND.sign }, at(0, 1.51, 0.1 + k * 0.0715, 0, k > 0 ? 0 : Math.PI), cell)
}

export function lightBar(s: Soup) {
  s.add(new RoundedBoxGeometry(1.14, 0.05, 0.27, 2, 0.02), { color: '#17181b', rough: 0.5 }, at(0, 1.375, 0.04))
  for (const [x, kind, color] of [[0.33, KIND.red, '#7d0d0a'], [-0.33, KIND.blue, '#0c1f7d']] as const) s.add(new RoundedBoxGeometry(0.46, 0.115, 0.23, 3, 0.045), { color, rough: 0.12, kind }, at(x, 1.45, 0.04))
  s.add(new RoundedBoxGeometry(0.18, 0.1, 0.2, 2, 0.03), { color: '#c9ccd0', rough: 0.3, metal: 0.6 }, at(0, 1.445, 0.04))
}

export function balloons(s: Soup) {
  const tones = ['#f4a9c4', '#ffffff', '#e8759f', '#f7c9d9']
  for (let i = 0; i < 17; i++) {
    const [a, k] = [i * 2.4, Math.sqrt(i / 17)]
    const p = V(Math.cos(a) * k * 0.62, 1.86 + Math.sin(i * 1.7) * 0.16 + (1 - k) * 0.42, -2.3 + Math.sin(a) * k * 0.8)
    s.add(new THREE.SphereGeometry(0.175, 16, 12).scale(1, 1.16, 1), { color: tones[i % 4], rough: 0.14 }, at(p.x, p.y, p.z, Math.sin(i) * 0.3))
    s.add(new THREE.CylinderGeometry(0.004, 0.004, p.y - 1.45, 3), { color: '#f0e6e8' }, at(p.x * 0.7, (p.y + 1.35) / 2, p.z))
  }
  for (const k of [-1, 1]) s.add(new THREE.SphereGeometry(0.2, 16, 10).scale(1, 0.62, 0.35), { color: '#e8759f', rough: 0.35 }, at(k * 0.17, 0.98, 3.45, -0.5))
  s.add(new THREE.SphereGeometry(0.075, 12, 8), { color: '#cf4f80', rough: 0.35 }, at(0, 0.99, 3.48))
}

export function champions(s: Soup, atlas: Atlas) {
  const cell = atlas.cell(board(1024, 138, (g) => {
    for (const [i, c] of ['#74acdf', '#ffffff', '#74acdf'].entries()) { g.fillStyle = c; g.fillRect(0, i * 46, 1024, 46) }
    g.fillStyle = '#23324d'
    g.font = '900 60px "Archivo Variable", sans-serif'
    g.fillText('CAMPEONES DEL MUNDO', 512, 72)
  }))
  for (const k of [1, -1]) s.add(face(4.8, 0.65), { rough: 0.9 }, at(k * 1.12, 1.98, 0, 0, (k * Math.PI) / 2), cell)
  for (let i = 0; i < 9; i++) {
    const [x, z, y] = [i % 2 ? 0.42 : -0.38, 3 - i * 0.74, 2.74 + (i % 3) * 0.05]
    const guy = bust(i % 3 === 2 ? '#ffffff' : '#74acdf', i)
    for (const k of [-1, 1]) {
      const up = (i + k) % 3 ? 0.36 : -0.12
      limb(guy, V(k * 0.19, -0.28, 0), V(k * 0.32, -0.12 + up * 0.3, 0.06), 0.044, '#74acdf')
      limb(guy, V(k * 0.32, -0.12 + up * 0.3, 0.06), V(k * 0.26, up, 0.1), 0.033, '#c98f6b')
    }
    const turn = Math.sin(i * 2.1) * 0.9
    s.append(guy.move((a, b, c) => [Math.cos(turn) * a + Math.sin(turn) * c + x, b + y, -Math.sin(turn) * a + Math.cos(turn) * c + z]))
  }
}

export function cabin(s: Soup, key: string, [x, y, z]: [number, number, number], width: number) {
  const box = (w: number, h: number, d: number, color: string, a: number, b: number, c: number, rx = 0) =>
    s.add(new THREE.BoxGeometry(w, h, d), { color }, at(a, b, c, rx))
  const dark = '#202128', trim = '#51545a', white = '#fdf7e8', blue = '#60b1e0'
  const dash = z + 0.56
  const top = y - 0.23
  box(width * 0.71, 0.14, 0.19, dark, 0, top - 0.075, dash + 0.05)
  const furnished = ['taxi', 'p405', 'limo'].includes(key)
  if (!furnished) box(width * 0.76, 0.045, 1.18, dark, 0, Math.max(0.22, y - 0.95), z + 0.08)
  for (const side of [-1, 1]) {
    if (!furnished) {
      box(0.4, 0.08, 0.39, dark, side * x, y - 0.6, z + 0.045)
      box(0.37, 0.4, 0.09, dark, side * x, y - 0.37, z - 0.145, -0.15)
      s.add(new RoundedBoxGeometry(0.22, 0.14, 0.085, 1, 0.034), { color: dark }, at(side * x, y - 0.085, z - 0.19))
      box(0.012, 0.34, 0.01, trim, side * x + 0.135, y - 0.37, z - 0.094, -0.15)
    } else {
      const edge = side * width * 0.49
      box(0.15, 0.03, 0.035, dark, edge - side * 0.042, top + 0.052, dash - 0.15)
      s.add(new RoundedBoxGeometry(0.16, 0.087, 0.068, 1, 0.025), { color: dark }, at(edge + side * 0.04, top + 0.09, dash - 0.155))
      s.add(new THREE.BoxGeometry(0.137, 0.068, 0.006), { color: '#b5c6da', metal: 0.9, rough: 0.08 }, at(edge + side * 0.04, top + 0.09, dash - 0.191))
    }
    const cx = x + side * 0.052, cy = top - 0.053
    s.add(new THREE.CircleGeometry(0.047, 18), { color: '#080e17' }, at(cx, cy, dash - 0.052, 0, Math.PI))
    for (let i = -4; i <= 4; i++) {
      const angle = i * 0.54
      s.add(new THREE.BoxGeometry(0.003, 0.009, 0.003), { color: i > 2 ? '#ff522e' : '#a1e9ff', kind: KIND.sign },
        at(cx, cy, dash - 0.055).multiply(new THREE.Matrix4().makeRotationZ(angle)).multiply(at(0, 0.037, 0)))
    }
    s.add(new THREE.BoxGeometry(0.004, 0.033, 0.004).translate(0, 0.016, 0).rotateZ(side * 1.1), { color: '#ff4627', kind: KIND.sign }, at(cx, cy, dash - 0.059))
    s.add(new THREE.BoxGeometry(0.015, 0.006, 0.004), { color: side > 0 ? '#49ed90' : '#ffaf39', kind: KIND.sign }, at(cx, cy - 0.022, dash - 0.059))
  }
  const hub = at(x, y - 0.338, z + 0.429, -0.42)
  s.add(new THREE.TorusGeometry(0.16, 0.015, 6, 24), { color: '#0c0c0d' }, hub)
  for (const angle of [0, Math.PI, -Math.PI / 2]) {
    s.add(new THREE.BoxGeometry(0.15, 0.023, 0.018).translate(0.08, 0, 0).rotateZ(angle), { color: trim, kind: KIND.steering }, hub)
  }
  s.add(new THREE.CylinderGeometry(0.05, 0.05, 0.045, 12).rotateX(Math.PI / 2), { color: dark }, hub)
  box(0.117, 0.04, 0.012, '#31667a', 0, top - 0.063, dash - 0.05)
  if (key === 'sport') return
  box(0.2, 0.065, 0.04, dark, 0, y + 0.03, z + 0.29)
  box(0.18, 0.048, 0.004, '#a7bec4', 0, y + 0.03, z + 0.268)
  box(0.008, 0.128, 0.008, dark, 0, y - 0.054, z + 0.29)
  for (const i of [-1, 0, 1]) box(0.098, 0.02, 0.006, i ? blue : white, 0, y - 0.145 + i * 0.02, z + 0.29)
  box(0.015, 0.015, 0.009, '#fbbb28', 0, y - 0.145, z + 0.29)
  if (key === 'fiat147') {
    box(1.04, 0.1, 0.34, dark, 0, 0.86, -1.11)
    for (const side of [-1, 1]) {
      s.add(new THREE.CylinderGeometry(0.14, 0.12, 0.06, 14), { color: '#15151b' }, at(side * 0.29, 0.93, -1.1))
      s.add(new THREE.TorusGeometry(0.121, 0.009, 4, 14), { color: '#b3422c' }, at(side * 0.29, 0.96, -1.1, Math.PI / 2))
      s.add(new THREE.CylinderGeometry(0.05, 0.1, 0.024, 10), { color: trim }, at(side * 0.29, 0.968, -1.1))
    }
  }
}
