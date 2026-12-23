import * as THREE from 'three'
import { trim } from '../look/trim'
import { shareUniforms } from '../core/uniforms'
import type { Baked, Track } from './bake'

/** A color and how much it tints: 0 leaves the original clothes. One more on the shirt is the home team's band across the chest; on the pants, shorts and socks. */
export type Dye = readonly [number, number, number, number]
export const NO_DYE: Dye = [0, 0, 0, 0]
/** Color of that band, and how much it slants (meters up per meter to the left). */
export const BAND = { value: new THREE.Vector4() }
export interface Dress { shirt: Dye; pants: Dye; hair: Dye }

/** Which cycle is playing and which one it comes from. */
export interface Playing { track: Track; at: number; prev: Track | null; prevAt: number; mix: number }

const PARS = /* glsl */`
uniform highp sampler2D uBones;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 iNow;
attribute vec4 iPrev;
attribute vec4 iShirt;
attribute vec4 iPants;
attribute vec4 iHair;
attribute vec2 aHigh;
varying vec2 vHigh;
varying vec4 vShirt;
varying vec4 vPants;
varying vec4 vHair;
varying float vFade;
mat3x4 boneRow(int row, int b) { return mat3x4(texelFetch(uBones, ivec2(b * 3, row), 0), texelFetch(uBones, ivec2(b * 3 + 1, row), 0), texelFetch(uBones, ivec2(b * 3 + 2, row), 0)); }
mat3x4 boneMix(vec3 a, int b) { return boneRow(int(a.x), b) * (1.0 - a.z) + boneRow(int(a.y), b) * a.z; }
mat3x4 folk() {
  mat3x4 m = mat3x4(0.0);
  for (int i = 0; i < 4; i++) {
    float w = skinWeight[i];
    if (w < 0.004) continue;
    int b = int(skinIndex[i] + 0.5);
    mat3x4 k = boneMix(iNow.xyz, b);
    if (iNow.w > 0.001) k = k * (1.0 - iNow.w) + boneMix(iPrev.xyz, b) * iNow.w;
    m += k * w;
  }
  return m;
}
`
const vertex = (src: string) => src
  .replace('void main() {', `${PARS}\nvoid main() {\nmat3x4 folkM = folk();\nvShirt = iShirt; vPants = iPants; vHair = iHair; vFade = iPrev.w; vHigh = aHigh;`)
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(vec4(objectNormal, 0.0) * folkM);')
  .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.0) * folkM;')
/** Dithered fade-in: without transparency nothing needs sorting. */
const FADE = /* glsl */`if (vFade < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vFade) discard;`
const FRAG = /* glsl */`
uniform sampler2D uMask;
uniform vec3 uMean;
uniform float uFlood;
uniform vec4 uBand;
varying vec2 vHigh;
varying vec4 vShirt;
varying vec4 vPants;
varying vec4 vHair;
varying float vFade;
vec3 dye(vec3 base, vec4 d, float mean, float mask) {
  float l = dot(base, vec3(0.2126, 0.7152, 0.0722)) / mean;
  return mix(base, d.rgb * clamp(0.18 + 0.82 * l, 0.0, 1.9), d.a * mask);
}
`

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
blank.needsUpdate = true

/** Mean luminance of each garment: with it tinting keeps wrinkles and shadows. */
function means(color: THREE.Texture | null, mask: THREE.Texture | null): THREE.Vector3 {
  const out = new THREE.Vector3(0.2, 0.2, 0.2)
  if (!color || !mask) return out
  const read = (t: THREE.Texture) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(t.image as CanvasImageSource, 0, 0, 96, 96); return g.getImageData(0, 0, 96, 96).data }
  const [c, m] = [read(color), read(mask)]
  const lin = (v: number) => (v / 255) ** 2.2
  const sums = [0, 0, 0]
  const count = [0, 0, 0]
  for (let i = 0; i < c.length; i += 4) for (let k = 0; k < 3; k++) if (m[i + k] > 200) { sums[k] += lin(c[i]) * 0.2126 + lin(c[i + 1]) * 0.7152 + lin(c[i + 2]) * 0.0722; count[k]++ }
  return out.fromArray(sums.map((s, k) => Math.max(0.012, count[k] ? s / count[k] : 0.2)))
}

