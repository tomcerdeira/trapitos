import type { ArmPose, Curl, Pose } from './pose'

type V3 = [number, number, number]
const ARM = 0.53
const SHOULDER: V3 = [0.21, 1.41, -0.02]
const GRASP: Curl = [0.62, 0.8, 0.84, 0.86, 0.88]
const RELAX: Curl = [0.3, 0.3, 0.34, 0.4, 0.44]

const wave = (k: number) => Math.sin(2 * Math.PI * k)
const grip = (x: number, y: number, z: number): ArmPose => ({
  at: [x, y, z], fingers: [0, 0.4, 1], curl: [0.58, 0.72, 0.77, 0.8, 0.86],
})
const unit = ([x, y, z]: V3): V3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l] }
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/** Puts the palm on `point`, meters from the floor under the body: out, up, forward. */
function reach(point: V3, fingers: V3, palm: V3, more: Partial<ArmPose> = {}): ArmPose {
  const f = unit(fingers), p = unit(palm)
  const at = point.map((v, i) => (v - f[i] * 0.085 - p[i] * 0.03 - SHOULDER[i]) / ARM) as V3
  return { at, fingers: f, palm: p, curl: GRASP, ...more }
}
/** Closes the fist around a stick that crosses `point`. `axis` goes out on the thumb side. */
function fist(point: V3, axis: V3, more: Partial<ArmPose> = {}, ahead: V3 = [0, 0, 1]): ArmPose {
  const a = unit(axis), along = ahead[0] * a[0] + ahead[1] * a[1] + ahead[2] * a[2]
  const fingers = unit([ahead[0] - a[0] * along, ahead[1] - a[1] * along, ahead[2] - a[2] * along])
  return reach(point, fingers, cross(fingers, a), more)
}
const steps = (step: number, lift: number): Pick<Pose, 'footL' | 'footR'> => ({
  footL: [0, 0.1 * Math.max(0, lift), step * 0.18], footR: [0, 0.1 * Math.max(0, -lift), -step * 0.18],
})

function fuelle(k: number): Pose {
  const hand = (phase: number): ArmPose => ({
    at: [0.4 + 0.21 * wave(k), -0.43, 0.49], elbow: 45, fingers: [0, 0, 1],
    curl: [0.3, 0.38 + 0.32 * wave(phase), 0.38 - 0.31 * wave(phase), 0.36 + 0.28 * wave(phase + 0.24), 0.48],
  })
  return { head: [12 + 5 * wave(2 * k), 0, 0], R: hand(4 * k), L: hand(3 * k + 0.25) }
}

