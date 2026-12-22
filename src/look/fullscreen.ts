import * as THREE from 'three'

const VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`
const triangle = new THREE.BufferGeometry()
triangle.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
triangle.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2))
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

/** Todos los pases creados, para compilarlos antes de jugar. */
export const passes: Pass<Record<string, THREE.IUniform>>[] = []

/** Un shader sobre toda la pantalla. */
export class Pass<T extends Record<string, THREE.IUniform>> {
  readonly material: THREE.ShaderMaterial
  readonly u: T
  private mesh: THREE.Mesh
  constructor(fragmentShader: string, uniforms: T, blending: THREE.Blending = THREE.NoBlending) {
    this.material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, blending, depthTest: false, depthWrite: false })
    this.u = uniforms
    this.mesh = new THREE.Mesh(triangle, this.material)
    this.mesh.frustumCulled = false
    passes.push(this)
  }
  draw(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null, face = 0, lod = 0) {
    r.setRenderTarget(target, face, lod)
    r.render(this.mesh, camera)
  }
  dispose() { passes.splice(passes.indexOf(this), 1); this.material.dispose() }
  /** Pide el programa sin esperarlo. El destino cuenta: el lienzo lleva otra conversión de color. */
  compile(r: THREE.WebGLRenderer, target: THREE.WebGLRenderTarget | null) { r.setRenderTarget(target); r.compile(this.mesh, camera) }
}

export interface TargetOptions { type?: THREE.TextureDataType; format?: THREE.PixelFormat; filter?: THREE.MagnificationTextureFilter; mips?: boolean }
export function target(w: number, h: number, o: TargetOptions = {}): THREE.WebGLRenderTarget {
  const filter = o.filter ?? THREE.LinearFilter
  return new THREE.WebGLRenderTarget(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)), {
    type: o.type ?? THREE.HalfFloatType, format: o.format ?? THREE.RGBAFormat, magFilter: filter,
    minFilter: o.mips ? THREE.LinearMipmapLinearFilter : filter, generateMipmaps: o.mips ?? false, depthBuffer: false,
  })
}
