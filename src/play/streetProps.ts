import * as THREE from 'three'
import { cup, sandwich, wineBottle } from './handProps'
import { MOVE, type P3, type Parts, type Place, type Stuff, V, printed, prop, shape, stuff } from './propTools'

const { sin, cos, exp, abs, PI, max, min, sqrt, sign } = Math
const TAU = PI * 2
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

const iron = stuff('#2b2a2a', 0.72, 0.55), black = stuff('#1a1b1e', 0.55), steel = stuff('#b4b8ba', 0.3, 0.92), brass = stuff('#ab8640', 0.34, 0.95), chrome = stuff('#c8ccce', 0.16, 1)
const plank = (color = '#9a7048', rough = 0.72) => printed('madera', color, rough)
const clear = (color: string, see = 0.45) => stuff(color, 0.06, 0, { see })

const power = (x: number, k: number) => sign(x) * abs(x) ** k
/** A stuffed cushion: round at the edges, a little fuller in the middle. */
function pillow(p: Parts, s: Stuff, w: number, h: number, d: number, at: Place, cord?: Stuff) {
  const edge = (a: number, k: number): readonly [number, number] => [power(cos(a), 0.34) * w / 2 * k, power(sin(a), 0.34) * d / 2 * k]
  p.at(at, () => {
    p.sheet(s, (u, v) => { const a = -u * TAU, b = (v - 0.5) * PI, [x, z] = edge(a, abs(cos(b)) ** 0.38); return [x, power(sin(b), 0.75) * h / 2 * (1 + 0.1 * cos(x / w * PI) * cos(z / d * PI)) + 0.003 * sin(x * 31 + z * 17), z] }, 32, 12)
    if (cord) p.tube(cord, Array.from({ length: 28 }, (_, i): P3 => { const [x, z] = edge(i / 28 * TAU, 1.004); return [x, 0, z] }), 0.0065, undefined, 56, 6, true)
  })
}
/** The cloth of a table: flat on top, and folds that open toward the floor. */
function tablecloth(p: Parts, s: Stuff, w: number, d: number, top: number, fall: number) {
  const half = (w + d) * 2
  const edge = (u: number): readonly [number, number, number, number] => {
    const q = ((u % 1) + 1) % 1 * half
    if (q < w) return [q - w / 2, d / 2, 0, 1]
    if (q < w + d) return [w / 2, d / 2 - (q - w), 1, 0]
    if (q < w * 2 + d) return [w / 2 - (q - w - d), -d / 2, 0, -1]
    return [-w / 2, -d / 2 + (q - w * 2 - d), -1, 0]
  }
  const hang = (u: number, v: number): P3 => {
    const [x, z, nx, nz] = edge(u), corner = exp(-(((w / 2 - abs(x)) ** 2 + (d / 2 - abs(z)) ** 2) / 0.012)), q = u * half
    const out = 0.006 + 0.02 * v ** 0.7 + v * (0.014 * sin(q * 21) + 0.012 * sin(q * 33 + 1.4) + 0.06 * corner)
    return [x + nx * out + sign(x) * corner * v * 0.03, top + 0.004 - v * fall * (1 - 0.03 * sin(q * 5)) - (1 - v) * 0.001, z + nz * out + sign(z) * corner * v * 0.03]
  }
  for (const [a, b, n] of [[0, w, 44], [w, w + d, 20], [w + d, w * 2 + d, 44], [w * 2 + d, half, 20]]) p.sheet({ ...s, move: MOVE.hem }, (u, v) => hang((a + 1e-4 + u * (b - a - 2e-4)) / half, v), n, 7)
  p.sheet(s, (u, v) => [(u - 0.5) * (w + 0.012), top + 0.005, (0.5 - v) * (d + 0.012)], 2, 2)
}
function trestle(p: Parts, w: number, d: number, top: number) {
  p.box(plank(), w, 0.03, d, [0, top - 0.015, 0], 0.006)
  for (const s of [-1, 1]) for (const k of [-1, 1]) p.bar(plank('#7d5735'), [s * w * 0.41, 0, k * d * 0.42], [s * w * 0.38, top - 0.03, k * d * 0.1], 0.017, 0.015, 8)
  for (const s of [-1, 1]) p.bar(plank('#7d5735'), [s * w * 0.4, 0.3, -d * 0.3], [s * w * 0.4, 0.3, d * 0.3], 0.012, 0.012, 8)
}
const jar = (p: Parts, x: number, y: number, z: number, fill: string, r = 0.036, h = 0.095) => p.at([x, y, z], () => {
  p.lathe(clear('#d5dfda', 0.55), [[0, 0], [r, 0], [r * 1.05, 0.006], [r * 1.05, h * 0.75], [r * 0.84, h * 0.88], [r * 0.84, h]], undefined, 18)
  p.lathe(stuff(fill, 0.4), [[0, 0.004], [r * 0.95, 0.004], [r * 0.95, h * 0.66], [r * 0.95, h * 0.66], [0, h * 0.67]], undefined, 16).lathe(stuff('#8f2f2a', 0.5, 0.3), [[r * 0.9, h * 0.94], [r * 0.9, h * 1.1], [r * 0.9, h * 1.1], [0, h * 1.12]], undefined, 18)
})

