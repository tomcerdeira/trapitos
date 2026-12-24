import * as THREE from 'three'
import { shareUniforms } from '../core/uniforms'
import type { VehicleModel } from './vehicles'

// aMat = paint, roughness, metal, type. aLamp = high beams, brake, reverse, position. aMisc = left blinker, right blinker, grime, artwork offset on buses and bikes or dent + 2 for window / 4 for door.

export type Livery = '' | 'taxi' | 'patrulla' | 'dibujo'
const LIVERY: Record<Livery, string> = {
  '': '',
  dibujo: '',
  taxi: 'if (vMat.x > 0.5) tint = vLocal.y > 0.98 ? vec3(0.8, 0.47, 0.008) : vec3(0.008);',
  patrulla: 'if (vMat.x > 0.5) { float b = vLocal.y; tint = b > 0.55 && b < 0.77 ? vec3(0.008, 0.035, 0.2) : (b > 0.515 && b < 0.54 ? vec3(0.8, 0.47, 0.008) : vec3(0.78)); }',
}
const DECL = /* glsl */ `
varying vec3 vLocal; varying vec3 vCol; varying vec4 vMat; varying vec3 vTint; varying vec4 vLamp; varying vec4 vMisc;`
const VERT_IN = /* glsl */ `
attribute vec3 aCol; attribute vec4 aMat; attribute vec3 aTint; attribute vec4 aLamp; attribute vec4 aMisc;`
const NOISE = /* glsl */ `
float carHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float carNoise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(carHash(i), carHash(i + vec3(1,0,0)), f.x), mix(carHash(i + vec3(0,1,0)), carHash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(carHash(i + vec3(0,0,1)), carHash(i + vec3(1,0,1)), f.x), mix(carHash(i + vec3(0,1,1)), carHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float carDirt;`
/** aMisc.z = side * (grime and wear, 0 to 2 + 2 * (scratch steps, 0 to 31 + 32 * window hits, 0 to 3, + 128 if washed)). */
const HARM = /* glsl */ `
float harm = floor(abs(vMisc.z) * 0.5 + 0.001);
float washed = step(128.0, harm);
harm -= 128.0 * washed;
float harmed = step(0.15, vLocal.x * sign(vMisc.z));`

const COLOR = (livery: Livery) => /* glsl */ `
vec3 tint = vTint;
${LIVERY[livery]}
vec3 lens = diffuseColor.rgb;
diffuseColor.rgb *= vCol * mix(vec3(1.0), tint, vMat.x);
float low = 1.0 - smoothstep(0.1, 0.72, vLocal.y);
float grime = carNoise(vLocal * vec3(7.0, 9.0, 5.0)) * 0.6 + carNoise(vLocal * 31.0) * 0.4;
${HARM}
float used = abs(vMisc.z) - 2.0 * harm - 256.0 * washed, worn = max(0.0, used - 1.0) * vMat.x;
if (worn > 0.01) {
  vec3 id = vec3(floor(dot(vTint, vec3(37.0, 71.0, 113.0)) * 9.0));
  float sun = smoothstep(0.75, 1.35, vLocal.y + 0.35 * carNoise(vLocal * 3.1 + id));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))) * 0.8 + 0.09, sun * 0.6 * worn);
  float door = step(0.0, vLocal.x * (carHash(id + 1.0) - 0.5)) * step(0.3, abs(vLocal.x)) * step(-0.12, vLocal.z) * step(vLocal.z, 0.92) * step(vLocal.y, 0.93) * step(0.45, carHash(id + 2.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.19, 0.18) * (0.8 + 0.4 * carNoise(vLocal * 5.0)), door * 0.9);
  float blot = carNoise(vLocal * 4.3 + id) * 0.6 + carNoise(vLocal * 13.0 + id) * 0.28 + carNoise(vLocal * 41.0) * 0.12;
  float rust = smoothstep(0.0, 0.05, blot - (0.86 - 0.34 * worn * (1.0 - smoothstep(0.2, 0.75, vLocal.y)) - 0.13 * worn));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.16, 0.055, 0.02), vec3(0.33, 0.13, 0.04), carNoise(vLocal * 60.0)), rust);
  used = washed > 0.5 ? 0.12 : 1.0;
  worn = max(rust, max(door, sun * 0.5) * worn);
}
carDirt = clamp(min(used, 1.0) * (low * (0.35 + grime) + 0.1 * grime), 0.0, 0.85) * (1.0 - step(0.05, vMat.w));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.125, 0.1), carDirt);
carDirt = max(carDirt, worn * 0.8);
float steps = mod(harm, 32.0);
if (steps > 0.5 && vMat.x > 0.5) {
  float to = 1.35 - steps * 0.0871;
  float z = vLocal.z * sign(vMisc.z);
  float hand = 0.8 + 0.09 * (carNoise(vec3(z * 1.9, 2.0, 5.0)) - 0.5) + 0.02 * (carNoise(vec3(z * 13.0, 7.0, 1.0)) - 0.5);
  float press = 0.35 + carNoise(vec3(z * 6.0, 4.0, 9.0));
  float far = abs(vLocal.y - hand) / press;
  float first = 1.0 - smoothstep(0.003, 0.0085, far);
  float again = 0.8 * step(abs(z - 0.25), 0.55) * (1.0 - smoothstep(0.001, 0.004, abs(vLocal.y - hand + 0.03 + 0.05 * (z - 0.3)) / press));
  float cut = harmed * smoothstep(to, to + 0.03, z) * (1.0 - smoothstep(1.2, 1.35, z)) * max(first, again);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02), harmed * step(to, z) * step(z, 1.3) * 0.45 * (1.0 - smoothstep(0.008, 0.016, far)));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.77, 0.74), cut);
}`

