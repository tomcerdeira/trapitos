import { ease, hold, mix, mix3, TAU, type V3 } from './easing'
import type { GestureDef } from './gestures'
import { type ArmPose, FIST, OPEN, type Pose } from './pose'
import type { Gesture } from './types'

// What the players of the online games do with the body. The rag is in the right hand, or the pole of the big rag.

type FieldGesture = Extract<Gesture, 'festejo' | 'vamos' | 'revoleo' | 'hinchada' | 'rodillas' | 'cabeza' | 'rendido' | 'calienta' | 'bandera' | 'arranca' | 'ataja' | 'lanza' | 'pique' | 'aterriza'>

const SIDE: V3 = [0.3, -0.74, 0.1]
const arc = (k: number) => k > 0 && k < 1 ? 4 * k * (1 - k) : 0
const up = (at: V3, curl = FIST): ArmPose => ({ at, elbow: 72, fingers: [0, 1, 0.1], palm: [-0.3, 0, 1], curl })
/** The right hand draws circles over the head, and the rag goes around after it. */
const whirl = (t: number, turns = 2.3): ArmPose => {
  const a = t * TAU * turns
  return { at: [0.16 + 0.26 * Math.cos(a), 0.9, 0.08 + 0.26 * Math.sin(a)], elbow: 78, fingers: [0.5 * Math.cos(a), 1, 0.5 * Math.sin(a)], palm: [-0.4, 0, 1], curl: FIST }
}
/** How far down the legs go before and after a jump that starts at `from` and ends at `to`. */
const crouch = (t: number, from: number, to: number) => hold(t, from - 0.22, from - 0.07, from - 0.05, from + 0.04) + hold(t, to - 0.03, to + 0.06, to + 0.09, to + 0.28)

const LEAP = [0.24, 0.78] as const
const HOP = { from: 1.22, seconds: 0.42 }
function festejo(t: number): Pose {
  const fly = arc((t - LEAP[0]) / (LEAP[1] - LEAP[0])), low = crouch(t, ...LEAP), out = 1 - ease((t - 2.3) / 0.4)
  const hit = hold(t, 0.16, 0.36, 0.86, 1.1), beat = Math.sin((t - HOP.from) * TAU / HOP.seconds)
  return {
    spine: [15 * low - 12 * fly - 5 * out, -14 * hit, 5 * beat * out * (1 - hit)], head: [-10 * out - 6 * fly, 8 * hit, 0], hip: [0, -0.2 * low - 0.02, 0],
    footL: [0.07, 0.3 * fly, 0.1 - 0.34 * fly], footR: [-0.07, 0.16 * fly, -0.06 + 0.2 * fly],
    R: t < 0.9 ? up(mix3(mix3([0.34, -0.7, -0.24], [0.14, 0.98, 0.16], ease((t - 0.14) / 0.16)), [0.2, 0.9, 0.1], ease((t - 0.7) / 0.2))) : out > 0.05 ? whirl(t) : undefined,
    L: { ...up(mix3(mix3([0.34, -0.66, -0.3], [0.5, 0.18, 0.42], hit), [0.34, 0.74 + 0.16 * beat, 0.2], ease((t - 0.9) / 0.25) * out)), elbow: 58 },
  }
}
const festejoLift = (t: number) => 0.58 * arc((t - LEAP[0]) / (LEAP[1] - LEAP[0])) + (t > HOP.from && t < HOP.from + HOP.seconds * 2 ? 0.17 * arc(((t - HOP.from) / HOP.seconds) % 1) : 0)

const CHANT = 0.5
function hinchada(t: number): Pose {
  const k = (t / CHANT) % 1, fly = arc(k), low = 1 - ease(Math.min(k, 1 - k) * 5), push = Math.sin(t * TAU / CHANT / 2)
  return {
    spine: [4 + 7 * low, push * 7, push * 5], head: [-10 + 9 * low, push * -5, 0], hip: [0, -0.1 * low, 0], footL: [0.06, 0.09 * fly, 0.03], footR: [-0.06, 0.09 * fly, -0.03],
    R: whirl(t, 1 / CHANT),
    L: { at: [0.3, mix(0.52, 0.86, fly), mix(0.66, 0.2, fly)], elbow: 62, fingers: [0, mix(0.35, 1, fly), mix(1, 0.1, fly)], palm: [-0.5, -0.5, 0.5], curl: OPEN },
  }
}

