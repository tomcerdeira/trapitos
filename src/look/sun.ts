import * as THREE from 'three'

// Sol, luna y atmósfera en CPU: dan el color de las luces y de la bruma. El cielo dibujado usa el mismo modelo en GLSL (atmosphere.ts).

type RGB = [number, number, number]
const RAD = Math.PI / 180
const LAT = -34.6 * RAD
// Declinación y mediodía corridos unos minutos del dato real: así el sol cae 19:31 y las 18:20 quedan doradas.
const DECL = -20 * RAD
const NOON = 12.55

export const SUN_POWER = 6.2
export const BETA_R: RGB = [5.802e-3, 13.558e-3, 33.1e-3]
export const BETA_M = 3.996e-3
export const BETA_O: RGB = [0.65e-3, 1.881e-3, 0.085e-3]
export const MIE_EXT = 1.11
const R = 6360

/**
 * Potencia del sol para el cielo. El modelo cuenta poca dispersión múltiple: la base duplica para llegar a la proporción real entre cielo y sol.
 * Bajo el horizonte se realza y se enfría, como hace el ojo, y así la hora azul compite con los faroles.
 */
export function skyPower(sunY: number, out: THREE.Vector3): THREE.Vector3 {
  const { smoothstep } = THREE.MathUtils
  const k = smoothstep(-sunY, -0.01, 0.1)
  return out.set(1 - 0.38 * k, 1 - 0.06 * k, 1 + 0.45 * k).multiplyScalar(SUN_POWER * (2 + 0.8 * smoothstep(-sunY, -0.3, 0) + 5.2 * k))
}

export function sunDirection(hours: number, out: THREE.Vector3): THREE.Vector3 {
  const h = (hours - NOON) * 15 * RAD
  const y = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(h)
  const east = -Math.cos(DECL) * Math.sin(h)
  const north = Math.cos(LAT) * Math.sin(DECL) - Math.sin(LAT) * Math.cos(DECL) * Math.cos(h)
  return out.set(east, y, -north).normalize()
}
/** La luna recorre un arco alto de noche. No es un cálculo real. */
export function moonDirection(hours: number, out: THREE.Vector3): THREE.Vector3 {
  const a = (((hours - 18 + 24) % 24) / 12) * Math.PI
  return out.set(Math.cos(a) * 0.8, 0.35 + 0.5 * Math.sin(a), -0.62).normalize()
}

function chapman(x: number, h: number, c: number): number {
  const k = Math.sqrt(x + h)
  if (c >= 0) return (k / (k * c + 1)) * Math.exp(-h)
  const x0 = Math.sqrt(1 - c * c) * (x + h)
  return 2 * Math.sqrt(x0) * Math.exp(Math.min(60, x - x0)) - (k / (1 - k * c)) * Math.exp(-h)
}
/** Luz que llega a la altura h (km) desde el coseno cenital c. */
export function transmittance(h: number, c: number, turbidity: number): RGB {
  const r = 8 * Math.max(0, chapman(R / 8, h / 8, c))
  const m = 1.2 * Math.max(0, chapman(R / 1.2, h / 1.2, c)) * BETA_M * MIE_EXT * turbidity
  const q = (R + h) / (R + 25)
  const o = 15 / Math.max(0.09, Math.sqrt(Math.max(0, 1 - q * q * (1 - c * c))))
  return BETA_R.map((b, i) => Math.exp(-(b * r + m + BETA_O[i] * o))) as RGB
}
/** Radiancia del cielo para una dirección, con el sol de potencia 1. */
export function skyRadiance(dir: THREE.Vector3, sun: THREE.Vector3, turbidity: number): RGB {
  const c = dir.dot(sun)
  const pr = (3 / (16 * Math.PI)) * (1 + c * c)
  const g = 0.78
  const pm = (1 - g * g) / (4 * Math.PI * (1 + g * g - 2 * g * c) ** 1.5)
  const y = Math.max(dir.y, 0.01)
  const len = -R * y + Math.sqrt(R * R * y * y + 2 * R * 90 + 8100)
  const out: RGB = [0, 0, 0]
  const depth: RGB = [0, 0, 0]
  const steps = 20
  let last = 0
  for (let i = 0; i < steps; i++) {
    const t1 = len * ((i + 1) / steps) ** 2
    const t = (last + t1) / 2
    const dt = t1 - last
    last = t1
    const h = Math.sqrt(R * R + t * t + 2 * R * t * y) - R
    const mu = (sun.y * (R + t * y) + t * (c - sun.y * y)) / (R + h)
    const [dr, dm] = [Math.exp(-h / 8), Math.exp(-h / 1.2) * turbidity]
    const oz = Math.max(0, 1 - Math.abs(h - 25) / 15)
    const direct = transmittance(h, mu, turbidity)
    const multi = transmittance(h, Math.min(1, mu * 0.8 + 0.12), turbidity)
    for (let k = 0; k < 3; k++) {
      const sr = BETA_R[k] * dr
      const sm = BETA_M * dm
      depth[k] += (sr + sm * MIE_EXT + BETA_O[k] * oz) * dt
      const inside = Math.exp(-depth[k])
      out[k] += inside * dt * (direct[k] * (sr * pr + sm * pm) + multi[k] * (sr + sm) * 0.045)
    }
  }
  return out
}
