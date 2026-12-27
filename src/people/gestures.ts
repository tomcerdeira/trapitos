import type { ArmPose, Curl, Pose } from './pose'
import type { Gesture } from './types'

// Arms: [out, up, forward] from the shoulder, 1 = arm stretched. The trapo goes in the right hand.

type V3 = [number, number, number]
const TAU = Math.PI * 2
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
const hold = (t: number, a: number, b: number, c: number, d: number) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))
function keys(t: number, list: [number, V3][]): V3 {
  if (t <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return mix3(list[i - 1][1], list[i][1], ease((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])))
  return list[list.length - 1][1]
}

const OPEN: Curl = [0.05, 0.02, 0.02, 0.04, 0.08]
const FIST: Curl = [0.7, 0.8, 0.85, 0.9, 0.9]
const PINCH: Curl = [1.4, 0.6, 0.62, 0.68, 0.76]

export type Prop = 'mate' | 'llave' | 'cascote' | 'botin' | 'ramo' | 'billetes' | 'celular'
export interface GestureDef {
  dur: number
  hold?: boolean
  pose: (t: number) => Pose
  snap?: (t: number) => number
  clip?: 'festejo'
  whip?: (t: number) => number
  prop?: Prop
  showProp?: (t: number) => boolean
  spin?: (t: number) => number
}

function sweep(t: number, s: 1 | -1): Pose {
  const w = t * TAU * 1.25
  const k = 0.5 - 0.5 * Math.cos(w)
  const push = 0.5 + 0.5 * Math.sin(w - 0.6)
  const lead: ArmPose = { at: [mix(0.35, 0.97, k), mix(0.18, 0.34, k), mix(0.72, 0.12, k)], elbow: mix(30, 62, k), fingers: [mix(0.25, 1, k), mix(0.75, 0.25, k), 0.35], palm: [0.85, 0.1, mix(0.1, 0.45, k)], curl: OPEN }
  const trail: ArmPose = { at: [mix(0.28, -0.42, k), mix(0.24, 0.36, k), mix(0.78, 0.68, k)], elbow: mix(45, 72, k), fingers: [mix(0.1, -0.9, k), 0.35, 0.6], palm: [-0.9, 0, mix(0.2, -0.35, k)], curl: OPEN }
  const [L, R] = s > 0 ? [lead, { ...trail, curl: FIST }] : [trail, { ...lead, curl: FIST }]
  return {
    spine: [4 + push * 3, s * mix(2, 24, k), s * mix(3, 13, k)], head: [0, s * mix(16, 6, k), -s * 7 * k],
    hip: [s * mix(-0.02, 0.1, k), -0.05 - 0.035 * k, 0.01], hipTurn: s * mix(0, 9, k), footL: [0.09, 0, 0.03], footR: [-0.09, 0, -0.03], L, R,
  }
}

function bronca(t: number): Pose {
  const inn = hold(t, 0, 0.28, 1.95, 2.3)
  const beat = Math.sin(t * TAU * 2.7) * inn
  const slow = Math.sin(t * TAU * 1.35 + 0.8) * inn
  const arm = (k: number): ArmPose => ({ at: [0.02, 0.08 + beat * 0.1 * k, 0.66 - beat * 0.06], elbow: 30 + beat * 5, fingers: [-0.1, 1, 0.42 - beat * 0.45], palm: [-0.25, 0.2 + beat * 0.3, -1], curl: PINCH, flat: 1 })
  return { spine: [13 * inn - beat * 1.6, slow * 5, slow * 3], head: [-9 * inn + beat * 4, slow * -7, 11 * inn + slow * 3], hip: [slow * 0.02, -0.02 * inn + beat * 0.006, 0.03 * inn], footL: [0.05, 0, 0.06], footR: [-0.05, 0, -0.04], L: arm(1), R: arm(0.85) }
}

export const RECLAMO = 2 / 1.35

const entrega = (prop: Prop): GestureDef => ({
  dur: 1.9, prop,
  pose: (t) => {
    const k = hold(t, 0, 0.4, 1.5, 1.9)
    return {
      spine: [9 * k, -7 * k, -3 * k], head: [6 * k, 5 * k, -7 * k], hip: [0, -0.015, 0.03 * k], footL: [0.03, 0, 0.12 * k],
      L: { at: mix3([0.2, -0.45, 0.35], [0.06, 0, 0.86], k), elbow: 24, fingers: [-0.15, 0.45, 1], palm: [-0.75, 0.6, 0], curl: [0.7, 0.55, 0.6, 0.65, 0.7] },
      R: { at: [0.42, -0.62, 0.05], elbow: 40, fingers: [-0.2, -0.6, 0.6], palm: [-0.8, 0, -0.4], curl: FIST },
    }
  },
})

const payment = (dur: number, after?: (t: number) => Pose): GestureDef => ({
  dur, prop: 'billetes', showProp: t => t >= 0.8 - 1e-9,
  pose(t) {
    if (after && t >= 1.14) return after(t - 1.14)
    const reach = hold(t, 0.18, 0.59, 0.83, 1.19)
    const grip = ease((t - 0.73) / 0.1)
    return {
      head: [6 + 9 * grip, 5, 0], spine: [6 * reach, -6 * reach, 0],
      L: { at: mix3([-0.19, -0.32, 0.38], [-0.17, -0.13, 0.94], reach), elbow: 23,
        fingers: [-0.32, 0.15, 1], palm: [-0.25, 1, 0], flat: 0.65,
        curl: [0.2 + grip, 0.02 + grip * 0.04, 0.03 + grip * 0.05, 0.05 + grip * 0.09, 0.1 + grip * 0.15] },
    }
  },
})

const WHIP_HIT = 0.34
function latigazo(t: number): Pose {
  const at = keys(t, [[0, [0.45, 0.05, 0.45]], [0.22, [0.62, 0.62, -0.5]], [WHIP_HIT, [0.05, 0.36, 0.95]], [WHIP_HIT + 0.07, [0.03, 0.33, 0.95]], [0.5, [-0.3, 0.02, 0.86]], [0.68, [-0.42, -0.42, 0.55]], [0.98, [0.22, -0.72, 0.3]]])
  const wind = hold(t, 0, 0.2, 0.24, WHIP_HIT)
  const throwing = hold(t, 0.24, WHIP_HIT, 0.55, 0.92)
  return {
    spine: [-9 * wind + 21 * throwing, -34 * wind + 36 * throwing, -8 * wind + 5 * throwing], head: [4 * wind - 8 * throwing, 26 * wind - 26 * throwing, 0],
    hip: [-0.04 * wind + 0.03 * throwing, -0.05 * wind - 0.11 * throwing, -0.09 * wind + 0.19 * throwing], hipTurn: -16 * wind + 18 * throwing,
    footL: [0.06 * throwing, 0.05 * wind, 0.06 * wind + 0.36 * throwing], footR: [-0.07, 0, -0.14 * (wind + throwing)],
    R: { at, elbow: mix(78, 38, throwing), fingers: mix3([0.1, 0.7, -0.6], [-0.25, -0.12, 1], ease((t - 0.24) / 0.1)), palm: [-0.55, -0.7, 0.25], curl: FIST },
    L: { at: mix3([0.5, 0.12, 0.62], [0.55, -0.3, -0.42], throwing), elbow: 42, fingers: [0.1, 0.35, 1], palm: [-0.3, -1, 0], curl: OPEN },
  }
}

