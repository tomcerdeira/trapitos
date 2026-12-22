import * as THREE from 'three'
import { Pass } from './fullscreen'
import { type Sky, SKY_LOOKUP } from './sky'

// Environment for reflections and ambient light. PMREMGenerator does it all at once with a minimum side of 256: here it is split into pieces per frame.

const SIZE = 128
const LODS = 5 // from 128 to 8 per side, the same ladder three expects
const STEPS = 6 + 6 * LODS

const FACE = /* glsl */ `
varying vec2 vUv; uniform int uFace;
vec3 faceDir() {
  vec2 p = vUv * 2.0 - 1.0;
  if (uFace == 0) return vec3(1.0, -p.y, -p.x);
  if (uFace == 1) return vec3(-1.0, -p.y, p.x);
  if (uFace == 2) return vec3(p.x, 1.0, p.y);
  if (uFace == 3) return vec3(p.x, -1.0, -p.y);
  if (uFace == 4) return vec3(p.x, -p.y, 1.0);
  return vec3(-p.x, -p.y, -1.0);
}`

const SOURCE = /* glsl */ `
${FACE}
uniform vec3 uSunDir, uFacadeSun, uFacadeSky, uGround, uHaze; uniform float uCanyon, uNight, uPower;
${SKY_LOOKUP}
float h1(float x) { return fract(sin(x * 91.7) * 4375.5); }
void main() {
  vec3 d = normalize(faceDir());
  vec3 s = vec3(d.x, max(d.y, 0.0), d.z);
  vec4 c = skyClouds(s);
  vec3 col = skyGas(s) * c.a + c.rgb + skyFlash(s, 1.0 - c.a);
  float az = (atan(d.z, d.x) / 6.2831853 + 0.5) * 26.0, id = floor(az);
  float tall = (0.16 + 0.34 * h1(id + 1.0)) * uCanyon;
  float el = asin(d.y);
  if (el < tall && el > 0.0) {
    float facing = max(dot(-normalize(d.xz), uSunDir.xz), 0.0);
    vec3 wall = (uFacadeSky + uFacadeSun * facing * smoothstep(0.02, 0.3, el)) * (0.55 + 0.9 * h1(id + 5.0));
    vec2 w = vec2(fract(az * 5.0), fract(el * 34.0));
    float pane = step(0.3, w.x) * step(0.35, w.y);
    wall *= 1.0 - 0.45 * pane;
    wall += vec3(1.0, 0.66, 0.34) * pane * step(0.62, h1(floor(az * 5.0) + floor(el * 34.0) * 57.0)) * uNight * uPower * 0.2;
    col = mix(uHaze, wall, 0.93);
  }
  col = mix(col, uGround, smoothstep(0.0, -0.05, d.y));
  gl_FragColor = vec4(min(col, vec3(24.0)), 1.0);
}`

const FILTER = /* glsl */ `
${FACE}
uniform samplerCube uSource; uniform float uRough;
void main() {
  vec3 n = normalize(faceDir());
  if (uRough < 0.01) { gl_FragColor = vec4(textureLod(uSource, n, 0.0).rgb, 1.0); return; }
  vec3 x = normalize(cross(abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), n)), y = cross(n, x);
  float a2 = pow(uRough, 4.0); vec3 sum = vec3(0.0); float w = 0.0;
  for (int i = 0; i < 48; i++) {
    float u = (float(i) + 0.5) / 48.0, phi = float(i) * 2.399963;
    float ct = sqrt((1.0 - u) / (1.0 + (a2 - 1.0) * u)), st = sqrt(1.0 - ct * ct);
    vec3 h = x * cos(phi) * st + y * sin(phi) * st + n * ct;
    vec3 l; float k;
    if (uRough > 0.99) { float r = sqrt(u); l = x * cos(phi) * r + y * sin(phi) * r + n * sqrt(1.0 - u); k = 1.0; }
    else { l = 2.0 * dot(n, h) * h - n; k = dot(n, l); }
    if (k <= 0.0) continue;
    float den = ct * ct * (a2 - 1.0) + 1.0, pdf = uRough > 0.99 ? dot(n, l) / 3.14159 : a2 / (3.14159 * den * den) * 0.25;
    float lod = clamp(0.5 * log2(6.0 * ${SIZE * SIZE}.0 / (48.0 * pdf * 12.566)) + 0.8, 0.0, 6.0);
    sum += textureLod(uSource, l, lod).rgb * k; w += k;
  }
  gl_FragColor = vec4(sum / w, 1.0);
}`

function filtered(): THREE.WebGLCubeRenderTarget {
  const t = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false })
  for (let i = 0; i < LODS; i++) t.texture.mipmaps.push({ width: SIZE >> i, height: SIZE >> i } as never)
  Object.assign(t.texture, { isPMREMTexture: true })
  return t
}

export class Environment {
  readonly u
  private source = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, depthBuffer: false })
  // A single target: changing textures would force three to recompute every material's program.
  private map = filtered()
  private step = 0
  private sourcePass
  private filterPass = new Pass(FILTER, { uFace: { value: 0 }, uRough: { value: 0 }, uSource: { value: this.source.texture as THREE.Texture } })

  constructor(sky: Sky) {
    this.u = { uFacadeSun: { value: new THREE.Color() }, uFacadeSky: { value: new THREE.Color() }, uGround: { value: new THREE.Color() }, uCanyon: { value: 1 } }
    this.sourcePass = new Pass(SOURCE, { ...sky.shared, ...this.u, uFace: { value: 0 } })
  }
  get texture(): THREE.Texture { return this.map.texture }

  private advance(r: THREE.WebGLRenderer) {
    const s = this.step
    if (s < 6) {
      this.sourcePass.u.uFace.value = s
      this.sourcePass.draw(r, this.source, s)
    } else {
      const [face, lod] = [(s - 6) % 6, Math.floor((s - 6) / 6)]
      const t = this.map
      this.filterPass.u.uFace.value = face
      this.filterPass.u.uRough.value = 1 - Math.sqrt(1 - lod / (LODS - 1))
      t.viewport.set(0, 0, SIZE >> lod, SIZE >> lod)
      this.filterPass.draw(r, t, face, lod)
    }
    this.step = (s + 1) % STEPS
  }
  /** Rebuilds some faces per frame, round robin. */
  update(r: THREE.WebGLRenderer, faces: number) { for (let i = 0; i < faces; i++) this.advance(r) }
  snap(r: THREE.WebGLRenderer) { this.step = 0; this.update(r, STEPS) }
}
