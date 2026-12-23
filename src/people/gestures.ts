import type { ArmPose, Curl, Pose } from './pose'
import type { Gesture } from './types'

// Trapito hand signals. Each one returns the target pose at second `t`; the springs do the rest.
// Arms: [out, up, forward] from the shoulder, 1 = arm stretched. The trapo goes in the right hand.

type V3 = [number, number, number]
const TAU = Math.PI * 2
const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => { const k = clamp(x); return k * k * (3 - 2 * k) }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const mix3 = (a: V3, b: V3, k: number): V3 => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)]
/** Rises between a and b, falls between c and d. */
const hold = (t: number, a: number, b: number, c: number, d: number) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))
/** Keyframe to keyframe with smoothing; times in seconds. */
function keys(t: number, list: [number, V3][]): V3 {
  if (t <= list[0][0]) return list[0][1]
  for (let i = 1; i < list.length; i++) if (t < list[i][0]) return mix3(list[i - 1][1], list[i][1], ease((t - list[i - 1][0]) / (list[i][0] - list[i - 1][0])))
  return list[list.length - 1][1]
}

const OPEN: Curl = [0.05, 0.02, 0.02, 0.04, 0.08]
const FIST: Curl = [0.7, 0.8, 0.85, 0.9, 0.9]
/** Fingertips together, pointing up. */
const PINCH: Curl = [1.4, 0.6, 0.62, 0.68, 0.76]

export interface GestureDef {
  /** Seconds. For the held ones, one cycle. */
  dur: number
  hold?: boolean
  pose: (t: number) => Pose
  /** Faster springs at that moment. */
  snap?: (t: number) => number
  clip?: 'festejo'
  /** 0 to 1: how much the trapo stretches and thins. */
  whip?: (t: number) => number
  prop?: 'mate'
}

/** Sweep with both arms to one side; `s` 1 is the character's left. */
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

/** Fingers bunched together: "¿qué hacés, maestro?". */
function bronca(t: number): Pose {
  const inn = hold(t, 0, 0.28, 1.95, 2.3)
  const beat = Math.sin(t * TAU * 2.7) * inn
  const slow = Math.sin(t * TAU * 1.35 + 0.8) * inn
  const arm = (k: number): ArmPose => ({ at: [0.02, 0.08 + beat * 0.1 * k, 0.66 - beat * 0.06], elbow: 30 + beat * 5, fingers: [-0.1, 1, 0.42 - beat * 0.45], palm: [-0.25, 0.2 + beat * 0.3, -1], curl: PINCH, flat: 1 })
  return { spine: [13 * inn - beat * 1.6, slow * 5, slow * 3], head: [-9 * inn + beat * 4, slow * -7, 11 * inn + slow * 3], hip: [slow * 0.02, -0.02 * inn + beat * 0.006, 0.03 * inn], footL: [0.05, 0, 0.06], footR: [-0.05, 0, -0.04], L: arm(1), R: arm(0.85) }
}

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

/** The other trapito's hit, in seconds: winds the rag up over the head until HIT and lets go. */
export const TRAPAZO = 1.45
const HIT = 0.75
function trapazo(t: number): Pose {
  if (t > HIT - 0.1) return latigazo(WHIP_HIT + (t - HIT))
  const p = latigazo(ease(t / 0.28) * 0.22)
  const [k, a] = [ease(t / 0.28), t * TAU * 2.6]
  const { at } = p.R as { at: V3 }
  return { ...p, R: { ...p.R, at: mix3(at, [0.4 + Math.cos(a) * 0.22, 0.86, -0.05 + Math.sin(a) * 0.3], k * (1 - ease((t - 0.5) / 0.15))) } as ArmPose }
}

/** Takes a hit: shrinks, covers the face and recovers. */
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
  // First rubs the fingers; then opens the palm and bounces it: "dale, poné".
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

/** Poses for the people: the player does not use them, they are baked in a loop. `k` goes from 0 to 1 over the cycle. */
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
  guardia: (k: number): Pose => {
    const a = Math.sin(k * TAU)
    const b = Math.cos(k * TAU * 2)
    return { spine: [13, -14 + a * 4, a * 2], head: [-9, 14, 0], hip: [a * 0.03, -0.09 + b * 0.012, 0.02], footL: [0.09, 0, 0.17], footR: [-0.1, 0, -0.17], R: { at: [0.5, 0.12 + b * 0.05, 0.4 + a * 0.06], elbow: 52, fingers: [0.1, 0.9, 0.35], palm: [-0.7, 0, 0.5], curl: FIST }, L: { at: [0.1, 0.0 + a * 0.05, 0.6], elbow: 34, fingers: [-0.3, 0.9, 0.5], palm: [-0.6, -0.3, 0.5], curl: OPEN } }
  },
  trapazo: (k: number): Pose => trapazo(k * TRAPAZO),
  /** Lands sitting on the sidewalk, with the hands behind. */
  cae: (k: number): Pose => {
    const d = ease(k / 0.42)
    const fly = hold(k, 0, 0.12, 0.2, 0.42)
    const shake = Math.sin(k * TAU * 2) * ease((k - 0.5) * 4)
    return { spine: [-22 * d, 0, 0], head: [mix(0, 22, d) - 34 * fly, shake * 14, shake * 5], hip: [0, -0.74 * d, -0.42 * d], footL: [0.14 * d, 0.16 * fly, 0.2 * d], footR: [-0.14 * d, 0.24 * fly, 0.12 * d], R: { at: mix3([0.7, 0.4, 0.2], [0.42, -0.72, -0.42], d), elbow: 40, fingers: [0.5, -0.2, -0.8], palm: [0, -1, 0], curl: OPEN }, L: { at: mix3([0.7, 0.5, 0.3], [0.42, -0.72, -0.42], d), elbow: 40, fingers: [0.5, -0.2, -0.8], palm: [0, -1, 0], curl: OPEN } }
  },
  golpe: (k: number): Pose => {
    const hit = hold(k, 0, 0.12, 0.3, 0.55)
    const daze = hold(k, 0.3, 0.5, 0.8, 1)
    const c = k * TAU * 2.6
    const step = (d: number): V3 => [d * 0.12, Math.max(0, Math.sin(k * TAU * 3 + (d > 0 ? 0 : Math.PI))) * 0.13 * (hit + daze * 0.4), -0.24 * hit + d * 0.06]
    return { spine: [-26 * hit + Math.cos(c) * 11 * daze, 22 * hit + Math.sin(c) * 9 * daze, Math.sin(c) * 14 * daze], head: [-28 * hit + Math.cos(c + 1) * 16 * daze, 34 * hit, Math.sin(c + 1) * 20 * daze], hip: [Math.sin(c) * 0.09 * daze, -0.09 * hit - 0.06 * daze, -0.2 * hit], footL: step(1), footR: step(-1), R: { at: mix3([0.35, -0.7, 0.3], [0.8, 0.45, 0.1], hit), elbow: 70, fingers: [0.8, 0.6, 0.2], palm: [0, -0.4, 1], curl: OPEN }, L: { at: mix3([0.05, 0.35, 0.42], [0.85, 0.3, 0.3], hit), elbow: 66, fingers: mix3([-0.5, 1, -0.2], [0.8, 0.8, 0.2], hit), palm: [-0.4, 0, -1], curl: OPEN } }
  },
} satisfies Record<string, (k: number) => Pose>
