import * as THREE from 'three'
import { MOVE, type P3, type Parts, printed, prop, shape, stuff } from './propTools'

const { sin, cos, exp, abs, PI, max, min, sqrt } = Math
const TAU = PI * 2
const soft = (x: number) => { const k = min(1, max(0, x)); return k * k * (3 - 2 * k) }
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Reads a table of rows sorted by their first number, with a smooth curve through the rows. */
function along(rows: readonly (readonly number[])[], x: number, column: number): number {
  const last = rows.length - 1, i = min(last, max(1, rows.findIndex((r) => r[0] >= x) + (x > rows[last][0] ? last + 1 : 0)))
  const [a, b] = [rows[i - 1], rows[i]], before = rows[max(0, i - 2)], after = rows[min(last, i + 1)], wide = b[0] - a[0]
  const k = min(1, max(0, (x - a[0]) / wide)), m0 = (b[column] - before[column]) / (b[0] - before[0]) * wide, m1 = (after[column] - a[column]) / (after[0] - a[0]) * wide
  return a[column] * (1 + 2 * k) * (1 - k) ** 2 + m0 * k * (1 - k) ** 2 + b[column] * k * k * (3 - 2 * k) + m1 * k * k * (k - 1)
}

const black = stuff('#17181b', 0.5), rubber = stuff('#1d1e21', 0.88), steel = stuff('#b9bcbd', 0.28, 0.95), brass = stuff('#b48f46', 0.32, 0.95)
const glass = stuff('#dfe9ea', 0.06, 0, { see: 0.62 }), lens = stuff('#1a2436', 0.05, 0.4)
const bone = stuff('#e6dcc3', 0.5)
const walnut = printed('madera', '#5d3923', 0.42), paper = printed('tela', '#f3efe6', 0.9)

export type HatKind = 'tango' | 'gaucho' | 'cocina' | 'pintor' | 'novio'
const FELT = { tango: '#24262d', gaucho: '#3a2a20' } as const

function brimmed(p: Parts, kind: 'tango' | 'gaucho') {
  const low = kind === 'gaucho', felt = stuff(FELT[kind], 0.93), high = low ? 0.092 : 0.118, wide = low ? 0.088 : 0.058
  const rim = (a: number, k: number): P3 => {
    const side = abs(sin(a)) ** 2, front = max(0, cos(a)), r = wide * k - 0.005 * (1 - k)
    return [sin(a) * (0.109 + r * (low ? 1 : 0.9)), 0.128 + k * k * (low ? 0.012 * side - 0.004 : 0.03 * side - 0.02 * front ** 2 + 0.014 * max(0, -cos(a))), cos(a) * (0.13 + r)]
  }
  const crown = (u: number, v: number): P3 => {
    const a = u * TAU, wall = min(1, v / 0.62), top = max(0, (v - 0.62) / 0.38)
    const pinch = low ? 0 : 0.2 * exp(-(((abs(Math.atan2(sin(a), cos(a))) - 0.62) / 0.34) ** 2)) * soft(v / 0.6)
    const r = (1 - 0.13 * wall ** 2 - pinch) * (1 - top ** 1.6), x = sin(a) * 0.109 * r, z = cos(a) * 0.13 * r
    const crease = low ? 0.012 * soft(top) : 0.034 * exp(-((x / 0.027) ** 2)) * soft((v - 0.45) / 0.3)
    return [x, 0.126 + high * soft(0.12 + wall * 0.88) + 0.008 * sin(top * PI / 2) - crease - (low ? 0 : 0.012 * max(0, -cos(a)) * wall), z]
  }
  p.sheet(felt, (u, v) => rim(u * TAU, v), 40, 5).sheet(felt, crown, 40, 16)
  p.tube(stuff(low ? '#2b1f18' : '#15161a', 0.8), Array.from({ length: 28 }, (_, i) => rim(i / 28 * TAU, 1)), 0.0026, undefined, 56, 6, true)
  p.sheet(stuff(low ? '#7b2f26' : '#0f1013', 0.42), (u, v) => { const a = u * TAU; return [sin(a) * 0.1115, 0.13 + v * 0.028, cos(a) * 0.1325] }, 40, 1)
  if (low) p.tube(stuff('#20160f', 0.7), [[0.105, 0.12, 0.01], [0.096, 0.03, 0.035], [0.06, -0.035, 0.085], [0, -0.052, 0.1], [-0.06, -0.035, 0.085], [-0.096, 0.03, 0.035], [-0.105, 0.12, 0.01]], 0.0022)
  else p.box(stuff('#0f1013', 0.42), 0.006, 0.026, 0.034, [0.113, 0.144, 0.02], 0.003)
}
function cookCap(p: Parts) {
  const cloth = printed('tela', '#f1ede4', 0.95)
  p.sheet(cloth, (u, v) => { const a = u * TAU; return [sin(a) * (0.113 - 0.002 * v), 0.134 + v * 0.05 + 0.012 * max(0, -cos(a)) - 0.004, cos(a) * (0.134 - 0.002 * v)] }, 32, 2)
  p.sheet(cloth, (u, v) => {
    const a = u * TAU, puff = 1 + 0.13 * sin(min(1, v * 1.9) * PI) + 0.025 * sin(a * 14) * sin(v * PI), r = v < 0.45 ? puff : puff * sqrt(max(0, 1 - ((v - 0.45) / 0.55) ** 2))
    return [sin(a) * 0.111 * r, 0.178 + 0.082 * sin(v * PI / 2) + 0.004 * sin(a * 3 + 1), cos(a) * 0.132 * r - 0.012 * v]
  }, 56, 12)
}
function beret(p: Parts) {
  const wool = stuff('#6f2430', 0.97)
  p.sheet(stuff('#4a1922', 0.95), (u, v) => { const a = u * TAU; return [sin(a) * 0.111, 0.118 + v * 0.026 + 0.016 * max(0, -cos(a)) - 0.004, cos(a) * 0.133] }, 32, 1)
  p.sheet(wool, (u, v) => {
    const a = u * TAU, r = v < 0.35 ? lerp(1, 1.36, sin(v / 0.35 * PI / 2)) : 1.36 * cos((v - 0.35) / 0.65 * PI / 2) ** 0.8, lean = 0.034 * soft(v * 1.6)
    const y = v < 0.35 ? 0.142 + 0.022 * v / 0.35 : 0.164 + 0.042 * sin((v - 0.35) / 0.65 * PI / 2)
    return [sin(a) * 0.112 * r + lean, y - 0.3 * lean * sin(a) * r + 0.0035 * sin(a * 5 + v * 7) * sin(v * PI) + 0.012 * max(0, -cos(a)) * (1 - v), cos(a) * 0.13 * r - 0.006 * v]
  }, 40, 14)
  p.bar(wool, [0.036, 0.206, -0.006], [0.04, 0.224, -0.008], 0.004, 0.003, 6)
}
function partyHat(p: Parts) {
  p.at([0.02, 0.195, -0.005, -0.12, 0, -0.16], () => {
    for (let i = 0; i < 5; i++) {
      const [a, b] = [i / 5, (i + 1) / 5]
      p.sheet(stuff(['#c9a441', '#7d2f4d', '#dcd3c0'][i % 3], 0.35, i % 3 ? 0 : 0.45), (u, v) => { const q = u * TAU, k = lerp(a, b, v), r = 0.077 * (1 - k * 0.97); return [sin(q) * r, k * 0.2, cos(q) * r] }, 24, 1)
    }
    for (let i = 0; i < 26; i++) { const [a, t] = [i * 2.4, (i % 7) / 7 * PI]; p.bar(stuff(i % 2 ? '#dcd3c0' : '#c9a441', 0.6), [0, 0.195, 0], [sin(a) * sin(t) * 0.03, 0.2 + cos(t) * 0.03, cos(a) * sin(t) * 0.03], 0.0016, 0.001, 4) }
  })
  p.tube(stuff('#d8d2c6', 0.7), [[0.093, 0.2, 0], [0.1, 0.08, 0.03], [0.068, -0.03, 0.085], [0, -0.052, 0.1], [-0.068, -0.03, 0.085], [-0.1, 0.08, 0.03], [-0.062, 0.19, 0]], 0.0013, undefined, 36, 5)
}
/** Modeled around the skull: the origin is the head joint and the forehead looks to +z. */
export const hat = (parent: THREE.Object3D, kind: HatKind) => prop(parent, `sombrero-${kind}`, (p) => {
  if (kind === 'cocina') cookCap(p)
  else if (kind === 'pintor') beret(p)
  else if (kind === 'novio') partyHat(p)
  else brimmed(p, kind)
}, { detail: 0.85 })
export const faceCream = (parent: THREE.Object3D) => prop(parent, 'cara-pintada', (p) => {
  for (const s of [-1, 1]) for (const [i, c] of ['#a3283a', '#ece6da'].entries())
    p.sheet(stuff(c, 0.85), (u, v) => { const x = 0.036 + u * 0.034, y = 0.056 - i * 0.013 - v * 0.011 + u * 0.01; return [s * x, y, 0.1265 - ((x - 0.03) / 0.05) ** 2 * 0.029 - (y - 0.045) * 0.12] }, 5, 1)
})