function grill(p: Parts) {
  const rust = stuff('#3a3230', 0.86, 0.35), W = 0.98, D = 0.52
  p.at([-0.24, 0, 0], () => {
    for (const s of [-1, 1]) for (const k of [-1, 1]) { p.bar(iron, [s * W * 0.47, 0, k * D * 0.45], [s * W * 0.47, 0.98, k * D * 0.45], 0.013, 0.013, 8); p.lathe(black, [[0, 0], [0.02, 0], [0.02, 0.012], [0, 0.014]], [s * W * 0.47, 0, k * D * 0.45], 10) }
    p.box(rust, W, 0.012, D, [0, 0.72, 0]).box(rust, W, 0.17, 0.012, [0, 0.8, D / 2]).box(rust, W, 0.17, 0.012, [0, 0.8, -D / 2])
    for (const s of [-1, 1]) p.box(rust, 0.012, 0.17, D, [s * W / 2, 0.8, 0])
    p.box(iron, W * 0.9, 0.01, D * 0.8, [0, 0.27, 0]).bar(iron, [-W * 0.47, 0.27, D * 0.45], [W * 0.47, 0.27, D * 0.45], 0.009).bar(iron, [-W * 0.47, 0.27, -D * 0.45], [W * 0.47, 0.27, -D * 0.45], 0.009)
    for (let i = 0; i < 9; i++) p.at([-0.3 + (i % 5) * 0.13, 0.315 + (i > 4 ? 0.07 : 0), 0.02 * sin(i * 3), PI / 2 + 0.1 * sin(i), 0, 0.1 * sin(i * 5)], () => p.lathe(plank('#7a5a3e', 0.95), [[0, -0.17], [0.036, -0.165], [0.04, 0], [0.035, 0.168], [0, 0.17]], undefined, 9))
    p.sheet(printed('ceniza', '#ffffff', 1), (u, v) => [(u - 0.5) * (W - 0.03), 0.735 + 0.03 * sin(u * 8 + 1) * sin(v * PI) + 0.012 * sin(u * 41 + v * 23), (0.5 - v) * (D - 0.03)], 26, 10)
    for (let i = 0; i < 26; i++) {
      const x = (((i * 0.618) % 1) - 0.5) * (W - 0.12), z = (((i * 0.377) % 1) - 0.5) * (D - 0.12), r = 0.022 + 0.014 * ((i * 7) % 5) / 5
      p.put(i % 3 ? stuff('#3a1a10', 1, 0, { move: MOVE.ember }) : stuff('#4a4745', 1), new THREE.OctahedronGeometry(r), [x, 0.765 + 0.018 * sin(i * 2.7), z, i, i * 2, 0])
    }
    for (let i = 0; i < 25; i++) { const x = lerp(-W / 2 + 0.03, W / 2 - 0.03, i / 24); p.bar(iron, [x, 0.905, -D / 2 + 0.01], [x, 0.905, D / 2 - 0.01], 0.0042, 0.0042, 6) }
    for (const z of [-D / 2 + 0.014, D / 2 - 0.014, 0]) p.bar(iron, [-W / 2, 0.9, z], [W / 2, 0.9, z], 0.006, 0.006, 8)
    for (const s of [-1, 1]) p.tube(iron, [[s * W / 2, 0.86, -0.09], [s * (W / 2 + 0.055), 0.865, -0.08], [s * (W / 2 + 0.055), 0.865, 0.08], [s * W / 2, 0.86, 0.09]], 0.007, undefined, 18, 8)
    for (let i = 0; i < 9; i++) p.at([-0.41 + i * 0.062 + 0.006 * sin(i * 4), 0.926, 0.12 + 0.012 * sin(i * 7), 0, 0.12 * sin(i * 3)], () => {
      p.tube(printed('carne', i > 6 ? '#5a4448' : '#ffffff', 0.32), [[0.004, 0, -0.078], [-0.004, 0.002, -0.03], [-0.004, 0.002, 0.03], [0.005, 0, 0.078]], 0.0185, undefined, 7, 8)
      for (const s of [-1, 1]) p.ball(printed('carne', i > 6 ? '#5a4448' : '#c9a08f', 0.32), 0.0165, 0.0165, 0.02, [0.004, 0, s * 0.079], 6)
    })
    const slab = (x: number, z: number, w: number, d: number, ribs: number) => {
      pillow(p, printed('carne', '#ffffff', 0.4), w, 0.042, d, [x, 0.93, z, 0, 0.06])
      p.sheet(printed('carne', '#d9b89a', 0.45), (u, v) => [x + (u - 0.5) * w * 0.8, 0.9515 + 0.003 * sin(u * 17 + v * 9), z + (0.5 - v) * d * 0.28], 10, 2)
      for (let i = 0; i < ribs; i++) p.ball(stuff('#d8c9a8', 0.6), 0.01, 0.007, 0.006, [x + lerp(-0.38, 0.38, i / max(1, ribs - 1)) * w, 0.93, z + d / 2], 8)
    }
    slab(-0.2, -0.115, 0.42, 0.17, 7); slab(0.24, -0.1, 0.26, 0.19, 0)
    for (const [i, c] of ['#8f2f22', '#5c6d34', '#8f2f22'].entries()) pillow(p, stuff(c, 0.28), 0.06, 0.028, 0.11, [0.25 + i * 0.07, 0.922, 0.13, 0, 0.3 - i * 0.2])
  })
}
function boardOfBread(p: Parts) {
  p.at([0.54, 0, 0], () => {
    p.box(plank('#8a623e'), 0.52, 0.035, 0.56, [0, 0.845, 0], 0.006)
    for (const s of [-1, 1]) for (const k of [-1, 1]) p.box(plank('#7d5735'), 0.038, 0.83, 0.038, [s * 0.22, 0.415, k * 0.24], 0.004)
    p.box(plank('#7d5735'), 0.44, 0.022, 0.48, [0, 0.3, 0], 0.004).box(stuff('#4c6b7a', 0.5), 0.3, 0.2, 0.34, [0, 0.42, 0], 0).box(stuff('#e6e1d5', 0.5), 0.31, 0.045, 0.35, [0, 0.535, 0], 0)
    p.box(plank('#b98a58', 0.6), 0.28, 0.022, 0.2, [-0.08, 0.874, 0.13], 0.008)
    p.at([-0.09, 0.914, 0.14, 0, 0.2], () => sandwich(p, false))
    p.sheet(printed('paja', '#ffffff', 0.9), (u, v) => { const a = u * TAU; return [0.05 + sin(a) * (0.12 + 0.035 * v), 0.864 + v * 0.085 + 0.004 * sin(a * 18), -0.13 + cos(a) * (0.09 + 0.03 * v)] }, 36, 4)
    p.lathe(printed('paja', '#ffffff', 0.9), [[0, 0.87], [0.1, 0.87]], [0.05, 0, -0.13], 20)
    for (let i = 0; i < 7; i++) p.sheet(printed('pan', '#ffffff', 0.75), (u, v) => { const a = u * TAU, b = (v - 0.5) * PI, q = abs(cos(b)) ** 0.7; const [x, z] = [sin(b) * 0.078, sin(a) * 0.027 * q], t = i * 0.9; return [0.05 + (i % 3 - 1) * 0.055 + x * cos(t * 0.3) + z * sin(t * 0.3), 0.925 + (i > 4 ? 0.045 : 0) + cos(a) * 0.024 * q, -0.13 + (i % 2 ? 0.035 : -0.03) - x * sin(t * 0.3) + z * cos(t * 0.3)] }, 12, 10)
    jar(p, 0.17, 0.863, 0.09, '#4d5f28'); jar(p, 0.19, 0.863, 0.19, '#8b3420'); jar(p, 0.1, 0.863, 0.22, '#4d5f28', 0.03, 0.08)
    p.bar(steel, [0.172, 0.88, 0.09], [0.196, 1.0, 0.075], 0.003, 0.003, 6)
    p.box(steel, 0.15, 0.002, 0.024, [-0.13, 0.887, 0.045, 0, 0.1]).box(plank('#4a2f20', 0.5), 0.09, 0.014, 0.02, [-0.01, 0.889, 0.033, 0, 0.1], 0.005)
  })
  p.at([0.54, 0.57, 0.292, -0.05], () => { p.box(plank('#8a623e'), 0.4, 0.5, 0.018, undefined, 0.006).card(printed('pizarra', '#ffffff', 0.9), 0.36, 0.46, [0, 0, 0.0098]) })
}

