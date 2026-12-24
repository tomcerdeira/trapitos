import * as THREE from 'three'
import type { Atlas } from './atlas'
import { bust } from './bust'
import { limbOf, pillow, V } from './formas'
import { KIND, type Look, type Soup } from './soup'

const at = (x: number, y: number, z: number, rx = 0, ry = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0)).setPosition(x, y, z)
const PLASTIC: Look = { color: '#17181b', rough: 0.5 }
const TRIM: Look = { color: '#a9adb2', rough: 0.3, metal: 0.8 }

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

const LEAN = 0.12

export function taxiSign(s: Soup, atlas: Atlas) {
  const cell = atlas.cell(board(512, 144, (g) => {
    const glow = g.createLinearGradient(0, 0, 0, 144)
    glow.addColorStop(0, '#f1d98a')
    glow.addColorStop(0.45, '#fbeeb6')
    glow.addColorStop(1, '#e9cc74')
    g.fillStyle = glow
    g.fillRect(0, 0, 512, 144)
    g.strokeStyle = '#17171a'
    g.lineWidth = 5
    g.beginPath()
    g.roundRect(9, 9, 494, 126, 18)
    g.stroke()
    g.fillStyle = '#141414'
    g.font = '900 108px "Archivo Variable", sans-serif'
    g.fillText('TAXI', 256, 80, 400)
  }))
  const [y, z] = [1.515, 0.1]
  s.add(pillow(0.56, 0.155, 0.15, [8, 5, 4], 0.034, (p, u) => {
    p.z -= p.y * LEAN * Math.sign(u.z) * Math.min(1, Math.abs(u.z) * 1.5)
    p.x *= 1 - p.y * 0.22
  }), { color: '#ead27a', rough: 0.35, kind: KIND.sign }, at(0, y, z))
  for (const k of [1, -1]) s.add(face(0.475, 0.115), { rough: 0.35, kind: KIND.sign }, at(0, y, z + k * 0.0765, 0, k > 0 ? 0 : Math.PI).multiply(at(0, 0, 0, -LEAN)), cell)
  s.add(pillow(0.605, 0.03, 0.19, [8, 2, 4], 0.013), PLASTIC, at(0, 1.432, z))
  s.add(pillow(0.582, 0.012, 0.172, [2, 1, 1], 0.005), TRIM, at(0, 1.449, z))
  for (const x of [-0.22, 0.22]) s.add(new THREE.CylinderGeometry(0.03, 0.038, 0.02, 12), PLASTIC, at(x, 1.412, z))
}

export function lightBar(s: Soup) {
  const z = 0.04
  s.add(pillow(1.16, 0.034, 0.27, [4, 2, 3], 0.015), PLASTIC, at(0, 1.38, z))
  s.add(pillow(1.13, 0.012, 0.25, [2, 1, 1], 0.005), TRIM, at(0, 1.4, z))
  for (const [x, kind, color] of [[0.33, KIND.red, '#7d0d0a'], [-0.33, KIND.blue, '#0c1f7d']] as const) {
    s.add(pillow(0.45, 0.11, 0.23, [20, 4, 4], 0.045, (p, u) => {
      const rib = Math.abs(u.x) < 0.82 ? 0.0016 * Math.cos(u.x * Math.PI * 5) : 0
      p.z += Math.sign(u.z) * rib
      if (u.y > 0) p.y -= 0.016 * u.z ** 2
    }), { color, rough: 0.12, kind }, at(x, 1.455, z))
  }
  for (const x of [-0.565, 0.565]) {
    s.add(pillow(0.03, 0.115, 0.235, [2, 4, 5], 0.014), PLASTIC, at(x, 1.452, z))
    s.add(pillow(0.05, 0.05, 0.09, [2, 2, 2], 0.012), TRIM, at(x * 0.94, 1.35, z))
  }
  s.add(pillow(0.2, 0.105, 0.215, [4, 4, 4], 0.025), { color: '#c9ccd0', rough: 0.35, metal: 0.5 }, at(0, 1.452, z))
  for (const k of [-1, 1]) for (let i = 0; i < 4; i++) s.add(new THREE.BoxGeometry(0.15, 0.007, 0.006), PLASTIC, at(0, 1.425 + i * 0.018, z + k * 0.108))
}