export const photoCamera = (parent: THREE.Object3D) => prop(parent, 'camara-fotos', (p) => {
  const skin = printed('cuero', '#232427', 0.72)
  p.at([0, 0.088, 0.182], () => {
    p.box(skin, 0.136, 0.082, 0.052, undefined, 0.012, 2).box(black, 0.132, 0.014, 0.05, [0, 0.042, 0], 0.006)
    p.box(skin, 0.034, 0.086, 0.032, [-0.056, -0.001, 0.028], 0.014, 2)
    p.sheet(black, (u, v) => { const a = lerp(-1, 1, u), k = 1 - 0.32 * v; return [a * 0.031 * k, 0.045 + v * 0.032 - 0.006 * a * a, lerp(-0.026, 0.036, 0.5) + (v - 0.5) * -0.006 + 0.03 * cos(a * 1.4) * k] }, 10, 4)
    p.box(black, 0.046, 0.036, 0.046, [0, 0.058, 0.002], 0.01, 2)
    p.lathe(black, [[0.012, 0], [0.012, 0.007], [0.009, 0.009], [0, 0.009]], [-0.045, 0.049, 0], 18).lathe(steel, [[0.006, 0], [0.006, 0.005], [0, 0.005]], [-0.056, 0.049, 0.03], 14)
    const barrel: [number, number][] = [[0.034, 0.024], [0.034, 0.04], [0.0325, 0.041], [0.0325, 0.047], [0.036, 0.049], [0.036, 0.07], [0.0345, 0.071], [0.0345, 0.078], [0.0375, 0.08], [0.0375, 0.102], [0.034, 0.105], [0.0315, 0.105], [0.0305, 0.098]]
    p.lathe(rubber, barrel, [0.006, -0.004, 0, PI / 2], 28).ring(stuff('#a88d4d', 0.4, 0.8), 0.0376, 0.0011, [0.006, -0.004, 0.0905])
    for (let i = 0; i < 26; i++) p.box(black, 0.003, 0.0022, 0.019, [0.006 + cos(i / 26 * TAU) * 0.0362, -0.004 + sin(i / 26 * TAU) * 0.0362, 0.0595, 0, 0, i / 26 * TAU], 0.0008)
    p.ball(lens, 0.0305, 0.0305, 0.007, [0.006, -0.004, 0.096], 20).card(stuff('#d7d3ca', 0.6), 0.03, 0.004, [0, 0.0555, 0.0256]).ball(black, 0.017, 0.012, 0.01, [0, 0.055, -0.026], 12)
  })
  for (const s of [-1, 1]) p.strap(printed('tela', '#5d2a2b', 0.9), [[s * 0.071, 0.115, 0.18], [s * 0.098, 0.05, 0.16], [s * 0.1, -0.05, 0.12], [s * 0.088, -0.115, 0.03], [s * 0.05, -0.08, -0.07], [0, -0.06, -0.09]], 0.024, [s, 0.15, 0.1])
}, { detail: 0.6 })
/** The origin is the right hand on the lens. The body rests on the right shoulder. */
export const newsCamera = (parent: THREE.Object3D) => prop(parent, 'camara-tele', (p) => {
  const shell = stuff('#2b2d31', 0.58), grey = stuff('#565a60', 0.5)
  p.at([0.075, 0.045, -0.24], () => {
    p.box(shell, 0.112, 0.175, 0.32, undefined, 0.018, 2).box(grey, 0.116, 0.05, 0.27, [0, 0.03, 0.01], 0.008).box(shell, 0.092, 0.135, 0.09, [0, 0.005, -0.2], 0.014, 2)
    p.box(stuff('#8a7a45', 0.6), 0.066, 0.042, 0.004, [0, 0.02, -0.246], 0.001).box(rubber, 0.09, 0.03, 0.18, [0, -0.095, -0.03], 0.012, 2)
    p.tube(black, [[0, 0.085, 0.12], [0, 0.145, 0.1], [0, 0.155, 0.01], [0, 0.148, -0.08], [0, 0.085, -0.1]], 0.013, undefined, 24, 10)
    p.lathe(rubber, [[0.036, 0.15], [0.036, 0.18], [0.043, 0.184], [0.043, 0.23], [0.04, 0.234], [0.04, 0.262], [0.047, 0.266], [0.047, 0.298], [0.038, 0.3], [0.036, 0.29]], [0, 0.005, 0, PI / 2], 28)
    p.ball(lens, 0.037, 0.037, 0.01, [0, 0.005, 0.286], 20).box(black, 0.045, 0.06, 0.1, [-0.062, -0.002, 0.225], 0.016, 2)
    p.sheet(black, (u, v) => { const a = u * TAU + PI / 4, q = max(abs(cos(a)), abs(sin(a))), r = lerp(0.048, 0.072, v); return [cos(a) / q * r * 1.15, 0.005 + sin(a) / q * r * 0.85, 0.296 + v * 0.062] }, 32, 1)
    p.bar(black, [0.05, 0.095, 0.1], [0.12, 0.095, 0.11], 0.008).box(black, 0.046, 0.05, 0.12, [0.125, 0.095, 0.08], 0.01, 2).lathe(rubber, [[0.016, 0], [0.022, 0.03], [0.025, 0.036], [0.018, 0.034]], [0.125, 0.095, 0.02, -PI / 2], 18)
    p.bar(steel, [-0.055, 0.1, 0.09], [-0.055, 0.105, 0.16], 0.006).lathe(stuff('#3c3d42', 1), [[0, 0], [0.02, 0.004], [0.026, 0.02], [0.026, 0.13], [0.02, 0.15], [0, 0.156]], [-0.055, 0.105, 0.13, PI / 2], 18)
    p.tube(rubber, [[-0.055, 0.1, 0.09], [-0.066, 0.05, 0.02], [-0.064, -0.03, -0.08], [-0.05, -0.02, -0.16]], 0.0035)
    p.card(printed('canal'), 0.075, 0.056, [0.0565, -0.035, 0.04, 0, PI / 2]).card(printed('canal'), 0.075, 0.056, [-0.0565, -0.035, 0, 0, -PI / 2])
    p.box(stuff('#c23b33', 0.4), 0.012, 0.012, 0.008, [0, 0.094, 0.15], 0.003)
  })
}, { detail: 0.75 })
export const microphone = (parent: THREE.Object3D, tv: boolean) => prop(parent, `microfono-${tv}`, (p) => {
  p.lathe(stuff('#25272b', 0.42, 0.5), [[0, -0.1], [0.0115, -0.1], [0.0125, -0.09], [0.0165, 0.07], [0.0165, 0.07], [0.02, 0.074], [0.02, 0.082]], undefined, 20)
  p.box(black, 0.009, 0.02, 0.004, [0, 0.03, 0.0145], 0.002)
  p.lathe(stuff(tv ? '#2c3e66' : '#74263c', 1), Array.from({ length: 9 }, (_, i) => { const a = lerp(-1.05, PI / 2, i / 8); return [cos(a) * 0.036, 0.163 + sin(a) * 0.041] as const }), undefined, 24)
  p.box(stuff('#e9e4d6', 0.5), 0.05, 0.05, 0.05, [0, 0.102, 0], 0.004)
  for (let i = 0; i < 4; i++) p.at([0, 0.102, 0, 0, i * PI / 2], () => p.card(printed('canal'), 0.046, 0.044, [0, 0, 0.0256]))
  p.tube(rubber, [[0, -0.1, 0], [0.002, -0.15, -0.012], [-0.01, -0.24, -0.06], [-0.05, -0.33, -0.12], [-0.13, -0.34, -0.17]], 0.0032, undefined, 26, 6)
})
export const brush = (parent: THREE.Object3D) => prop(parent, 'pincel', (p) => {
  p.at([0.012, 0.014, 0, PI / 2 - 0.22], () => {
    p.lathe(stuff('#8d3b2c', 0.3), [[0, -0.1], [0.003, -0.098], [0.0062, 0.02], [0.004, 0.1]], undefined, 12).lathe(steel, [[0.0042, 0.098], [0.0058, 0.11], [0.0058, 0.132]], undefined, 14)
    p.lathe(stuff('#5a4030', 0.9), [[0.0056, 0.13], [0.0085, 0.15], [0.006, 0.17]], undefined, 12).lathe(stuff('#2f6f8e', 0.35), [[0.0062, 0.163], [0.0066, 0.174], [0, 0.192]], undefined, 12)
  })
})
export const palette = (parent: THREE.Object3D) => prop(parent, 'paleta', (p) => {
  const board = shape([[-0.17, -0.02], [-0.13, 0.1], [0, 0.135], [0.13, 0.1], [0.17, -0.01], [0.11, -0.1], [0.03, -0.075], [-0.04, -0.115], [-0.13, -0.1]], true)
  board.holes.push(shape(Array.from({ length: 9 }, (_, i): [number, number] => [0.075 + cos(i / 9 * TAU) * 0.017, -0.035 + sin(i / 9 * TAU) * 0.022])))
  p.at([-0.02, 0, 0, -PI / 2 + 0.12, 0, 0.05], () => {
    p.cut(printed('madera', '#b9875a', 0.4), board, 0.006, 0.002)
    for (const [i, c] of ['#e8e2d3', '#c99a2c', '#a63d2c', '#2f6f8e', '#2c5b46', '#1f2532', '#c56f3a'].entries()) {
      const a = lerp(2.9, 0.35, i / 6)
      p.ball(stuff(c, 0.28), 0.015 + (i % 3) * 0.003, 0.012 + (i % 2) * 0.004, 0.006, [cos(a) * 0.125, sin(a) * 0.09, 0.005, 0, 0, i], 10)
    }
    p.ball(stuff('#6d8a92', 0.3), 0.034, 0.018, 0.003, [-0.01, 0, 0.004, 0, 0, 0.5], 14)
  })
}, { detail: 0.8 })
export const tongs = (parent: THREE.Object3D) => prop(parent, 'pinzas', (p) => {
  for (const s of [-1, 1]) {
    p.strap(steel, [[0, 0.01, -0.09], [s * 0.012, 0.006, -0.06], [s * 0.021, 0, 0.04], [s * 0.018, -0.012, 0.16], [s * 0.006, -0.03, 0.235]], 0.017, [s, 0, 0])
    p.box(steel, 0.004, 0.022, 0.035, [s * 0.006, -0.032, 0.245, 0.14], 0.0015)
  }
  p.ring(steel, 0.008, 0.0016, [0, 0.01, -0.098, 0, PI / 2], 14)
})
export function sandwich(p: Parts, wrap: boolean) {
  const half = (s: number) => p.sheet(printed('pan', '#ffffff', 0.72), (u, v) => {
    const a = (u - 0.5) * PI * 1.08, x = lerp(-1, 1, v), end = sqrt(max(0, 1 - abs(x) ** 3.4)), cut = v > 0.02 && v < 0.98 ? 0.0022 * exp(-((((v * 4) % 1 - 0.5 + (u - 0.5) * 0.3) * 8) ** 2)) : 0
    return [x * 0.098, s * (0.006 + (cos(a) * 0.027 + cut) * end), sin(a) * 0.036 * end + 0.004]
  }, 14, 22)
  half(1); half(-1)
  p.box(stuff('#efdcb4', 0.95), 0.172, 0.009, 0.058, [0, -0.002, 0.002], 0.004)
  p.tube(printed('carne', '#ffffff', 0.35), [[-0.108, 0.006, 0.02], [-0.05, 0.004, 0.017], [0.05, 0.004, 0.017], [0.106, 0.008, 0.021]], 0.0155, undefined, 20, 12)
  for (const s of [-1, 1]) p.ball(printed('carne', '#b98a78', 0.35), 0.013, 0.0145, 0.0145, [s * 0.108, 0.007, 0.0205], 12)
  for (let i = 0; i < 16; i++) p.ball(stuff(['#49602b', '#8b2f1f', '#6d7f36'][i % 3], 0.35), 0.006, 0.0028, 0.005, [-0.085 + i * 0.0113, 0.009 + 0.002 * sin(i * 3), 0.03 + 0.005 * sin(i * 5), 0, i], 6)
  if (wrap) p.sheet(paper, (u, v) => { const a = lerp(-0.4, PI + 0.55, u), r = 1.12 + 0.07 * sin(v * 9 + u * 5); return [lerp(-0.055, 0.06, v) + 0.006 * sin(u * 11), -sin(a) * 0.036 * r, -cos(a) * 0.041 * r + 0.004] }, 18, 6)
}
export const choripan = (parent: THREE.Object3D) => prop(parent, 'choripan', (p) => p.at([0.012, 0, 0.012, 0, 0, PI / 2], () => sandwich(p, true)), { detail: 0.8 })