export const SCENE_POSES = {
  tango(k: number): Pose {
    const step = wave(k)
    return {
      hip: [0.04 * step, -0.04, 0], spine: [2, -5, step * 4], head: [-2, 16, -5], ...steps(step, wave(k + 0.25)),
      L: reach([0.5, 1.42, 0.3], [-0.1, 0.75, 0.6], [-0.7, 0, 0.7], { elbow: 42, curl: RELAX }),
      R: reach([0.02, 1.2, 0.46], [-0.9, 0.15, 0.35], [-0.35, 0, -1], { elbow: 62, curl: [0.1, 0.12, 0.14, 0.16, 0.2] }),
    }
  },
  tangoElla(k: number): Pose {
    const step = -wave(k)
    return {
      hip: [0.04 * step, -0.03, 0], spine: [-2, 4, -step * 4], head: [-3, 20, 5], ...steps(step, wave(k + 0.75)),
      R: reach([0.5, 1.46, 0.3], [-0.2, 0.7, 0.6], [-0.6, -0.2, 0.7], { elbow: 42, curl: RELAX }),
      L: reach([0.2, 1.47, 0.47], [-0.45, 0.2, 0.85], [-0.1, -1, 0], { elbow: 58, curl: [0.1, 0.14, 0.16, 0.18, 0.2] }),
    }
  },
  pinta(k: number): Pose {
    const stroke = wave(k * 3)
    return {
      head: [10 - 4 * stroke, -8, 3], R: grip(0.32 * wave(k), -0.22 + 0.15 * stroke, 0.64),
      L: reach([0.16, 1.12, 0.33], [-0.55, 0, 0.8], [0, 1, 0], { elbow: 24, curl: [0.5, 0.25, 0.3, 0.34, 0.38] }),
    }
  },
  cocina(k: number): Pose {
    const turn = Math.max(0, wave(k))
    return { spine: [12, 0, 0], head: [16, 0, 0], R: grip(-0.2 + 0.35 * wave(k + 0.25), -0.45 + 0.19 * turn, 0.48) }
  },
  come(k: number): Pose {
    const bite = Math.max(0, wave(k)) ** 2
    return {
      head: [9 * bite, -5, 0], spine: [4 * bite, 0, 0],
      R: fist([0.17 - 0.03 * bite, 1.2 + 0.31 * bite, 0.36 - 0.15 * bite], [1, 0.12, 0.1], { elbow: 30, curl: [0.5, 0.62, 0.64, 0.66, 0.7] }, [-0.2, 0.25, 1]),
    }
  },
  fuelle,
  fuelleSentado(k: number): Pose {
    return { ...fuelle(k), hip: [0, -0.43, 0], spine: [5 + 3 * wave(k), 0, 0], footL: [0.03, 0.02 * Math.max(0, wave(k * 2)), 0.42], footR: [-0.03, 0, 0.36] }
  },
  naipes(k: number): Pose {
    const hand = grip(-0.13, -0.24 + 0.012 * wave(k), 0.4)
    return { hip: [0, -0.43, 0], spine: [4 + wave(k), 0, 0], head: [9 + 5 * wave(k), 4 * wave(k), 0], R: hand, L: hand, footL: [0.03, 0, 0.42], footR: [-0.03, 0, 0.36] }
  },
  contrabajo(k: number): Pose {
    const pluck = wave(k * 4), slide = wave(k)
    return {
      spine: [6, -6, 0], head: [12, 16, 4 * slide], footL: [0.08, 0, 0.04], footR: [0.04, 0, -0.06],
      L: reach([0.2, 1.47 + 0.09 * slide, 0.24], [-0.75, 0.3, 0.55], [-0.45, 0, -0.9], { elbow: 66, curl: [0.5, 0.62, 0.6, 0.6, 0.62] }),
      R: reach([-0.16, 1.04, 0.45 + 0.012 * pluck], [-0.8, -0.55, 0.2], [-0.1, 0, -1], { elbow: 40, curl: [0.3, 0.4 + 0.3 * pluck, 0.42 - 0.26 * pluck, 0.46, 0.52] }),
    }
  },
  correa(k: number): Pose {
    const pull = wave(k * 2)
    return { spine: [-13 - pull * 6, -9, 6], head: [28, 9, 0], R: grip(-0.18, -0.26, 0.86 + pull * 0.08), L: grip(0.63, -0.35, -0.37) }
  },
  bandeja(): Pose {
    return { R: { at: [0.24, -0.32, 0.51], fingers: [0, 0, 1], palm: [0, 1, 0], flat: 1, curl: [0, 0, 0, 0, 0] } }
  },
  microfono(k: number): Pose {
    const offer = (1 + wave(k)) / 2
    return {
      head: [5 * wave(2 * k), 0, 0], spine: [6 * offer, 0, 0],
      R: fist([0.12 - 0.02 * offer, 1.27 + 0.03 * offer, 0.27 + 0.22 * offer], [0.1, 1, -0.42 + 0.95 * offer]),
    }
  },
  hincha(k: number): Pose {
    const up = (1 + wave(k * 2)) / 2
    const hand = grip(0.45, 0.15 + 0.64 * up, 0.48 - up * 0.22)
    return { hip: [0, -0.09 * (1 - up), 0], head: [-12 * up, 0, 0], R: hand, L: hand }
  },
  matea(k: number): Pose {
    const sip = Math.max(0, wave(k)) ** 2
    return { hip: [0.03, 0, 0], head: [6 * sip, -6 * sip, 0], R: grip(-0.08 - sip * 0.18, -0.34 + sip * 0.38, 0.42 - sip * 0.15), footL: [0.05, 0, 0.05] }
  },
  ramo(k: number): Pose {
    const breath = wave(k) * 0.006
    return {
      head: [2, 6 * wave(k), 3],
      R: fist([0.03, 1.06 + breath, 0.27], [0.12, 1, 0.22], { elbow: 34 }, [-0.7, 0, 0.7]),
      L: reach([0.02, 1, 0.31 + breath], [-0.9, 0.1, 0.35], [-0.35, 0, -1], { elbow: 34, curl: [0.4, 0.55, 0.6, 0.62, 0.64] }),
    }
  },
  festejado(k: number): Pose {
    const beat = wave(k * 2), sway = wave(k)
    const arm = (s: number): ArmPose => ({ at: [0.42 + 0.06 * sway * s, 0.62 + 0.1 * beat * s, 0.24], elbow: 58, fingers: [0.15, 1, 0.15], palm: [-0.4, 0, 1] })
    return { hip: [0.04 * sway, -0.03 - 0.02 * beat, 0], spine: [-4, 6 * sway, 5 * sway], head: [-8, 8 * sway, -6 * sway], R: arm(1), L: arm(-1), footL: [0.05, 0, 0.03], footR: [0.05, 0, 0] }
  },
  levanta(k: number): Pose {
    const up = 0.03 * wave(k * 2)
    const hand = fist([0.175, 1.88 + up, 0.27], [0, 1, 0], { elbow: 48 }, [0, 0.45, 1])
    return { spine: [-4, 0, 0], head: [-16, 6 * wave(k), 0], hip: [0, up * 0.4, 0], R: hand, L: hand, footL: [0.04, 0, 0.04], footR: [0.04, 0, -0.02] }
  },
  asta(k: number): Pose {
    const lean = 0.17 * wave(k), nod = 0.05 * wave(k * 2)
    return {
      spine: [0, 0, 3 * wave(k)], head: [-6, 5 * wave(k), 0], footL: [0.05, 0, 0.05], footR: [0.03, 0, -0.03],
      R: fist([0.06 - 0.36 * lean, 1.38, 0.32 + 0.36 * nod], [-lean, 1, nod], { elbow: 40 }),
      L: fist([-0.06, 1.02, 0.32], [lean, 1, nod], { elbow: 26 }),
    }
  },
  retrata(k: number): Pose {
    const aim = 2 * wave(k)
    return {
      head: [4, aim, 0], spine: [3, 0, 0],
      R: reach([0.085, 1.65, 0.205], [-0.2, 0.75, 0.6], [-1, 0, 0.1], { elbow: 38, curl: [0.5, 0.42, 0.62, 0.66, 0.7] }),
      L: reach([0, 1.6, 0.29], [-0.45, 0.35, 0.8], [-0.1, 1, 0], { elbow: 24, curl: [0.5, 0.5, 0.52, 0.55, 0.6] }),
    }
  },
  camarografo(k: number): Pose {
    const breath = 0.006 * wave(k)
    return {
      head: [2, -8, -6], spine: [0, -5, 0], footL: [0.06, 0, 0.1], footR: [0.05, 0, -0.06],
      R: reach([0.27, 1.55 + breath, 0.3], [0, 0.4, 1], [-1, 0, 0], { elbow: 40, curl: [0.5, 0.4, 0.42, 0.46, 0.5] }),
      L: reach([-0.16, 1.53 + breath, 0.4], [-0.6, 0.6, 0.45], [-0.2, 0.6, 0.6], { elbow: 30, curl: [0.4, 0.5, 0.52, 0.55, 0.58] }),
    }
  },
  mesa(k: number): Pose {
    const sip = Math.max(0, wave(k)) ** 2
    return {
      hip: [0, -0.43, 0], spine: [6 - 4 * sip, 0, 0], head: [4 * sip - 2, 14 * wave(k + 0.5) * (1 - sip), 0],
      footL: [0.02, 0, 0.42], footR: [0.02, 0, 0.36],
      R: fist([0.17 - 0.13 * sip, 1.25 + 0.33 * sip, 0.46 - 0.21 * sip], [0, 1, -0.45 * sip], { elbow: 34 }),
      L: reach([0.1, 1.215, 0.42], [-0.6, 0, 0.8], [0, -1, 0], { elbow: 40, curl: [0.1, 0.14, 0.16, 0.18, 0.2] }),
    }
  },
  novio(k: number): Pose {
    return {
      head: [0, 7 * wave(k), 0], footL: [0.03, 0, 0.03],
      R: reach([0.07, 1.02, 0.25], [-0.75, -0.35, 0.35], [0, -0.2, -1], { elbow: 26, curl: RELAX }),
      L: reach([-0.02, 0.98, 0.27], [-0.75, -0.35, 0.35], [0, -0.2, -1], { elbow: 26, curl: RELAX }),
    }
  },
  lupa(k: number): Pose {
    const scan = wave(k)
    return {
      spine: [20, 0, 0], head: [16, 5 * scan, 0], hip: [0, -0.05, -0.05], footL: [0.04, 0, 0.1],
      R: fist([0.06 + 0.05 * scan, 1.5, 0.34], [-0.25, 1, 0.25], { elbow: 40 }),
      L: reach([0.16, 1.02, 0.1], [-0.5, -0.4, 0.7], [-0.2, 0, -1], { elbow: 44, curl: RELAX }),
    }
  },
  zamba(k: number): Pose {
    const sway = wave(k), step = wave(k * 2)
    return {
      hip: [0.03 * sway, -0.02, 0], spine: [-4, 5 * sway, 3 * sway], head: [-4, 6 * sway, -4],
      footL: [0, 0.05 * Math.max(0, wave(k * 2 + 0.25)), 0.09 * step], footR: [0, 0.05 * Math.max(0, -wave(k * 2 + 0.25)), -0.09 * step],
      R: fist([0.4 + 0.09 * sway, 1.86 + 0.03 * step, 0.14], [-0.2, 1, 0.1], { elbow: 60 }),
      L: { at: [0.4, -0.6, 0.02], elbow: 58, fingers: [-0.75, -0.5, 0.45], palm: [-0.5, 0.2, -0.8], curl: RELAX },
    }
  },
  bombo(k: number): Pose {
    const lift = Math.max(0, wave(k * 3)), tap = Math.max(0, wave(k * 3 + 0.5))
    const hand: V3 = [0.4 + 0.07 * lift, 1.3 + 0.1 * lift, 0.24]
    return {
      hip: [0.02 * wave(k), -0.01, 0], spine: [2, 0, 2 * wave(k)], head: [7 + 4 * lift, -10, 0], footL: [0.05, 0, 0.04], footR: [-0.04, 0, 0],
      R: fist(hand, [-0.17, -0.14 - 0.05 * lift, 0.12], { elbow: 48 }, [-0.4, 0, 1]),
      L: reach([0.16, 1.15 + 0.03 * tap, 0.35], [-0.55, 0.35, 0.75], [-0.5, -0.85, 0], { elbow: 46, curl: RELAX }),
    }
  },
  guitarra(k: number): Pose {
    const strum = wave(k * 4), slide = Math.max(0, wave(k))
    return {
      hip: [0.015 * wave(k), 0, 0], spine: [4, 4, 0], head: [12, 14 - 6 * slide, 3 * wave(k)], footL: [0.05, 0, 0.09], footR: [-0.04, 0, 0],
      R: reach([0.03, 1.04 + 0.035 * strum, 0.29], [-0.75, -0.5, 0.15], [0.05, 0, -1], { elbow: 48, curl: [0.3, 0.4, 0.42, 0.45, 0.5] }),
      L: reach([0.42 - 0.07 * slide, 1.17 - 0.02 * slide, 0.2], [-0.1, 0.6, 0.8], [-0.1, 0.75, -0.6], { elbow: 40, curl: [0.4, 0.62, 0.66, 0.68, 0.7] }),
    }
  },
  monta(k: number): Pose {
    const breath = wave(k)
    return {
      hip: [0, -0.02, 0], spine: [2 + breath, 0, 0], head: [-2, 12 * breath, 0], footL: [0.25, 0.08, 0.17], footR: [-0.25, 0.08, 0.17],
      L: fist([0.02, 1.09 + 0.004 * breath, 0.36], [-0.3, 1, 0.1], { elbow: 30 }, [-0.4, 0, 1]),
      R: reach([0.24, 1, 0.24], [-0.25, -0.35, 0.9], [-0.2, -1, -0.1], { elbow: 34, curl: RELAX }),
    }
  },
}
