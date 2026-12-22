import * as THREE from 'three'
import type { Quality } from '../core/types'
import { ATMOSPHERE, SKY_MAP } from './atmosphere'
import { Clouds } from './clouds'
import { Pass, target } from './fullscreen'
import { HAZE_GLSL } from './patch'
import { skyPower } from './sun'

export interface SkyState {
  sun: THREE.Vector3
  moon: THREE.Vector3
  night: number
  /** Cobertura de nubes, 0 a 1. */
  cover: number
  /** 0 nubes sueltas, 1 capa de tormenta. */
  storm: number
  turbidity: number
  /** Kilómetros que corrió el viento. */
  drift: THREE.Vector2
}

const LUT_FRAG = /* glsl */ `
varying vec2 vUv; uniform vec3 uSun; uniform float uTurb, uNightK; uniform vec3 uSkyGain;
${ATMOSPHERE}
${SKY_MAP}
void main() {
  vec3 d = skyDir(vUv);
  float low = exp(-max(d.y, 0.0) * 5.0);
  vec3 dark = mix(vec3(0.007, 0.015, 0.036), vec3(0.036, 0.034, 0.044), low * 0.85);
  vec3 gas = skyRadiance(d, uSun, uTurb) * uSkyGain;
  gas.g = mix(gas.g, min(gas.g, (gas.r + gas.b) * 0.5), low * (1.0 - 0.75 * smoothstep(0.2, 0.6, uSun.y)));
  // Una sola dispersión deja el horizonte de mediodía sucio; el aire real lo devuelve celeste pálido.
  gas = mix(gas, dot(gas, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.7, 1.1, 1.85), low * 0.8 * smoothstep(0.25, 0.65, uSun.y));
  gl_FragColor = vec4(gas + dark * uNightK, 1.0);
}`

/** Color del cielo sin sol ni estrellas: lo usan la cúpula y el mapa de entorno. */
export const SKY_LOOKUP = /* glsl */ `
uniform sampler2D uLut, uCloudA, uCloudB; uniform float uCloudMix, uStorm, uFlash; uniform vec3 uFlashDir;
${SKY_MAP}
vec4 skyClouds(vec3 d) { vec2 uv = skyUv(d); return mix(textureLod(uCloudA, uv, 0.0), textureLod(uCloudB, uv, 0.0), uCloudMix); }
vec3 skyGas(vec3 d) { return textureLod(uLut, skyUv(d), 0.0).rgb; }
vec3 skyFlash(vec3 d, float cloud) { return vec3(0.6, 0.76, 1.15) * uFlash * (0.07 + 0.7 * pow(max(dot(d, uFlashDir), 0.0), 6.0)) * (0.35 + cloud); }`

const DOME_VERT = /* glsl */ `varying vec3 vDir;
void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`