const LIGHTS = /* glsl */ `
float kind = floor(vMat.w * 10.0 + 0.5);
float left = step(0.0, vLocal.x);
float blink = mix(vMisc.y, vMisc.x, left);
if (kind > 0.5) {
  float hi = max(lens.r, max(lens.g, lens.b)), lo = min(lens.r, min(lens.g, lens.b));
  float sat = (hi - lo) / max(hi, 0.02);
  float isRed = 0.0, isAmber = 0.0, isWhite = 0.0, ahead = step(0.0, vLocal.z);
  if (kind < 1.5) {
    isRed = sat * (1.0 - smoothstep(0.22, 0.42, lens.g / max(lens.r, 0.01))) * smoothstep(0.02, 0.1, lens.r);
    isAmber = sat * smoothstep(0.22, 0.42, lens.g / max(lens.r, 0.01)) * step(lens.b, lens.g * 0.6) * smoothstep(0.1, 0.25, lens.r);
    isWhite = (1.0 - smoothstep(0.12, 0.35, sat)) * smoothstep(0.12, 0.5, hi);
  }
  if (kind > 3.5 && kind < 4.5) { isWhite = 1.0; ahead = 1.0; }
  if (kind > 4.5 && kind < 5.5) { isRed = 1.0; ahead = 0.0; }
  if (kind > 5.5 && kind < 6.5) isAmber = 1.0;
  if (kind > 6.5 && kind < 7.5) { isWhite = 1.0; ahead = 0.0; }
  vec3 e = isRed * (1.0 - ahead) * vec3(1.0, 0.012, 0.006) * (vLamp.w * 0.5 + vLamp.y * 2.4);
  e += isAmber * vec3(1.0, 0.3, 0.01) * (blink * 5.0 + ahead * vLamp.w * 0.25);
  e += isWhite * (ahead * vec3(1.0, 0.9, 0.72) * vLamp.x * 5.0 + (1.0 - ahead) * vec3(1.0, 0.97, 0.9) * vLamp.z * 3.5);
  if (kind > 1.5 && kind < 2.5) e = vec3(1.0, 0.86, 0.6) * diffuseColor.rgb * smoothstep(0.15, 1.0, vLamp.w) * 1.9;
  if (kind > 2.5 && kind < 3.5) e = diffuseColor.rgb * (0.12 + vLamp.w * 1.5);
  if (kind > 7.5 && kind < 8.5) e = vec3(1.0, 0.02, 0.01) * vMisc.x * 2.2;
  if (kind > 8.5) e = vec3(0.02, 0.09, 1.0) * vMisc.y * 3.5;
  totalEmissiveRadiance += e;
}`