function gramophone(p: Parts, at: Place) {
  const mahogany = plank('#6a3320', 0.3)
  p.at(at, () => {
    p.box(mahogany, 0.36, 0.03, 0.36, [0, 0.015, 0], 0.008, 2).box(mahogany, 0.32, 0.12, 0.32, [0, 0.085, 0], 0.008, 2).box(mahogany, 0.35, 0.022, 0.35, [0, 0.155, 0], 0.008, 2)
    for (const s of [-1, 1]) for (const k of [-1, 1]) p.lathe(mahogany, [[0.016, 0.03], [0.02, 0.05], [0.013, 0.085], [0.02, 0.12], [0.016, 0.142]], [s * 0.155, 0, k * 0.155], 12)
    p.lathe(stuff('#355043', 0.95), [[0, 0.166], [0.134, 0.166], [0.136, 0.172], [0.136, 0.176], [0, 0.176]], undefined, 32).put(printed('disco', '#ffffff', 0.35), new THREE.CircleGeometry(0.128, 36), [0, 0.1785, 0, -PI / 2]).lathe(brass, [[0.004, 0.178], [0.003, 0.192], [0, 0.193]], undefined, 10)
    p.tube(chrome, [[0.16, 0.1, 0.02], [0.2, 0.1, 0.02], [0.21, 0.1, 0.03], [0.21, 0.09, 0.09]], 0.005, undefined, 18, 8).lathe(plank('#3a1f16', 0.4), [[0, 0], [0.01, 0.004], [0.012, 0.02], [0.008, 0.04], [0, 0.042]], [0.212, 0.09, 0.09, PI / 2], 12)
    const neck: P3[] = [[-0.03, 0.2, 0.045], [-0.03, 0.225, 0.02], [-0.03, 0.235, -0.06], [-0.03, 0.24, -0.15], [-0.03, 0.3, -0.2], [-0.03, 0.38, -0.19]]
    p.tube(brass, neck, 0.011, undefined, 40, 12).lathe(chrome, [[0, -0.008], [0.028, -0.008], [0.031, 0], [0.028, 0.008], [0, 0.008]], [-0.03, 0.2, 0.055, 0.35], 20).bar(chrome, [-0.03, 0.196, 0.06], [-0.03, 0.179, 0.07], 0.0015, 0.001, 5).box(brass, 0.02, 0.09, 0.02, [-0.03, 0.205, -0.17], 0.005, 2)
    const path = new THREE.CatmullRomCurve3([[-0.03, 0.375, -0.192], [-0.03, 0.45, -0.17], [-0.03, 0.52, -0.09], [-0.03, 0.565, 0.04]].map(([x, y, z]) => V([x, y, z])))
    const horn = (u: number, v: number): P3 => {
      const c = path.getPoint(v), t = path.getTangent(v), a = u * TAU, side = V([1, 0, 0]), up = side.clone().cross(t).normalize()
      const petal = 1 + 0.05 * v ** 5 * abs(cos(a * 4.5)), r = (0.012 + 0.035 * v + 0.2 * v ** 4.2) * petal
      return c.addScaledVector(side, cos(a) * r).addScaledVector(up, sin(a) * r).addScaledVector(t, -0.025 * v ** 8).toArray() as P3
    }
    p.sheet(stuff('#a88442', 0.27, 0.9), horn, 72, 20).tube(brass, Array.from({ length: 54 }, (_, i) => horn(i / 54, 1)), 0.0032, undefined, 108, 5, true)
  })
}
const siphon = (p: Parts, x: number, z: number, color: string, turn: number) => p.at([x, 0.826, z, 0, turn], () => {
  p.lathe(stuff(color, 0.07, 0, { see: 0.22 }), [[0, 0], [0.042, 0], [0.047, 0.006], [0.047, 0.17], [0.043, 0.2], [0.025, 0.236], [0.02, 0.25]], undefined, 14)
  p.sheet(printed('soda', '#ffffff', 0.7), (u, v) => { const a = lerp(-1, 1, u); return [sin(a) * 0.0478, 0.05 + v * 0.075, cos(a) * 0.0478] }, 10, 1)
  p.lathe(steel, [[0.022, 0.236], [0.0255, 0.24], [0.0255, 0.262], [0.018, 0.268], [0.017, 0.3], [0.02, 0.304], [0.016, 0.322], [0, 0.325]], undefined, 18)
  p.tube(steel, [[0, 0.292, 0.01], [0, 0.296, 0.045], [0, 0.284, 0.066], [0, 0.262, 0.07]], 0.0068, undefined, 16, 10).tube(steel, [[0, 0.318, -0.012], [0, 0.33, -0.03], [0, 0.306, -0.062], [0, 0.262, -0.073]], 0.0055, undefined, 16, 8)
})
function clocks(p: Parts) {
  p.at([0.05, 0.826, -0.17], () => {
    p.box(plank('#5a2f1d', 0.32), 0.25, 0.025, 0.11, [0, 0.0125, 0], 0.006, 2)
    p.cut(plank('#6d3a22', 0.32), shape([[-0.1, 0], [0.1, 0], [0.1, 0.13], ...Array.from({ length: 13 }, (_, i): [number, number] => [cos(i / 12 * PI) * 0.1, 0.13 + sin(i / 12 * PI) * 0.1])]), 0.08, 0.006, [0, 0.025, 0])
    p.put(printed('reloj', '#ffffff', 0.4), new THREE.CircleGeometry(0.066, 32), [0, 0.15, 0.0415]).ring(brass, 0.068, 0.006, [0, 0.15, 0.041])
  })
  p.at([0.44, 0.826, 0.17, -0.25, -0.2], () => {
    p.lathe(brass, [[0, -0.018], [0.04, -0.018], [0.043, 0], [0.04, 0.018], [0, 0.018]], [0, 0.052, 0, PI / 2], 28).put(printed('reloj', '#ffffff', 0.4), new THREE.CircleGeometry(0.037, 28), [0, 0.052, 0.0195])
    for (const s of [-1, 1]) p.ball(brass, 0.017, 0.012, 0.017, [s * 0.024, 0.103, 0, 0, 0, -s * 0.4], 12).bar(brass, [s * 0.02, 0.018, 0], [s * 0.032, 0, 0.006], 0.004, 0.003, 6)
    p.tube(brass, [[-0.026, 0.11, 0], [-0.018, 0.135, 0], [0.018, 0.135, 0], [0.026, 0.11, 0]], 0.0025, undefined, 14, 6)
  })
}
function lamp(p: Parts, x: number, z: number) {
  p.at([x, 0.826, z], () => {
    p.lathe(brass, [[0, 0], [0.068, 0], [0.07, 0.008], [0.05, 0.02], [0.018, 0.03], [0.012, 0.05], [0.017, 0.07], [0.009, 0.09], [0.0075, 0.28], [0.013, 0.29], [0.013, 0.3], [0, 0.3]], undefined, 24)
    p.sheet(stuff('#c9b27c', 0.45), (u, v) => { const a = u * TAU, r = lerp(0.045, 0.13, v ** 0.8) * (1 + 0.035 * v * cos(a * 10)); return [sin(a) * r, 0.385 - 0.13 * v ** 1.5, cos(a) * r] }, 60, 9)
    p.lathe(brass, [[0.046, 0.383], [0.03, 0.394], [0.007, 0.398], [0.008, 0.412], [0, 0.418]], undefined, 18)
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; p.bar(stuff('#7c3a2c', 0.7), [sin(a) * 0.131, 0.256, cos(a) * 0.131], [sin(a) * 0.131, 0.23, cos(a) * 0.131], 0.0022, 0.0022, 4) }
  })
}
function antiques(p: Parts) {
  trestle(p, 1.55, 0.6, 0.82)
  tablecloth(p, printed('tela', '#5b2b33', 0.92), 1.55, 0.6, 0.82, 0.56)
  gramophone(p, [-0.46, 0.826, -0.02, 0, 0.35])
  for (const [x, z, c, t] of [[0.12, 0.13, '#3f7d8e', 0.5], [0.25, 0.05, '#4e8a5f', -0.3], [0.33, 0.19, '#8fb3bb', 0.9]] as const) siphon(p, x, z, c, t)
  clocks(p); lamp(p, 0.62, -0.1)
  for (const [x, z, c, h] of [[0.29, -0.18, '#3b5a35', 1], [0.38, -0.13, '#6a4522', 0.82], [0.46, -0.2, '#2f4a5a', 1.12]] as const) p.lathe(stuff(c, 0.07, 0, { see: 0.2 }), [[0, 0], [0.032, 0], [0.034, 0.004], [0.034, 0.13 * h], [0.026, 0.16 * h], [0.012, 0.19 * h], [0.011, 0.23 * h], [0.0145, 0.233 * h], [0.0145, 0.247 * h], [0.009, 0.248 * h]], [x, 0.826, z], 18)
  for (let i = 0; i < 6; i++) p.box(stuff(['#8a5a3c', '#c9b48a', '#4a5a4e', '#8c3a34', '#d5c9ae', '#5c4a63'][i], 0.85), 0.19, 0.007, 0.19, [-0.13 + 0.004 * sin(i * 5), 0.83 + i * 0.0075, 0.16 + 0.004 * sin(i * 3), 0, 0.12 * sin(i * 2)], 0.001)
  p.put(printed('disco', '#ffffff', 0.35), new THREE.CircleGeometry(0.086, 30), [-0.12, 0.8745, 0.165, -PI / 2])
}