function reves(t: number): Pose {
  const at = keys(t, [[0, [0.1, 0, 0.7]], [0.2, [-0.52, 0.34, 0.5]], [WHIP_HIT, [0.42, 0.2, 0.92]], [0.46, [0.98, 0.12, 0.1]], [0.64, [0.8, -0.35, -0.3]], [0.95, [0.24, -0.72, 0.3]]])
  const wind = hold(t, 0, 0.18, 0.22, WHIP_HIT)
  const go = hold(t, 0.22, WHIP_HIT + 0.04, 0.55, 0.92)
  return {
    spine: [8 * wind + 10 * go, 46 * wind - 44 * go, 6 * wind - 8 * go], head: [0, -34 * wind + 30 * go, 0], hip: [0.05 * wind - 0.05 * go, -0.09 * wind - 0.07 * go, 0.12 * go], hipTurn: 22 * wind - 24 * go,
    footL: [0.08, 0, -0.1 * go], footR: [-0.08, 0.05 * wind, 0.3 * go],
    R: { at, elbow: mix(64, 48, go), fingers: mix3([-0.8, 0.3, 0.4], [0.7, 0, 0.8], ease((t - 0.22) / 0.12)), palm: [0, -0.8, -0.5], curl: FIST }, L: { at: mix3([0.4, 0.1, 0.5], [0.8, 0.2, -0.3], go), elbow: 50, fingers: [0.4, 0.4, 0.6], palm: [0, -1, 0], curl: OPEN },
  }
}
const TURN = [0.08, 0.5] as const
function giro(t: number): Pose {
  const k = hold(t, 0, 0.12, 0.52, 0.95)
  return {
    spine: [14 * k, -20 * k, -9 * k], head: [-8 * k, 26 * k, 0], hip: [0, -0.15 * k, 0.05 * k], footL: [0.14 * k, 0.06 * hold(t, 0.1, 0.2, 0.36, 0.48), 0.1 * k], footR: [-0.16 * k, 0, -0.12 * k],
    R: { at: mix3([0.3, -0.6, 0.3], [0.94, 0.28, 0.3], k), elbow: 74, fingers: [1, 0.15, 0.2], palm: [0, -1, 0], curl: FIST }, L: { at: mix3([0.3, -0.6, 0.3], [0.62, 0.1, 0.35], k), elbow: 62, fingers: [0.2, 0.7, 0.5], palm: [-0.6, 0, 0.4], curl: OPEN },
  }
}

const selfie = (R: ArmPose, lean: number, bend = 0) => (t: number): Pose => {
  const a = Math.sin(t * TAU * 0.4)
  return { spine: [-3 + bend, 9, lean + a], head: [2, 3, -lean * 1.3 + a * 2], hip: [0.03, -0.012, 0], footL: [0.03, 0, 0.05], L: { at: [0.14, -0.85, 0.09], elbow: 29, fingers: [-0.1, -1, 0.2], palm: [-1, 0, -0.2] }, R }
}

export const TRAPAZO = 1.45
const HIT = 0.75
function trapazo(t: number): Pose {
  if (t > HIT - 0.1) return latigazo(WHIP_HIT + (t - HIT))
  const p = latigazo(ease(t / 0.28) * 0.22)
  const [k, a] = [ease(t / 0.28), t * TAU * 2.6]
  const { at } = p.R as { at: V3 }
  return { ...p, R: { ...p.R, at: mix3(at, [0.4 + Math.cos(a) * 0.22, 0.86, -0.05 + Math.sin(a) * 0.3], k * (1 - ease((t - 0.5) / 0.15))) } as ArmPose }
}

export const HURT: GestureDef = {
  dur: 0.75,
  snap: (t) => (t < 0.16 ? 2.4 : 1),
  pose: (t) => {
    const k = hold(t, 0, 0.06, 0.24, 0.75)
    return {
      spine: [10 * k, 16 * k, 8 * k], head: [-16 * k, -22 * k, -10 * k], hip: [-0.03 * k, -0.11 * k, -0.06 * k], footL: [0.1 * k, 0, 0.12 * k], footR: [-0.12 * k, 0, -0.2 * k],
      L: { at: mix3([0.2, -0.7, 0.2], [0.1, 0.32, 0.5], k), elbow: 62, fingers: [-0.4, 0.9, 0.1], palm: [0, 0, 1], curl: OPEN },
      R: { at: mix3([0.3, -0.7, 0.1], [0.75, 0.05, -0.3], k), elbow: 40, fingers: [0.5, 0.3, 0.2], palm: [0, -1, 0], curl: FIST },
    }
  },
}

const cleanGlass = (side: number): GestureDef => ({
  dur: 1, hold: true, prop: 'botin', snap: () => 1.9,
  pose: () => ({
    spine: [18, side * 20, 3 * side], head: [-9, -14 * side, 0], hip: [side * 0.045, -0.08, 0.09], footL: [0.07, 0, 0.24],
    L: { at: [side * 0.46 - 0.17, 0.16 + side * 0.07, 0.78], elbow: 35, fingers: [0, 1, 0.1], palm: [-1, 0, 0], curl: FIST },
    R: { at: [0.36, -0.5, -0.12], elbow: 44 },
  }),
})