const wineGlass = (p: Parts, x: number, y: number, z: number, wine: string) => p.at([x, y, z], () => {
  p.lathe(glass, [[0.031, 0], [0.03, 0.002], [0.004, 0.006], [0.0032, 0.07], [0.012, 0.079], [0.032, 0.1], [0.036, 0.122], [0.031, 0.158]], undefined, 20)
  p.lathe(stuff(wine, 0.08), [[0, 0.08], [0.013, 0.082], [0.03, 0.1], [0.0338, 0.116], [0.0338, 0.116], [0, 0.116]], undefined, 18)
})
export function wineBottle(p: Parts, x: number, y: number, z: number) {
  p.at([x, y, z], () => {
    p.lathe(stuff('#1d2b20', 0.08), [[0, 0], [0.036, 0], [0.0375, 0.004], [0.0375, 0.185], [0.034, 0.205], [0.016, 0.232], [0.0142, 0.245], [0.0142, 0.292]], undefined, 24)
    p.lathe(stuff('#571724', 0.4), [[0.0148, 0.245], [0.0152, 0.295], [0.0152, 0.295], [0, 0.297]], undefined, 18)
    p.sheet(printed('vino', '#ffffff', 0.85), (u, v) => { const a = lerp(-1.25, 1.25, u); return [sin(a) * 0.0381, 0.06 + v * 0.085, cos(a) * 0.0381] }, 14, 1)
  })
}
export const tray = (parent: THREE.Object3D) => prop(parent, 'bandeja', (p) => {
  p.lathe(stuff('#8f9396', 0.3, 0.9), [[0, 0.004], [0.17, 0.004], [0.185, 0.008], [0.198, 0.022], [0.203, 0.023], [0.203, 0.019], [0.19, 0.004], [0.17, 0], [0, 0]], undefined, 40)
  p.lathe(printed('tela', '#39404a', 0.95), [[0, 0.0055], [0.165, 0.0055]], undefined, 32)
  wineBottle(p, 0.05, 0.006, -0.06)
  for (const [x, z] of [[-0.085, -0.05], [-0.07, 0.07], [0.055, 0.085]]) wineGlass(p, x, 0.006, z, '#5e1424')
  p.sheet(paper, (u, v) => [0.14 + (u - 0.5) * 0.06, 0.009 + 0.006 * sin(u * 7) * v, 0.03 + (v - 0.5) * 0.11], 6, 6)
}, { detail: 0.85 })
export const drinkingGlass = (parent: THREE.Object3D) => prop(parent, 'copa-vino', (p) => wineGlass(p, 0.004, -0.045, 0, '#5e1424'))
export const coffeeCup = (parent: THREE.Object3D) => prop(parent, 'taza-mano', (p) => p.at([0, -0.04, 0.03], () => cup(p, false)))
export function cup(p: Parts, saucer: boolean) {
  const china = stuff('#efeae0', 0.22)
  if (saucer) p.lathe(china, [[0, 0.004], [0.03, 0.004], [0.034, 0.008], [0.058, 0.014], [0.074, 0.02], [0.076, 0.019], [0.06, 0.009], [0.038, 0], [0, 0]], undefined, 28)
  p.at([0, saucer ? 0.007 : 0, 0], () => {
    p.lathe(china, [[0, 0], [0.02, 0], [0.022, 0.003], [0.031, 0.018], [0.036, 0.04], [0.0375, 0.058], [0.036, 0.059], [0.034, 0.045]], undefined, 24).lathe(stuff('#4a2c1a', 0.25), [[0, 0.048], [0.0348, 0.048]], undefined, 20)
    p.lathe(stuff('#b98d5c', 0.6), [[0, 0.0488], [0.02, 0.0486], [0.03, 0.0482]], undefined, 16).tube(china, [[0.035, 0.05, 0], [0.056, 0.05, 0], [0.057, 0.026, 0], [0.032, 0.016, 0]], 0.0042, undefined, 14, 8)
  })
}

