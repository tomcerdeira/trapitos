import * as THREE from 'three'
import type { BotinId } from '../ventas'
import { BLACK, CHROME, type Look, Model, type P2, type P3, RUBBER, STEEL, ball, bend, box, lathe, outline, plate, print, ring, rod, sheet, slat, squircle, tube } from './shapes'
import { slab } from './props'

const TAU = Math.PI * 2
const paper = (color: string, map: Look['print'], rough = 0.55): Look => ({ color, rough, print: map })

const display = print(256, 64, (g) => {
  g.fillStyle = '#0c1a1b'; g.fillRect(0, 0, 256, 64)
  g.fillStyle = '#7fd6c4'; g.font = '700 38px "Courier New", monospace'; g.fillText('FM 98.3', 14, 44)
  for (let i = 0; i < 9; i++) g.fillRect(196 + i * 6, 46 - ((i * 7) % 5) * 6, 4, 6 + ((i * 7) % 5) * 6)
})
function estereo(m: Model) {
  const shell: Look = { color: '#9a9ea1', rough: 0.42, metal: 0.85 }, face: Look = { color: '#1f2124', rough: 0.45 }, key: Look = { color: '#3b3e42', rough: 0.5 }
  m.add(shell, box(0.178, 0.05, 0.15, 0.002), [0, 0.03, -0.075])
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) m.add(RUBBER, slat(0.0008, 0.003, 0.018), [s * 0.0892, 0.018 + (i % 3) * 0.011, -0.045 - Math.floor(i / 3) * 0.045])
  m.add(face, box(0.19, 0.06, 0.016, 0.005, 2), [0, 0.03, 0.006])
  m.add({ color: '#17302e', rough: 0.2, print: display, glow: true }, new THREE.PlaneGeometry(0.082, 0.0205), [0, 0.0365, 0.0143])
  m.add(BLACK, box(0.112, 0.0035, 0.002, 0.0008), [0, 0.0525, 0.0142])
  for (const s of [-1, 1]) {
    m.add(CHROME, new THREE.CylinderGeometry(0.0155, 0.0165, 0.004, 24).rotateX(Math.PI / 2), [s * 0.0725, 0.033, 0.016])
    m.add(key, sheet(28, 2, (u, v) => { const a = u * TAU, r = 0.0132 * (1 + 0.035 * Math.cos(a * 14)); return [-Math.cos(a) * r, Math.sin(a) * -r, 0.018 + v * 0.014] }, true), [s * 0.0725, 0.033, 0])
    m.add(CHROME, new THREE.CylinderGeometry(0.0116, 0.0133, 0.0018, 24).rotateX(Math.PI / 2), [s * 0.0725, 0.033, 0.0325])
    m.add(face, box(0.0014, 0.008, 0.001, 0.0004), [s * 0.0725, 0.039, 0.0336])
  }
  for (let i = 0; i < 6; i++) m.add(key, box(0.0125, 0.0075, 0.004, 0.0015), [-0.0375 + i * 0.015, 0.0125, 0.0145])
  const plug: Look = { color: '#d5d0c0', rough: 0.55 }
  m.add(plug, box(0.03, 0.014, 0.016, 0.002), [-0.03, 0.03, -0.155])
  m.add(BLACK, box(0.018, 0.012, 0.012, 0.002), [0.045, 0.03, -0.154])
  ;['#8f2f2c', '#b7973f', '#38558c', '#4b7550', '#c9c5b8', '#2a2a2c'].forEach((color, i) => {
    const x = -0.041 + i * 0.0045, end = -0.082 + i * 0.021, low = -0.045 - ((i * 3) % 5) * 0.011
    const wire: Look = { color, rough: 0.5 }
    m.add(wire, tube([[x, 0.03, -0.162], [x + 0.002, 0.024, -0.18], [x * 0.7 + end * 0.3, -0.008, -0.186 + (i % 3) * 0.004], [end, low, -0.17 - (i % 2) * 0.012]], 0.0016, 16, 5))
    m.add({ color: '#a8693c', rough: 0.35, metal: 0.9 }, rod(0.0009, 0.009, 5), [end, low - 0.004, -0.17 - (i % 2) * 0.012])
  })
  m.add(BLACK, tube([[0.045, 0.03, -0.158], [0.05, 0.02, -0.185], [0.064, -0.02, -0.183], [0.056, -0.052, -0.17]], 0.0028, 14, 6))
  m.add(STEEL, rod(0.0042, 0.014, 10), [0.0553, -0.057, -0.169])
}

