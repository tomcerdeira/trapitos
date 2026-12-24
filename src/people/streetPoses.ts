import { SCENE_POSES } from './scenePoses'
import { FOLK_POSES, GESTURES } from './gestures'
import type { ArmPose, Pose } from './pose'

const TAU = Math.PI * 2
const grip = (x: number, y: number, z: number): ArmPose => ({
  at: [x, y, z], elbow: 18, fingers: [0, 0.8, 0.4], palm: [-0.9, 0, 0.2], curl: [0.6, 0.72, 0.76, 0.82, 0.85],
})

export const SOCIAL_POSES = {
  ...SCENE_POSES,
  revisaCelu: FOLK_POSES.celular,
  saludoMano(k: number): Pose {
    const wave = Math.sin(TAU * k * 3)
    return { head: [-3, 0, 5], R: { at: [0.35 + 0.1 * wave, 0.48, 0.36], elbow: 60, fingers: [0.5 * wave, 1, 0], palm: [0, 0, 1], flat: 1 } }
  },
  apreton: (k: number) => GESTURES.saludoMano.pose(k * GESTURES.saludoMano.dur),
  chocaCinco: (k: number) => GESTURES.chocaCinco.pose(k * GESTURES.chocaCinco.dur),
  foto(k: number): Pose {
    const wave = Math.sin(TAU * k * 2)
    return {
      head: [-3, -4, 7], spine: [0, -4, 4],
      L: { at: [0.025, 0.38, 0.21], elbow: 54, fingers: [0.25 * wave, 1, 0.1], palm: [0, 0, 1], curl: [0.05, 0, 0, 0.03, 0.08] },
      R: { at: [0.63, -0.03, -0.37], elbow: 25, fingers: [0.8, 0, 0.35], palm: [0, -1, 0] },
    }
  },
}

export const STREET_POSES = {
  ...SOCIAL_POSES,
  mayor(k: number): Pose {
    return { spine: [12, 0, 3 * Math.sin(k * TAU)], head: [-6, 0, 0], R: grip(0.08, -0.86, 0.23), L: grip(0.08, -0.86, 0.18) }
  },
  apurado(k: number): Pose {
    const swing = 0.38 * Math.sin(k * TAU)
    return { spine: [8, 0, 0], head: [-4, 0, 0], R: grip(0.1, -0.65, 0.28 + swing), L: grip(0.1, -0.65, 0.28 - swing) }
  },
  aplaude(k: number): Pose {
    const gap = 0.3 * (1 - Math.cos(k * TAU * 2)) / 2
    const hand: ArmPose = { at: [-0.27 + gap, 0.04, 0.54], elbow: 40, fingers: [-0.1, 0.8, 0.6], palm: [-1, 0, 0] }
    return { R: hand, L: hand, head: [gap * 12, 0, 0] }
  },
  filma(k: number): Pose {
    return { R: { ...grip(-0.12, 0.24 + 0.015 * Math.sin(TAU * k), 0.68), palm: [0, 0, -1] }, head: [3, -4, 0] }
  },
  carga(): Pose { return { R: grip(0.17, -0.24, 0.39) } },
  empuja(): Pose { return { spine: [7, 0, 0], L: grip(0.03, -0.66, 0.58), R: grip(0.03, -0.66, 0.58) } },
  toma(k: number): Pose {
    const sip = Math.max(0, Math.sin(TAU * k)) ** 2
    return { head: [6 * sip, -6 * sip, 0], R: grip(-0.08 - sip * 0.18, -0.34 + sip * 0.38, 0.42 - sip * 0.15) }
  },
  burla(k: number): Pose {
    const wave = Math.sin(TAU * k * 2)
    return { spine: [-7, wave * 8, 0], head: [-8, -6, 12 * wave], L: { at: [0.12, 0.58, 0.29], elbow: 67, fingers: [0.25 * wave, 1, 0], palm: [0, 0, 1] }, R: grip(0.6, -0.18, 0.42) }
  },
}