/** The grip hangs from the fist: y points ahead of the walker and z to the ground. */
export const clipboard = (parent: THREE.Object3D) => prop(parent, 'planilla', (p) => {
  p.at([0.012, 0.03, 0.115, 0, PI / 2, PI], () => {
    p.box(printed('madera', '#8a6240', 0.7), 0.31, 0.228, 0.004, undefined, 0.0015)
    for (const i of [0, 1, 2]) p.card(i ? paper : printed('planilla'), 0.215, 0.285, [0.006, 0.002 * i, 0.0032 + 0.0008 * (2 - i), 0, 0, PI / 2 + 0.012 * i])
    p.box(steel, 0.02, 0.11, 0.006, [-0.146, 0, 0.007], 0.002).tube(steel, [[-0.142, -0.04, 0.01], [-0.152, -0.03, 0.02], [-0.152, 0.03, 0.02], [-0.142, 0.04, 0.01]], 0.0022, undefined, 16, 6)
    p.bar(stuff('#274a84', 0.35), [-0.1, 0.105, 0.009], [0.04, 0.105, 0.009], 0.004)
  })
})
export const handbag = (parent: THREE.Object3D) => prop(parent, 'cartera', (p) => {
  const hide = printed('cuero', '#6a3040', 0.42), edge = stuff('#3c1922', 0.5)
  p.at([-0.035, -0.2, 0, 0.03, 0, 0], () => {
    p.sheet(hide, (u, v) => {
      const a = u * TAU, k = 1 - 0.32 * v ** 1.6, q = max(abs(cos(a)), abs(sin(a))) ** 0.72, belly = 1 + 0.1 * sin(v * PI)
      return [sin(a) / q * 0.056 * k * belly, -0.1 + v * 0.19, cos(a) / q * 0.145 * (1 - 0.1 * v) * belly]
    }, 36, 10)
    p.box(hide, 0.1, 0.012, 0.27, [0, -0.101, 0], 0.005)
    p.sheet(printed('cuero', '#5a2836', 0.42), (u, v) => { const z = (u - 0.5) * 0.25; return [-0.044 - 0.014 * sin(v * PI / 2) + 0.075 * (v > 0.72 ? (v - 0.72) * 3.3 : 0), 0.094 - 0.1 * (1 - v) * (1 - (u * 2 - 1) ** 4 * 0.28) + (v > 0.72 ? 0.004 * sin((v - 0.72) * 11) : 0), z] }, 14, 12)
    p.box(brass, 0.006, 0.022, 0.03, [-0.062, 0.016, 0], 0.003, 2)
    for (const s of [-1, 1]) {
      p.tube(edge, [[s * 0.03, 0.08, -0.075], [s * 0.026, 0.15, -0.066], [s * 0.016 + 0.018, 0.2, -0.032], [s * 0.012 + 0.025, 0.21, 0], [s * 0.016 + 0.018, 0.2, 0.032], [s * 0.026, 0.15, 0.066], [s * 0.03, 0.08, 0.075]], 0.0055, undefined, 34, 8)
      for (const z of [-0.075, 0.075]) p.ring(brass, 0.009, 0.002, [s * 0.034, 0.082, z, 0, PI / 2], 14)
    }
  })
}, { detail: 0.8 })
export const magnifier = (parent: THREE.Object3D) => prop(parent, 'lupa', (p) => {
  p.lathe(walnut, [[0, -0.07], [0.009, -0.068], [0.0125, -0.05], [0.0095, -0.01], [0.012, 0.03], [0.008, 0.046]], undefined, 18).lathe(brass, [[0.0088, 0.042], [0.0098, 0.047], [0.0062, 0.056], [0.005, 0.07]], undefined, 16)
  p.at([0, 0.118, 0], () => {
    p.lathe(brass, [[0.0485, -0.007], [0.0525, -0.007], [0.0535, 0], [0.0525, 0.007], [0.0485, 0.007], [0.0475, 0], [0.0485, -0.007]], [0, 0, 0, PI / 2], 36)
    p.ball(stuff('#dbe8ec', 0.03, 0, { see: 0.72 }), 0.048, 0.048, 0.006, undefined, 24)
  })
})
export const trophy = (parent: THREE.Object3D) => prop(parent, 'copa', (p) => {
  const gold = stuff('#c7a24d', 0.2, 1), silver = stuff('#c9ccce', 0.18, 1)
  p.at([0.166, 0.005, 0.05], () => {
    p.box(printed('madera', '#3b241a', 0.3), 0.12, 0.05, 0.12, [0, -0.115, 0], 0.006, 2).box(printed('madera', '#3b241a', 0.3), 0.096, 0.028, 0.096, [0, -0.077, 0], 0.005, 2)
    p.card(printed('placa', '#ffffff', 0.35), 0.09, 0.03, [0, -0.114, 0.0608])
    p.lathe(silver, [[0.043, -0.063], [0.043, -0.056], [0.03, -0.046], [0.014, -0.034], [0.01, -0.02], [0.017, -0.008], [0.019, 0], [0.011, 0.012], [0.012, 0.022], [0.034, 0.034], [0.064, 0.062], [0.08, 0.104], [0.084, 0.15], [0.083, 0.19], [0.091, 0.206], [0.094, 0.207], [0.093, 0.202], [0.079, 0.19], [0.074, 0.11], [0.05, 0.06], [0, 0.042]], undefined, 40)
    p.ring(gold, 0.0848, 0.0035, [0, 0.165, 0, PI / 2], 36).ring(gold, 0.0215, 0.003, [0, -0.003, 0, PI / 2], 24).lathe(gold, [[0.0365, 0.0345], [0.0655, 0.0615], [0.0745, 0.082]], undefined, 32)
    for (const s of [-1, 1]) p.tube(gold, [[s * 0.081, 0.16, 0], [s * 0.115, 0.178, 0], [s * 0.15, 0.15, 0], [s * 0.164, 0.09, 0], [s * 0.164, 0.02, 0], [s * 0.14, -0.012, 0], [s * 0.098, 0.01, 0], [s * 0.058, 0.054, 0]], 0.0078, undefined, 44, 10)
    for (const [i, c] of ['#79aed2', '#ece6da', '#79aed2'].entries()) p.sheet(stuff(c, 0.45), (u, v) => [0.158 + (i - 1) * 0.013 + (u - 0.5) * 0.013 + 0.01 * sin(v * 5), 0.01 - v * 0.23, 0.014 + 0.016 * sin(v * 9 + i * 0.5)], 1, 16)
    for (let i = 0; i < 5; i++) p.ball(gold, 0.008, 0.012, 0.003, [sin(i * 0.36 - 0.72) * 0.081, 0.117 + 0.01 * cos(i * 0.36 - 0.72), cos(i * 0.36 - 0.72) * 0.081, 0, i * 0.36 - 0.72], 10)
  })
}, { detail: 0.58 })