function cap(p: Parts, at: Place, main: string, peak: string) {
  const cotton = printed('tela', main, 0.9)
  p.at(at, () => {
    const dome = (a: number, v: number, grow = 0): P3 => { const b = v * PI / 2, r = 0.087 + grow; return [sin(a) * r * cos(b) ** 0.72, 0.012 + sin(b) * (0.088 + grow) - 0.006 * max(0, -cos(a)), cos(a) * (r + 0.012) * cos(b) ** 0.72] }
    p.sheet(cotton, (u, v) => dome(u * TAU, v), 30, 9)
    for (let i = 0; i < 6; i++) p.tube(printed('tela', peak, 0.9), [0, 0.2, 0.45, 0.7, 0.97].map((v) => dome(i * PI / 3 + PI / 6, v, 0.0006)), 0.0013, undefined, 10, 4)
    p.ball(printed('tela', peak, 0.9), 0.008, 0.005, 0.008, [0, 0.101, 0], 10)
    p.sheet(printed('tela', peak, 0.85), (u, v) => { const a = lerp(-1.12, 1.12, u), r = 0.09 + v * 0.072 * cos(a * 0.72); return [sin(a) * (0.087 + v * 0.012), 0.014 - 0.016 * v * v - 0.02 * sin(a) ** 2 * v, cos(a) * r + 0.004] }, 18, 5)
  })
}
function shirt(p: Parts, at: Place, stripes: boolean) {
  const cloth = (i: number) => printed('tela', stripes && i % 2 ? '#a92334' : '#ece6da', 0.88)
  p.at(at, () => {
    p.tube(steel, [[0, 0.055, 0], [0.012, 0.075, 0], [0, 0.092, 0], [-0.013, 0.078, 0]], 0.0022, undefined, 16, 6).bar(steel, [0, 0.055, 0], [0, 0.02, 0], 0.0022).tube(plank('#a98054'), [[-0.18, -0.045, 0], [-0.07, 0.012, 0], [0, 0.022, 0], [0.07, 0.012, 0], [0.18, -0.045, 0]], 0.006, undefined, 22, 8)
    const N = 7, half = (x: number) => 0.215 - 0.012 * sin(x * PI)
    for (const f of [1, -1]) for (let i = 0; i < N; i++) p.sheet(cloth(i), (u, v) => {
      const k = ((i + u) / N) * 2 - 1, x = k * half(v), top = 0.005 - 0.055 * abs(k) ** 1.3 - (f > 0 ? 0.055 : 0.02) * exp(-((k / 0.3) ** 4)), y = lerp(top, -0.6, v)
      return [x, y, f * (0.026 * sqrt(max(0, 1 - k * k)) + 0.004) + v * (0.012 * sin(k * 8 + f) + 0.008 * sin(k * 17)) ]
    }, 5, 9)
    for (const s of [-1, 1]) p.sheet(printed('tela', '#a92334', 0.88), (u, v) => { const a = u * TAU; return [s * (0.185 + v * 0.1) + s * cos(a) * 0.012, -0.095 - v * 0.17 + cos(a) * lerp(0.07, 0.055, v) * 0.75, sin(a) * lerp(0.03, 0.022, v)] }, 14, 5)
  })
}
const scarf = (p: Parts, x: number, z: number, length: number, at: number) => p.sheet(printed('bufanda', '#ffffff', 0.95), (u, v) => {
  const q = (u - 0.5) * length, sag = 0.16 * (1 - (u * 2 - 1) ** 2)
  return [x + q, at + 0.012 * sin(q * 9) - sag + (v - 0.5) * 0.17, z + 0.012 * sin(q * 7 + 1) + 0.006 * sin(v * PI)]
}, 40, 3)
function fanStall(p: Parts) {
  trestle(p, 1.55, 0.6, 0.82)
  tablecloth(p, printed('tela', '#8a2230', 0.92), 1.55, 0.6, 0.82, 0.5)
  for (const s of [-1, 1]) p.bar(steel, [s * 0.76, 0, -0.27], [s * 0.76, 2, -0.27], 0.013, 0.013, 12).lathe(black, [[0, 0], [0.09, 0], [0.09, 0.012], [0.016, 0.03], [0.016, 0.05]], [s * 0.76, 0, -0.27], 16)
  p.bar(steel, [-0.8, 2, -0.27], [0.8, 2, -0.27], 0.012, 0.012, 12)
  shirt(p, [-0.53, 1.91, -0.27, 0, 0.08], true); shirt(p, [0.53, 1.91, -0.27, 0, -0.1], false)
  scarf(p, 0, 0.345, 1.3, 0.72)
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) p.bar(printed('tela', '#e9e2d6'), [s * 0.655, 0.655 + i * 0.017, 0.352], [s * 0.7, 0.648 + i * 0.017, 0.35], 0.0024, 0.0016, 4)
  for (const [x, z, m, k] of [[-0.58, 0.12, '#a92334', '#ece6da'], [-0.34, 0.15, '#ece6da', '#a92334'], [-0.11, 0.12, '#26272c', '#a92334']] as const) cap(p, [x, 0.826, z, 0, x * 0.5], m, k)
  for (const [x, n] of [[0.18, 4], [0.46, 5]]) for (let i = 0; i < n; i++) pillow(p, printed('tela', (i + n) % 2 ? '#a92334' : '#ece6da', 0.9), 0.23, 0.026, 0.2, [x + 0.005 * sin(i * 4), 0.842 + i * 0.022, 0.1 + 0.004 * sin(i * 7), 0, 0.05 * sin(i * 3)])
  p.lathe(printed('paja', '#ffffff', 0.9), [[0, 0], [0.055, 0], [0.066, 0.12], [0.063, 0.12], [0.055, 0.01]], [0.68, 0.826, 0.14], 20)
  for (let i = 0; i < 4; i++) {
    const lean = (i - 1.5) * 0.13
    p.at([0.68, 0.84, 0.14, 0.06 * (i % 2), i * 0.5, -lean], () => { p.bar(plank('#c9a875'), [0, 0, 0], [0, 0.36, 0], 0.0032, 0.0032, 6); for (let k = 0; k < 3; k++) p.sheet(stuff(k === 1 ? '#ece6da' : '#a92334', 0.8), (u, v) => [u * 0.15, 0.25 + (k + v) * 0.034 - 0.02 * u * u, 0.012 * sin(u * 7 + i)], 8, 1) })
  }
}