function materials(b: Baked, flood: { value: number }) {
  const mask = b.source.emissiveMap ?? blank
  const uniforms = { uBones: { value: b.texture }, uMask: { value: mask }, uMean: { value: means(b.source.map, b.source.emissiveMap) }, uFlood: flood, uBand: BAND }
  const m = new THREE.MeshStandardMaterial({ map: b.source.map, normalMap: b.source.normalMap, normalScale: b.source.normalScale.clone(), roughness: b.source.roughness, metalness: 0, alphaTest: b.source.alphaTest, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = vertex(s.vertexShader)
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${FRAG}\nvoid main() {\n${FADE}`).replace('#include <map_fragment>', `#include <map_fragment>
      vec3 prendas = texture2D(uMask, vMapUv).rgb;
      vec4 shirt = vShirt, pants = vPants;
      if (shirt.a > 1.0) { shirt.a -= 1.0; float band = vHigh.x - uBand.w * vHigh.y; if (band > 1.14 && band < 1.32) shirt.rgb = uBand.rgb; }
      if (pants.a > 1.0) { pants.a -= 1.0; pants.rgb = vHigh.x > 0.6 ? pants.rgb : vHigh.x > 0.42 ? vec3(0.4, 0.21, 0.13) : vShirt.rgb; }
      diffuseColor.rgb = dye(diffuseColor.rgb, shirt, uMean.x, prendas.r);
      diffuseColor.rgb = dye(diffuseColor.rgb, pants, uMean.y, prendas.g);
      diffuseColor.rgb = dye(diffuseColor.rgb, vHair, uMean.z, prendas.b);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFlood;')
      // Hair and cap are matte: with the sun head-on the grazing shine turned them gray.
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      float mate = max(prendas.b, step(0.5, vMapUv.y));
      material.specularColor *= 1.0 - 0.8 * mate;
      material.specularF90 *= 1.0 - 0.9 * mate;`)
  }
  m.customProgramCacheKey = () => 'gente'
  // Loose strands cast no shadow: they shadowed each other and left threads of sun on each edge.
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: b.source.map, alphaTest: b.source.alphaTest, side: THREE.DoubleSide })
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); s.vertexShader = vertex(s.vertexShader); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.y > 0.5 && vMapUv.x < 0.5) discard;') }
  depth.customProgramCacheKey = () => 'gente-sombra'
  return { m, depth }
}

const FIELDS = ['iNow', 'iPrev', 'iShirt', 'iPants', 'iHair'] as const

class Layer {
  readonly mesh: THREE.InstancedMesh
  private data: Record<(typeof FIELDS)[number], THREE.InstancedBufferAttribute>
  n = 0
  constructor(geometry: THREE.BufferGeometry, mat: { m: THREE.Material; depth: THREE.Material }, private room: number) {
    const g = new THREE.BufferGeometry()
    g.setIndex(geometry.index)
    for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight', 'aHigh']) if (geometry.attributes[k]) g.setAttribute(k, geometry.attributes[k])
    this.data = Object.fromEntries(FIELDS.map((k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return [k, a] })) as typeof this.data
    this.mesh = new THREE.InstancedMesh(g, mat.m, room)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.customDepthMaterial = mat.depth
    this.mesh.castShadow = this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.visible = false
    trim(this.mesh, () => 2.4)
  }
  add(m: THREE.Matrix4, p: Playing, d: Dress, fade: number) {
    if (this.n >= this.room) return
    const i = this.n++
    this.mesh.setMatrixAt(i, m)
    const [a, b, c] = rowsAt(p.track, p.at)
    this.data.iNow.setXYZW(i, a, b, c, p.prev ? p.mix : 0)
    const [e, f, g] = p.prev ? rowsAt(p.prev, p.prevAt) : [a, b, c]
    this.data.iPrev.setXYZW(i, e, f, g, fade)
    this.data.iShirt.setXYZW(i, ...d.shirt)
    this.data.iPants.setXYZW(i, ...d.pants)
    this.data.iHair.setXYZW(i, ...d.hair)
  }
  flush() {
    this.mesh.count = this.n
    this.mesh.visible = this.n > 0
    if (this.n) for (const a of [this.mesh.instanceMatrix, ...FIELDS.map((k) => this.data[k])]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true }
    this.n = 0
  }
}

function rowsAt(t: Track, at: number): [number, number, number] {
  const f = t.once ? Math.min(at, 0.9999) * (t.frames - 1) : (((at % 1) + 1) % 1) * t.frames
  const i = Math.min(t.frames - 1, Math.floor(f))
  return [t.row + i, t.row + (t.once ? Math.min(i + 1, t.frames - 1) : (i + 1) % t.frames), f - Math.floor(f)]
}

/** All copies of a character: two draw calls at most. */
export class Batch {
  readonly near: Layer
  readonly far: Layer
  constructor(readonly baked: Baked, room: number, flood = { value: 0 }) {
    const mat = materials(baked, flood)
    this.near = new Layer(baked.near, mat, room)
    this.far = baked.far === baked.near ? this.near : new Layer(baked.far, mat, room)
  }
  get meshes() { return this.near === this.far ? [this.near.mesh] : [this.near.mesh, this.far.mesh] }
  flush() { this.near.flush(); if (this.far !== this.near) this.far.flush() }
}