export function flag(parent: THREE.Object3D, kind: 'argentina' | 'club' | 'clubBlanca') {
  return prop(parent, `bandera-${kind}`, (p) => {
    p.lathe(printed('madera', '#a98054', 0.6), [[0, -0.6], [0.013, -0.6], [0.0125, 0.6], [0.011, 1.3], [0.011, 1.3], [0, 1.302]], undefined, 14).ball(brass, 0.02, 0.024, 0.02, [0, 1.32, 0], 14)
    const cloth = (u: number, v: number): P3 => [0.012 + u * 0.98, 0.64 + v * 0.62 - 0.11 * u * u + 0.012 * sin(u * 9 + v * 2), 0.022 * u * sin(u * 8 + v * 3.4) + 0.014 * sin(v * 6) * u]
    if (kind === 'argentina') p.sheet(printed('argentina', '#ffffff', 0.82, { move: MOVE.flag }), cloth, 30, 10)
    else for (let i = 0; i < 5; i++) p.sheet(printed('tela', (i % 2 === 0) === (kind === 'club') ? '#a92334' : '#eee8dc', 0.85, { move: MOVE.flag }), (u, v) => cloth(u, (i + v) / 5), 30, 3)
    for (const y of [0.7, 0.95, 1.2]) p.ring(paper, 0.014, 0.003, [0, y, 0, PI / 2], 12)
  }, { shadow: true })
}
export const protestSign = (parent: THREE.Object3D, text: 'cartelBache' | 'cartelCalle') => prop(parent, text, (p) => {
  p.box(printed('madera', '#a8804f', 0.85), 0.034, 1.62, 0.018, [0, 0.2, 0], 0.003)
  const bent = (z: number) => (u: number, v: number): P3 => [(u - 0.5) * 0.76, 0.52 + v * 0.55 + 0.006 * sin(u * 5), 0.014 + z + 0.03 * (u * 2 - 1) ** 2 + 0.012 * sin(v * 4 + u * 3)]
  p.sheet(printed(text, '#ffffff', 0.92), bent(0.016), 14, 8).sheet(stuff('#a9845a', 0.95), bent(0.0115), 14, 8)
  for (const y of [0.6, 0.98]) p.box(stuff('#cfc7b4', 0.5), 0.1, 0.028, 0.002, [0, y, 0.036], 0.0008)
}, { shadow: true })