const RUBBER = [[0, 1.2], [0.42, 1.12], [0.78, 0.82], [0.98, 0.34], [0.98, -0.1], [0.8, -0.58], [0.5, -0.97], [0.18, -1.22], [0.07, -1.29]] as const
function balloon(size: number): THREE.BufferGeometry {
  return new THREE.LatheGeometry([...RUBBER].reverse().map(([r, y]) => new THREE.Vector2(r * size, y * size)), 16)
}

const ribbon = (line: THREE.Vector3[], wide: number, side: THREE.Vector3) => limbOf(new THREE.CatmullRomCurve3(line).getPoints(14).map((p) => ({ at: p, w: wide, d: 0.004 })), 6, side)

function bow(s: Soup, spot: THREE.Matrix4) {
  const satin: Look = { color: '#e8759f', rough: 0.35 }
  for (const k of [-1, 1]) {
    s.add(ribbon([V(k * 0.02, 0.02, 0), V(k * 0.14, 0.13, 0), V(k * 0.3, 0.15, 0.01), V(k * 0.35, 0.07, 0.01), V(k * 0.24, 0.015, 0), V(k * 0.02, 0, 0)], 0.07, V(0, 0, 1)), satin, spot)
    s.add(ribbon([V(k * 0.02, 0.02, 0.02), V(k * 0.1, 0.035, 0.14), V(k * 0.17, 0.012, 0.26), V(k * 0.21, 0.012, 0.36)], 0.045, V(1, 0, 0)), satin, spot)
  }
  s.add(pillow(0.1, 0.09, 0.15, [3, 3, 4], 0.035), { color: '#cf4f80', rough: 0.35 }, spot.clone().multiply(at(0, 0.035, 0)))
}

export function balloons(s: Soup) {
  const tones = ['#f4a9c4', '#ffffff', '#e8759f', '#f7c9d9']
  for (let i = 0; i < 17; i++) {
    const [a, k] = [i * 2.4, Math.sqrt(i / 17)]
    const size = 0.158 + ((i * 7) % 5) * 0.008
    const p = V(Math.cos(a) * k * 0.62, 1.86 + Math.sin(i * 1.7) * 0.16 + (1 - k) * 0.42, -2.3 + Math.sin(a) * k * 0.8)
    const spot = at(p.x, p.y, p.z, Math.sin(a) * k * 0.3).multiply(new THREE.Matrix4().makeRotationZ(-Math.cos(a) * k * 0.35))
    const skin: Look = { color: tones[i % 4], rough: 0.14 }
    s.add(balloon(size), skin, spot)
    s.add(new THREE.ConeGeometry(size * 0.15, size * 0.16, 7), skin, spot.clone().multiply(at(0, -size * 1.34, 0)))
    const knot = V(0, -size * 1.4, 0).applyMatrix4(spot)
    const tie = V(p.x * 0.18, 1.36, -2.3 + (p.z + 2.3) * 0.25)
    const slack = knot.clone().lerp(tie, 0.55).add(V(Math.sin(i * 3) * 0.03, 0, Math.cos(i * 5) * 0.03))
    s.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([knot, slack, tie]), 5, 0.0035, 3), { color: '#f0e6e8' })
  }
  bow(s, at(0, 0.95, 3.4, 0.1))
}

const SKY = '#74acdf'
const SKIN = ['#c98f6b', '#a86f4c', '#e0b090', '#8a5a3c', '#d6a07c', '#b57f5c', '#c38a66']

function banner(atlas: Atlas) {
  return atlas.cell(board(1024, 138, (g) => {
    for (const [i, c] of [SKY, '#ffffff', SKY].entries()) { g.fillStyle = c; g.fillRect(0, i * 46, 1024, 46) }
    g.fillStyle = '#23324d'
    g.font = '900 60px "Archivo Variable", sans-serif'
    g.fillText('CAMPEONES DEL MUNDO', 512, 72)
  }))
}

function hanging(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(4.8, 0.65, 40, 4)
  const p = g.attributes.position
  g.attributes.uv.array.forEach((_, i, a) => { if (i % 2) a[i] = 1 - a[i] })
  for (let i = 0; i < p.count; i++) {
    const [x, down] = [p.getX(i), 0.5 - p.getY(i) / 0.65]
    p.setY(i, p.getY(i) - 0.035 * Math.abs(Math.sin(x * 1.96)))
    p.setZ(i, 0.02 + down * (0.03 + 0.03 * Math.sin(x * 7 + Math.sin(x * 2) * 2)))
  }
  g.computeVertexNormals()
  return g
}

