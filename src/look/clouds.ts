import * as THREE from 'three'
import type { Quality } from '../core/types'
import { ATMOSPHERE, SKY_MAP } from './atmosphere'
import { Pass, target } from './fullscreen'
import type { SkyState } from './sky'
import { skyPower } from './sun'

// Nubes con volumen: se marchan sobre un mapa de la bóveda, una franja por cuadro, y se funden de a dos mapas.

const NOISE = 64
const NOISE_FRAG = /* glsl */ `
varying vec2 vUv; uniform float uZ;
vec3 h3(vec3 p, float n) { p = mod(p, n); p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float worley(vec3 p, float n) {
  p *= n; vec3 i = floor(p), f = fract(p); float m = 1.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(x, y, z); vec3 d = o + h3(i + o, n) - f; m = min(m, dot(d, d));
  }
  return 1.0 - sqrt(m);
}
float value(vec3 p, float n) {
  p *= n; vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define C(a, b, c) h3(i + vec3(a, b, c), n).x
  return mix(mix(mix(C(0,0,0), C(1,0,0), f.x), mix(C(0,1,0), C(1,1,0), f.x), f.y), mix(mix(C(0,0,1), C(1,0,1), f.x), mix(C(0,1,1), C(1,1,1), f.x), f.y), f.z);
}
void main() {
  vec3 p = vec3(vUv, uZ);
  float v = value(p, 4.0) * 0.5 + value(p, 8.0) * 0.27 + value(p, 16.0) * 0.15 + value(p, 32.0) * 0.08;
  float w = worley(p, 4.0) * 0.6 + worley(p, 8.0) * 0.28 + worley(p, 16.0) * 0.12;
  float d = worley(p, 6.0) * 0.55 + worley(p, 12.0) * 0.3 + worley(p, 24.0) * 0.15;
  gl_FragColor = vec4(clamp((v - 0.25) * 1.6, 0.0, 1.0) * 0.5 + w * 0.5, d, v, 1.0);
}`