const BASS = [[0, 0.02], [0.012, 0.16], [0.06, 0.26], [0.16, 0.325], [0.27, 0.335], [0.38, 0.29], [0.47, 0.215], [0.55, 0.19], [0.63, 0.2], [0.72, 0.238], [0.82, 0.252], [0.93, 0.225], [1.02, 0.14], [1.08, 0.06], [1.1, 0.03]] as const
/** The strings look to +z and the player stands behind, at -z. The origin is the floor under the endpin. */
export const doubleBass = (parent: THREE.Object3D) => prop(parent, 'contrabajo', (p) => {
  const varnish = printed('madera', '#8a4a22', 0.24), top = printed('madera', '#b06a30', 0.24), ebony = stuff('#17120f', 0.36), maple = printed('madera', '#caa06a', 0.6)
  const wide = (y: number) => along(BASS, y, 1)
  const RIBS = Array.from({ length: 41 }, (_, i): readonly [number, number] => { const y = 1.1 * i / 40; return [wide(y), y] }), outline = shape([...RIBS, ...[...RIBS].reverse().map(([x, y]) => [-x, y] as const)])
  const belly = (x: number, y: number) => 0.095 + 0.032 * sqrt(max(0, 1 - (x / (wide(y) + 0.002)) ** 2)) * soft(min(y, 1.1 - y) / 0.2)
  p.at([0, 0.17, 0], () => {
    p.cut(varnish, outline, 0.186, 0.012, undefined, 4)
    for (const s of [1, -1]) p.sheet(s > 0 ? top : varnish, (u, v) => { const y = 0.004 + u * 1.092, x = (v * 2 - 1) * wide(y) * 0.985; return [x, y, s * belly(x, y)] }, 44, 14)
    p.tube(ebony, [...BASS.slice(1, -1).map(([y, x]): P3 => [x * 0.94, y * 0.98 + 0.012, belly(x * 0.94, y) + 0.001]), ...[...BASS].slice(1, -1).reverse().map(([y, x]): P3 => [-x * 0.94, y * 0.98 + 0.012, belly(x * 0.94, y) + 0.001])], 0.0022, undefined, 72, 4, true)
    for (const s of [-1, 1]) {
      const f: P3[] = [[0.085, 0.66], [0.07, 0.675], [0.075, 0.645], [0.105, 0.55], [0.135, 0.455], [0.14, 0.425], [0.125, 0.44]].map(([x, y]) => [s * x, y, belly(x, y) + 0.0015])
      p.strap(stuff('#0c0908', 0.9), f, 0.013, [0, 0, 1], undefined, 30)
      for (const [x, y] of [[0.075, 0.662], [0.134, 0.438]]) p.ball(stuff('#0c0908', 0.9), 0.011, 0.011, 0.002, [s * x, y, belly(x, y) + 0.001], 10)
    }
  })
  p.at([0, 0.17, 0], () => {
    p.at([0, 0.545, 0.127, PI / 2], () => p.cut(maple, shape([[-0.075, -0.004], [-0.04, -0.004], [-0.03, 0.022], [0.03, 0.022], [0.04, -0.004], [0.075, -0.004], [0.058, 0.05], [0.056, 0.076], [0, 0.092], [-0.056, 0.076], [-0.058, 0.05]].map(([x, y]) => [x, -y] as const)), 0.014, 0.003))
    p.sheet(ebony, (u, v) => { const a = lerp(-1, 1, u), w = lerp(0.046, 0.024, v); return [a * w, lerp(0.72, 1.545, v), lerp(0.185, 0.082, v) - 0.012 * a * a] }, 8, 6).sheet(ebony, (u, v) => { const w = lerp(0.046, 0.024, v); return [lerp(w, -w, u), lerp(0.72, 1.545, v), lerp(0.155, 0.052, v)] }, 2, 6)
    p.sheet(varnish, (u, v) => { const a = u * PI, w = lerp(0.034, 0.024, v) * (1 + 0.5 * max(0, 0.14 - v)); return [cos(a) * w, lerp(1.02, 1.56, v), lerp(0.13, 0.055, v) - sin(a) * lerp(0.085, 0.045, min(1, v * 3))] }, 12, 10)
    p.at([0, 1.55, 0.045, -0.12], () => {
      p.box(varnish, 0.052, 0.19, 0.055, [0, 0.085, -0.005], 0.01, 2).box(stuff('#0f0b09', 0.8), 0.026, 0.13, 0.01, [0, 0.085, 0.021], 0.003).box(bone, 0.05, 0.008, 0.014, [0, -0.002, 0.022], 0.002)
      const coil: P3[] = Array.from({ length: 24 }, (_, i) => { const a = i / 23 * TAU * 1.6 - PI / 2, r = lerp(0.052, 0.01, i / 23); return [0, 0.215 + sin(a) * r * 1.05, 0.012 + cos(a) * r] })
      p.tube(varnish, [[0, 0.16, -0.01], ...coil], 0.017, undefined, 60, 10).ball(varnish, 0.03, 0.013, 0.013, [0, 0.215, 0.012], 12)
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? 1 : -1, y = 0.03 + i * 0.036
        p.bar(brass, [0, y, 0.006], [s * 0.062, y, 0.006], 0.004).ball(brass, 0.004, 0.017, 0.013, [s * 0.07, y, 0.006], 10).lathe(brass, [[0, 0], [0.012, 0], [0.012, 0.006], [0, 0.006]], [s * 0.028, y, -0.03, -PI / 2], 14)
      }
    })
    for (let i = 0; i < 4; i++) { const x = i - 1.5; p.bar(steel, [x * 0.012, 0.22, 0.14], [x * 0.027, 0.545, 0.219 - 0.002 * x * x], 0.0017, 0.0017, 5).bar(steel, [x * 0.027, 0.545, 0.219 - 0.002 * x * x], [x * 0.0115, 1.548, 0.0865], 0.0017, 0.0015, 5) }
    p.cut(ebony, shape([[-0.028, 0], [0.028, 0], [0.036, 0.2], [0, 0.215], [-0.036, 0.2]]), 0.014, 0.004, [0, 0.02, 0.133])
  })
  p.lathe(steel, [[0, 0], [0.004, 0.006], [0.006, 0.02], [0.006, 0.17]], undefined, 12).lathe(ebony, [[0.012, 0.14], [0.024, 0.15], [0.026, 0.175]], undefined, 16)
}, { shadow: true, detail: 0.8 })

