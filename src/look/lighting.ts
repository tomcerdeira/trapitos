import * as THREE from 'three'
import { U } from '../core/uniforms'
import { L } from './patch'
import type { SkyState } from './sky'
import { moonDirection, skyRadiance, skyPower, SUN_POWER, sunDirection, transmittance } from './sun'

const { smoothstep, lerp } = THREE.MathUtils
const MOON = new THREE.Color(0.42, 0.6, 1)
const CITY_GLOW = new THREE.Color(0.026, 0.027, 0.04)
const PALE = new THREE.Color(0.7, 1.1, 1.85)
const STORM_GREY = new THREE.Color(0.86, 0.97, 1.08)

/** Calcula la luz del momento y la reparte a los uniforms compartidos. */
export class Lighting {
  /** Color de la luz direccional activa, sol o luna. */
  readonly beam = new THREE.Color()
  readonly beamDirection = new THREE.Vector3()
  /** Irradiancia media del cielo sobre una superficie horizontal. */
  readonly skyLight = new THREE.Color()
  readonly disc = new THREE.Color()
  private d = new THREE.Vector3()
  private c = new THREE.Color()
  private power = new THREE.Vector3()

  constructor(readonly state: SkyState) {}

  update(hours: number, flash: number) {
    const { state } = this
    sunDirection(hours, state.sun)
    moonDirection(hours, state.moon)
    const y = state.sun.y
    state.night = 1 - smoothstep(y, -0.13, 0.03)
    // Mañana húmeda, aire más limpio al mediodía y algo de polvo a la tarde.
    state.turbidity = 1.5 + 1.6 * smoothstep(1 - Math.abs(hours - 6.5) / 2.5, 0, 1) + 0.9 * smoothstep(hours, 15, 19) + state.storm * 1.5
    skyPower(y, this.power)
    this.aimBeam(y)
    this.fillSky(y)
    this.fillHaze(flash)
    U.uNight.value = Math.max(state.night, state.storm ** 2 * 0.45)
    U.uSunDir.value.copy(state.sun)
  }
  private aimBeam(y: number) {
    const { state, beam } = this
    const cut = (1 - state.storm) * (1 - 0.45 * smoothstep(state.cover, 0.6, 0.95))
    const [r, g, b] = transmittance(0, Math.max(y, 0.004), state.turbidity)
    this.disc.setRGB(r, g, b).multiplyScalar(320 * smoothstep(y, -0.02, 0.03))
    if (y > -0.04) {
      beam.setRGB(r, g, b).multiplyScalar(SUN_POWER * cut * smoothstep(y, -0.015, 0.05))
      U.uSunColor.value.copy(beam)
      this.beamDirection.copy(state.sun).setY(Math.max(y, 0.045)).normalize()
    } else {
      U.uSunColor.value.setScalar(0)
      beam.copy(MOON).multiplyScalar(0.2 * smoothstep(-y, 0.05, 0.16) * (1 - state.storm * 0.75))
      this.beamDirection.copy(state.moon)
    }
  }
  private fillSky(y: number) {
    const { state, d, c, skyLight, power } = this
    skyLight.setScalar(0)
    const add = (x: number, up: number, z: number, w: number) => {
      const [r, g, b] = skyRadiance(d.set(x, up, z).normalize(), state.sun, state.turbidity)
      skyLight.add(c.setRGB(r * power.x, g * power.y, b * power.z).multiplyScalar(w * Math.PI))
    }
    add(0, 1, 0, 0.4)
    add(state.sun.x, 0.7, state.sun.z, 0.2)
    add(-state.sun.x, 0.7, -state.sun.z, 0.2)
    add(-state.sun.z, 0.7, state.sun.x, 0.2)
    const grey = 0.2126 * skyLight.r + 0.7152 * skyLight.g + 0.0722 * skyLight.b
    skyLight.lerp(c.copy(STORM_GREY).multiplyScalar(grey * (1.1 + 0.9 * Math.max(0, y))), state.storm * 0.85)
    skyLight.add(c.setRGB(0.09, 0.15, 0.3).multiplyScalar(state.night))
  }
  /** Suma el cielo en varias direcciones, dadas por giro desde el sol y altura. */
  private gather(out: THREE.Color, looks: readonly (readonly [turn: number, up: number, weight: number])[]) {
    const { state, d, c, power } = this
    out.setScalar(0)
    for (const [turn, up, w] of looks) {
      d.set(state.sun.x, 0, state.sun.z).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn).setY(up).normalize()
      const [r, g, b] = skyRadiance(d, state.sun, state.turbidity)
      out.add(c.setRGB(r * power.x, g * power.y, b * power.z).multiplyScalar(w))
    }
    // La mezcla de horizonte amarillo y cenit azul da un verde que el aire real no tiene.
    out.g = lerp(out.g, Math.min(out.g, (out.r + out.b) * 0.5), 1 - 0.75 * smoothstep(state.sun.y, 0.2, 0.6))
    const grey = 0.2126 * out.r + 0.7152 * out.g + 0.0722 * out.b
    out.lerp(c.copy(PALE).multiplyScalar(grey), 0.75 * smoothstep(state.sun.y, 0.25, 0.65))
    out.lerp(c.copy(STORM_GREY).multiplyScalar(grey * 0.62), state.storm * 0.92)
    return out.add(c.copy(CITY_GLOW).multiplyScalar(state.night * (1 + state.storm * 0.35)))
  }
  private fillHaze(flash: number) {
    const { state, c } = this
    this.gather(U.uHaze.value, [[Math.PI, 0.09, 0.3], [1.6, 0.09, 0.3], [-1.6, 0.45, 0.25], [Math.PI, 0.6, 0.3]])
    this.gather(L.uHorizon.value, [[Math.PI, 0.05, 0.35], [1.6, 0.05, 0.35], [-0.9, 0.05, 0.3]])
    c.setRGB(0.07, 0.09, 0.13).multiplyScalar(flash)
    U.uHaze.value.add(c)
    L.uHorizon.value.add(c)
    U.uHazeDensity.value = lerp(0.00004 + 0.00003 * state.turbidity, 0.0008, state.storm)
    L.uHazeSun.value = 0.28 * (1 - state.storm)
  }
}
