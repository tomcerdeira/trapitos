import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Atlas } from './atlas'
import { bust, limb } from './bust'
import { KIND, Soup } from './soup'

// Add-ons that set apart a taxi, a police car, the limousine and the coach.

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

/** Quinceañera: balloons and a bow on the roof. */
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

/** The champions ride on the roof, with the flag hanging from the sides. */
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