export const BELLOWS = 0.27
/** Folds run along x from -BELLOWS to BELLOWS; the scene stretches this piece. */
export const bellows = (parent: THREE.Object3D) => prop(parent, 'fuelle', (p) => {
  const FOLDS = 13, square = (a: number, h: number, d: number): [number, number] => { const q = (abs(cos(a)) ** 7 + abs(sin(a)) ** 7) ** (1 / 7); return [sin(a) / q * h, cos(a) / q * d] }
  for (let i = 0; i < FOLDS * 2; i++) {
    const open = (k: number) => (k % 2 ? 1 : 0.86)
    p.sheet(stuff(i % 2 ? '#2b2226' : '#5a2430', 0.7), (u, v) => { const k = lerp(open(i), open(i + 1), v), [y, z] = square(u * TAU, 0.122 * k, 0.118 * k); return [lerp(-BELLOWS, BELLOWS, (i + v) / (FOLDS * 2)), y, z] }, 32, 1)
  }
  for (let i = 0; i < FOLDS; i++) for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) p.box(stuff('#a9adb0', 0.25, 0.9), 0.008, 0.02, 0.02, [lerp(-BELLOWS, BELLOWS, (i * 2 + 1) / (FOLDS * 2)), a * 0.108, b * 0.105, a * b * PI / 4], 0)
}, { detail: 0.6 })
export const bandoneonEnd = (parent: THREE.Object3D, s: 1 | -1) => prop(parent, `bandoneon-${s}`, (p) => {
  const lacquer = printed('madera', '#3a1c15', 0.16), pearl = stuff('#e9e2d2', 0.2)
  p.box(lacquer, 0.075, 0.262, 0.252, undefined, 0.008, 2).box(lacquer, 0.03, 0.225, 0.2, [s * 0.048, 0, 0.012], 0.008, 2)
  p.at([s * 0.0635, 0, 0.02, 0, s * PI / 2], () => {
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) p.lathe(r === 2 && c % 3 === 1 ? ebonyKey : pearl, [[0.0062, -0.002], [0.0058, 0.0075], [0, 0.009]], [(r - 2) * 0.026 * -s + 0.004 * sin(c), (c - 3) * 0.027, 0, PI / 2], 10)
  })
  for (const y of [-1, 1]) for (const z of [-1, 1]) p.box(steel, 0.079, 0.026, 0.026, [0, y * 0.121, z * 0.116], 0.005)
  for (const [y, z] of [[0, 0.127], [0.07, 0.127], [-0.07, 0.127]]) p.ball(steel, 0.018, 0.022, 0.0025, [0, y, z], 12)
  p.strap(printed('cuero', '#2b1a14', 0.55), [[s * 0.05, 0.125, -0.04], [s * 0.1, 0.09, -0.052], [s * 0.118, 0, -0.056], [s * 0.1, -0.09, -0.052], [s * 0.05, -0.125, -0.04]], 0.05, [0, 0, 1])
  p.strap(printed('cuero', '#2b1a14', 0.55), [[s * 0.05, 0.125, -0.04], [s * 0.1, 0.09, -0.052], [s * 0.118, 0, -0.056], [s * 0.1, -0.09, -0.052], [s * 0.05, -0.125, -0.04]], 0.05, [s, 0, 0])
}, { detail: 0.5 })
const ebonyKey = stuff('#1c1715', 0.3)

