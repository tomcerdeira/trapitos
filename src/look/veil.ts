import * as THREE from 'three'
import { NO_REFLECT } from './reflection'

// Lo opaco usa su alfa como cobertura de MSAA, así el hueco alrededor del jugador sale suave y sin recompilar materiales.
// Lo transparente mezcla de verdad: un objeto vacío que se dibuja primero en su lista apaga la cobertura.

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
  /** Un material propio con alphaToCoverage haría que three apague el estado para los que siguen: hasta off() ese pedido se ignora. */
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