const call = print(256, 512, (g) => {
  const sky = g.createLinearGradient(0, 0, 0, 512)
  sky.addColorStop(0, '#2c3f55'); sky.addColorStop(1, '#1a1f2b')
  g.fillStyle = sky; g.fillRect(0, 0, 256, 512)
  g.fillStyle = '#c9b9a8'; g.beginPath(); g.arc(128, 186, 50, 0, TAU); g.fill()
  g.fillStyle = '#6f5b4e'; g.beginPath(); g.arc(128, 172, 18, 0, TAU); g.ellipse(128, 221, 33, 26, 0, Math.PI, 0); g.fill()
  g.textAlign = 'center'; g.fillStyle = '#f1efe9'; g.font = '600 42px "Helvetica Neue", Arial, sans-serif'; g.fillText('Mamá', 128, 88)
  g.fillStyle = '#b7c1cb'; g.font = '400 18px "Helvetica Neue", Arial, sans-serif'; g.fillText('Llamada entrante', 128, 118)
  for (const [x, color] of [[66, '#b5423d'], [190, '#4a9a5c']] as const) { g.fillStyle = color; g.beginPath(); g.arc(x, 418, 31, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(x, 431, 17, Math.PI * 1.2, Math.PI * 1.8); g.stroke() }
  g.strokeStyle = 'rgba(235,242,248,.75)'
  for (let i = 0; i < 11; i++) { g.lineWidth = 0.8 + (i % 3) * 0.4; const a = 0.3 + i * 0.57; g.beginPath(); g.moveTo(208, 42); g.lineTo(208 + Math.cos(a) * 40, 42 + Math.sin(a) * 45); g.lineTo(208 + Math.cos(a + 0.2) * (90 + i * 13), 42 + Math.sin(a + 0.2) * (80 + i * 11)); g.stroke() }
})
function celu(m: Model) {
  const shell: Look = { color: '#2b2f37', rough: 0.35, metal: 0.4 }, cable: Look = { color: '#d8d5cd', rough: 0.55 }
  m.add(shell, slab(0.074, 0.154, 0.0088, 0.009), [0, 0.07, 0])
  const glass = new THREE.PlaneGeometry(0.0685, 0.148)
  m.add({ color: '#1b2836', rough: 0.14, print: call, glow: true }, glass, [0, 0.07, 0.0046])
  m.add(BLACK, slab(0.03, 0.032, 0.0026, 0.007), [0.018, 0.126, -0.0054])
  for (const [x, y] of [[0.0115, 0.133], [0.0115, 0.119], [0.0245, 0.126]]) {
    m.add(STEEL, new THREE.CylinderGeometry(0.0054, 0.0054, 0.0016, 14).rotateX(Math.PI / 2), [x, y, -0.0072])
    m.add(BLACK, new THREE.CylinderGeometry(0.0043, 0.0043, 0.0006, 14).rotateX(Math.PI / 2), [x, y, -0.0081])
  }
  m.add(STEEL, box(0.0012, 0.013, 0.0026, 0.0004), [0.037, 0.09, 0])
  m.add(cable, box(0.0105, 0.016, 0.0056, 0.0018), [0, -0.0145, 0])
  m.add(cable, tube([[0, -0.022, 0], [0.002, -0.045, 0.004], [-0.018, -0.07, 0.014], [-0.034, -0.055, 0.016], [-0.02, -0.036, 0.01], [0.006, -0.052, 0.004], [0.02, -0.082, 0]], 0.0017, 56, 6))
}

const SHOULDER = 0.205
/** Front or back of the jacket, hung by the collar. */
function panel(side: 1 | -1, front: boolean) {
  return sheet(12, 15, (u, v) => {
    const drop = v * 0.62
    const slope = 0.05 * u ** 1.3 * (1 - v)
    const wide = SHOULDER * (1 - 0.13 * Math.sin(Math.min(1, v * 1.5) * Math.PI) + 0.05 * v - 0.17 * Math.max(0, 1 - v * 7) ** 2)
    const open = front ? 0.008 + 0.014 * v : 0
    const x = open + u * (wide - open)
    const belly = Math.sqrt(Math.max(0, 1 - (x / (wide + 0.001)) ** 2.6))
    const fold = 0.008 * Math.sin(x * 58 + v * 7 + side) * v + 0.0075 * Math.sin(v * 23 + x * 26 * side) * u + 0.0045 * Math.sin(v * 37 + u * 6)
    return [side * x, -0.035 - drop - slope, (front ? 1 : -1) * (belly * (0.036 + 0.026 * Math.sin(v * 2.6)) + fold * belly)]
  })
}
function campera(m: Model) {
  const hide: Look = { color: '#4a3021', rough: 0.52, both: true }, worn: Look = { color: '#533726', rough: 0.5, both: true }, lining: Look = { color: '#3a2422', rough: 0.7, both: true }
  const brass: Look = { color: '#a89a7c', rough: 0.3, metal: 0.95 }, rib: Look = { color: '#2a1d16', rough: 0.85 }
  for (const s of [1, -1] as const) {
    m.add(hide, panel(s, true))
    m.add(hide, panel(s, false))
    m.add(lining, sheet(3, 4, (u, v) => [s * (0.004 + u * 0.05), -0.04 - v * 0.57, 0.014 + 0.01 * u]))
    m.add(hide, sheet(14, 16, (u, v) => {
      const a = u * TAU, cap = Math.sqrt(1 - Math.max(0, 1 - v / 0.13) ** 2), r = (0.012 + 0.052 * cap - 0.022 * v) * (1 + 0.13 * Math.sin(v * 34 + Math.sin(a) * 1.6) * (0.35 + 0.65 * Math.exp(-(((v - 0.52) / 0.24) ** 2))))
      const x = 0.152 + 0.034 * cap + 0.068 * Math.sin(v * 1.9) - 0.02 * v
      return [s * (x - Math.cos(a) * r * 0.82), -0.068 - v * 0.547 + Math.cos(a) * 0.03 * cap * (1 - v), 0.05 * v * v + Math.sin(a) * r * 0.9 * s]
    }, true))
    m.add(rib, sheet(20, 2, (u, v) => { const a = u * TAU, r = (0.0385 + 0.001 * Math.cos(a * 10)) * (1 - 0.05 * v); return [s * (0.235 - Math.cos(a) * r * 0.82), -0.61 - v * 0.04, 0.05 + Math.sin(a) * r * 0.9 * s] }, true))
    m.add(worn, bend(plate(outline([[0, 0.002], [s * 0.05, 0.028], [s * 0.088, 0.004], [s * 0.096, -0.055], [s * 0.066, -0.062], [s * 0.074, -0.085], [s * 0.012, -0.235]].map(([x, y]): P2 => [x, y])), 0.004, 0.0012, 1, 1), (x, y, z) => [x, y, z + 0.066 - x * x * 1.9 + Math.max(0, y + 0.035) * -0.75 - Math.max(0, -y - 0.12) * 0.03]), [s * 0.008, -0.04, 0])
    m.add(brass, tube([[s * 0.075, -0.43, 0.066], [s * 0.1, -0.39, 0.062], [s * 0.125, -0.35, 0.056]], 0.0024, 6, 5))
    m.add(brass, box(0.004, 0.018, 0.002, 0.0008), [s * 0.074, -0.441, 0.069])
    m.add(worn, tube([[s * 0.03, -0.056, 0.034], [s * 0.1, -0.073, 0.03], [s * 0.19, -0.095, 0.008]], 0.0022, 8, 5))
    m.add(brass, tube([[s * 0.0095, -0.25, 0.0635], [s * 0.013, -0.42, 0.068], [s * 0.021, -0.645, 0.052]], 0.0026, 10, 5))
  }
  m.add(worn, sheet(18, 5, (u, v) => {
    const a = (u - 0.5) * 4.4, fall = Math.sin(v * 2.5), r = 0.062 + 0.022 * v
    return [Math.sin(a) * r, -0.05 + 0.05 * fall + 0.01 * Math.cos(a), -Math.cos(a) * r * 0.66 - 0.004 * v + 0.004]
  }))
  m.add(rib, tube([[-0.02, -0.004, -0.038], [0, 0.012, -0.042], [0.02, -0.004, -0.038]], 0.0024, 8, 5))
}

function termo(m: Model) {
  const body: Look = { color: '#94989a', rough: 0.36, metal: 0.9 }, grip: Look = { color: '#24272a', rough: 0.66 }
  m.add(body, lathe([[0, -0.132], [0.038, -0.132], [0.0425, -0.128], [0.0435, -0.12], [0.0435, 0.082], [0.042, 0.094], [0.036, 0.106], [0.031, 0.111]], 32))
  m.add(grip, lathe([[0, -0.136], [0.04, -0.136], [0.0446, -0.132], [0.0446, -0.112], [0.0436, -0.11]], 32))
  m.add(CHROME, lathe([[0.0437, 0.072], [0.0447, 0.0735], [0.0447, 0.079], [0.0437, 0.0805]], 32))
  m.add(CHROME, lathe([[0.0437, -0.088], [0.0447, -0.0865], [0.0447, -0.081], [0.0437, -0.0795]], 32))
  m.add(grip, lathe([[0.0305, 0.109], [0.033, 0.111], [0.033, 0.118], [0.031, 0.12]], 28))
  m.add(STEEL, lathe([[0.033, 0.12], [0.0352, 0.121], [0.0338, 0.162], [0.0322, 0.171], [0.028, 0.176], [0, 0.177]], 32))
  m.add(grip, sheet(8, 16, (u, v) => {
    const [a, k] = [u * TAU, v * Math.PI]
    const [cx, cy, dx, dy] = [0.043 + 0.041 * Math.sin(k) ** 0.45, 0.0035 + 0.079 * Math.cos(k), Math.sin(k), Math.cos(k)]
    return [cx - Math.cos(a) * 0.0055 * dx, cy - Math.cos(a) * 0.0055 * dy, Math.sin(a) * -0.0095]
  }, true))
  for (const y of [0.0765, -0.084]) m.add(grip, box(0.014, 0.012, 0.022, 0.003), [0.0475, y, 0])
  m.add({ color: '#8b9092', rough: 0.5, metal: 0.8 }, sheet(10, 1, (u, v) => { const a = (u - 0.5) * 0.9; return [Math.sin(a) * 0.0438, -0.012 + v * 0.022, Math.cos(a) * 0.0438] }))
}

const rosette = print(256, 256, (g) => {
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 44; i++) { g.strokeStyle = `rgba(110,64,24,${0.05 + (i % 5) * 0.025})`; g.lineWidth = 1 + (i % 3) * 0.6; g.beginPath(); for (let y = 0; y <= 256; y += 32) g.lineTo(3 + i * 5.9 + Math.sin(y * 0.02 + i) * 1.3, y); g.stroke() }
})
function guitarra(m: Model) {
  const top: Look = paper('#c08f56', rosette, 0.34), side: Look = { color: '#58301c', rough: 0.36 }, dark: Look = { color: '#2c1c15', rough: 0.5 }, cream: Look = { color: '#d7c9a8', rough: 0.45 }
  const body = (k: number) => {
    const o = new THREE.Shape()
    o.moveTo(0, -0.22)
    o.bezierCurveTo(0.155 * k, -0.2, 0.158 * k, -0.35, 0.118 * k, -0.42).bezierCurveTo(0.096 * k, -0.46, 0.186 * k, -0.49, 0.186 * k, -0.59).bezierCurveTo(0.186 * k, -0.69, 0.08 * k, -0.712, 0, -0.712)
    o.bezierCurveTo(-0.08 * k, -0.712, -0.186 * k, -0.69, -0.186 * k, -0.59).bezierCurveTo(-0.186 * k, -0.49, -0.096 * k, -0.46, -0.118 * k, -0.42).bezierCurveTo(-0.158 * k, -0.35, -0.155 * k, -0.2, 0, -0.22)
    return o
  }
  m.add(side, plate(body(1), 0.084, 0.004, 9, 1))
  m.add(cream, plate(body(1), 0.0025, 0.0018, 9, 1), [0, 0, 0.0445])
  const board = new THREE.ShapeGeometry(body(0.982), 10)
  const [p, uv] = [board.attributes.position, board.attributes.uv]
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.38 + 0.5, (p.getY(i) + 0.72) * 2)
  m.add(top, board, [0, 0, 0.0478])
  m.add({ color: '#0d0907', rough: 1 }, new THREE.CircleGeometry(0.042, 28), [0, -0.405, 0.0482])
  for (const [r, look] of [[0.0435, dark], [0.0475, cream], [0.0515, side], [0.0545, dark]] as const) m.add(look, new THREE.TorusGeometry(r, 0.0016, 4, 32).scale(1, 1, 0.4), [0, -0.405, 0.0482])
  m.add(side, sheet(8, 6, (u, v) => { const a = u * TAU, y = 0.16 - v * 0.41, k = 1 + 0.16 * v; return [-Math.cos(a) * 0.0245 * k, y, 0.044 + Math.min(0.004, Math.sin(a) * 0.021 * k)] }, true))
  m.add(side, box(0.05, 0.07, 0.07, 0.01), [0, -0.226, 0.01])
  m.add(dark, bend(box(0.052, 0.53, 0.006, 0.0015), (x, y, z) => [x * (1 - 0.12 * (y / 0.53)), y, z]), [0, -0.105, 0.051])
  for (let i = 0; i < 14; i++) m.add(STEEL, new THREE.BoxGeometry(0.049 + i * 0.0004, 0.0018, 0.0014), [0, 0.158 - 0.59 * (1 - 2 ** (-(i + 1) / 12)), 0.0546])
  m.add(cream, box(0.049, 0.005, 0.0085, 0.001), [0, 0.1605, 0.0525])
  const head = outline([[-0.026, 0.16], [0.026, 0.16], [0.037, 0.185], [0.036, 0.318], [0.02, 0.328], [0, 0.322], [-0.02, 0.328], [-0.036, 0.318], [-0.037, 0.185]])
  for (const s of [-1, 1]) head.holes.push(outline([[s * 0.0125, 0.195], [s * 0.0215, 0.195], [s * 0.0215, 0.302], [s * 0.0125, 0.302]]))
  const lean = (x: number, y: number, z: number): P3 => [x, y, z - Math.max(0, y - 0.162) * 0.24]
  m.add(side, bend(plate(head, 0.013, 0.0016, 1, 1), lean), [0, 0, 0.043])
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const [x, y, z] = lean(s * 0.044, 0.215 + i * 0.034, 0.043)
    m.add(CHROME, rod(0.0021, 0.022, 6), [x, y, z], [0, 0, Math.PI / 2])
    m.add(cream, box(0.0055, 0.015, 0.0095, 0.002), [x + s * 0.013, y, z])
    m.add(cream, rod(0.0042, 0.013, 8), [s * 0.017, y, z], [0, 0, Math.PI / 2])
  }
  m.add(dark, box(0.165, 0.024, 0.008, 0.003), [0, -0.585, 0.052])
  m.add(cream, box(0.075, 0.003, 0.008, 0.0008), [0, -0.58, 0.057])
  for (let i = 0; i < 6; i++) {
    const [a, b] = [-0.0205 + i * 0.0082, -0.0275 + i * 0.011]
    m.add(i < 3 ? CHROME : cream, tube([[a, 0.16, 0.0572], [(a + b) / 2, -0.21, 0.0588], [b, -0.58, 0.0612]], 0.00055 + (5 - i) * 0.00007, 2, 3))
  }
}