function rodillas(t: number): Pose {
  const down = hold(t, 0.1, 0.42, 2.25, 2.75), rise = hold(t, 2.2, 2.45, 2.5, 2.9), pump = Math.sin(Math.max(0, t - 0.7) * TAU * 1.7) * hold(t, 0.7, 0.9, 2, 2.25)
  const arm = (k: number): ArmPose => ({ at: mix3(SIDE, [0.78, 0.5 + 0.16 * pump * k, 0.06], down), elbow: 50, fingers: [0.7, 0.8, 0], palm: [-0.2, 0.4, 1], curl: FIST })
  return {
    spine: [-17 * down + 26 * rise, 7 * pump, 0], head: [-15 * down, -5 * pump, 0], hip: [0, -0.47 * down - 0.05 * rise, 0.1 * down],
    footL: [0.07 * down, 0.05 * down, -0.44 * down + 0.3 * rise], footR: [-0.07 * down, 0.05 * down, -0.5 * down], L: arm(1), R: arm(-1),
  }
}

/** Both hands on the pole, and the rag goes from side to side. `wave` says where it is now, from -1 to 1. */
export const wave = (t: number) => Math.sin(t * TAU * 0.62)
function bandera(t: number): Pose {
  const w = wave(t), step = Math.cos(t * TAU * 0.62)
  return {
    spine: [-5, -16 * w, -9 * w], head: [-13, 9 * w, 5 * w], hip: [-0.07 * w, -0.05 - 0.03 * Math.abs(step), 0], footL: [0.15, 0, 0.1], footR: [-0.15, 0, -0.08],
    R: { at: [-0.2 + 0.24 * w, 0.4, 0.62], elbow: 58, fingers: [-0.9, 0.1, 0.5], palm: [-0.2, 0, -1], curl: FIST },
    L: { at: [-0.5 - 0.16 * w, -0.14, 0.6], elbow: 40, fingers: [-0.9, 0.1, 0.5], palm: [-0.2, 0, -1], curl: FIST },
  }
}

const BEND: ArmPose = { at: [0.06, -0.72, 0.5], elbow: 34, fingers: [-0.2, -0.8, 0.5], palm: [-0.1, -0.5, -1], curl: OPEN }

