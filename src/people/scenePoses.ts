import type { ArmPose, Pose } from './pose'

const wave = (k: number) => Math.sin(2 * Math.PI * k)
const grip = (x: number, y: number, z: number): ArmPose => ({
  at: [x, y, z], fingers: [0, 0.4, 1], curl: [0.58, 0.72, 0.77, 0.8, 0.86],
})

export const SCENE_POSES = {
  tango(k: number): Pose {
    const step = wave(k), lift = wave(k + 0.25)
    return {
      hip: [0.04 * step, -0.04, 0], spine: [5, -5, step * 6], head: [-4, 22, -7],
      footL: [0, 0.1 * Math.max(0, lift), step * 0.18], footR: [0, 0.1 * Math.max(0, -lift), -step * 0.18],
      L: grip(0.54, 0.16, 0.46), R: { ...grip(0.12, -0.08, 0.92), elbow: 64 },
    }
  },
  pinta(k: number): Pose {
    const stroke = wave(k * 3)
    return { head: [10 - 4 * stroke, -8, 3], R: grip(0.32 * wave(k), -0.22 + 0.15 * stroke, 0.64) }
  },
  cocina(k: number): Pose {
    const turn = Math.max(0, wave(k))
    return { spine: [12, 0, 0], head: [16, 0, 0], R: grip(-0.2 + 0.35 * wave(k + 0.25), -0.45 + 0.19 * turn, 0.48) }
  },
  come(k: number): Pose {
    const bite = Math.max(0, wave(k)) ** 2
    return { head: [9 * bite, -5, 0], R: grip(-0.1 - 0.21 * bite, -0.36 + 0.54 * bite, 0.48 - 0.26 * bite) }
  },
  fuelle(k: number): Pose {
    const hand = (phase: number): ArmPose => ({
      at: [0.4 + 0.21 * wave(k), -0.43, 0.49], elbow: 45, fingers: [0, 0, 1],
      curl: [0.3, 0.38 + 0.32 * wave(phase), 0.38 - 0.31 * wave(phase), 0.36 + 0.28 * wave(phase + 0.24), 0.48],
    })
    return { head: [12 + 5 * wave(2 * k), 0, 0], R: hand(4 * k), L: hand(3 * k + 0.25) }
  },
  contrabajo(k: number): Pose {
    const pluck = wave(k * 4)
    return {
      head: [12, 13, 0], L: grip(0.2, 0.22 + 0.24 * wave(k), 0.57),
      R: { at: [-0.65 + 0.06 * pluck, -0.52, 0.42], fingers: [-1, -0.4, 0.2], palm: [0, 0, 1], curl: [0.4, 0.45 + 0.43 * pluck, 0.45 - 0.4 * pluck, 0.5, 0.62] },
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
    return { head: [5 * wave(2 * k), 0, 0], spine: [8 * offer, 0, 0], R: grip(-0.22, -0.14, 0.27 + 0.65 * offer) }
  },
  hincha(k: number): Pose {
    const up = (1 + wave(k * 2)) / 2
    const hand = grip(0.45, 0.15 + 0.64 * up, 0.48 - up * 0.22)
    return { hip: [0, -0.09 * (1 - up), 0], head: [-12 * up, 0, 0], R: hand, L: hand }
  },
}