const sticker = print(256, 96, (g) => {
  g.fillStyle = '#e9e0c8'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#28323a'; g.fillRect(6, 6, 244, 84); g.fillStyle = '#e4d3a6'
  g.textAlign = 'center'; g.font = '800 34px "Arial Narrow", Arial, sans-serif'; g.fillText('EL TORNILLO', 128, 48); g.font = '600 16px Arial, sans-serif'; g.fillText('HERRAMIENTAS', 128, 74)
})
function herramientas(m: Model) {
  const red: Look = { color: '#8f2b22', rough: 0.42, metal: 0.25 }, edge: Look = { color: '#7a261f', rough: 0.5, metal: 0.3 }, bare: Look = { color: '#8a8680', rough: 0.5, metal: 0.8 }
  const shell = (w: number, d: number, taper: number) => (u: number, v: number): P2 => squircle(u, (w / 2) * (1 - taper * v), (d / 2) * (1 - taper * v * 1.6), 16)
  const tray = shell(0.4, 0.185, 0)
  m.add(red, sheet(40, 5, (u, v) => { const [x, z] = tray(u, v), dent = 0.0035 * Math.exp(-(((x - 0.1) / 0.045) ** 2)) * Math.sin(v * 3.1) * (z > 0 ? 1 : 0); return [x, -0.232 + v * 0.125, z - dent] }, true))
  m.add(red, box(0.396, 0.004, 0.181, 0.0015), [0, -0.231, 0])
  const lid = shell(0.406, 0.191, 0.05)
  m.add(red, sheet(40, 4, (u, v) => { const [x, z] = lid(u, Math.max(0, v - 0.45) * 1.8); return [x * (v === 1 ? 0.985 : 1), -0.108 + v * 0.052, z * (v === 1 ? 0.95 : 1)] }, true))
  m.add(red, sheet(40, 1, (u, v) => { const [x, z] = lid(u, 0.99); return [x * 0.985 * (1 - v), -0.056, z * 0.95 * (1 - v)] }, true))
  m.add(edge, sheet(40, 2, (u, v) => { const [x, z] = squircle(u, 0.2045 - (v === 0.5 ? 0 : 0.0015), 0.097 - (v === 0.5 ? 0 : 0.0015), 16); return [x, -0.112 + v * 0.01, z] }, true))
  for (const s of [-1, 1]) {
    m.add(bare, box(0.026, 0.004, 0.03, 0.0012), [s * 0.085, -0.053, 0])
    m.add(bare, tube([[s * 0.085, -0.053, 0], [s * 0.087, -0.03, 0], [s * 0.078, -0.007, 0], [s * 0.055, 0, 0]], 0.004, 8, 7))
    m.add(bare, box(0.03, 0.044, 0.0035, 0.001), [s * 0.125, -0.106, 0.0975])
    m.add(STEEL, box(0.021, 0.03, 0.005, 0.0018), [s * 0.125, -0.1, 0.1], [-0.09, 0, 0])
    m.add(STEEL, tube([[s * 0.125 - 0.011, -0.114, 0.101], [s * 0.125 - 0.009, -0.126, 0.103], [s * 0.125 + 0.009, -0.126, 0.103], [s * 0.125 + 0.011, -0.114, 0.101]], 0.0014, 8, 5))
    for (const y of [-0.121, -0.221]) for (const z of [-0.066, 0.066]) m.add(bare, ball(0.0033, 7), [s * 0.1995, y, z])
  }
  m.add(RUBBER, sheet(12, 12, (u, v) => { const a = u * TAU, r = 0.0098 * (1 + 0.05 * Math.cos(v * TAU * 6)); return [-0.056 + v * 0.112, Math.sin(a) * r, Math.cos(a) * r * 1.15] }, true))
  m.add(paper('#ffffff', sticker, 0.6), new THREE.PlaneGeometry(0.115, 0.043), [0.005, -0.172, 0.0945], [0, 0, -0.012])
}