const WAIST = 1.06
const TORSO_F = [[0.95, 0.185, 0.116, 0.156], [1.05, 0.145, 0.112, 0.126], [1.15, 0.134, 0.108, 0.122], [1.24, 0.152, 0.117, 0.134], [1.31, 0.158, 0.117, 0.14], [1.37, 0.152, 0.092, 0.142]] as const
const ring = (rows: readonly (readonly number[])[], a: number, y: number, grow = 0): P3 => {
  const z = cos(a), k = 1 + 0.12 * (sin(2 * a) ** 2)
  return [sin(a) * (along(rows, y, 1) + grow) * k, y, z * (along(rows, y, z > 0 ? 2 : 3) + grow) * k]
}
/** Fits the calm body of the model f08 in the pose 'ramo'. */
export const weddingDress = (parent: THREE.Object3D) => prop(parent, 'vestido', (p) => {
  const satin = stuff('#efe9de', 0.42), tulle = stuff('#f3eee5', 0.72, 0, { move: MOVE.hem }), lace = (more = {}) => printed('encaje', '#fbf7ef', 0.85, more)
  const neckline = (a: number) => 1.365 - 0.03 * max(0, cos(a)) ** 12 + 0.012 * exp(-(((abs(Math.atan2(sin(a), cos(a))) - 0.5) / 0.3) ** 2))
  const skirt = (a: number, v: number, out = 0): P3 => {
    const back = max(0, -cos(a)), k = v ** 0.82, folds = 0.05 * v ** 1.2 * (sin(a * 13 + 0.6 * sin(a * 3)) + 0.4 * sin(a * 29 + 1))
    const r = lerp(0.14, 0.42, k) * (1 + folds) + out, tail = 0.62 * back ** 1.5 * soft((v - 0.45) / 0.55) ** 1.6
    return [sin(a) * r * (1 + 0.16 * back * v), max(0.012 + 0.01 * (1 + sin(a * 13)) * (1 - v), WAIST - (WAIST - 0.012) * min(1, v * (1 + 0.32 * back * v))), cos(a) * (r * lerp(0.86, 1, v)) - tail - 0.008]
  }
  p.sheet(tulle, (u, v) => skirt(u * TAU, v), 104, 18)
  for (let i = 0; i < 4; i++) p.sheet(lace({ move: MOVE.hem }), (u, v) => { const [x, y, z] = skirt((i + u) / 4 * TAU, 1 - v * 0.1, 0.006); return [x, y + 0.009, z] }, 26, 2)
  p.sheet(satin, (u, v) => {
    const a = u * TAU, y = lerp(WAIST - 0.03, neckline(a), v)
    return ring(TORSO_F, a, y, 0.004 - 0.007 * v ** 6 + 0.0025 * sin(a * 16 + v * 7) * (1 - v) * v * 4)
  }, 56, 14)
  p.sheet(lace(), (u, v) => { const a = u * TAU; return ring(TORSO_F, a, neckline(a) - 0.045 + v * 0.052, 0.006 - 0.009 * v) }, 56, 2)
  p.sheet(stuff('#d9cfbf', 0.3), (u, v) => ring(TORSO_F, u * TAU, WAIST - 0.022 + v * 0.042, 0.012 + 0.003 * sin(v * PI)), 48, 3)
  for (const s of [-1, 1]) p.ball(stuff('#d9cfbf', 0.3), 0.034, 0.02, 0.012, [s * 0.03, WAIST, -0.145, 0, s * -0.2, s * 0.4], 12)
  for (let i = 0; i < 9; i++) p.ball(stuff('#f1ece2', 0.15), 0.0045, 0.0045, 0.0045, [0, WAIST + 0.04 + i * 0.028, -along(TORSO_F, WAIST + 0.04 + i * 0.028, 3) - 0.007], 8)
}, { shadow: true, detail: 0.85 })
/** On the head joint. */
export const veil = (parent: THREE.Object3D) => prop(parent, 'velo', (p) => {
  const net = stuff('#f7f3ec', 0.8, 0, { see: 0.42, move: MOVE.hem })
  p.sheet(net, (u, v) => {
    const a = lerp(-1.25, 1.25, u), fall = v * v * 0.3 + v * 0.7, fold = 0.012 * sin(u * 34) * (0.3 + v)
    const over = max(0, 1 - v * 5) ** 2
    return [sin(a) * (0.108 + 0.12 * fall + fold), 0.225 - 0.012 * abs(a) - fall * 0.82 - (1 - over) * 0.02, -cos(a) * (0.115 + 0.13 * fall + fold) * (1 - over * 0.82) - 0.012]
  }, 64, 18)
  for (let i = 0; i < 11; i++) { const a = lerp(-1.35, 1.35, i / 10); for (let k = 0; k < 5; k++) p.ball(stuff(i % 3 ? '#f2ecdf' : '#e3c9c4', 0.7), 0.0085, 0.005, 0.0085, [sin(a) * 0.092 + cos(k * 1.257) * 0.0085, 0.178 + cos(a) * 0.05 + sin(k * 1.257) * 0.0085, 0.035, 0.5], 7); p.ball(brass, 0.0038, 0.0038, 0.0038, [sin(a) * 0.092, 0.182 + cos(a) * 0.05, 0.043], 7) }
}, { detail: 0.55 })
const TORSO_M = [[0.78, 0.205, 0.15, 0.128], [0.9, 0.2, 0.176, 0.146], [1.05, 0.188, 0.166, 0.14], [1.2, 0.2, 0.162, 0.142], [1.32, 0.214, 0.154, 0.15], [1.42, 0.212, 0.138, 0.146], [1.485, 0.15, 0.108, 0.115]] as const
/** Jacket, shirt front, bow tie and flower for the model m08 in the pose 'novio'. */
export const weddingSuit = (parent: THREE.Object3D) => prop(parent, 'traje', (p) => {
  const wool = printed('tela', '#22252e', 0.86), silk = stuff('#14161b', 0.35), linen = printed('tela', '#f2eee6', 0.85)
  const gap = (y: number) => y < 1.13 ? 0.02 + 0.5 * soft((1.1 - y) / 0.4) ** 2 : 0.02 + 0.5 * soft((y - 1.13) / 0.3)
  p.sheet(wool, (u, v) => { const y = lerp(0.77, 1.485, v), g = gap(y); return ring(TORSO_M, lerp(g, TAU - g, u), y, 0.015 + 0.004 * sin(u * 40) * (1 - v) ** 3) }, 52, 20)
  p.sheet(linen, (u, v) => { const y = lerp(1.14, 1.488, v); return ring(TORSO_M, lerp(-0.62, 0.62, u), y, 0.0005) }, 12, 10)
  for (const s of [-1, 1]) {
    p.sheet(silk, (u, v) => { const y = lerp(1.13, 1.475, v), g = gap(y); return ring(TORSO_M, s * (g - 0.02 + u * (0.32 * sin(min(1, v * 1.25) * PI * 0.62) + 0.02)), y, 0.02 + 0.004 * sin(u * PI)) }, 5, 14)
    p.sheet(linen, (u, v) => ring(TORSO_M, s * lerp(0.08, 0.7, u), 1.468 + v * 0.03 - u * 0.006, 0.006 + 0.012 * (1 - v)), 5, 2)
    p.sheet(stuff('#5e1a26', 0.35), (u, v) => { const k = 0.35 + 0.65 * u; return [s * (0.006 + u * 0.052), 1.452 + (v - 0.5) * 0.046 * k, 0.142 + 0.007 * sin(v * PI) - 0.008 * u] }, 6, 4)
    p.sheet(wool, (u, v) => { const [x, , z] = ring(TORSO_M, s * lerp(0.62, 1.05, u), 0.9, 0.021); return [x, 0.9 - v * 0.05, z] }, 5, 1)
  }
  for (const s of [-1, 1]) {
    const arm = new THREE.CatmullRomCurve3([[0.15, 1.412, -0.022], [0.226, 1.345, -0.03], [0.285, 1.16, -0.01], [0.235, 1.1, 0.09], [0.135, 1.035, 0.195]].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)))
    const { normals, binormals } = arm.computeFrenetFrames(20)
    p.sheet(wool, (u, v) => {
      const at = arm.getPointAt(v), a = s * u * TAU, i = Math.round(v * 20), r = lerp(0.077, 0.049, soft(v * 1.1)) + 0.003 * sin(v * 42 + 2 * sin(a)) * exp(-(((v - 0.55) / 0.2) ** 2))
      return [at.x + r * (cos(a) * normals[i].x + sin(a) * binormals[i].x), at.y + r * (cos(a) * normals[i].y + sin(a) * binormals[i].y), at.z + r * (cos(a) * normals[i].z + sin(a) * binormals[i].z)]
    }, 14, 20)
  }
  p.ball(stuff('#521621', 0.35), 0.009, 0.012, 0.008, [0, 1.452, 0.146], 10)
  for (const y of [1.12, 1.02]) p.ball(silk, 0.008, 0.008, 0.004, [0.012, y, along(TORSO_M, y, 2) + 0.012], 10)
  const [fx, , fz] = ring(TORSO_M, 0.68, 1.34, 0.027)
  for (let k = 0; k < 7; k++) p.ball(stuff(k < 5 ? '#efe7da' : '#d9b8b2', 0.8), 0.011, 0.006, 0.011, [fx + cos(k * 1.257) * (k < 5 ? 0.011 : 0.004), 1.34 + sin(k * 1.257) * (k < 5 ? 0.011 : 0.004), fz + (k < 5 ? 0 : 0.005), 1.2, 0.6], 8)
  p.tube(stuff('#4e6b3a', 0.8), [[fx, 1.335, fz], [fx + 0.004, 1.3, fz - 0.002]], 0.002)
}, { shadow: true })
export const apron = (parent: THREE.Object3D) => prop(parent, 'delantal', (p) => {
  const cloth = printed('tela', '#23262d', 0.9, { move: MOVE.hem })
  p.sheet(cloth, (u, v) => { const a = lerp(-1.7, 1.7, u), drop = 1 - v; return [sin(a) * (0.19 + 0.035 * drop), 0.5 + v * 0.55, cos(a) * (0.17 + 0.1 * drop + 0.008 * sin(u * 26) * drop)] }, 32, 10)
  p.sheet(stuff('#1a1c22', 0.8), (u, v) => ring(TORSO_M, u * TAU, 1.035 + v * 0.03, 0.012), 32, 1)
  p.sheet(printed('tela', '#e9e4d8', 0.9), (u, v) => { const a = lerp(1.05, 1.35, u); return [sin(a) * 0.202, 0.78 + v * 0.27, cos(a) * 0.19 + 0.02 + 0.012 * sin(u * 8)] }, 6, 4)
})