const FLAKE = /* glsl */ `
#include <normal_fragment_maps>
{ float close = vMat.x * (1.0 - smoothstep(2.0, 7.0, length(vViewPosition)));
  if (close > 0.01) { vec3 c = floor(vLocal * 620.0); normal = normalize(normal + (vec3(carHash(c), carHash(c + 7.0), carHash(c + 13.0)) - 0.5) * 0.1 * close); } }`

const DOOR = `
vec3 panel = vLocal - uSeat;
bool driverSide = panel.x > 0.18 && panel.z > -0.45 && panel.z < 0.55 && panel.y < 0.2;
if (driverSide && vMisc.w >= 4.0 && panel.y > -0.8) discard;`

function wire(m: THREE.MeshStandardMaterial, livery: Livery, map: boolean, seat: VehicleModel['seat'] = null) {
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${DECL}${VERT_IN}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLocal = position; vCol = aCol; vMat = aMat; vTint = aTint; vLamp = aLamp; vMisc = aMisc;`)
    if (map && !seat && !livery) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nif (aMat.w > 0.29 && aMat.w < 0.31 && uv.y < 0.25) vMapUv.y += aMisc.w;')
    if (livery === 'dibujo') s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y += aMisc.w * step(uv.y, 0.2495);')
    if (seat) {
      s.uniforms.uSeat = { value: new THREE.Vector3(...seat) }
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
float dent = mod(aMisc.w, 2.0) * aMat.x;
if (dent > 0.0) {
  float depth = dent * (1.0 - smoothstep(0.0, 0.45, length(position.xy - vec2(0.39, 0.61))));
  transformed.z -= sign(position.z) * 0.12 * depth * step(1.35, abs(position.z));
}`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSeat;').replace('#include <color_fragment>', DOOR + `
if (vMat.x > 0.5 && abs(vLocal.x) < uSeat.x * 1.6 && abs(panel.z + 0.16) < 0.65 && panel.y < -0.075 && panel.y > -0.39) discard;
#include <color_fragment>`)
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${DECL}${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${COLOR(livery)}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vMat.y, 0.92, carDirt);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.z * (1.0 - carDirt);')
      .replace('#include <normal_fragment_maps>', FLAKE)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${LIGHTS}`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
material.clearcoat *= vMat.x * (1.0 - carDirt);
#endif`)
  }
  m.customProgramCacheKey = () => `auto|${livery}|${map}|${!!seat}`
  return m
}

export const carMaterial = (map: THREE.Texture | null, livery: Livery, seat: VehicleModel['seat'] = null): THREE.MeshPhysicalMaterial =>
  wire(new THREE.MeshPhysicalMaterial({ map, clearcoat: 1, clearcoatRoughness: 0.045, side: THREE.DoubleSide, envMapIntensity: 1 }), livery, !!map, seat) as THREE.MeshPhysicalMaterial
export const farMaterial = (livery: Livery, map: THREE.Texture | null): THREE.MeshStandardMaterial =>
  wire(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide }), livery, !!map)

let sticker: THREE.CanvasTexture
function gncSticker() {
  if (sticker) return sticker
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 80
  const g = c.getContext('2d')!
  g.fillStyle = '#137352'
  g.fillRect(0, 0, 128, 80)
  g.fillStyle = '#f7f3e1'
  g.textAlign = 'center'
  g.font = '900 43px sans-serif'
  g.fillText('GNC', 64, 49)
  g.fillRect(34, 56, 60, 3)
  sticker = new THREE.CanvasTexture(c)
  sticker.colorSpace = THREE.SRGBColorSpace
  return sticker
}

