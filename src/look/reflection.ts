import * as THREE from 'three'
import type { Quality } from '../core/types'
import { U } from '../core/uniforms'
import { Pass, target } from './fullscreen'
import { layerOf } from './lens'

/** Capa para objetos que no hace falta ver en el agua. La cámara principal la ve; la del reflejo no. */
export const NO_REFLECT = 1

const SCALE: Record<Quality, number> = { alta: 0.4, media: 0.36, baja: 0.3, minima: 0.3 }
const REACH: Record<Quality, number> = { alta: 130, media: 100, baja: 70, minima: 70 }

// La cámara espejada es una rotación, no una simetría: la imagen sale invertida en x y acá se endereza.
// El asfalto alarga las luces en vertical, por eso el desenfoque es alto y angosto.
const BLUR = /* glsl */ `
varying vec2 vUv; uniform sampler2D uSrc; uniform vec2 uPx;
void main() {
  vec2 uv = vec2(1.0 - vUv.x, vUv.y);
  vec3 s = texture2D(uSrc, uv).rgb * 0.24;
  s += (texture2D(uSrc, uv + vec2(0.0, uPx.y * 1.4)).rgb + texture2D(uSrc, uv - vec2(0.0, uPx.y * 1.4)).rgb) * 0.2;
  s += (texture2D(uSrc, uv + vec2(uPx.x, uPx.y * 3.3)).rgb + texture2D(uSrc, uv - vec2(uPx.x, uPx.y * 3.3)).rgb) * 0.11;
  s += (texture2D(uSrc, uv + vec2(-uPx.x, uPx.y * 5.4)).rgb + texture2D(uSrc, uv - vec2(-uPx.x, uPx.y * 5.4)).rgb) * 0.07;
  gl_FragColor = vec4(min(s, vec3(40.0)), 1.0);
}`

export class Reflection {
  private camera = new THREE.PerspectiveCamera()
  private raw = target(4, 4)
  private soft = target(4, 4, { mips: true })
  private blur = new Pass(BLUR, { uSrc: { value: this.raw.texture as THREE.Texture }, uPx: { value: new THREE.Vector2() } })
  private axis = { x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3() }

  constructor() {
    this.raw.depthBuffer = true
    this.camera.matrixAutoUpdate = false
    this.camera.layers.enable(layerOf('mirror'))
    U.uReflect.value = this.soft.texture
  }
  resize(w: number, h: number, quality: Quality) {
    const [a, b] = [Math.round(w * SCALE[quality]), Math.round(h * SCALE[quality])]
    if (this.raw.width === a && this.raw.height === b) return
    this.raw.setSize(a, b)
    this.soft.setSize(a, b)
    this.blur.u.uPx.value.set(1 / a, 1 / b)
  }
  aim(main: THREE.PerspectiveCamera, quality: Quality): THREE.Camera {
    const { x, y, z } = this.axis
    main.matrixWorld.extractBasis(x, y, z)
    x.y *= -1; y.y *= -1; z.y *= -1
    const c = this.camera
    c.matrixWorld.makeBasis(x.negate(), y, z).setPosition(main.position.x, -main.position.y, main.position.z)
    c.matrixWorldInverse.copy(c.matrixWorld).invert()
    c.matrixWorldAutoUpdate = false
    Object.assign(c, { fov: main.fov, aspect: main.aspect, near: main.near, far: REACH[quality] + main.position.y, zoom: main.zoom })
    // Sin plano oblicuo: arruina el descarte por distancia y triplica el costo. El piso mira hacia arriba y desde abajo no se dibuja.
    c.updateProjectionMatrix()
    return c
  }
  /** Dibuja solo las capas dadas: arma los estados de placa de este destino. */
  warm(r: THREE.WebGLRenderer, scene: THREE.Scene, main: THREE.PerspectiveCamera) {
    const { layers } = this.camera
    const old = layers.mask
    layers.mask = main.layers.mask
    this.aim(main, 'alta')
    this.render(r, scene, main)
    layers.mask = old
  }
  render(r: THREE.WebGLRenderer, scene: THREE.Scene, main: THREE.PerspectiveCamera) {
    U.uReflectFrom.value.multiplyMatrices(main.projectionMatrix, main.matrixWorldInverse)
    U.uReflectOn.value = 0
    const reveal = U.uReveal.value.w
    U.uReveal.value.w = 0
    r.setRenderTarget(this.raw)
    r.clear()
    r.render(scene, this.camera)
    U.uReveal.value.w = reveal
    this.blur.draw(r, this.soft)
    U.uReflectOn.value = 1
  }
}
