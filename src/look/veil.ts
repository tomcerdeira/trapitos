import * as THREE from 'three'
import { NO_REFLECT } from './reflection'

// Opaque things use their alpha as MSAA coverage, so the hole around the player is smooth and without recompiling materials.
// Transparent things truly blend: an empty object drawn first in their list turns coverage off.

export class Veil {
  readonly root = new THREE.Group()

  constructor(private r: THREE.WebGLRenderer) {
    const gate = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false }))
    gate.frustumCulled = false
    gate.layers.set(NO_REFLECT)
    gate.onBeforeRender = () => this.off()
    this.root.renderOrder = -1e9
    this.root.name = 'velo'
    this.root.add(gate)
  }
  /** A custom material with alphaToCoverage would make three turn the state off for those that follow: until off() that request is ignored. */
  on() {
    const gl = this.r.getContext()
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE)
    gl.disable = (cap) => { if (cap !== gl.SAMPLE_ALPHA_TO_COVERAGE) WebGL2RenderingContext.prototype.disable.call(gl, cap) }
  }
  off() {
    const gl = this.r.getContext()
    Reflect.deleteProperty(gl, 'disable')
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE)
  }
}