const FRAG = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv;
uniform sampler3D uNoise; uniform vec3 uSun, uMoon; uniform vec2 uDrift;
uniform float uCover, uStorm, uNightK, uTurb, uSteps; uniform vec3 uSkyGain;
${ATMOSPHERE}
${SKY_MAP}
const float LO = 1.3;
float top() { return mix(3.1, 4.6, uStorm); }
float shape(vec3 p, float hf) {
  float group = textureLod(uNoise, vec3(p.xz * 0.016, 0.3), 0.0).b;
  float base = textureLod(uNoise, p.xzy * vec3(0.105, 0.105, 0.14), 0.0).r;
  float grad = smoothstep(0.0, 0.1, hf) * smoothstep(1.0, mix(0.25, 0.7, uStorm), hf);
  float cov = clamp(uCover + (group - 0.5) * 0.9 * (1.0 - uStorm), 0.0, 1.0);
  return clamp((base * mix(0.72, 1.0, grad) - (1.0 - cov * 0.72)) / 0.28, 0.0, 1.0) * grad;
}
float density(vec3 p, float hf, float far) {
  float d = shape(p, hf);
  if (d <= 0.0) return 0.0;
  float e = textureLod(uNoise, p.xzy * 0.52 + 0.31, 0.0).g * 0.65 + textureLod(uNoise, p.xzy * 1.45, 0.0).g * 0.35;
  return clamp((d - (1.0 - e) * 0.42 * (1.0 - far)) / 0.7, 0.0, 1.0);
}
float hg(float c, float g) { return (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * c, 1.5)); }
float towards(vec3 p, vec3 l, float hi) {
  float tau = 0.0, s = 0.07;
  for (int i = 0; i < 5; i++) { p += l * s; float hf = (p.y - LO) / (hi - LO); if (hf > 1.0 || hf < 0.0) break; tau += shape(p, hf) * s; s *= 1.85; }
  return tau;
}
vec4 cirrus(vec3 d, vec3 light, vec3 amb) {
  float t = 9.0 / max(d.y, 0.02);
  vec2 p = d.xz * t * vec2(0.012, 0.034) + uDrift * 0.004;
  p += (textureLod(uNoise, vec3(p * 0.7, 0.7), 0.0).b - 0.5) * 0.22;
  float n = textureLod(uNoise, vec3(p, 0.12), 0.0).b * 0.6 + textureLod(uNoise, vec3(p * 3.1, 0.5), 0.0).b * 0.4;
  float a = smoothstep(0.5, 0.85, n) * 0.5 * smoothstep(0.03, 0.22, d.y) * (1.0 - uStorm);
  float c = dot(d, uSun);
  return vec4((light * (0.05 + hg(c, 0.7) * 0.36) + amb * 0.6) * a, a);
}
void main() {
  vec3 d = skyDir(vUv);
  float y = max(d.y, 0.012), hi = top();
  float t0 = LO / y, t1 = min(hi / y, t0 + 16.0);
  if (y < 0.12) { float q = RE * y; t0 = -q + sqrt(q * q + 2.0 * RE * LO); t1 = min(-q + sqrt(q * q + 2.0 * RE * hi), t0 + 22.0); }
  float dt = (t1 - t0) / uSteps;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 sunLow = transmittance(1.6, uSun.y, uTurb) * uSkyGain * 0.5, sunHigh = transmittance(3.2, uSun.y, uTurb) * uSkyGain * 0.5;
  vec3 skyUp = skyRadiance(vec3(0.0, 1.0, 0.0), uSun, uTurb) * uSkyGain, skySide = skyRadiance(normalize(vec3(-uSun.x, 0.45, -uSun.z)), uSun, uTurb) * uSkyGain;
  vec3 moon = vec3(0.35, 0.5, 0.9) * 0.11 * uNightK, city = vec3(0.95, 0.74, 0.62) * 0.022 * uNightK;
  float c = dot(d, uSun), cm = dot(d, uMoon);
  float ph = mix(hg(c, 0.82), hg(c, -0.18), 0.45) + 0.035, phm = mix(hg(cm, 0.75), hg(cm, -0.2), 0.4) + 0.03;
  float sigma = mix(11.0, 9.0, uStorm);
  vec3 sum = vec3(0.0); float tr = 1.0, dist = 0.0, weight = 0.0;
  bool day = uSun.y > -0.09;
  for (float i = 0.0; i < uSteps; i++) {
    float t = t0 + (i + 0.25 + 0.5 * jitter) * dt;
    vec3 p = vec3(d.x * t, t * y + t * t / (2.0 * RE), d.z * t);
    float hf = (p.y - LO) / (hi - LO);
    vec3 q = p + vec3(uDrift.x, 0.0, uDrift.y);
    float den = density(q, hf, smoothstep(12.0, 45.0, t));
    if (den <= 0.004) continue;
    float tau = towards(q, day ? uSun : uMoon, hi) * sigma;
    float beer = exp(-tau) + 0.32 * exp(-tau * 0.24) + 0.1 * exp(-tau * 0.06);
    float powder = 1.0 - 0.55 * exp(-den * 5.0);
    vec3 amb = mix(skySide * 0.55 + skyUp * 0.12, skyUp * 0.85 + skySide * 0.5, hf) * 1.9 * mix(1.0, 0.42, uStorm) + city * (1.4 - hf) + moon * 0.06;
    vec3 lit = (day ? mix(sunLow, sunHigh, hf) * ph : vec3(0.0)) * beer * powder * 1.25 + moon * phm * (day ? 0.3 : beer) + amb * 0.32;
    float a = 1.0 - exp(-den * sigma * dt);
    sum += tr * a * lit; dist += tr * a * t; weight += tr * a; tr *= 1.0 - a;
    if (tr < 0.01) break;
  }
  float far = weight > 0.0 ? exp(-dist / weight * mix(0.022, 0.05, uStorm)) : 1.0;
  float a = (1.0 - tr) * mix(mix(0.25, 0.97, uStorm), 1.0, far) * smoothstep(0.0, 0.035, d.y);
  vec3 rgb = weight > 0.0 ? sum / max(1.0 - tr, 1e-3) * a : vec3(0.0);
  vec4 ci = cirrus(d, sunHigh, skyUp);
  rgb += ci.rgb * (1.0 - a);
  gl_FragColor = vec4(rgb, (1.0 - a) * (1.0 - ci.a));
}`

const SIZE: Record<Quality, { w: number; h: number; steps: number; strips: number }> = {
  alta: { w: 2048, h: 640, steps: 34, strips: 32 }, media: { w: 1536, h: 448, steps: 26, strips: 32 }, baja: { w: 1024, h: 288, steps: 26, strips: 48 },
  minima: { w: 768, h: 224, steps: 18, strips: 48 },
}

export class Clouds {
  /** Mezclar previous → current con blend. */
  readonly out = { previous: { value: null as THREE.Texture | null }, current: { value: null as THREE.Texture | null }, blend: { value: 0 } }
  private maps: THREE.WebGLRenderTarget[] = []
  private strip = 0
  private noise = new THREE.WebGL3DRenderTarget(NOISE, NOISE, NOISE, { depthBuffer: false, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  private pass = new Pass(FRAG, {
    uNoise: { value: null as THREE.Texture | null }, uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector2() },
    uCover: { value: 0 }, uStorm: { value: 0 }, uNightK: { value: 0 }, uTurb: { value: 1 }, uSkyGain: { value: new THREE.Vector3() }, uSteps: { value: 30 },
  })
  private quality: Quality | null = null

  constructor(r: THREE.WebGLRenderer) {
    const tex = this.noise.texture
    tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping
    const bake = new Pass(NOISE_FRAG, { uZ: { value: 0 } })
    for (let z = 0; z < NOISE; z++) { bake.u.uZ.value = (z + 0.5) / NOISE; bake.draw(r, this.noise, z) }
    bake.dispose()
    this.pass.u.uNoise.value = tex
  }
  private resize(q: Quality) {
    if (q === this.quality) return
    this.quality = q
    this.maps.forEach((m) => m.dispose())
    this.maps = [0, 1, 2].map(() => { const m = target(SIZE[q].w, SIZE[q].h); m.texture.wrapS = THREE.RepeatWrapping; m.scissorTest = true; return m })
    this.strip = 0
  }
  private load(s: SkyState) {
    const u = this.pass.u
    u.uSun.value.copy(s.sun); u.uMoon.value.copy(s.moon); u.uDrift.value.set(s.drift.x, s.drift.y)
    u.uCover.value = s.cover; u.uStorm.value = s.storm; u.uNightK.value = s.night; u.uTurb.value = s.turbidity; skyPower(s.sun.y, u.uSkyGain.value)
    u.uSteps.value = SIZE[this.quality ?? 'alta'].steps
  }
  update(r: THREE.WebGLRenderer, s: SkyState, q: Quality) {
    const fresh = q !== this.quality
    this.resize(q)
    if (fresh) return this.snap(r, s, q)
    if (this.strip === 0) this.load(s)
    const { w, h, strips } = SIZE[q]
    this.maps[2].scissor.set(Math.floor((w * this.strip) / strips), 0, Math.ceil(w / strips) + 1, h)
    this.pass.draw(r, this.maps[2])
    this.strip++
    if (this.strip === strips) this.rotate()
    this.out.blend.value = this.strip / strips
  }
  private rotate() {
    this.maps = [this.maps[1], this.maps[2], this.maps[0]]
    this.strip = 0
    this.out.previous.value = this.maps[0].texture
    this.out.current.value = this.maps[1].texture
  }
  /** Rehace los mapas en un solo cuadro. Para el arranque y los saltos de hora. */
  snap(r: THREE.WebGLRenderer, s: SkyState, q: Quality) {
    this.resize(q)
    this.load(s)
    for (let i = 0; i < 2; i++) { this.maps[2].scissor.set(0, 0, SIZE[q].w, SIZE[q].h); this.pass.draw(r, this.maps[2]); this.rotate() }
    this.out.blend.value = 0
  }
}