export function chair(p: Parts, at: Place) {
  const wood = plank('#7a4e2e', 0.5), tube = stuff('#24272b', 0.45, 0.4)
  p.at(at, () => {
    p.sheet(wood, (u, v) => { const a = u * TAU, r = min(1, v * 1.12), q = (abs(cos(a)) ** 4 + abs(sin(a)) ** 4) ** 0.25, lip = v > 0.89 ? -(v - 0.89) * 0.2 : 0; return [sin(a) / q * 0.205 * r, 0.462 - 0.014 * (1 - r) * r * 4 * 0.6 + lip, cos(a) / q * 0.2 * r] }, 28, 8)
    for (const s of [-1, 1]) {
      p.tube(tube, [[s * 0.2, 0, 0.21], [s * 0.18, 0.24, 0.185], [s * 0.17, 0.445, 0.165]], 0.0105, undefined, 10, 8)
      p.tube(tube, [[s * 0.205, 0, -0.25], [s * 0.18, 0.25, -0.2], [s * 0.18, 0.46, -0.185], [s * 0.18, 0.68, -0.215], [s * 0.175, 0.86, -0.255]], 0.0105, undefined, 20, 8)
      p.bar(tube, [s * 0.183, 0.22, 0.187], [s * 0.183, 0.22, -0.205], 0.007, 0.007, 8)
    }
    p.bar(tube, [-0.17, 0.44, 0.165], [0.17, 0.44, 0.165], 0.009).bar(tube, [-0.18, 0.44, -0.186], [0.18, 0.44, -0.186], 0.009)
    for (const [y, h, z] of [[0.8, 0.085, -0.24], [0.66, 0.05, -0.212]]) for (const f of [-0.006, 0.006]) p.sheet(wood, (u, v) => { const x = (u * 2 - 1); return [x * 0.188, y + (v - 0.5) * h * (1 - 0.18 * x * x), z - 0.028 * (1 - x * x) + f - (v - 0.5) * h * 0.2] }, 12, 2)
  })
}
function parasol(p: Parts, color: string, pole: number) {
  const R = 1.16, top = 2.5, drop = 0.36, canvas = (i: number) => printed('tela', i % 2 ? '#e9e2d2' : color, 0.9)
  const cover = (a: number, v: number): P3 => {
    const near = ((a / (PI / 4)) % 1 + 1) % 1 - 0.5, r = R * v * cos(PI / 8) / cos(near * PI / 4) * (1 - 0.03 * (1 - 4 * near * near) * v)
    return [sin(a) * r, top - drop * v ** 1.12 - 0.045 * (1 - 4 * near * near) * sin(min(1, v) * PI * 0.8), cos(a) * r]
  }
  p.lathe(plank('#a87c4e', 0.45), [[0, 0], [0.021, 0], [0.021, top - 0.02], [0.012, top + 0.02], [0, top + 0.02]], [0, 0, pole], 16)
  p.at([0, 0, pole], () => {
    for (let i = 0; i < 8; i++) {
      p.sheet(canvas(i), (u, v) => cover((i + u) * PI / 4, v), 7, 7)
      p.sheet(canvas(i), (u, v) => { const [x, y, z] = cover((i + u) * PI / 4, 1), k = 1 + 0.008 * v * sin(u * 19); return [x * k, y - v * (0.095 + 0.028 * abs(sin(u * PI * 3))), z * k] }, 12, 2)
      const a = i * PI / 4, tip = cover(a, 1), mid = cover(a, 0.52)
      p.bar(plank('#a87c4e', 0.5), [0, top - 0.035, 0], [tip[0], tip[1] - 0.012, tip[2]], 0.0075, 0.006, 6).bar(plank('#a87c4e', 0.5), [sin(a) * 0.03, 1.98, cos(a) * 0.03], [mid[0], mid[1] - 0.012, mid[2]], 0.006, 0.006, 6)
      p.tube(stuff('#d8cfba', 0.85), [0.05, 0.4, 0.75, 1].map((v) => { const [x, y, z] = cover(a, v); return [x, y + 0.003, z] as const }), 0.0035, undefined, 10, 4)
    }
    p.lathe(plank('#7a5230', 0.5), [[0.022, 1.94], [0.036, 1.95], [0.036, 2.0], [0.022, 2.01]], undefined, 14).lathe(brass, [[0.02, top], [0.03, top + 0.015], [0.012, top + 0.03], [0.016, top + 0.05], [0, top + 0.075]], undefined, 14)
    p.lathe(stuff('#4a4c4e', 0.8, 0.2), [[0, 0], [0.24, 0], [0.245, 0.02], [0.2, 0.055], [0.05, 0.075], [0.034, 0.09], [0.034, 0.26], [0.0215, 0.262]], undefined, 28)
  })
}
/** Two chairs face each other along x, 0.86 m from the middle. */
export const terrace = (parent: THREE.Object3D, at: P3, kind: 'cafe' | 'vino') => prop(parent, `terraza-${kind}`, (p) => {
  const TOP = 0.74
  parasol(p, kind === 'cafe' ? '#2f5a4a' : '#23445a', -0.02)
  p.lathe(plank('#8a5c38', 0.42), [[0, TOP - 0.028], [0.36, TOP - 0.028], [0.385, TOP - 0.02], [0.39, TOP - 0.008], [0.384, TOP - 0.001]], undefined, 40).put(plank('#8a5c38', 0.42), new THREE.CircleGeometry(0.3845, 40), [0, TOP - 0.001, 0, -PI / 2]).ring(brass, 0.39, 0.0035, [0, TOP - 0.012, 0, PI / 2], 44)
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; p.tube(stuff('#24272b', 0.45, 0.5), [[sin(a) * 0.3, 0.012, cos(a) * 0.3], [sin(a) * 0.12, 0.1, cos(a) * 0.12], [sin(a) * 0.05, 0.36, cos(a) * 0.05], [sin(a) * 0.12, 0.64, cos(a) * 0.12], [sin(a) * 0.26, TOP - 0.03, cos(a) * 0.26]], 0.013, undefined, 26, 8) }
  chair(p, [0.86, 0, 0, 0, -PI / 2]); chair(p, [-0.88, 0, 0.03, 0, PI / 2 + 0.16])
  p.at([0.02, TOP, 0.2, 0, 0.2], () => {
    p.box(chrome, 0.11, 0.008, 0.055, [0, 0.004, 0], 0.003).box(printed('tela', '#f4f1ea'), 0.096, 0.082, 0.034, [0, 0.05, 0], 0.004)
    for (const s of [-1, 1]) p.box(chrome, 0.106, 0.07, 0.003, [0, 0.042, s * 0.02], 0.001)
  })
  if (kind === 'cafe') {
    p.at([-0.2, TOP, 0.03], () => cup(p, true)).at([0.22, TOP, -0.13], () => { p.lathe(stuff('#efeae0', 0.22), [[0, 0.004], [0.05, 0.004], [0.075, 0.014], [0.077, 0.012], [0.052, 0], [0, 0]], undefined, 26); for (const [x, r] of [[-0.022, 0.4], [0.025, -0.5]]) p.tube(printed('pan', '#ffffff', 0.5), [[x - 0.03, 0.02, 0.022], [x - 0.012, 0.028, -0.006], [x + 0.012, 0.028, -0.006], [x + 0.03, 0.02, 0.022]], 0.015 + r * 0.002, undefined, 14, 10) })
    p.lathe(clear('#dbe6e6'), [[0, 0.002], [0.026, 0.002], [0.031, 0.09]], [-0.1, TOP, -0.16], 18).lathe(clear('#c9dde0', 0.3), [[0, 0.004], [0.026, 0.004], [0.029, 0.064], [0, 0.064]], [-0.1, TOP, -0.16], 18)
  } else {
    wineBottle(p, -0.02, TOP, 0.01)
    for (const s of [-1, 1]) p.lathe(stuff('#efeae0', 0.22), [[0, 0.005], [0.08, 0.005], [0.115, 0.018], [0.118, 0.016], [0.085, 0], [0, 0]], [s * 0.24, TOP, -0.06], 32)
    p.at([-0.235, TOP + 0.02, -0.06], () => { for (let i = 0; i < 5; i++) p.ball(stuff(['#5c7a3a', '#a23f2c', '#d8c69a'][i % 3], 0.5), 0.024, 0.015, 0.02, [0.035 * cos(i * 2.2), 0.004, 0.035 * sin(i * 2.2), 0, i], 9) })
    p.at([-0.2, TOP, 0.13], () => { p.lathe(clear('#dfe9ea', 0.62), [[0.031, 0], [0.03, 0.002], [0.004, 0.006], [0.0032, 0.07], [0.012, 0.079], [0.032, 0.1], [0.036, 0.122], [0.031, 0.158]], undefined, 20).lathe(stuff('#5e1424', 0.08), [[0, 0.08], [0.013, 0.082], [0.031, 0.102], [0, 0.102]], undefined, 16) })
  }
}, { at, shadow: true, detail: 0.5 })

