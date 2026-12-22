import * as THREE from 'three'

/** Manchas de luz o de humo: un solo dibujo para todas. */
export class Sprites {
  readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private n = 0
  private readonly pos: THREE.BufferAttribute
  private readonly col: THREE.BufferAttribute
  constructor(private cap: number, glow: boolean) {
    const g = new THREE.BufferGeometry()
    this.pos = new THREE.BufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)
    this.col = new THREE.BufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('position', this.pos)
    g.setAttribute('tone', this.col)
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { uTall: { value: 720 } },
      vertexShader: `attribute vec4 tone; attribute float size; varying vec4 vTone; uniform float uTall;
void main() { vTone = tone; vec4 mv = modelViewMatrix * vec4(position.xyz, 1.0); mv.xyz *= 1.0 - ${glow ? '0.12' : '0.0'} / max(1.0, -mv.z); gl_Position = projectionMatrix * mv;
gl_PointSize = min(240.0, size * uTall * projectionMatrix[1][1] / gl_Position.w); }`,
      fragmentShader: `varying vec4 vTone;
void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
float a = ${glow ? 'pow(1.0 - d, 3.0) + 0.9 * smoothstep(0.22, 0.05, d)' : 'pow(1.0 - d * d, 1.5)'};
gl_FragColor = vec4(vTone.rgb${glow ? ' * a' : ''}, ${glow ? '1.0' : 'vTone.a * a'});
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    }))
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(cap), 1).setUsage(THREE.DynamicDrawUsage))
    this.points.frustumCulled = false
    this.points.renderOrder = 4
    this.points.onBeforeRender = (r) => { const t = r.getRenderTarget(); this.points.material.uniforms.uTall.value = (t ? t.height : r.domElement.height) / 2 }
  }
  begin() { this.n = 0 }
  add(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a = 1) {
    if (this.n >= this.cap) return
    this.pos.setXYZW(this.n, x, y, z, 1)
    this.col.setXYZW(this.n, r, g, b, a)
    ;(this.points.geometry.attributes.size as THREE.BufferAttribute).setX(this.n, size)
    this.n++
  }
  end() {
    const g = this.points.geometry
    g.setDrawRange(0, this.n)
    this.points.visible = this.n > 0
    for (const k of ['position', 'tone', 'size']) g.attributes[k].needsUpdate = true
  }
}