const R = 0.11
function ballPanel(m: Model, look: Look, corners: readonly THREE.Vector3[]) {
  const middle = corners.reduce((a, c) => a.add(c), new THREE.Vector3()).normalize()
  const N = 4
  const pos: number[] = [], index: number[] = []
  corners.forEach((a, k) => {
    const b = corners[(k + 1) % corners.length], base = pos.length / 3
    for (let i = 0; i <= N; i++) for (let j = 0; j <= i; j++) {
      const p = middle.clone().multiplyScalar(1 - i / N).addScaledVector(a, (i - j) / N).addScaledVector(b, j / N)
      p.setLength(R * (i === N ? 0.984 : 1.002 - 0.004 * (i / N) ** 4))
      pos.push(...p.toArray())
      if (i < N) { const [s, t] = [base + (i * (i + 1)) / 2 + j, base + ((i + 1) * (i + 2)) / 2 + j]; index.push(s, t, t + 1); if (j < i) index.push(s, t + 1, s + 1) }
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const normal = pos.slice()
  for (let i = 0; i < pos.length; i += 3) {
    const p = new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2])
    if (p.length() < R * 0.99) p.normalize().addScaledVector(middle, -middle.dot(p.clone().normalize())).normalize().multiplyScalar(0.9).add(new THREE.Vector3(pos[i], pos[i + 1], pos[i + 2]).normalize())
    p.normalize().toArray(normal, i)
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3))
  g.setIndex(index)
  m.add(look, g, [0, 0.112, 0.02], [0.5, 0.35, 0])
}
function pelota(m: Model) {
  const white: Look = { color: '#d9d6cb', rough: 0.48 }, dusty: Look = { color: '#c6c1b3', rough: 0.62 }, black: Look = { color: '#222326', rough: 0.5 }
  const at = new THREE.IcosahedronGeometry(1, 0).attributes.position
  const all = Array.from({ length: at.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(at, i))
  const tips = all.filter((v, i) => all.findIndex((o) => o.distanceTo(v) < 0.01) === i)
  const close = (a: THREE.Vector3, b: THREE.Vector3) => a !== b && a.dot(b) > 0.4
  const cut = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().lerp(b, 1 / 3).normalize()
  const after = (c: THREE.Vector3, n: THREE.Vector3) => tips.find((o) => close(o, c) && close(o, n) && c.clone().cross(n).dot(o) > 0)!
  tips.forEach((c) => {
    const around = [tips.find((o) => close(o, c))!]
    while (around.length < 5) around.push(after(c, around[around.length - 1]))
    ballPanel(m, black, around.map((n) => cut(c, n)))
    around.forEach((n, k) => {
      const next = around[(k + 1) % 5]
      if (tips.indexOf(c) < tips.indexOf(n) && tips.indexOf(c) < tips.indexOf(next)) ballPanel(m, (tips.indexOf(n) + k) % 3 ? white : dusty, [cut(c, n), cut(n, c), cut(n, next), cut(next, n), cut(next, c), cut(c, next)])
    })
  })
}

const warning = print(512, 192, (g) => {
  g.fillStyle = '#eee8d8'; g.fillRect(0, 0, 512, 192)
  g.fillStyle = '#8c2320'; g.fillRect(0, 0, 512, 16); g.fillRect(0, 176, 512, 16)
  g.textAlign = 'center'; g.fillStyle = '#272727'
  g.font = '800 27px Arial, sans-serif'; g.fillText('MATAFUEGO', 256, 58)
  g.font = '700 16px Arial, sans-serif'; g.fillText('POLVO ABC · 1 kg', 256, 84)
  for (const [i, t] of ['A', 'B', 'C'].entries()) { g.fillStyle = ['#4e7a4a', '#a33a30', '#3c5f8f'][i]; g.fillRect(196 + i * 42, 98, 36, 36); g.fillStyle = '#fff'; g.font = '800 25px Arial, sans-serif'; g.fillText(t, 214 + i * 42, 125) }
  g.fillStyle = '#272727'; g.font = '600 14px Arial, sans-serif'; g.fillText('VENCE 08/2019', 256, 164)
  g.fillStyle = '#555'; for (const x of [70, 376]) for (let i = 0; i < 8; i++) g.fillRect(x, 40 + i * 15, 66 - (i % 3) * 12, 4)
})
function matafuego(m: Model) {
  const red: Look = { color: '#9f231d', rough: 0.3, metal: 0.2 }
  m.add(red, lathe([[0, -0.352], [0.036, -0.355], [0.045, -0.352], [0.0495, -0.342], [0.0495, -0.132], [0.046, -0.112], [0.036, -0.094], [0.022, -0.083], [0.0185, -0.076], [0.0185, -0.066]], 32))
  m.add(RUBBER, lathe([[0, -0.36], [0.046, -0.36], [0.0512, -0.355], [0.0512, -0.334], [0.05, -0.332]], 32))
  m.add(paper('#ffffff', warning, 0.5), lathe([[0.04995, -0.292], [0.04995, -0.172]], 32), [0, 0, 0], [0, Math.PI, 0])
  m.add(STEEL, lathe([[0.0205, -0.072], [0.0215, -0.069], [0.0215, -0.056], [0.015, -0.052], [0.0135, -0.03], [0.0105, -0.026]], 18))
  for (const [low, high] of [[0.006, 0.02], [-0.018, -0.026]]) {
    m.add(red, bend(box(0.02, 0.0035, 0.11, 0.0015), (x, y, z) => { const k = (z + 0.055) / 0.11; return [x * (1 - 0.18 * k), y + low + (high - low) * k + (Math.abs(x) > 0.008 ? -0.006 : 0), z + 0.034] }))
  }
  m.add(STEEL, box(0.0165, 0.036, 0.022, 0.003), [0, -0.012, -0.012])
  m.add(CHROME, rod(0.0022, 0.034, 8), [0, 0, 0.004], [0, 0, Math.PI / 2])
  m.add(CHROME, ring(0.0105, 0.0011, 18), [0.027, 0, 0.004], [0.3, 0.2, 0])
  m.add({ color: '#b48a35', rough: 0.6 }, tube([[0.02, 0.002, 0.004], [0.022, -0.016, 0.012], [0.008, -0.03, 0.02], [-0.014, -0.018, 0.012]], 0.0011, 8, 4))
  m.add(CHROME, new THREE.CylinderGeometry(0.0125, 0.0125, 0.008, 20).rotateX(Math.PI / 2), [0, -0.043, 0.017])
  m.add({ color: '#e8e4d8', rough: 0.4 }, new THREE.CircleGeometry(0.0108, 20), [0, -0.043, 0.0212])
  m.add({ color: '#5a8a52', rough: 0.5 }, new THREE.RingGeometry(0.006, 0.0095, 12, 1, 0.9, 1.3), [0, -0.043, 0.0214])
  m.add(BLACK, box(0.0012, 0.009, 0.0004, 0.0001), [-0.002, -0.0405, 0.0216], [0, 0, 0.6])
  m.add(RUBBER, tube([[0.01, -0.042, -0.004], [0.034, -0.044, -0.012], [0.058, -0.07, -0.016], [0.0615, -0.13, -0.008], [0.0595, -0.225, 0]], 0.0062, 24, 8))
  m.add(STEEL, rod(0.0078, 0.014, 12), [0.018, -0.0415, -0.007], [0, 0.3, Math.PI / 2])
  m.add(RUBBER, lathe([[0, -0.292], [0.0125, -0.29], [0.0095, -0.24], [0.0078, -0.222], [0, -0.22]], 14), [0.0595, 0, 0])
  m.add(BLACK, box(0.03, 0.009, 0.013, 0.002), [0.05, -0.2, 0])
}

const napkin = print(128, 128, (g) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128)
  g.fillStyle = 'rgba(120,120,110,.1)'; for (let x = 4; x < 128; x += 8) for (let y = 4; y < 128; y += 8) g.fillRect(x, y, 3, 3)
  const fat = g.createRadialGradient(60, 66, 4, 60, 66, 42); fat.addColorStop(0, 'rgba(176,128,50,.55)'); fat.addColorStop(1, 'rgba(176,128,50,0)'); g.fillStyle = fat; g.fillRect(0, 0, 128, 128)
})
const crust = print(256, 128, (g) => {
  g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 256, 128)
  const spot = (x: number, y: number, r: number, c: string) => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, c); k.addColorStop(1, 'rgba(150,84,30,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2) }
  for (let i = 0; i < 30; i++) spot((i * 53) % 256, 20 + (i * 37) % 100, 12 + (i % 5) * 7, `rgba(140,76,28,${0.18 + (i % 4) * 0.09})`)
  for (let i = 0; i < 26; i++) spot((i * 97) % 256, (i * 61) % 128, 3 + (i % 3) * 2, 'rgba(92,46,16,.6)')
})
function empanada(m: Model) {
  const dough = paper('#d3a35f', crust, 0.6), rim: Look = { color: '#b98247', rough: 0.62 }
  const W = 0.074
  const lay: P3 = [-1.02, 0, 0], at: P3 = [0, 0.061, 0.026]
  const half = (s: 1 | -1) => sheet(22, 10, (u, v) => {
    const x = (u * 2 - 1) * W, long = Math.sqrt(Math.max(0, W * W - x * x)), y = long * v
    const [fold, seal] = [Math.sqrt(1 - Math.max(0, 1 - y / 0.02) ** 2), Math.max(0, 1 - (x * x + y * y) / (W * W))]
    const fat = 0.0225 * fold * Math.min(1, seal * 2.1) ** 0.6
    return [x, y, s * (fat * (1 + 0.05 * Math.sin(x * 130 + y * 90)) + 0.0014 * v)]
  })
  m.add({ ...dough, both: true }, half(1), at, lay)
  m.add({ color: '#c08d50', rough: 0.65, both: true }, half(-1), at, lay)
  m.add(rim, sheet(10, 78, (u, v) => {
    const a = -0.03 + v * (Math.PI + 0.06), turn = u * TAU
    const twist = v * 15 * TAU
    const fat = 0.0066 * (0.72 + 0.4 * Math.max(0, Math.cos(turn - twist)) ** 1.5) * (0.55 + 0.45 * Math.min(1, Math.sin(Math.max(0, a)) * 5))
    const r = W - 0.001 - Math.cos(turn) * fat * 1.15
    return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(turn) * fat * 0.95]
  }, true), at, lay)
  m.add({ ...paper('#ece8dd', napkin, 0.95), both: true }, sheet(12, 12, (u, v) => {
    const [x, z] = [(u - 0.5) * 0.17, (v - 0.5) * 0.15], far = Math.hypot(x / 0.085, z / 0.075)
    return [x, 0.004 - 0.02 * Math.max(0, far - 0.55) ** 1.4 + 0.0025 * Math.sin(u * 14 + v * 5) * far, z]
  }), [0, 0.046, -0.01], [0.2, 0.35, 0])
}

const MAKE: Record<BotinId, (m: Model) => void> = { estereo, celu, campera, termo, guitarra, herramientas, pelota, matafuego, empanada }
const made = new Map<BotinId, Model>()
export function makeBotin(id: BotinId): THREE.Group {
  let model = made.get(id)
  if (!model) { model = new Model(); MAKE[id](model); made.set(id, model) }
  return model.pieces(new THREE.Group())
}
