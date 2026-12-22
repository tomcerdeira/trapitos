import * as THREE from 'three'

/** Shared visual state. A single object per value: the environment writes it, all materials read it. */
export const U = {
  uTime: { value: 0 },
  /** 0 day, 1 dead of night. Turns on windows, street lamps and signs. */
  uNight: { value: 0 },
  /** 0 dry, 1 puddles. */
  uWet: { value: 0 },
  uWind: { value: new THREE.Vector2(0.6, 0.2) },
  /** 1 with power, 0 in a blackout. */
  uPower: { value: 1 },
  /** Artificial light map seen from above, centered on the player. */
  uLightMap: { value: null as THREE.Texture | null },
  /** xy = minimum corner in meters, z = 1/size, w = intensity. */
  uLightRect: { value: new THREE.Vector4(0, 0, 1 / 256, 0) },
  /** Planar reflection of the wet ground. */
  uReflect: { value: null as THREE.Texture | null },
  uReflectOn: { value: 0 },
  /** Camera the reflection was drawn with: allows using it in the next frame too. */
  uReflectFrom: { value: new THREE.Matrix4() },
  /** Whatever covers the player becomes transparent: xyz = player's chest in world meters, w = 1 on. */
  uReveal: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uHaze: { value: new THREE.Color('#aebfca') },
  uHazeDensity: { value: 0.00035 },
}

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]
/** Every custom onBeforeCompile must call this first. Materials without their own hook already inherit it. */
export function shareUniforms(shader: Shader): void { Object.assign(shader.uniforms, U) }
THREE.Material.prototype.onBeforeCompile = function (shader) { shareUniforms(shader) }