export function glassMaterial(tint: string, opacity: number, height: number, seat: VehicleModel['seat'], gnc: boolean): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0, transparent: true, opacity, depthWrite: false, envMapIntensity: 1.25, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.uPane = { value: height * 0.77 }
    s.uniforms.uSeat = { value: seat ? new THREE.Vector3(...seat) : new THREE.Vector3(10, 10, 10) }
    s.uniforms.uGnc = { value: gnc ? 1 : 0 }
    s.uniforms.uSticker = { value: gncSticker() }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLamp; attribute vec4 aMisc; varying float vRunning; varying vec4 vMisc; varying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vMisc = aMisc; vRunning = aLamp.x;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRunning; uniform sampler2D uSticker; uniform float uPane, uWet, uTime, uGnc; uniform vec3 uSeat; varying vec4 vMisc; varying vec3 vLocal;')
      .replace('#include <opaque_fragment>', `${HARM}
vec3 face = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
${DOOR}
if (driverSide && vMisc.w >= 2.0 && abs(face.x) > 0.58) discard;
float hits = floor(harm / 32.0);
if (hits > 0.5 && harmed > 0.5 && abs(face.x) > 0.7) {
  vec2 q = vec2(vLocal.z - 0.2, (vLocal.y - uPane) * 1.25);
  float ang = atan(q.y, q.x) * 3.0, far = length(q);
  if (hits < 2.5) {
    float reach = hits * 0.17 * (0.7 + 0.6 * abs(fract(ang * 0.8 + 0.2) - 0.5));
    float ray = 1.0 - smoothstep(0.0, 0.02 / max(far, 0.03), abs(fract(ang * 1.7 + 0.12 * sin(far * 40.0)) - 0.5));
    float ring = 1.0 - smoothstep(0.004, 0.011, abs(far - 0.055 - 0.02 * abs(fract(ang) - 0.5)) );
    ring = max(ring, (1.0 - smoothstep(0.004, 0.01, abs(far - 0.13 - 0.03 * abs(fract(ang * 1.3) - 0.5)))) * step(1.5, hits));
    float web = max(max(ray, ring) * (1.0 - smoothstep(reach * 0.8, reach, far)), 1.0 - smoothstep(0.02, 0.035, far));
    diffuseColor.a = mix(diffuseColor.a, 0.9, web);
    outgoingLight = mix(outgoingLight, vec3(0.75, 0.82, 0.84) * (0.25 + length(outgoingLight)), web * 0.8);
  } else {
  float jag = 0.27 + 0.1 * abs(fract(ang * 1.7) - 0.5) + 0.12 * abs(fract(ang * 0.6 + 0.3) - 0.5);
  if (far < jag) discard;
  float crack = 1.0 - smoothstep(0.0, 0.035 / far, abs(fract(ang * 1.7) - 0.5));
  diffuseColor.a = mix(diffuseColor.a, 0.85, crack * (1.0 - smoothstep(jag, jag + 0.35, far)));
  outgoingLight += crack * 0.25 * (1.0 - smoothstep(jag, jag + 0.35, far));
  }
}
float edge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
diffuseColor.a = clamp(mix(diffuseColor.a, 1.0, edge) + dot(reflectedLight.directSpecular, vec3(0.4)), 0.0, 1.0);
if (abs(face.x) < 0.5 && panel.z > 0.18 && panel.z < 1.46 && abs(panel.y) < 0.38 && abs(vLocal.x) < 0.72) {
  vec2 glass = vec2(vLocal.x, panel.y + 0.185);
  if (uWet > 0.01 && vRunning > 0.01) {
    float angle = 0.12 + (0.5 - 0.5 * cos(uTime * 5.5)) * 1.42 * smoothstep(0.0, 0.16, uWet);
    vec2 line = vec2(cos(angle), sin(angle) * 0.71);
    float blade = 1.0;
    for (int i = 0; i < 2; i++) {
      vec2 d = glass - vec2(-0.56 + float(i) * 0.56, 0.0);
      blade = min(blade, length(d - line * clamp(dot(d, line) / dot(line, line), 0.0, 0.5)));
    }
    float wipe = 1.0 - smoothstep(0.008, 0.015, blade);
    outgoingLight = mix(outgoingLight, vec3(0.012), wipe);
    diffuseColor.a = max(diffuseColor.a, wipe);
  }
  vec2 decal = (glass - vec2(0.405, 0.09)) / vec2(0.15, 0.09);
  if (uGnc > 0.5 && length(decal) < 0.5) {
    outgoingLight = texture2D(uSticker, decal + 0.5).rgb;
    diffuseColor.a = 1.0;
  }
}
#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'vidrio-auto'
  return m
}