const STALLS = { food(p: Parts) { grill(p); boardOfBread(p) }, antiques, fans: fanStall }
export const stall = (parent: THREE.Object3D, x: number, goods: keyof typeof STALLS) => prop(parent, `puesto-${goods}`, STALLS[goods], { at: [x, 0, 0.46], shadow: true, detail: goods === 'food' ? 0.25 : 0.44 })

/** The painter stands at -z and sees the picture; the back of the canvas looks to +z. */
export const easel = (parent: THREE.Object3D) => prop(parent, 'atril', (p) => {
  const beech = plank('#a87a4c', 0.6)
  for (const s of [-1, 1]) p.bar(beech, [s * 0.36, 0, -0.03], [s * 0.05, 1.86, 0.19], 0.016, 0.013, 8)
  p.bar(beech, [0, 0, 0.56], [0, 1.8, 0.2], 0.016, 0.013, 8).box(beech, 0.52, 0.028, 0.032, [0, 0.55, 0.06], 0.004).box(beech, 0.12, 0.08, 0.05, [0, 1.8, 0.19], 0.008)
  p.at([0, 1.3, 0.07, 0.12], () => {
    p.box(beech, 0.74, 0.02, 0.075, [0, -0.33, -0.02], 0.004).box(beech, 0.07, 0.04, 0.05, [0, 0.335, 0.005], 0.006)
    p.box(printed('tela', '#e9e1cf', 0.95), 0.8, 0.63, 0.022, undefined, 0.003).card(printed('boca', '#ffffff', 0.55), 0.79, 0.62, [0, 0, -0.0125, 0, PI])
    for (const s of [-1, 1]) { p.box(plank('#c9a678', 0.8), 0.045, 0.62, 0.016, [s * 0.377, 0, 0.017], 0.002); p.box(plank('#c9a678', 0.8), 0.71, 0.045, 0.016, [0, s * 0.292, 0.0165], 0.002) }
    for (const [i, c] of ['#a63d2c', '#2f6f8e', '#c99a2c'].entries()) p.lathe(stuff(c, 0.4, 0.3), [[0, 0], [0.011, 0.002], [0.011, 0.05], [0.006, 0.06], [0.006, 0.07], [0, 0.07]], [-0.2 + i * 0.05, -0.309, -0.045, 0, 0, PI / 2 * (i % 2)], 10)
  })
  p.at([0.42, 0, -0.1], () => { p.box(plank('#8a5c38'), 0.3, 0.09, 0.2, [0, 0.045, 0], 0.006).box(brass, 0.02, 0.02, 0.006, [0, 0.07, 0.102], 0.002).lathe(clear('#cfd9d6', 0.4), [[0, 0], [0.035, 0], [0.035, 0.09], [0.03, 0.1]], [-0.08, 0.09, 0], 16); for (let i = 0; i < 4; i++) p.bar(plank('#9a4a34', 0.4), [-0.08, 0.1, 0], [-0.08 + 0.035 * cos(i * 1.7), 0.27, 0.035 * sin(i * 1.7)], 0.003, 0.004, 6) })
}, { at: [0, 0, 0.6], shadow: true, detail: 0.7 })

