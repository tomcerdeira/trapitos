import type { Vec2 } from '../core/types'

const LIMIT = 1400 // m from the work street: every landmark near a barrio stays inside, only the Abasto does not
const SOFT = 25

const slack = (home: Vec2, p: Vec2): number => LIMIT - Math.hypot(p.x - home.x, p.z - home.z)
export const farAway = (home: Vec2, p: Vec2, spare = 0): boolean => slack(home, p) < SOFT + spare

/** Near the limit you can not go farther out. Sideways and back home stay free. */
export function holdBack(v: Vec2, home: Vec2, p: Vec2): Vec2 {
  const left = slack(home, p)
  if (left >= SOFT) return v
  const d = LIMIT - left
  const [nx, nz] = [(p.x - home.x) / d, (p.z - home.z) / d]
  const out = v.x * nx + v.z * nz
  if (out <= 0) return v
  const cut = out * (1 - Math.max(0, left / SOFT))
  return { x: v.x - nx * cut, z: v.z - nz * cut }
}