const DOME_FRAG = /* glsl */ `
varying vec3 vDir;
uniform vec3 uMoonDir, uDiscColor; uniform float uNight, uTime, uBolt;
${HAZE_GLSL}
${SKY_LOOKUP}
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 stars(vec3 d) {
  vec3 a = abs(d); vec3 f = a.y > a.x && a.y > a.z ? d.xzy : a.x > a.z ? d.yzx : d.xyz;
  vec2 uv = f.xy / abs(f.z) * 95.0 + sign(f.z) * 31.0; vec2 cell = floor(uv);
  float h = h21(cell + 3.0);
  if (h < 0.82) return vec3(0.0);
  vec2 c = vec2(h21(cell + 11.0), h21(cell + 23.0)) * 0.7 + 0.15;
  float r = length(fract(uv) - c), b = pow((h - 0.82) / 0.18, 7.0);
  float tw = 0.75 + 0.25 * sin(uTime * (2.0 + 5.0 * h21(cell)) + h * 90.0);
  return mix(vec3(0.65, 0.78, 1.0), vec3(1.0, 0.82, 0.62), h21(cell + 7.0)) * smoothstep(0.11, 0.0, r) * (0.05 + b * 1.6) * tw;
}
vec3 moon(vec3 d) {
  float c = dot(d, uMoonDir);
  vec3 x = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))), y = cross(x, uMoonDir);
  vec2 p = vec2(dot(d, x), dot(d, y)) / 0.0085;
  float r2 = dot(p, p);
  vec3 halo = vec3(0.55, 0.7, 1.0) * (0.02 * pow(max(c, 0.0), 350.0) + 0.006 * pow(max(c, 0.0), 30.0));
  if (c < 0.0 || r2 > 1.0) return halo;
  vec3 n = vec3(p, sqrt(1.0 - r2));
  float lit = smoothstep(-0.05, 0.25, dot(n, normalize(vec3(-0.75, 0.3, 0.62))));
  float maria = 0.72 + 0.28 * smoothstep(0.3, 0.62, h21(floor(p * 2.6 + 9.0)) * 0.35 + 0.65 * (0.5 + 0.5 * sin(p.x * 3.7 + 1.3) * cos(p.y * 4.1 + p.x * 2.0)));
  return halo + vec3(1.0, 0.95, 0.86) * 1.5 * lit * maria * smoothstep(1.0, 0.93, r2);
}
float bolt(vec3 d) {
  float az = atan(d.z, d.x) - atan(uFlashDir.z, uFlashDir.x);
  az = mod(az + 3.1415927, 6.2831853) - 3.1415927;
  float y = d.y * 14.0 + uBolt * 71.0, path = 0.0, amp = 0.05;
  for (int i = 0; i < 5; i++) { float k = floor(y), f = fract(y); path += (mix(h21(vec2(k, uBolt)), h21(vec2(k + 1.0, uBolt)), f) - 0.5) * amp; y *= 2.1; amp *= 0.55; }
  float w = abs(az - path);
  return (smoothstep(0.0034, 0.0, w) * 40.0 + 1.4 * exp(-w * 55.0)) * smoothstep(0.42, 0.3, d.y) * smoothstep(0.0, 0.01, d.y);
}
void main() {
  vec3 d = normalize(vDir);
  vec4 cloud = skyClouds(d);
  vec3 back = skyGas(d);
  float up = smoothstep(0.0, 0.12, d.y);
  if (uNight > 0.02) back += (stars(d) * up + moon(d)) * uNight * (1.0 - uStorm);
  float disc = smoothstep(0.999965, 0.999982, dot(d, lkSunDir));
  back += uDiscColor * disc;
  vec3 col = back * cloud.a + cloud.rgb + skyFlash(d, 1.0 - cloud.a);
  if (uFlash > 0.05) col += vec3(0.8, 0.86, 1.0) * bolt(d) * uFlash;
  col = mix(col, lookHazeColor(d, 1e6), exp(-max(d.y, 0.0) * 15.0));
  gl_FragColor = vec4(min(col, vec3(160.0)), 1.0);
}`

export class Sky {
  readonly dome: THREE.Mesh
  readonly clouds: Clouds
  /** Uniforms que necesita SKY_LOOKUP. */
  readonly shared
  readonly discColor = { value: new THREE.Color() }
  readonly bolt = { value: 0 }
  private lut = target(256, 128)
  private lutPass = new Pass(LUT_FRAG, { uSun: { value: new THREE.Vector3() }, uTurb: { value: 1 }, uNightK: { value: 0 }, uSkyGain: { value: new THREE.Vector3() } })
  private lutAge = 0

  constructor(r: THREE.WebGLRenderer, readonly state: SkyState) {
    this.clouds = new Clouds(r)
    this.lut.texture.wrapS = THREE.RepeatWrapping
    this.shared = {
      uLut: { value: this.lut.texture }, uCloudA: this.clouds.out.previous, uCloudB: this.clouds.out.current, uCloudMix: this.clouds.out.blend,
      uStorm: { value: 0 }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector3(0.6, 0.3, -0.7).normalize() },
    }
    const material = new THREE.ShaderMaterial({
      vertexShader: DOME_VERT, fragmentShader: DOME_FRAG, side: THREE.BackSide, depthWrite: false,
      uniforms: { ...this.shared, uMoonDir: { value: state.moon }, uDiscColor: this.discColor, uBolt: this.bolt },
    })
    this.dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material)
    this.dome.frustumCulled = false
    this.dome.renderOrder = 900
    this.dome.name = 'cielo'
  }
  private drawLut(r: THREE.WebGLRenderer) {
    const { sun, turbidity, night } = this.state
    const u = this.lutPass.u
    u.uSun.value.copy(sun); u.uTurb.value = turbidity; u.uNightK.value = night; skyPower(sun.y, u.uSkyGain.value)
    this.lutPass.draw(r, this.lut)
  }
  update(r: THREE.WebGLRenderer, q: Quality) {
    if (this.lutAge++ % 6 === 0) this.drawLut(r)
    this.clouds.update(r, this.state, q)
  }
  snap(r: THREE.WebGLRenderer, q: Quality) {
    this.drawLut(r)
    this.clouds.snap(r, this.state, q)
  }
}