export const marchBanner = (parent: THREE.Object3D) => prop(parent, 'pancarta', (p) => {
  for (const s of [-1, 1]) { p.bar(plank('#a8804f', 0.85), [s * 1.43, 0.62, 0], [s * 1.43, 1.62, 0], 0.014, 0.014, 10); for (const y of [0.98, 1.2, 1.44]) p.ring(stuff('#e6dfcf', 0.9), 0.017, 0.003, [s * 1.43, y, 0, PI / 2], 12) }
  p.sheet(printed('pancarta', '#ffffff', 0.93, { move: MOVE.banner }), (u, v) => { const x = (u - 0.5) * 2.84, k = 1 - (x / 1.42) ** 2; return [x, lerp(0.94, 1.47, v) - 0.05 * k * (0.4 + v * 0.6) + 0.006 * sin(x * 11) * v, 0.03 * k * sin(x * 5 + v * 2) + 0.012 * sin(x * 13 - v * 3) * k] }, 60, 10)
}, { shadow: true })

export const container = (parent: THREE.Object3D, at: P3) => prop(parent, 'contenedor', (p) => {
  const shell = stuff('#3c5a4a', 0.62), lid = stuff('#2c4439', 0.55), W = 1.5, D = 0.72
  const wall = (u: number, v: number): P3 => { const a = u * TAU, q = (abs(cos(a)) ** 14 + abs(sin(a)) ** 14) ** (1 / 14), k = lerp(0.86, 1, v); return [sin(a) / q * W / 2 * lerp(0.93, 1, v), 0.16 + v * 0.82, cos(a) / q * D / 2 * k] }
  p.sheet(shell, wall, 64, 3).box(shell, W * 0.9, 0.03, D * 0.8, [0, 0.165, 0]).box(shell, W + 0.05, 0.05, D + 0.05, [0, 0.975, 0], 0.018, 2)
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) p.bar(shell, [i * 0.19, 0.2, s * D * 0.435], [i * 0.2, 0.93, s * D * 0.495], 0.014, 0.014, 6)
  p.sheet(lid, (u, v) => { const a = v * PI; return [(u - 0.5) * (W + 0.03), 0.995 + sin(a) * 0.15, -cos(a) * (D / 2 + 0.02)] }, 1, 16)
  for (const s of [-1, 1]) {
    p.cut(lid, shape(Array.from({ length: 15 }, (_, i): [number, number] => [cos(i / 14 * PI) * (D / 2 + 0.02), sin(i / 14 * PI) * 0.15])), 0.012, 0.002, [s * (W / 2 + 0.012), 0.995, 0, 0, PI / 2])
    p.bar(steel, [s * (W / 2), 0.82, 0], [s * (W / 2 + 0.09), 0.82, 0], 0.024, 0.024, 14)
    for (const k of [-1, 1]) p.lathe(black, [[0, -0.022], [0.06, -0.022], [0.07, -0.014], [0.07, 0.014], [0.06, 0.022], [0, 0.022]], [s * 0.58, 0.07, k * 0.25, 0, 0, PI / 2], 20).box(steel, 0.06, 0.09, 0.05, [s * 0.58, 0.13, k * 0.25], 0.006)
  }
  p.bar(black, [-0.55, 1.03, D / 2 + 0.045], [0.55, 1.03, D / 2 + 0.045], 0.012)
}, { at, shadow: true, detail: 0.7 })

export const carBow = (parent: THREE.Object3D) => prop(parent, 'mono', (p) => {
  const satin = stuff('#e9e2d4', 0.62)
  const loop = (turn: number, size: number, lift: number) => p.sheet(satin, (u, v) => {
    const a = u * TAU, r = size * (0.5 - 0.5 * cos(a)), y = sin(a) * size * 0.32 * (0.6 + 0.4 * sin(v * PI)) + lift * r, w = (v - 0.5) * (0.05 + 0.12 * (0.5 - 0.5 * cos(a)))
    return [cos(turn) * r - sin(turn) * w, 0.05 + y, sin(turn) * r + cos(turn) * w]
  }, 26, 4)
  for (let i = 0; i < 6; i++) loop(i * PI / 3 + 0.2, 0.3, 0.25)
  for (let i = 0; i < 4; i++) loop(i * PI / 2 + 0.6, 0.2, 0.75)
  p.ball(satin, 0.055, 0.045, 0.055, [0, 0.1, 0], 16)
  for (const s of [-1, 1]) for (const k of [-1, 1]) p.sheet(satin, (u, v) => { const r = 0.08 + v * 0.62; return [s * (r * 0.62 + (u - 0.5) * 0.085 * -k), 0.03 + 0.022 * sin(v * 9 + s) * (1 - v) - 0.03 * v * v, k * (r * 0.8 + (u - 0.5) * 0.085 * s) - (v > 0.97 ? 0.03 * abs(u - 0.5) : 0)] }, 3, 16)
}, { shadow: true })