export const FIELD_GESTURES: Record<FieldGesture, GestureDef> = {
  festejo: { dur: 2.7, snap: t => t < 1 ? 1.9 : 1.3, pose: festejo, lift: festejoLift },
  vamos: {
    dur: 0.95, snap: () => 1.9,
    pose(t) {
      const wind = hold(t, 0, 0.14, 0.16, 0.3), pull = hold(t, 0.18, 0.32, 0.6, 0.9)
      return { spine: [-8 * wind + 17 * pull, -12 * pull, 0], head: [-9 * wind - 4 * pull, 8 * pull, 0], hip: [0, -0.1 * pull, 0], footL: [0.05, 0, 0.14 * pull], footR: [-0.05, 0, -0.08 * pull],
        L: { at: mix3(mix3(SIDE, [0.3, 0.8, 0.34], wind), [0.26, -0.06, 0.46], pull), elbow: 30, fingers: [-0.1, 1, 0.3], palm: [-0.4, 0, -1], curl: FIST } }
    },
  },
  revoleo: {
    dur: 2.8, snap: () => 1.6,
    pose(t) {
      const s = Math.sin(t * TAU * 1.15), on = hold(t, 0, 0.25, 2.4, 2.8)
      return { spine: [-4 * on, 13 * s * on, 9 * s * on], head: [-9 * on, -7 * s, -5 * s], hip: [0.1 * s * on, -0.07 * on, 0], hipTurn: 11 * s * on, footL: [0.13, 0.13 * Math.max(0, -s), 0.05], footR: [-0.13, 0.13 * Math.max(0, s), 0],
        R: on > 0.05 ? whirl(t, 2.6) : undefined, L: { at: [0.5, -0.5 + 0.06 * s, 0.05], elbow: 62, fingers: [-0.7, -0.5, 0.45], palm: [-0.5, 0.2, -0.8], curl: FIST } }
    },
  },
  hinchada: { dur: CHANT * 8, snap: () => 2.4, pose: hinchada, lift: t => 0.3 * arc((t / CHANT) % 1) },
  rodillas: { dur: 2.9, snap: t => t < 0.5 ? 1.7 : 1.2, pose: rodillas },
  cabeza: {
    dur: 3,
    pose(t) {
      const on = hold(t, 0, 0.35, 2.6, 3), no = Math.sin(t * TAU * 0.55)
      const arm = (k: number): ArmPose => ({ mouth: on, at: [0.055, 0.2, -0.1 + 0.01 * k], elbow: 84, fingers: [-1, 0.25, -0.45], palm: [-0.1, -1, -0.1], curl: OPEN })
      return { spine: [-7 * on, 6 * no, 3 * no], head: [-9 * on + 13 * ease((t - 1.3) / 0.4), 15 * no * on, 0], hip: [0.03 * no, -0.02, 0], hipTurn: 5 * no, footL: [0.07, 0, 0.04], footR: [-0.07, 0, -0.03], L: arm(1), R: arm(-1) }
    },
  },
  rendido: {
    dur: 3.4,
    pose(t) {
      const on = hold(t, 0, 0.5, 2.8, 3.4), pant = Math.sin(t * TAU * 1.1) * on, no = Math.sin(t * TAU * 0.4)
      return { spine: [45 * on + 3 * pant, 0, 2 * no], head: [12 * on - 6 * pant, 9 * no * on, 0], hip: [0, -0.13 * on, -0.15 * on], footL: [0.09 * on, 0, 0.06], footR: [-0.09 * on, 0, 0.03], L: on > 0.1 ? BEND : undefined, R: on > 0.1 ? { ...BEND, curl: FIST } : undefined }
    },
  },
  calienta: {
    dur: 1, hold: true, snap: () => 1.8,
    pose(t) {
      const s = Math.sin(t * TAU * 1.5), arm = (k: number): ArmPose => ({ at: [0.28, -0.3 + 0.1 * s * k, 0.46 + 0.16 * s * k], elbow: 32, fingers: [-0.1, 0.6, 0.8], palm: [-1, 0, 0.1], curl: FIST })
      return { spine: [9, 7 * s, 3 * s], head: [-7, -5 * s, 0], hip: [0.05 * s, -0.07 + 0.03 * Math.abs(s), 0.02], footL: [0.09, 0.12 * Math.max(0, -s), 0.05], footR: [-0.09, 0.12 * Math.max(0, s), -0.04], L: arm(1), R: arm(-1) }
    },
  },
  bandera: { dur: 1, hold: true, snap: () => 1.5, pose: bandera },
  arranca: {
    dur: 0.8, snap: () => 2,
    pose(t) {
      const pull = hold(t, 0, 0.1, 0.12, 0.3), show = hold(t, 0.16, 0.34, 0.5, 0.8)
      return { spine: [26 * pull - 12 * show, -14 * pull, 0], head: [-12 * pull - 9 * show, 0, 0], hip: [0, -0.2 * pull, -0.06 * pull], footL: [0.08, 0, 0.16 * pull], footR: [-0.08, 0, -0.12 * pull],
        R: { at: mix3([0.2, -0.3, 0.66], [0.3, 0.72, 0.42], show), elbow: 46, fingers: [-0.15, 0.1, 1], palm: [-1, 0, 0.1], curl: FIST }, L: { at: mix3([-0.02, -0.5, 0.62], [0.62, 0.34, 0.2], show), elbow: 44, fingers: [-0.3, 0.5, 1], palm: [-1, 0, 0], curl: FIST } }
    },
  },
  ataja: {
    dur: 0.75, snap: () => 2.3,
    pose(t) {
      const take = 1 - ease((t - 0.18) / 0.24), off = 1 - ease((t - 0.45) / 0.3)
      return { spine: [-13 * take + 9 * off * (1 - take), 0, 0], head: [-20 * take, 0, 0], hip: [0, -0.1 * off * (1 - take), 0], footL: [0.08, 0, 0.08 * off], footR: [-0.08, 0, -0.08 * off],
        R: { at: mix3([0.34, -0.16, 0.5], [0.2, 0.9, 0.36], take), elbow: 46, fingers: [-0.15, 0.3, 1], palm: [-1, 0, 0.1], curl: FIST }, ...(off > 0.1 && { L: { at: mix3([0, -0.1, 0.56], [0.24, 0.9, 0.34], take), elbow: 46, fingers: [-0.2, 0.7, 0.7], palm: [-0.8, 0, 0.6], curl: OPEN } }) }
    },
  },
  lanza: {
    dur: 0.8, snap: t => t < 0.35 ? 3.2 : 1.4,
    pose(t) {
      const wind = 1 - ease(t / 0.1), go = hold(t, 0.02, 0.14, 0.4, 0.8)
      return { spine: [-12 * wind + 27 * go, -30 * wind + 28 * go, 0], head: [-14 * go, 18 * wind - 18 * go, 0], hip: [0, -0.1 * go, 0.14 * go], hipTurn: -14 * wind + 14 * go, footL: [0.05, 0, 0.3 * go], footR: [-0.06, 0.05 * go, -0.2 * go],
        R: { at: mix3(mix3([0.44, 0.66, -0.3], [0.08, 0.5, 0.86], ease((t - 0.02) / 0.12)), [0, -0.3, 0.72], ease((t - 0.2) / 0.3)), elbow: 62, fingers: [-0.1, 0.1, 1], palm: [-0.4, -1, 0], curl: t < 0.1 ? FIST : OPEN }, L: { at: mix3([0.3, 0.3, 0.8], [0.5, -0.3, -0.4], go), elbow: 46, fingers: [0.1, 0.3, 1], palm: [0, -1, 0], curl: OPEN } }
    },
  },
  pique: {
    dur: 0.36, snap: () => 3,
    pose(t) {
      const k = hold(t, 0, 0.07, 0.24, 0.36)
      const arm: ArmPose = { at: mix3([0.3, -0.5, 0.2], [0.34, -0.42, -0.68], k), elbow: 48, fingers: [0.1, -0.3, -1], palm: [-0.8, 0, 0], curl: FIST }
      return { spine: [25 * k, 0, 0], head: [-21 * k, 0, 0], hip: [0, -0.08 * k, 0], L: arm }
    },
  },
  aterriza: {
    dur: 0.42, snap: () => 2.8,
    pose(t) {
      const k = hold(t, 0, 0.06, 0.1, 0.42)
      return { spine: [30 * k, 0, 0], head: [-16 * k, 0, 0], hip: [0, -0.3 * k, -0.05 * k], footL: [0.1 * k, 0, 0.12 * k], footR: [-0.1 * k, 0, -0.06 * k], L: { at: mix3(SIDE, [0.66, -0.3, 0.25], k), elbow: 50, curl: OPEN } }
    },
  },
}