export const GESTURES: Record<Gesture, GestureDef> = {
  silbar: {
    dur: 1.75,
    pose: (t) => {
      const blow = hold(t, 0.34, 0.5, 0.95, 1.1)
      const near = hold(t, 0.02, 0.26, 1.02, 1.25)
      const call = ease((t - 1.0) / 0.25)
      const wave = Math.sin((t - 1) * TAU * 3) * call
      return {
        spine: [mix(-7, 9, blow) * near - 3 * call, 0, 0], head: [mix(-9, 5, blow) * near - 6 * call, 0, 0], hip: [0, mix(0.012, -0.03, blow), 0.02 * blow],
        L: { mouth: 1, at: [0.004, -0.006, 0.02], elbow: 58, fingers: [-0.86, 0.36, -0.36], palm: [-0.3, -0.25, -0.92], curl: [0.4, 0.2, 0.2, 1, 1], flat: 0.35 },
        R: { at: [0.3 + wave * 0.22, mix(0.02, 0.98, Math.max(call, ease(t * 2.4) * 0.72)), 0.32], elbow: 70, fingers: [0.1 + wave * 0.4, 1, 0.15], palm: [0, 0.1, 1], curl: FIST },
      }
    },
  },
  dale: {
    dur: 1 / 1.5, hold: true,
    pose: (t) => {
      const w = t * TAU * 1.5
      const b = 0.5 - 0.5 * Math.cos(w - 0.5)
      return {
        spine: [mix(9, -5, b), Math.sin(w) * 7, 0], head: [mix(4, -7, b), Math.sin(w) * -5, 0], hip: [Math.sin(w * 0.5) * 0.025, -0.055 + Math.sin(w) * 0.022, 0],
        hipTurn: Math.sin(w) * -4, footL: [0.07, 0, 0.09], footR: [-0.07, 0, -0.07],
        R: { at: [0.34 + 0.12 * Math.cos(w * 1 + 1), 0.42 + 0.46 * Math.sin(w), 0.44 + 0.42 * Math.cos(w)], elbow: 58, fingers: [0.15, 0.75 + 0.35 * Math.sin(w + 0.4), 0.6 * Math.cos(w)], palm: [-0.7, 0, -0.7], curl: FIST },
        L: { at: mix3([0.2, 0.06, 0.95], [0.3, 0.4, 0.34], b), elbow: mix(22, 46, b), fingers: mix3([0, 0.25, 1], [-0.25, 0.75, -0.65], b), palm: mix3([0, 1, -0.25], [-0.1, -0.5, -0.9], b), curl: [0.1, mix(0.02, 0.5, b), mix(0.02, 0.55, b), mix(0.04, 0.6, b), mix(0.06, 0.62, b)] },
      }
    },
  },
  adelante: {
    dur: 1 / 1.35, hold: true,
    pose: (t) => {
      const w = t * TAU * 1.35
      const k = 0.5 - 0.5 * Math.cos(w)
      const arm = (d: number): ArmPose => { const q = 0.5 - 0.5 * Math.cos(w - d); return { at: mix3([0.32, 0.12, 0.42], [0.24, 0.24, 0.97], q), elbow: mix(48, 26, q), fingers: mix3([-0.1, 1, 0.1], [0, 0.55, 0.85], q), palm: mix3([0, 0.1, 1], [0, -0.75, 0.7], q), curl: OPEN } }
      return { spine: [mix(-3, 15, k), Math.sin(w) * 5, 0], head: [mix(2, -12, k), 0, 0], hip: [0, -0.05 - 0.03 * k, mix(-0.03, 0.09, k)], footL: [0.05, 0, 0.17], footR: [-0.05, 0, -0.13], L: arm(0), R: { ...arm(0.5), curl: FIST } }
    },
  },
  izquierda: { dur: 1 / 1.25, hold: true, pose: (t) => sweep(t, 1) },
  derecha: { dur: 1 / 1.25, hold: true, pose: (t) => sweep(t, -1) },
  ahi: {
    dur: 1.3,
    snap: (t) => (t > 0.1 && t < 0.32 ? 2.1 : 1),
    pose: (t) => {
      const wind = hold(t, 0, 0.09, 0.1, 0.16)
      const hit = hold(t, 0.12, 0.19, 1.0, 1.3)
      const ring = Math.sin(t * 46) * Math.exp(-(t - 0.18) * 7) * (t > 0.18 ? 1 : 0)
      return {
        spine: [mix(7 * wind, -8, hit) + ring * 2, 0, 0], head: [mix(0, 7, hit), 0, 0], hip: [0, -0.05 * wind - 0.09 * hit + ring * 0.008, -0.03 * hit], footL: [0.15 * hit, 0, 0.1 * hit], footR: [-0.15 * hit, 0, -0.08 * hit],
        R: { at: mix3([0.3, -0.15, 0.5], [0.24, 1, 0.1 + ring * 0.05], hit), elbow: 74, fingers: [0.05, 1, 0.05], palm: [-0.3, 0, 1], curl: FIST },
        L: { at: mix3([0.25, 0.05, 0.4], [0.14, 0.24 + ring * 0.03, 0.97], hit), elbow: 34, fingers: [0.02, 1, 0.08], palm: [0, -0.05, 1], curl: [-0.1, -0.03, -0.03, -0.03, -0.03] },
      }
    },
  },
  cobrar: {
    dur: 2.6,
    pose: (t) => {
      const k = hold(t, 0, 0.35, 2.2, 2.6)
      const ask = hold(t, 1.05, 1.25, 2.2, 2.5)
      const rub = Math.sin(t * TAU * 3.4) * (1 - ask)
      const hop = Math.abs(Math.sin((t - 1.15) * TAU * 1.1)) * ask
      const nod = Math.sin(t * TAU * 0.9)
      return {
        spine: [11 * k + 5 * ask, 9 * k - 12 * ask, 5 * k + nod * 1.5 - 9 * ask], head: [-5 * k - 6 * ask + hop * 7, -5 * k + 10 * ask, 13 * k - 24 * ask], hip: [0.035 * k - 0.06 * ask, -0.015 - hop * 0.012, 0.03 * k], footL: [0.05, 0, 0.12 * k], footR: [-0.04, 0, 0],
        L: { at: [0.16, -0.08 + nod * 0.025 * (1 - ask) + hop * 0.17, mix(0.82, 0.9, ask)], elbow: 16 + 12 * ask, fingers: [-0.12, mix(0.5, 0.05, ask) + hop * 0.35, 1], palm: [-0.15, 0.95, -0.4 * (1 - ask)], curl: [mix(1.05, 0.1, ask) + rub * 0.3, mix(0.52, 0.12, ask) - rub * 0.13, mix(0.54, 0.14, ask) - rub * 0.11, mix(0.7, 0.18, ask), mix(0.78, 0.24, ask)], flat: 0.8 },
        R: { at: [0.42, -0.66, 0.02], elbow: 48, fingers: [-0.75, -0.35, 0.35], palm: [-0.4, 0, -1], curl: FIST },
      }
    },
  },
  festejo: {
    dur: 2.9, clip: 'festejo',
    pose: (t) => {
      const w = t * TAU * 2.1
      const hop = Math.abs(Math.sin(t * TAU * 1.05))
      return { spine: [-6, Math.sin(w) * 6, Math.sin(w * 0.5) * 6], head: [-12, 0, 0], hip: [0, -0.03, 0], R: { at: [0.18 + 0.2 * Math.cos(w), 0.94, 0.1 + 0.2 * Math.sin(w)], elbow: 80, fingers: [0.35 * Math.cos(w), 1, 0.35 * Math.sin(w)], palm: [-0.4, 0, 1], curl: FIST }, L: { at: mix3([0.45, 0.35, 0.3], [0.3, 0.98, 0.12], hop), elbow: 72, fingers: [0, 1, 0], palm: [-1, 0, 0.2], curl: FIST } }
    },
  },
  bronca: { dur: 2.3, pose: bronca },
  latigazo: { dur: 0.95, pose: latigazo, snap: (t) => (t > 0.2 && t < 0.5 ? 3 : 1.6), whip: (t) => hold(t, 0.05, 0.22, 0.5, 0.8) },
  reves: { dur: 0.95, pose: reves, snap: (t) => (t > 0.18 && t < 0.5 ? 3 : 1.7), whip: (t) => hold(t, 0.05, 0.2, 0.52, 0.8) },
  giro: { dur: 0.98, pose: giro, snap: () => 2.4, whip: (t) => hold(t, 0.04, 0.12, 0.55, 0.85), spin: (t) => ease((t - TURN[0]) / (TURN[1] - TURN[0])) * -TAU },
  raya: {
    dur: 1, hold: true, prop: 'llave',
    pose: (t) => ({ spine: [9, 12, 7 + Math.sin(t * 9)], head: [9, 24 + Math.sin(t * 2.2) * 9, 0], L: { at: [0.62, -0.64 + Math.sin(t * 13) * 0.012, 0.22], elbow: 34, fingers: [0.95, -0.25, 0.3], palm: [0.1, -0.9, 0.3], curl: [0.35, 0.45, 0.75, 0.9, 0.9] }, R: { at: [0.5, -0.45, -0.2], elbow: 44, fingers: [0.5, -0.4, 0.3], palm: [0, -1, 0], curl: FIST } }),
  },
  cascotazo: {
    dur: 0.8, prop: 'cascote', snap: (t) => (t > 0.18 && t < 0.42 ? 3.2 : 1.7),
    pose: (t) => {
      const wind = hold(t, 0, 0.19, 0.21, 0.31)
      const hit = hold(t, 0.2, 0.3, 0.38, 0.75)
      return {
        spine: [-16 * wind + 24 * hit, 38 * wind - 26 * hit, 8 * wind - 6 * hit], head: [8 * wind - 12 * hit, -26 * wind + 16 * hit, 0], hip: [0.03 * wind, -0.04 * wind - 0.09 * hit, -0.1 * wind + 0.17 * hit], hipTurn: 14 * wind - 12 * hit, footL: [0.07, 0.04 * wind, -0.12 * wind], footR: [-0.07, 0, 0.2 * hit],
        L: { at: keys(t, [[0, [0.35, 0, 0.5]], [0.2, [0.55, 0.62, -0.42]], [0.3, [0.02, 0.02, 0.98]], [0.38, [0.02, -0.02, 0.95]], [0.8, [0.35, -0.2, 0.55]]]), elbow: mix(76, 40, hit), fingers: mix3([0.1, 0.9, -0.4], [0, 0.1, 1], hit), palm: [-0.4, -0.7, 0.4], curl: [0.35, 0.5, 0.5, 0.5, 0.5] },
        R: { at: [0.45, -0.2 + 0.2 * wind, 0.45 - 0.5 * hit], elbow: 50, fingers: [0.1, 0.4, 0.8], palm: [-0.6, -0.4, 0], curl: FIST },
      }
    },
  },
  manotea: {
    dur: 1.35,
    pose: (t) => {
      const inn = hold(t, 0, 0.3, 0.85, 1.15)
      const dig = Math.sin(t * TAU * 3.2) * inn
      return {
        spine: [38 * inn, dig * 9, 0], head: [-22 * inn, dig * 18, 0], hip: [0, -0.07 * inn, 0.1 * inn], footR: [-0.08, 0.12 * inn, -0.3 * inn],
        L: { at: mix3([0.1, -0.1, 0.5], [0.1 + dig * 0.14, -0.22 - Math.abs(dig) * 0.18, 0.93], inn), elbow: 42, fingers: [0, -0.4, 1], palm: [0, -1, 0], curl: t > 0.7 ? FIST : OPEN }, R: { at: mix3([0.3, -0.3, 0.4], [0.3, 0.02, 0.74], inn), elbow: 60, fingers: [-0.2, 0.2, 1], palm: [0, -1, 0], curl: FIST },
      }
    },
  },
  botin: {
    dur: 1.7, prop: 'botin',
    pose: (t) => {
      const k = hold(t, 0, 0.3, 1.3, 1.7)
      const weigh = Math.sin(t * TAU * 1.5) * k
      return {
        spine: [-3 * k, 6 * k, weigh * 2], head: [14 * k, 14 * k, -9 * k], hip: [0.02 * k, -0.015, 0], footL: [0.05, 0, 0.1 * k],
        L: { at: [0.2, 0.02 + weigh * 0.03, 0.72], elbow: 34, fingers: [-0.3, 0.5, 1], palm: [-0.6, 0.7, 0], curl: [0.5, 0.6, 0.65, 0.7, 0.7] },
        R: { at: [0.42, -0.62, 0.05], elbow: 48, fingers: [-0.5, -0.4, 0.5], palm: [-0.4, 0, -1], curl: FIST },
      }
    },
  },
  tumba: { dur: 1.9, snap: (t) => (t < 0.4 ? 1.8 : 1), pose: (t) => FOLK_POSES.cae(Math.min(t, 1.7) / 1.8) },
  agacha: { dur: 2.6, hold: true, pose: (t) => FOLK_POSES.trabaja((t / 2.6) % 1) },
  mear: {
    dur: 1, hold: true,
    pose: (t) => {
      const look = ease(Math.sin(t * 0.9) * 3 - 1.6)
      return {
        spine: [-7, Math.sin(t * 1.1) * 2, 0], head: [mix(17, -14, ease(Math.sin(t * 0.55 + 1) * 3 - 1)), look * 38, look * 6], hip: [Math.sin(t * 0.8) * 0.012, -0.02, 0.05], footL: [0.1, 0, 0.02], footR: [-0.1, 0, -0.02],
        L: { at: [0.02, -0.74, 0.4], elbow: 38, fingers: [-0.6, -0.5, 0.6], palm: [-0.3, 0.2, -1], curl: FIST }, R: { at: [0.34, -0.5, -0.24], elbow: 58, fingers: [0.2, -0.6, -0.6], palm: [-0.8, 0, 0.3], curl: FIST },
      }
    },
  },
  sacude: {
    dur: 1.2,
    pose: (t) => { const k = Math.abs(Math.sin(t * TAU * 2.5)) * hold(t, 0, 0.1, 0.7, 0.9); return { ...GESTURES.mear.pose(0), spine: [4 * k, 0, 0], head: [14, 0, 0], hip: [0, -0.05 * k, 0.05 + 0.03 * k] } },
  },
  aprieta: {
    dur: 1, hold: true,
    pose: (t) => { const b = Math.sin(t * TAU * 2.4); return { spine: [20, b * 4, 0], head: [-14, 0, b * 5], hip: [0, -0.1 + b * 0.02, -0.06], hipTurn: b * 7, footL: [-0.09, 0, 0.06], footR: [0.09, 0, -0.03], L: { at: [-0.1, -0.7, 0.36], elbow: 30, fingers: [-0.4, -0.8, 0.2], palm: [0, 0, -1], curl: FIST }, R: { at: [-0.06, -0.72, 0.38], elbow: 30, fingers: [-0.4, -0.8, 0.2], palm: [0, 0, -1], curl: FIST } } },
  },
  perdon: {
    dur: 2.6,
    pose: (t) => {
      const k = hold(t, 0, 0.35, 2.2, 2.6)
      const beg = Math.sin(t * TAU * 1.9) * k
      return {
        spine: [12 * k + beg * 1.5, 0, -4 * k], head: [-7 * k + beg * 3, 0, -12 * k], hip: [0, -0.05 * k, 0.02 * k], footL: [0.03, 0, 0.05],
        L: { at: [-0.16, 0.02 + beg * 0.05, 0.56], elbow: 34, fingers: [-0.1, 1, 0.2], palm: [-1, 0, 0], curl: OPEN },
        R: { at: [-0.12, -0.03 + beg * 0.05, 0.56], elbow: 34, fingers: [-0.1, 1, 0.2], palm: [-1, 0, 0], curl: FIST },
      }
    },
  },
  inocente: {
    dur: 2.4,
    pose: (t) => {
      const k = hold(t, 0, 0.3, 2, 2.4)
      const no = Math.sin(t * TAU * 1.3) * k
      return {
        spine: [-7 * k, no * 3, 0], head: [-3 * k, no * 13, 5 * k], hip: [0, 0, -0.03 * k], footL: [0.03, 0, 0.04],
        L: { at: [-0.2, -0.1, 0.36], elbow: 38, fingers: [-0.9, 0.35, 0], palm: [0, 0, -1], curl: OPEN },
        R: { at: [0.46, -0.16, 0.5], elbow: 30, fingers: [0.5, 0.2, 0.8], palm: [0, 1, 0.2], curl: FIST },
      }
    },
  },
  hombros: {
    dur: 2.1,
    pose: (t) => {
      const k = hold(t, 0.05, 0.4, 1.5, 2)
      const arm = (curl: Curl): ArmPose => ({ at: [0.42, -0.22 + 0.08 * k, 0.5], elbow: 18 + 14 * k, fingers: [0.8, 0.25, 0.6], palm: [0.1, 1, 0.15], curl })
      return { spine: [-4 * k, 0, 4 * k], head: [4 * k, 0, 15 * k], hip: [0, 0.012 * k, 0], footL: [0.03, 0, 0.04], L: arm(OPEN), R: arm(FIST) }
    },
  },
  paga: entrega('billetes'),
  regala: entrega('ramo'),
  entregarCelu: {
    dur: 1, prop: 'celular', showProp: t => t < 0.55 - 1e-9,
    pose(t) {
      const reach = hold(t, 0, 0.4, 0.59, 0.97)
      return {
        spine: [5 * reach, -6 * reach, 0], head: [13 - 10 * reach, 4, 2],
        L: { at: mix3([-0.17, -0.29, 0.44], [-0.15, -0.16, 0.85], reach), elbow: 24,
          fingers: [-0.22, 0.06, 1], palm: [0, 1, 0], flat: 0.7, curl: t < 0.5 ? [0.93, 0.035, 0.045, 0.07, 0.11] : OPEN },
      }
    },
  },
  saludoMano: {
    dur: 1.4,
    pose(t) {
      const reach = hold(t, 0, 0.28, 1, 1.35)
      const shake = hold(t, 0.25, 0.4, 0.88, 1) * Math.sin((t - 0.32) * TAU * 2.7)
      return {
        spine: [5 * reach, 6 * reach, 0], head: [6 * reach - 3 * shake, -5, 2], footR: [0, 0, 0.09 * reach],
        R: { at: mix3([0.12, -0.69, 0.28], [-0.26, -0.35 + 0.074 * shake, 0.77], reach),
          elbow: 18, fingers: [-0.14, -0.06, 1], palm: [-1, 0, 0], curl: t > 0.24 && t < 1 ? [0.58, 0.42, 0.51, 0.56, 0.6] : OPEN },
      }
    },
  },
  chocaCinco: {
    dur: 1.08, snap: () => 1.65,
    pose(t) {
      const hit = hold(t, 0.28, 0.46, 0.53, 0.74)
      return {
        spine: [7 * hit, 8 * hit, -4], head: [-9 + 6 * hit, -6, 3], hip: [0, 0.032 * hit, 0],
        R: { at: keys(t, [[0, [0.34, -0.24, 0.32]], [0.28, [0.58, 0.51, 0.21]], [0.46, [-0.36, 0.42, 0.82]], [0.53, [-0.36, 0.42, 0.82]], [0.74, [0.42, 0.53, 0.32]], [1, [0.32, -0.48, 0.29]]]),
          elbow: 72, palm: [0, 0, 1], fingers: [0.08, 1, 0.12], curl: OPEN },
      }
    },
  },
  abrazo: {
    dur: 1, hold: true,
    pose: (t) => {
      const a = Math.sin(t * 1.6)
      const close = ease(t / 0.4)
      return {
        spine: [10, a * 1.5, 3 + a], head: [14, 12, 12], hip: [0, -0.01, 0.02], footL: [0.05, 0, 0.05], footR: [-0.05, 0, -0.03],
        L: { at: mix3([0.48, -0.14, 0.54], [-0.1, -0.24, 0.94], close), elbow: 67, fingers: [-1, 0.15, 0.25], palm: [-0.2, 0, -1], curl: OPEN },
        R: { at: mix3([0.48, 0, 0.52], [-0.08, -0.07 + 0.025 * a, 0.97], close), elbow: 76, fingers: [-1, 0.2, 0.08], palm: [-0.2, 0, -1], curl: [0.17, 0.1, 0.14, 0.18, 0.23] },
      }
    },
  },
  selfieBeso: { dur: 1, hold: true, pose: selfie({ mouth: 1, at: [0.01, 0, 0.024], elbow: 47, fingers: [-1, 0.2, 0.12], palm: [0, 0.1, -1], curl: OPEN }, -9, 8) },
  selfieFuerza: { dur: 1, hold: true, pose: selfie({ at: [0.52, 0.49, 0.08], elbow: 90, fingers: [-0.2, 1, 0], palm: [-1, 0, 0], curl: FIST }, 9, -4) },
  selfieSaludo: { dur: 1, hold: true, pose: t => selfie({ at: [0.33 + 0.07 * Math.sin(t * 7), 0.42, 0.31], elbow: 74, fingers: [0.45 * Math.sin(t * 7), 1, 0.1], palm: [0, 0, 1], curl: OPEN }, -3)(t) },
  sentado: { dur: 1, hold: true, pose: (t) => ({
    hip: [0, -0.415, -0.02], footL: [0.065, 0, 0.39], footR: [-0.07, 0, 0.32],
    spine: [11 + Math.sin(t * 2), 0, 0], head: [-6, Math.sin(t) * 17, 0],
    L: { at: [0.04, -0.65, 0.42], palm: [0, -1, 0], elbow: 33 }, R: { at: [0.21, -0.61, 0.39], elbow: 34 },
  }) },
  manosArriba: { dur: 1, hold: true, pose: (t) => {
    const shake = Math.sin(t * 17) * 0.012
    const arm = (k: number): ArmPose => ({ at: [0.42 + shake * k, 0.62, 0.2], elbow: 78, fingers: [0.05, 1, 0.05], palm: [0, 0, 1], curl: OPEN })
    return { spine: [-5, 0, 0], head: [-3, Math.sin(t * 1.6) * 9, 0], hip: [0, -0.03, -0.03], footL: [0.08, 0, 0], footR: [-0.08, 0, 0], L: arm(1), R: arm(-1) }
  } },
  esposado: { dur: 1, hold: true, pose: () => {
    const arm: ArmPose = { at: [-0.16, -0.62, -0.42], elbow: 62, fingers: [-0.7, -0.5, -0.2], palm: [0, -0.2, -1], curl: FIST }
    return { spine: [9, 0, 0], head: [13, 0, 0], L: arm, R: arm }
  } },
  cartel: { dur: 1, hold: true, pose: (t) => {
    const arm: ArmPose = { at: [0.03, -0.36, 0.56], elbow: 48, fingers: [-0.8, 0.25, 0.45], palm: [-0.3, 0.6, -0.6], curl: [0.4, 0.5, 0.5, 0.5, 0.5] }
    return { spine: [-2, 0, 0], head: [Math.sin(t * 1.3) * 1.5, 0, 0], L: arm, R: arm }
  } },
  limpiaIzq: cleanGlass(1),
  limpiaDer: cleanGlass(-1),
  vender: { ...entrega('botin'), snap: () => 1.7, pose: (t) => GESTURES.regala.pose(t + 0.25) },
  recibir: payment(1.42),
  contar: payment(2.65, (t) => {
    const flick = Math.sin(t * 17)
    return { head: [21 + flick * 2, 4, 6], spine: [6, -5, -3],
      L: { at: [-0.22, -0.14, 0.53], elbow: 28, palm: [-0.2, 0.3, -1], fingers: [-1, 0.5, 0], curl: [0.52 + flick * 0.33, 0.51, 0.72, 0.87, 1] },
      R: { at: [-0.29 + flick * 0.06, -0.09 + flick * 0.04, 0.51], elbow: 26, fingers: [-1, 0.2, 0], palm: [0, -1, 0], curl: [0.6, 0.18, 0.85, 0.9, 0.9] },
    }
  }),
  racha: payment(2.32, (t) => {
    const pump = Math.sin(t * 12)
    return { head: [-9, -12, 8], spine: [-4 - pump * 4, 16, -7], hip: [0.04, -0.04 + 0.035 * pump, 0],
      R: { at: [0.35, 0.67 + 0.31 * pump, 0.26], elbow: 68, curl: FIST }, L: { at: [0.4, -0.4, 0.32], elbow: 42, curl: FIST } }
  }),
  baile: { dur: 3.4, pose: (t) => {
    const step = Math.sin(t * 8), bounce = Math.cos(t * 16)
    const arm = (s: number): ArmPose => ({ at: [0.54 + s * step * 0.15, 0.62 + bounce * 0.22, 0.32], elbow: 76, fingers: [0, 1, 0], curl: FIST })
    return { head: [-12, 16 * step, 0], spine: [-5, -26 * step, step * 13], hip: [step * 0.11, -0.08 + bounce * 0.05, 0], hipTurn: step * 19,
      footL: [0.12, Math.max(0, -step) * 0.18, 0.13], footR: [-0.12, Math.max(0, step) * 0.18, -0.04], L: arm(1), R: arm(-1) }
  } },
  nervios: { dur: 2, pose: (t) => ({ spine: [9, Math.sin(t * 6) * 18, 0], head: [-3, Math.sin(t * 6 + 0.5) * 48, 0], hip: [0, -0.065, 0], L: { at: [-0.2, -0.42, 0.32], elbow: 52 } }) },
  celular: { dur: 3.2, prop: 'celular', pose: (t) => ({ head: [23 + Math.sin(t * 3), 8, 4], spine: [7, 3, 1], L: { at: [-0.18, 0, 0.57], elbow: 25, fingers: [-1, 0, 0], palm: [0, 0, -1], curl: [0.42 + Math.sin(t * 11) * 0.19, 0.55, 0.64, 0.67, 0.72] } }) },
  estira: { dur: 2.7, pose: (t) => ({ spine: [-11, 0, 11 * Math.sin(t * 2.32)], head: [-13, 0, 0], L: { at: [0.28, 0.97, 0], fingers: [0, 1, 0], curl: OPEN }, R: { at: [0.28, 0.97, 0] } }) },
  sudor: { dur: 1.6, pose: (t) => ({ head: [11, 7, 4], L: { mouth: 1, at: [-0.07 + 0.14 * ease(t / 1.5), 0.093, 0.017], elbow: 72, fingers: [-1, 0, 0], palm: [0, 0, -1], curl: OPEN } }) },
  rasca: { dur: 1.8, pose: (t) => ({ spine: [-7, 4, 0], head: [14, 0, 7], L: { at: [-0.25 + 0.05 * Math.sin(t * 19), -0.49, 0.29], elbow: 36, fingers: [-1, -0.2, 0], palm: [0, 0, -1] } }) },
  acomoda: { dur: 1.6, pose: (t) => ({ head: [7 + Math.sin(t * 8) * 4, 0, -6], L: { mouth: 1, at: [0.03, 0.146, 0.028], elbow: 68, fingers: [-1, 0.2, 0], curl: PINCH } }) },
  mira: { dur: 3, pose: (t) => ({ spine: [3, 18 * Math.sin(t * 2), 0], head: [0, 39 * Math.sin(t * 2 + 0.3), 4], hip: [0.055, -0.03, 0] }) },
  apoya: { dur: 3, pose: (t) => ({ ...FOLK_POSES.jarra(t / 3), spine: [-6, 7, -12], hip: [0.085, -0.046, 0], footR: [-0.1, 0, 0.2] }) },
  truco: { dur: 2.25, pose: (t) => ({ head: [5, -23, 0], spine: [-4, -9, -6], R: { at: [0.69 + Math.cos(t * 8) * 0.12, 0.08 + Math.sin(t * 8) * 0.26, 0.33], elbow: 53, fingers: [Math.cos(t * 8), Math.sin(t * 8), 0.3], palm: [0, 0, 1], curl: FIST } }) },
  selfieTrapo: { dur: 1, hold: true, pose: selfie({ at: [0.61, 0.57, 0.12], elbow: 78, fingers: [0.1, 1, 0], palm: [-0.3, 0, 1], curl: FIST }, 6) },
  selfiePulgar: { dur: 1, hold: true, pose: selfie({ at: [0.06, 0.12, 0.5], elbow: 30, fingers: [-0.45, 0.05, 1], palm: [-1, 0, -0.35], curl: [-0.35, 0.85, 0.9, 0.95, 0.95] }, -5) },
  selfieDedos: { dur: 1, hold: true, pose: selfie({ at: [-0.02, 0.3, 0.5], elbow: 50, fingers: [-0.1, 1, 0.1], palm: [0, 0, 1], curl: [0.9, -0.05, -0.05, 0.95, 0.95] }, 10, 4) },
  charla: {
    dur: 3.2,
    pose: (t) => {
      const k = hold(t, 0, 0.35, 2.8, 3.2)
      const a = Math.sin(t * TAU * 0.95)
      const b = Math.sin(t * TAU * 1.7 + 1)
      return {
        spine: [3, a * 6 * k, b * 2 * k], head: [Math.max(0, b) * 6, a * 9, b * 4], hip: [a * 0.035, -0.012, 0], footL: [0.03, 0, 0.05], footR: [-0.03, 0, 0],
        L: { at: [0.32 + a * 0.12, -0.1 + b * 0.07, 0.6], elbow: 26, fingers: [0.35 + a * 0.3, 0.3, 1], palm: [-0.35, 1, 0.1 + b * 0.25], curl: [0.1, 0.14, 0.2, 0.28, 0.34] },
        R: { at: [0.4, -0.34 + a * 0.05, 0.52], elbow: 24, fingers: [-0.2, 0.05, 1], palm: [-1, 0.1, 0], curl: FIST },
      }
    },
  },
  mate: {
    dur: 3.6, prop: 'mate',
    pose: (t) => {
      const sip = hold(t, 0.35, 0.8, 2.1, 2.5)
      const out = hold(t, 0, 0.35, 3.2, 3.6)
      const thanks = hold(t, 2.4, 2.7, 3.1, 3.5)
      return {
        spine: [mix(3, -3, sip), 3, 0], head: [mix(5, -4, sip) + thanks * 8, 0, thanks * -5], hip: [0.03, -0.01, 0], footL: [0.02, 0, 0.04],
        L: { mouth: sip, at: mix3([0.02, -0.08, 0.66], [-0.06, -0.125, 0.105], sip), elbow: mix(20, 34, sip) * out, fingers: [-0.85, 0.12, 0.35], palm: [-0.35, 0.1, -0.9], curl: [0.35, 0.62, 0.62, 0.64, 0.66] },
      }
    },
  },
}