function flag(s: Soup, hand: THREE.Vector3) {
  const top = hand.clone().add(V(0.05, 0.62, -0.05))
  s.add(new THREE.TubeGeometry(new THREE.LineCurve3(hand.clone().add(V(-0.01, -0.12, 0.01)), top), 1, 0.022, 6), { color: '#8a6a42', rough: 0.8 })
  const wave = (k: number) => V(0, 0.03 * Math.sin(k * 7), -k * 0.62).add(V(0.07 * Math.sin(k * 8), 0, 0))
  for (const [i, color] of [SKY, '#ffffff', SKY].entries()) {
    const line = Array.from({ length: 9 }, (_, k) => ({ at: top.clone().add(wave(k / 8)).add(V(0, -0.07 - i * 0.13, 0)), w: 0.065, d: 0.006 }))
    s.add(limbOf(line, 6, V(0, 1, 0)), { color, rough: 0.9 })
  }
}

function fanArm(guy: Soup, k: number, up: number, sleeve: string, skin: string): THREE.Vector3 {
  const [shoulder, elbow, hand] = [V(k * 0.15, -0.25, -0.02), V(k * 0.32, -0.12 + up * 0.3, 0.06), V(k * 0.26, up, 0.1)]
  const cuff = shoulder.clone().lerp(elbow, 0.75)
  guy.add(limbOf([shoulder, shoulder.clone().lerp(cuff, 0.35), cuff].map((p, i) => ({ at: p, w: [0.05, 0.068, 0.062][i], d: [0.05, 0.068, 0.06][i] })), 9), { color: sleeve, rough: 0.9 })
  guy.add(limbOf([cuff, elbow, elbow.clone().lerp(hand, 0.3), hand].map((p, i) => ({ at: p, w: [0.043, 0.041, 0.04, 0.027][i], d: [0.043, 0.041, 0.04, 0.029][i] })), 8), { color: skin, rough: 0.65 })
  guy.add(new THREE.SphereGeometry(0.045, 8, 6).scale(0.85, 1.15, 0.9), { color: skin, rough: 0.65 }, at(hand.x, hand.y + 0.03, hand.z))
  return hand
}

function bucketHat(s: Soup) {
  const line = [[0.168, 0.028], [0.17, 0.034], [0.122, 0.068], [0.112, 0.13], [0.07, 0.15], [0, 0.153]].map(([r, y]) => new THREE.Vector2(r, y))
  s.add(new THREE.LatheGeometry(line, 14), { color: '#ffffff', rough: 0.9 })
  s.add(new THREE.CylinderGeometry(0.118, 0.125, 0.028, 14, 1, true), { color: SKY, rough: 0.9 }, at(0, 0.09, 0))
}

export function champions(s: Soup, atlas: Atlas) {
  const cell = banner(atlas)
  for (const k of [1, -1]) s.add(hanging(), { rough: 0.9 }, at(k * 1.12, 1.98, 0, 0, (k * Math.PI) / 2), cell)
  for (let i = 0; i < 9; i++) {
    const [x, z, y] = [i % 2 ? 0.42 : -0.38, 3 - i * 0.74, 2.74 + (i % 3) * 0.05]
    const shirt = i % 3 === 2 ? '#ffffff' : SKY
    const guy = bust(shirt, i)
    for (const sx of [-0.09, 0, 0.09]) for (const front of [-1, 1]) guy.add(pillow(0.042, 0.4, 0.05, [1, 5, 1], 0.012), { color: shirt === SKY ? '#ffffff' : SKY, rough: 0.9 }, at(sx, -0.47, -0.018 + front * (sx ? 0.088 : 0.098)))
    for (const k of [-1, 1]) {
      const up = (i + k) % 3 ? 0.36 : -0.12
      const hand = fanArm(guy, k, up, shirt, SKIN[i % SKIN.length])
      if (k > 0 && up > 0 && i % 4 === 1) flag(guy, hand)
    }
    if (i % 3 !== 1) bucketHat(guy)
    const turn = Math.sin(i * 2.1) * 0.9
    s.append(guy.move((a, b, c) => [Math.cos(turn) * a + Math.sin(turn) * c + x, b + y, -Math.sin(turn) * a + Math.cos(turn) * c + z]))
  }
}