/** Over a trampoline: the body opens, then the knees go up, then the legs look for the ground. `k` goes from 0 to 1. */
export function inAir(k: number): Pose {
  const open = hold(k, 0, 0.12, 0.3, 0.5), tuck = hold(k, 0.25, 0.48, 0.62, 0.85), land = ease((k - 0.68) / 0.25), swim = Math.sin(k * TAU * 1.5)
  return {
    spine: [-13 * open + 21 * tuck + 9 * land, 6 * swim, 4 * swim], head: [-10 * open - 8 * tuck + 9 * land, 0, 0],
    footL: [0.08, 0.14 * open + 0.42 * tuck + 0.05 * land, -0.3 * open + 0.2 * tuck + 0.16 * land], footR: [-0.08, 0.05 * open + 0.34 * tuck, 0.16 * open + 0.06 * tuck + 0.04 * land],
    R: { at: mix3([0.44, 0.84, 0.1], [0.86, 0.3, 0.08 + 0.16 * swim], ease((k - 0.2) / 0.3)), elbow: 62, fingers: [0.8, 0.5, 0.2], palm: [0, -1, 0], curl: FIST },
    L: { at: mix3([0.44, 0.84, 0.1], [0.88, 0.24, 0.08 - 0.16 * swim], ease((k - 0.2) / 0.3)), elbow: 62, fingers: [0.8, 0.5, 0.2], palm: [0, -1, 0], curl: OPEN },
  }
}