export const FOLK_POSES = {
  celular: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const thumb = Math.sin(k * TAU * 9)
    return { spine: [7, 4, a * 1.5], head: [25 + a * 2, -4, 3], hip: [0.03 + a * 0.012, -0.008, 0], footL: [0.03, 0, 0.05], R: { at: [-0.24, -0.2, 0.56], elbow: 14, fingers: [-0.45, 0.62, 0.65], palm: [-0.1, 0.62, -0.78], curl: [0.42 + thumb * 0.14, 0.45, 0.48, 0.52, 0.6] }, L: { at: [0.02, -0.36, 0.5], elbow: 16, fingers: [-1, 0.25, 0.2], palm: [0, -0.2, -1], curl: [0.3, 0.4, 0.4, 0.45, 0.5] } }
  },
  habla: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const b = Math.sin(k * TAU * 3 + 1)
    const c = Math.sin(k * TAU * 2)
    return { spine: [3 + b, a * 7, c * 2], head: [b * 4, a * 9, c * 4], hip: [a * 0.035, -0.01, 0], footL: [0.03, 0, 0.05], R: { at: [0.28 + a * 0.12, -0.06 + b * 0.12, 0.58], elbow: 26, fingers: [0.2 + a * 0.3, 0.5 + b * 0.3, 1], palm: [-0.4, 0.9, c * 0.3], curl: [0.15, 0.15, 0.2, 0.26, 0.3] }, L: { at: [0.25, -0.2 + c * 0.16, 0.6 + a * 0.08], elbow: 24, fingers: [-0.2, 0.3 + c * 0.3, 1], palm: [-0.8, 0.6, 0], curl: [0.15, 0.2, 0.24, 0.3, 0.34] } }
  },
  explica: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const b = Math.sin(k * TAU * 2 + 0.6)
    return { spine: [-1, 5 + a * 4, -3], head: [2 + b * 3, a * 7, 4 + b * 2], hip: [-0.045, -0.013, 0], footR: [-0.03, 0, 0.09], R: { at: [0.08 + a * 0.08, -0.34 + b * 0.06, 0.52], elbow: 20, fingers: [0.15 + a * 0.35, 0.15 + b * 0.15, 1], palm: [-0.5, 0.85, 0], curl: [0.1, 0.16, 0.22, 0.28, 0.34] } }
  },
  discute: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const shake = Math.sin(k * TAU * 4)
    return { spine: [12 + shake, 8 + a * 4, 0], head: [-8 - shake * 3, a * 6 - 6, a * 4], hip: [a * 0.015, -0.025, 0.03], footL: [0.05, 0, 0.14], footR: [-0.04, 0, -0.03], R: { at: [-0.14, -0.2 + shake * 0.06, 0.6 + shake * 0.03], elbow: 34, fingers: [-0.25, 1, 0.2 + shake * 0.35], palm: [-0.2, 0.2, -1], curl: PINCH }, L: { at: [0.42, -0.36 + a * 0.05, 0.5], elbow: 30, fingers: [0.4, 0.15, 0.9], palm: [-0.2, 1, 0.1], curl: OPEN } }
  },
  duda: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const rub = Math.sin(k * TAU * 3)
    const away = ease(a * 2 + 0.2)
    return { spine: [8, -4, a * 2], head: [15 - away * 5, away * 24 - 6, -5], hip: [0.035 + a * 0.02, -0.012, 0], footL: [-0.02, 0, 0.07], R: { at: [-0.26, -0.55, 0.48 + rub * 0.015], elbow: 22, fingers: [-0.9, -0.35, 0.35], palm: [0, -0.35, -1], curl: [0.3, 0.4, 0.45, 0.5, 0.55] }, L: { at: [-0.24, -0.57 + rub * 0.02, 0.56], elbow: 22, fingers: [-0.9, -0.3, 0.2], palm: [0, -0.2, -1], curl: [0.35, 0.55, 0.6, 0.65, 0.7] } }
  },
  firme: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const cut = Math.max(0, Math.sin(k * TAU * 3))
    return { spine: [-4, a * 4, 0], head: [2 + cut * 3, a * 8, 0], hip: [0, -0.02, 0], footL: [0.09, 0, 0.05], footR: [-0.09, 0, 0], L: { at: [0.13, -0.68, 0.04], elbow: 62, fingers: [-0.75, -0.5, 0.45], palm: [-0.5, 0.2, -0.8], curl: [0.3, 0.3, 0.35, 0.4, 0.45] }, R: { at: [0.1 + a * 0.05, -0.16 - cut * 0.13, 0.66], elbow: 24, fingers: [-0.05, 0.12 - cut * 0.2, 1], palm: [-0.25, -1, 0], curl: OPEN } }
  },
  escucha: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const nod = Math.max(0, Math.sin(k * TAU * 3))
    return { spine: [-2, 5, 2], head: [nod * 8, 6 + a * 4, 6], hip: [-0.045, -0.014, 0], footR: [-0.05, 0, 0.07], L: { at: [-0.32, -0.36, 0.42], elbow: 24, fingers: [-1, 0.3, 0.1], palm: [0, -0.3, -1], curl: [0.2, 0.3, 0.3, 0.35, 0.4] }, R: { at: [-0.3, -0.25, 0.5], elbow: 22, fingers: [-1, 0.05, -0.1], palm: [0, -0.5, -1], curl: [0.2, 0.3, 0.3, 0.35, 0.4] } }
  },
  perro: (k: number): Pose => { const a = Math.sin(k * TAU * 2); return { spine: [-2, 0, 0], L: { at: [0.18, -0.5 + a * 0.02, 0.6 + a * 0.03], elbow: 10, fingers: [0.05, -0.15, 1], palm: [-1, 0, 0], curl: FIST } } },
  trabaja: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const look = ease((k - 0.55) * 6) * (1 - ease((k - 0.85) * 7))
    return { spine: [30, a * 4 + look * 14, 0], head: [mix(-6, -20, look), look * 52, 0], hip: [0, -0.5, -0.08], footL: [0.12, 0, 0.16], footR: [-0.12, 0.02, -0.22], R: { at: [0.0, -0.05 + a * 0.12, 0.78], elbow: 34, fingers: [-0.3, 0.1, 1], palm: [-0.6, -0.8 + a * 0.6, 0], curl: FIST }, L: { at: [0.0, 0.05 - a * 0.12, 0.76], elbow: 34, fingers: [-0.3, 0.2, 1], palm: [-0.9, 0.1 - a * 0.5, 0], curl: FIST } }
  },
  guardia: (k: number, windup = 0): Pose => {
    const a = Math.sin(k * TAU)
    const b = Math.cos(k * TAU * 2)
    if (windup) return {
      spine: [17, -24 + a * 5, a * 3], head: [-14, 22, 0], hip: [a * 0.045 * windup, -0.14 * windup + b * 0.01, -0.03],
      footL: [0.16, 0, 0.24], footR: [-0.18, 0, -0.2],
      R: { at: [0.55, 0.22 - 0.4 * windup, 0.22], elbow: 52, fingers: [0.1, 0.9, 0.35], palm: [-0.7, 0, 0.5], curl: FIST },
      L: { at: [0.06, 0.22, 0.46 + a * 0.06], elbow: 42, fingers: [-0.3, 0.9, 0.5], palm: [-0.6, -0.3, 0.5], curl: FIST },
    }
    return { spine: [13, -14 + a * 4, a * 2], head: [-9, 14, 0], hip: [a * 0.03, -0.09 + b * 0.012, 0.02], footL: [0.09, 0, 0.17], footR: [-0.1, 0, -0.17], R: { at: [0.5, 0.12 + b * 0.05, 0.4 + a * 0.06], elbow: 52, fingers: [0.1, 0.9, 0.35], palm: [-0.7, 0, 0.5], curl: FIST }, L: { at: [0.1, 0.0 + a * 0.05, 0.6], elbow: 34, fingers: [-0.3, 0.9, 0.5], palm: [-0.6, -0.3, 0.5], curl: OPEN } }
  },
  cubre: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const arm = (x: number): ArmPose => ({ at: [x, 0.3 + a * 0.02, 0.44], elbow: 48, fingers: [-0.2, 1, 0.1], palm: [-0.3, 0, -1], curl: FIST })
    return { spine: [20, 0, a * 2], head: [14, 0, 0], hip: [a * 0.02, -0.16, -0.05], footL: [0.15, 0, 0.16], footR: [-0.15, 0, -0.16], R: arm(0.08), L: arm(0.04) }
  },
  trapazo: (k: number, windup = 0): Pose => {
    const t = k * TRAPAZO
    const p = trapazo(t)
    if (windup && t < HIT) {
      const wind = windup * hold(t, 0, 0.22, 0.48, HIT)
      p.hip![1] -= 0.07 * wind
      p.spine![1] -= 14 * wind
      p.R!.at[0] += 0.18 * wind
    }
    return p
  },
  jarra: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const tap = Math.max(0, Math.sin(k * TAU * 5))
    const hip = (curl: Curl): ArmPose => ({ at: [0.4, -0.6, 0.02], elbow: 58, fingers: [-0.75, -0.5, 0.45], palm: [-0.5, 0.2, -0.8], curl })
    return { spine: [-3, a * 3, -5], head: [-2, a * 5, 9 + a * 3], hip: [-0.055, -0.012, 0], hipTurn: -4, footL: [0.05, tap * 0.022, 0.13], footR: [-0.03, 0, 0], L: hip([0.3, 0.3, 0.35, 0.4, 0.45]), R: hip([0.3, 0.3, 0.35, 0.4, 0.45]) }
  },
  reclama: (k: number): Pose => bronca(0.35 + k * RECLAMO),
  senala: (k: number): Pose => {
    const jab = Math.sin(k * TAU * 4)
    const a = Math.sin(k * TAU)
    return { spine: [12 + jab * 2, 10 + a * 3, 3], head: [-7 - jab * 3, -9, 6 + a * 3], hip: [0.03, -0.03, 0.05], footR: [-0.04, 0, 0.18], footL: [0.05, 0, -0.04], R: { at: [-0.02, 0.1 + jab * 0.035, 0.8 + jab * 0.05], elbow: 30, fingers: [-0.05, 0.12 + jab * 0.12, 1], palm: [-0.6, -0.8, 0], curl: [0.75, 0, 0.95, 1, 1] }, L: { at: [0.4, -0.6, 0.02], elbow: 58, fingers: [-0.75, -0.5, 0.45], palm: [-0.5, 0.2, -0.8], curl: [0.3, 0.3, 0.35, 0.4, 0.45] } }
  },
  brazos: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const away = ease(Math.sin(k * TAU) * 3 + 0.4)
    return { ...FOLK_POSES.escucha(0), spine: [-5, 6 + away * 9, 4], head: [-6 * away, away * 46, 7 + a * 2], hip: [-0.055, -0.014, 0], footL: [0.05, Math.max(0, Math.sin(k * TAU * 8)) * 0.02, 0.12] }
  },
  dolida: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const b = Math.sin(k * TAU * 2)
    return { spine: [-6 + a, 6, 3], head: [-8 + b * 4, a * 10, -9], hip: [0.02, -0.01, -0.02], footL: [0.03, 0, 0.04], L: { at: [-0.22, -0.1 + b * 0.02, 0.34], elbow: 40, fingers: [-0.9, 0.4, 0], palm: [0, 0, -1], curl: OPEN }, R: { at: [0.48, -0.08 + b * 0.08, 0.55], elbow: 32, fingers: [0.5, 0.35, 0.8], palm: [-0.1, 1, 0.1], curl: [0.1, 0.12, 0.18, 0.24, 0.3] } }
  },
  pide: (k: number): Pose => {
    const hop = Math.abs(Math.sin(k * TAU * 2))
    const a = Math.sin(k * TAU)
    return { spine: [5, 9, -4], head: [-3 + hop * 4, -8, 12 + a * 2], hip: [-0.045, -0.014, 0.01], footR: [-0.03, 0, 0.13], R: { at: [0.1, -0.02 + hop * 0.05, 0.8], elbow: 24, fingers: [0, 0.1 + hop * 0.2, 1], palm: [-0.1, 1, 0], curl: [0.1, 0.06 + hop * 0.3, 0.08 + hop * 0.32, 0.12 + hop * 0.34, 0.16 + hop * 0.36] }, L: { at: [0.4, -0.6, 0.02], elbow: 58, fingers: [-0.75, -0.5, 0.45], palm: [-0.5, 0.2, -0.8], curl: [0.3, 0.3, 0.35, 0.4, 0.45] } }
  },
  cielo: (k: number): Pose => {
    const b = Math.sin(k * TAU * 2)
    const a = Math.sin(k * TAU)
    const arm: ArmPose = { at: [0.46 + a * 0.05, 0.52 + b * 0.09, 0.4], elbow: 52, fingers: [0.25, 1, 0.25 + b * 0.2], palm: [-0.5, 0.2, -0.7], curl: OPEN }
    return { spine: [-10 + b * 2, a * 7, 0], head: [-22 + b * 3, a * 12, 0], hip: [0, -0.015 + b * 0.008, 0], footL: [0.06, 0, 0.05], footR: [-0.05, 0, -0.03], L: arm, R: arm }
  },
  huele: (k: number): Pose => {
    const sniff = ease(Math.sin(k * TAU) * 1.6 + 0.4)
    return { spine: [2 + sniff * 6, 4, 4], head: [4 + sniff * 12, -7, 9], hip: [-0.04, -0.012, 0], footR: [-0.03, 0, 0.06], R: { at: [-0.16, -0.06 + sniff * 0.05, 0.5], elbow: 30, fingers: [-0.7, 0.3, 0.6], palm: [-0.4, 0.1, -1], curl: [0.7, 0.75, 0.8, 0.85, 0.85] }, L: { at: [-0.28, -0.24, 0.44], elbow: 24, fingers: [-1, 0.4, 0.2], palm: [0, 0, -1], curl: [0.2, 0.3, 0.3, 0.35, 0.4] } }
  },
  abraza: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    return { spine: [9, a * 1.5, -4], head: [8, 14, 16], hip: [0, 0, 0.03], footL: [0.03, 0, 0.02], L: { at: [0.02, 0.12, 0.74], elbow: 62, fingers: [-1, 0.15, 0.1], palm: [0, -0.2, -1], curl: OPEN }, R: { at: [0.08, 0.02, 0.76], elbow: 56, fingers: [-1, 0.1, 0.2], palm: [0, -0.1, -1], curl: OPEN } }
  },
  cae: (k: number): Pose => {
    const d = ease(k / 0.42)
    const fly = hold(k, 0, 0.12, 0.2, 0.42)
    const shake = Math.sin(k * TAU * 2) * ease((k - 0.5) * 4)
    return { spine: [-22 * d, 0, 0], head: [mix(0, 22, d) - 34 * fly, shake * 14, shake * 5], hip: [0, -0.74 * d, -0.42 * d], footL: [0.14 * d, 0.16 * fly, 0.2 * d], footR: [-0.14 * d, 0.24 * fly, 0.12 * d], R: { at: mix3([0.7, 0.4, 0.2], [0.42, -0.72, -0.42], d), elbow: 40, fingers: [0.5, -0.2, -0.8], palm: [0, -1, 0], curl: OPEN }, L: { at: mix3([0.7, 0.5, 0.3], [0.42, -0.72, -0.42], d), elbow: 40, fingers: [0.5, -0.2, -0.8], palm: [0, -1, 0], curl: OPEN } }
  },
  dobla: (k: number): Pose => {
    const hit = hold(k, 0, 0.1, 0.45, 0.95)
    const jolt = hold(k, 0, 0.08, 0.12, 0.3)
    const c = Math.sin(k * TAU * 2)
    return { spine: [54 * hit, c * 5 * hit, 0], head: [22 * hit - 30 * jolt, c * 10 * hit, 0], hip: [0, -0.2 * hit, -0.3 * hit], footL: [0.12 * hit, 0.1 * jolt, 0.1 * hit], footR: [-0.12 * hit, 0.1 * jolt, -0.2 * hit], R: { at: mix3([0.35, -0.7, 0.3], [-0.12, -0.38, 0.42], hit), elbow: 34, fingers: [-1, 0, 0.2], palm: [0, 0, -1], curl: FIST }, L: { at: mix3([0.2, -0.6, 0.3], [-0.1, -0.44, 0.4], hit), elbow: 34, fingers: [-1, 0.1, 0.2], palm: [0, 0, -1], curl: OPEN } }
  },
  golpe: (k: number): Pose => {
    const hit = hold(k, 0, 0.12, 0.3, 0.55)
    const daze = hold(k, 0.3, 0.5, 0.8, 1)
    const c = k * TAU * 2.6
    const step = (d: number): V3 => [d * 0.12, Math.max(0, Math.sin(k * TAU * 3 + (d > 0 ? 0 : Math.PI))) * 0.13 * (hit + daze * 0.4), -0.24 * hit + d * 0.06]
    return { spine: [-26 * hit + Math.cos(c) * 11 * daze, 22 * hit + Math.sin(c) * 9 * daze, Math.sin(c) * 14 * daze], head: [-28 * hit + Math.cos(c + 1) * 16 * daze, 34 * hit, Math.sin(c + 1) * 20 * daze], hip: [Math.sin(c) * 0.09 * daze, -0.09 * hit - 0.06 * daze, -0.2 * hit], footL: step(1), footR: step(-1), R: { at: mix3([0.35, -0.7, 0.3], [0.8, 0.45, 0.1], hit), elbow: 70, fingers: [0.8, 0.6, 0.2], palm: [0, -0.4, 1], curl: OPEN }, L: { at: mix3([0.05, 0.35, 0.42], [0.85, 0.3, 0.3], hit), elbow: 66, fingers: mix3([-0.5, 1, -0.2], [0.8, 0.8, 0.2], hit), palm: [-0.4, 0, -1], curl: OPEN } }
  },
} satisfies Record<string, (k: number) => Pose>