export const sofa = (parent: THREE.Object3D, at: P3) => prop(parent, 'sillon', (p) => {
  const velvet = printed('tela', '#4f6660', 0.94), dark = printed('tela', '#40544f', 0.94), cord = stuff('#33443f', 0.85)
  p.box(dark, 1.94, 0.2, 0.76, [0, 0.2, 0], 0.035, 3)
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) p.lathe(plank('#4a2c1c', 0.35), [[0, 0], [0.017, 0.002], [0.027, 0.1], [0, 0.1]], [s * 0.88, 0.005, k * 0.31], 14)
    pillow(p, velvet, 0.79, 0.19, 0.64, [s * 0.4, 0.375, 0.07], cord)
    pillow(p, velvet, 0.8, 0.2, 0.46, [s * 0.405, 0.655, -0.235, PI / 2 - 0.2], cord)
    p.box(dark, 0.17, 0.4, 0.76, [s * 0.9, 0.38, 0], 0.045, 3).put(dark, new THREE.CapsuleGeometry(0.1, 0.62, 6, 18).rotateX(PI / 2), [s * 0.915, 0.575, 0])
    for (let i = 0; i < 5; i++) p.ball(brass, 0.007, 0.007, 0.004, [s * 0.9, 0.17 + i * 0.075, 0.381], 8)
  }
  p.box(dark, 1.84, 0.62, 0.17, [0, 0.52, -0.33, -0.08], 0.06, 3)
  const plaid = (c: string, a: number, b: number) => p.sheet(printed('tela', c, 0.97), (u, v) => {
    const q = v * 1.05, z = lerp(-0.28, 0.24, lerp(a, b, u)) + 0.012 * sin(q * 12), fold = 0.01 * sin(u * 9 + a * 40 + q * 3)
    if (q < 0.42) return [0.795 - fold, 0.47 + 0.115 * min(1, q / 0.42) * 0.9 - 0.02, z]
    if (q < 0.7) { const t = (q - 0.42) / 0.28 * PI; return [0.915 - cos(t) * 0.115, 0.577 + sin(t) * 0.113, z] }
    return [1.032 + fold, 0.577 - (q - 0.7), z]
  }, 5, 26)
  for (const [i, c] of ['#b9a98c', '#8c4a38', '#b9a98c', '#5d6b74', '#b9a98c'].entries()) plaid(c, i / 5, (i + 1) / 5)
  for (let i = 0; i < 18; i++) p.bar(stuff('#b9a98c', 0.95), [1.032, 0.232, lerp(-0.27, 0.235, i / 17)], [1.036, 0.18, lerp(-0.27, 0.235, i / 17) + 0.004 * sin(i * 5)], 0.0035, 0.002, 4)
  pillow(p, printed('tela', '#a8713a', 0.95), 0.36, 0.12, 0.34, [-0.62, 0.62, 0.0, PI / 2 - 0.35, 0, 0.35], cord)
}, { at, shadow: true, detail: 0.5 })

export const garageDoor = (parent: THREE.Object3D) => prop(parent, 'porton', (p) => {
  const frame = stuff('#4a4d50', 0.6, 0.35), slat = stuff('#8b8f8c', 0.48, 0.45), W = 2.6, H = 2.18, N = 20
  for (const s of [-1, 1]) p.box(frame, 0.11, H + 0.12, 0.16, [s * (W / 2 + 0.045), (H + 0.12) / 2, 0], 0.012).box(iron, 0.03, H, 0.05, [s * (W / 2 - 0.025), H / 2, 0.055], 0.004)
  p.box(frame, W + 0.24, 0.3, 0.24, [0, H + 0.13, 0.02], 0.02, 2).box(stuff('#6f7371', 0.9), W + 0.24, 0.014, 0.3, [0, 0.007, 0.05])
  p.sheet(slat, (u, v) => { const k = v * N % 1; return [(u - 0.5) * (W - 0.02), 0.12 + v * (H - 0.12), 0.012 + 0.02 * abs(sin(k * PI)) ** 0.55 + 0.003 * sin(u * 9 + v * 4)] }, 6, N * 6)
  p.box(frame, W - 0.03, 0.11, 0.045, [0, 0.068, 0.028], 0.008).box(black, W - 0.03, 0.02, 0.035, [0, 0.014, 0.028], 0.004)
  for (const s of [-1, 1]) p.tube(steel, [[s * 0.72 - 0.07, 0.07, 0.05], [s * 0.72 - 0.06, 0.07, 0.085], [s * 0.72 + 0.06, 0.07, 0.085], [s * 0.72 + 0.07, 0.07, 0.05]], 0.0075, undefined, 18, 8)
  p.box(brass, 0.055, 0.045, 0.024, [0, 0.055, 0.066], 0.005, 2).tube(steel, [[-0.018, 0.075, 0.066], [-0.018, 0.108, 0.066], [0.018, 0.108, 0.066], [0.018, 0.075, 0.066]], 0.005, undefined, 16, 8)
  p.at([0.72, 1.45, 0.046], () => { p.box(stuff('#c9c6bb', 0.5, 0.3), 0.6, 0.675, 0.008, undefined, 0.003).card(printed('garage', '#ffffff', 0.5), 0.585, 0.658, [0, 0, 0.0048]); for (const s of [-1, 1]) for (const k of [-1, 1]) p.ball(steel, 0.009, 0.009, 0.004, [s * 0.275, k * 0.312, 0.006], 10) })
  p.lathe(stuff('#b0662a', 0.2), [[0.045, 0], [0.045, 0.05], [0.03, 0.08], [0, 0.088]], [-0.95, H + 0.28, 0.06], 18).lathe(black, [[0, -0.02], [0.055, -0.02], [0.055, 0], [0.045, 0.004]], [-0.95, H + 0.28, 0.06], 18)
}, { at: [0, 0, -0.81], shadow: true })

/** One meter of strap along y; the scene stretches it from the hand to the dog. */
export const leash = (parent: THREE.Object3D, color: string) => prop(parent, `correa-${color}`, (p) => {
  const path = Array.from({ length: 7 }, (_, i): P3 => { const k = i / 6; return [0, k, -0.05 * 4 * k * (1 - k)] })
  p.strap(stuff(color, 0.7), path, 0.013, [0, 0, 1], undefined, 14).strap(stuff(color, 0.7), path, 0.003, [1, 0, 0], undefined, 14)
})
export const collar = (parent: THREE.Object3D, color: string) => prop(parent, `collar-${color}`, (p) => {
  p.sheet(stuff(color, 0.6), (u, v) => { const a = u * TAU; return [sin(a) * 0.062, (v - 0.5) * 0.02, cos(a) * 0.071] }, 26, 1)
  p.box(steel, 0.02, 0.022, 0.006, [0.03, 0, 0.062, 0, 0.45], 0.002).ring(steel, 0.008, 0.0016, [0, 0.012, -0.072], 12).lathe(brass, [[0, -0.0012], [0.012, -0.0012], [0.012, 0.0012], [0, 0.0012]], [0, -0.022, 0.073, PI / 2], 16)
})
