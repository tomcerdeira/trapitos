import * as THREE from 'three'
import { trim } from '../look/trim'
import { shareUniforms } from '../core/uniforms'
import type { Baked, Track } from './bake'

export type Dye = readonly [number, number, number, number]
export const NO_DYE: Dye = [0, 0, 0, 0]
export const BAND = { value: new THREE.Vector4() }
export interface Dress { shirt: Dye; pants: Dye; hair: Dye; gloves?: boolean; face?: number }

export interface Playing { gaze?: number; track: Track; at: number; prev: Track | null; prevAt: number; mix: number }

const PARS = /* glsl */`
uniform highp sampler2D uBones;
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 iNow;
attribute vec4 iPrev;
attribute vec4 iShirt;
attribute vec4 iPants;
attribute vec4 iHair;
attribute vec4 iFace;
attribute vec4 aHigh;
uniform float uTime;
varying vec2 vHigh;
varying vec4 vShirt;
varying vec4 vPants;
varying vec4 vHair;
varying float vFade;
varying float vSkin;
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
  .replace('void main() {', `${PARS}\nvoid main() {\nmat3x4 folkM = folk();\nvShirt = iShirt; vPants = iPants; vHair = iHair; vFade = iPrev.w; vHigh = aHigh.xy;
float kind = floor(iHair.a / 8.0);
vHair.a -= kind * 8.0;
if (vHair.a > 2.0) vHair.a -= 4.0; else vHigh.x = max(vHigh.x, 0.0);
vSkin = kind < 0.5 ? 1.0 : kind < 1.5 ? 0.8 : kind < 2.5 ? 1.1 : 0.9;`)
  .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(vec4(objectNormal, 0.0) * folkM);')
  .replace('#include <begin_vertex>', 'vec3 transformed = vec4(position, 1.0) * folkM;')
const FADE = /* glsl */`if (vFade < 0.999 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > vFade) discard;`
const FRAG = /* glsl */`
uniform sampler2D uMask;
uniform vec2 uMean;
uniform float uFlood;
uniform vec4 uBand;
varying vec2 vHigh;
varying vec4 vShirt;
varying vec4 vPants;
varying vec4 vHair;
varying float vFade;
varying float vSkin;
vec3 dye(vec3 base, vec4 d, float mean, float mask) {
  float l = dot(base, vec3(0.2126, 0.7152, 0.0722)) / mean;
  return mix(base, d.rgb * clamp(0.18 + 0.82 * l, 0.0, 1.9), d.a * mask);
}
vec3 dyeHair(vec3 base, vec4 d, float mask, float around) {
  float l = max(sqrt(dot(base, vec3(0.2126, 0.7152, 0.0722))) / max(around, 0.05), 0.6);
  return mix(base, d.rgb * (1.0 - 0.42 * d.g) * min(l * (0.4 + 0.6 * l), 1.6), d.a * mask);
}
`

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
blank.needsUpdate = true

function means(color: THREE.Texture | null, mask: THREE.Texture | null): THREE.Vector2 {
  const out = new THREE.Vector2(0.2, 0.2)
  if (!color || !mask) return out
  const read = (t: THREE.Texture) => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(t.image as CanvasImageSource, 0, 0, 96, 96); return g.getImageData(0, 0, 96, 96).data }
  const [c, m] = [read(color), read(mask)]
  const lin = (v: number) => (v / 255) ** 2.2
  const sums = [0, 0]
  const count = [0, 0]
  for (let i = 0; i < c.length; i += 4) for (let k = 0; k < 2; k++) if (m[i + k] > 200) { sums[k] += lin(c[i]) * 0.2126 + lin(c[i + 1]) * 0.7152 + lin(c[i + 2]) * 0.0722; count[k]++ }
  return out.fromArray(sums.map((s, k) => Math.max(0.012, count[k] ? s / count[k] : 0.2)))
}

function materials(b: Baked, flood: { value: number }) {
  const motion = b.tracks.has('habla') ? /* glsl */`
    if (aHigh.x > 1.4) {
      if (abs(iFace.x) > 0.005) {
        float yaw = iFace.x * smoothstep(1.4, 1.55, aHigh.x);
        float c = cos(yaw), s = sin(yaw);
        transformed.xz = mat2(c, -s, s, c) * transformed.xz;
      }
      if (kind > 0.5) {
        vec2 f = vec2(abs(uv.x * 512.0 - 384.0), uv.y * 512.0);
        vec3 shape = kind < 1.5 ? vec3(0.007, 0.002, 0.0) : kind < 2.5 ? vec3(-0.004, 0.006, 0.006) : vec3(0.002, -0.004, -0.004);
        transformed += objectNormal * dot(shape, 1.0 - smoothstep(vec3(4.0, 0.0, 0.0), vec3(20.0, 8.0, 13.0), vec3(length(f - vec2(27.0, 92.0)), length(f - vec2(0.0, 86.0)), length(f - vec2(0.0, 122.0)))));
      }
      if (aHigh.z != 0.0) {
        float phase = fract(uTime * 0.27 + iShirt.g + iHair.r * 7.0 + iFace.w);
        transformed.y += aHigh.z * (1.0 - smoothstep(0.0, 0.026, abs(phase - 0.5)));
      }
      transformed.y += aHigh.w * iFace.z * (0.5 + 0.5 * sin(uTime * 26.0 + iFace.w * 6.28));
      if (iFace.y != 0.0) {
        vec2 face = uv * 512.0;
        float corner = length(vec2(abs(face.x - 384.0) - 13.0, face.y - 103.0));
        float brow = length(vec2(abs(face.x - 384.0) - 9.0, face.y - 64.0));
        transformed.y += iFace.y * (0.007 * (1.0 - smoothstep(0.0, 12.0, corner)) + 0.005 * (1.0 - smoothstep(0.0, 8.0, brow)));
      }
    }
  ` : ''
  const mask = b.hair ?? blank
  const uniforms = { uBones: { value: b.texture }, uMask: { value: mask }, uMean: { value: means(b.source.map, b.source.emissiveMap) }, uFlood: flood, uBand: BAND }
  const m = new THREE.MeshStandardMaterial({ map: b.source.map, normalMap: b.source.normalMap, normalScale: b.source.normalScale.clone(), roughness: b.source.roughness, metalness: 0, alphaTest: b.source.alphaTest, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = vertex(s.vertexShader).replace('#include <project_vertex>', motion + '\n#include <project_vertex>')
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${FRAG}\nvoid main() {\n${FADE}`).replace('#include <map_fragment>', `#include <map_fragment>
      vec4 prendas = texture2D(uMask, vMapUv);
      vec4 shirt = vShirt, pants = vPants;
      if (shirt.a > 1.0) { shirt.a -= 1.0; float band = vHigh.x - uBand.w * vHigh.y; if (band > 1.14 && band < 1.32) shirt.rgb = uBand.rgb; }
      if (pants.a > 1.0) { pants.a -= 1.0; pants.rgb = vHigh.x > 0.6 ? pants.rgb : vHigh.x > 0.42 ? vec3(0.4, 0.21, 0.13) : vShirt.rgb; }
      diffuseColor.rgb *= mix(vSkin, 1.0, min(1.0, prendas.r + prendas.g + prendas.b));
      diffuseColor.rgb = dye(diffuseColor.rgb, shirt, uMean.x, prendas.r);
      diffuseColor.rgb = dye(diffuseColor.rgb, pants, uMean.y, prendas.g);
      if (vHigh.x < -0.5) diffuseColor.rgb = vec3(0.022, 0.023, 0.026);
      diffuseColor.rgb = dyeHair(diffuseColor.rgb, vHair, prendas.b, prendas.a);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (!gl_FrontFacing && prendas.b > 0.5) normal = -normal;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uFlood;')
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      float mate = max(prendas.b, step(0.5, vMapUv.y));
      material.specularColor *= 1.0 - 0.8 * mate;
      material.specularF90 *= 1.0 - 0.9 * mate;`)
  }
  m.customProgramCacheKey = () => motion ? 'gente' : 'perro'
  // Loose strands cast no shadow: they shadowed each other and left threads of sun on each edge.
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: b.source.map, alphaTest: b.source.alphaTest, side: THREE.DoubleSide })
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); s.vertexShader = vertex(s.vertexShader); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (vMapUv.y > 0.5 && vMapUv.x < 0.5) discard;') }
  depth.customProgramCacheKey = () => 'gente-sombra'
  return { m, depth }
}

const FIELDS = ['iNow', 'iPrev', 'iShirt', 'iPants', 'iHair', 'iFace'] as const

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
    this.data.iHair.setXYZW(i, d.hair[0], d.hair[1], d.hair[2], d.hair[3] + (d.gloves ? 4 : 0) + (d.face ?? 0) * 8)
    const mood = p.track.expression ?? 0
    const expression = p.prev ? THREE.MathUtils.lerp(mood, p.prev.expression ?? 0, p.mix) : mood
    this.data.iFace.setXYZW(i, p.gaze ?? 0, expression, p.track.speaking ? 1 : 0, i * 0.39)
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
