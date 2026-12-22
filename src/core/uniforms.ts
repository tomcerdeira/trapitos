import * as THREE from 'three'

/** Estado visual compartido. Un solo objeto por valor: lo escribe el entorno, lo leen todos los materiales. */
export const U = {
  uTime: { value: 0 },
  /** 0 de día, 1 de noche cerrada. Prende ventanas, faroles y carteles. */
  uNight: { value: 0 },
  /** 0 seco, 1 charcos. */
  uWet: { value: 0 },
  uWind: { value: new THREE.Vector2(0.6, 0.2) },
  /** 1 con luz, 0 en un apagón. */
  uPower: { value: 1 },
  /** Mapa de luz artificial visto desde arriba, centrado en el jugador. */
  uLightMap: { value: null as THREE.Texture | null },
  /** xy = esquina mínima en metros, z = 1/tamaño, w = intensidad. */
  uLightRect: { value: new THREE.Vector4(0, 0, 1 / 256, 0) },
  /** Reflejo plano del suelo mojado. */
  uReflect: { value: null as THREE.Texture | null },
  uReflectOn: { value: 0 },
  /** Cámara con que se dibujó el reflejo: deja usarlo también en el cuadro siguiente. */
  uReflectFrom: { value: new THREE.Matrix4() },
  /** Lo que tapa al jugador se vuelve transparente: xyz = pecho del jugador en metros de mundo, w = 1 prendido. */
  uReveal: { value: new THREE.Vector4(0, 0, 0, 0) },
  uSunDir: { value: new THREE.Vector3(0.4, 0.5, 0.3) },
  uSunColor: { value: new THREE.Color(1, 1, 1) },
  uHaze: { value: new THREE.Color('#aebfca') },
  uHazeDensity: { value: 0.00035 },
}

type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]
/** Todo onBeforeCompile propio tiene que llamar a esto primero. Los materiales sin gancho propio ya lo heredan. */
export function shareUniforms(shader: Shader): void { Object.assign(shader.uniforms, U) }
THREE.Material.prototype.onBeforeCompile = function (shader) { shareUniforms(shader) }
