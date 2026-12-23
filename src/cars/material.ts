import * as THREE from 'three'
import { shareUniforms } from '../core/uniforms'

// A single material per sheet: paint, plastics, chrome and headlights come from the attributes.
// aMat = paint, roughness, metal, type. aLamp = high beams, brake, reverse, position. aMisc = left blinker, right blinker, grime, artwork.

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
/** aMisc.z = side * (grime + 2 * (scratch steps + 8 if there is a broken window)). */
const HARM = /* glsl */ `
float harm = floor(abs(vMisc.z) * 0.5 + 0.001);
float harmed = step(0.15, vLocal.x * sign(vMisc.z));`

const COLOR = (livery: Livery) => /* glsl */ `
vec3 tint = vTint;
${LIVERY[livery]}
vec3 lens = diffuseColor.rgb;
diffuseColor.rgb *= vCol * mix(vec3(1.0), tint, vMat.x);
float low = 1.0 - smoothstep(0.1, 0.72, vLocal.y);
float grime = carNoise(vLocal * vec3(7.0, 9.0, 5.0)) * 0.6 + carNoise(vLocal * 31.0) * 0.4;
${HARM}
carDirt = clamp((abs(vMisc.z) - 2.0 * harm) * (low * (0.35 + grime) + 0.1 * grime), 0.0, 0.85) * (1.0 - step(0.05, vMat.w));
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.125, 0.1), carDirt);
float steps = mod(harm, 8.0);
if (steps > 0.5 && vMat.x > 0.5) {
  float to = 1.35 - steps * 0.54;
  float z = vLocal.z;
  float hand = 0.8 + 0.09 * (carNoise(vec3(z * 1.9, 2.0, 5.0)) - 0.5) + 0.02 * (carNoise(vec3(z * 13.0, 7.0, 1.0)) - 0.5);
  float press = 0.35 + carNoise(vec3(z * 6.0, 4.0, 9.0));
  float first = 1.0 - smoothstep(0.0016, 0.0058, abs(vLocal.y - hand) / press);
  float again = 0.8 * step(abs(z - 0.25), 0.55) * (1.0 - smoothstep(0.001, 0.004, abs(vLocal.y - hand + 0.03 + 0.05 * (z - 0.3)) / press));
  float cut = harmed * smoothstep(to, to + 0.06, z) * (1.0 - smoothstep(1.2, 1.35, z)) * max(first, again);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.72, 0.71, 0.68), cut);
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

function wire(m: THREE.MeshStandardMaterial, livery: Livery, map: boolean) {
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${DECL}${VERT_IN}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLocal = position; vCol = aCol; vMat = aMat; vTint = aTint; vLamp = aLamp; vMisc = aMisc;`)
    if (livery === 'dibujo') s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y += aMisc.w * step(uv.y, 0.2495);')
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
  m.customProgramCacheKey = () => `auto|${livery}|${map}`
  return m
}

export const carMaterial = (map: THREE.Texture | null, livery: Livery): THREE.MeshPhysicalMaterial =>
  wire(new THREE.MeshPhysicalMaterial({ map, clearcoat: 1, clearcoatRoughness: 0.045, side: THREE.DoubleSide, envMapIntensity: 1 }), livery, !!map) as THREE.MeshPhysicalMaterial
/** Far cars: vertex colors, no clearcoat. */
export const farMaterial = (livery: Livery, map: THREE.Texture | null): THREE.MeshStandardMaterial =>
  wire(new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide }), livery, !!map)

/** Tinted glass: transparent head-on, mirror at a side angle. */
export function glassMaterial(tint: string, opacity: number, height: number): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0, transparent: true, opacity, depthWrite: false, envMapIntensity: 1.25, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.uPane = { value: height * 0.77 }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMisc; varying vec4 vMisc; varying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vMisc = aMisc;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPane; varying vec4 vMisc; varying vec3 vLocal;')
      .replace('#include <opaque_fragment>', `${HARM}
vec3 face = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
if (harm > 7.5 && harmed > 0.5 && abs(face.x) > 0.7) {
  vec2 q = vec2(vLocal.z - 0.2, (vLocal.y - uPane) * 1.25);
  float ang = atan(q.y, q.x) * 3.0, far = length(q);
  float jag = 0.27 + 0.1 * abs(fract(ang * 1.7) - 0.5) + 0.12 * abs(fract(ang * 0.6 + 0.3) - 0.5);
  if (far < jag) discard;
  float crack = 1.0 - smoothstep(0.0, 0.035 / far, abs(fract(ang * 1.7) - 0.5));
  diffuseColor.a = mix(diffuseColor.a, 0.85, crack * (1.0 - smoothstep(jag, jag + 0.35, far)));
  outgoingLight += crack * 0.25 * (1.0 - smoothstep(jag, jag + 0.35, far));
}
float edge = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 3.0);
diffuseColor.a = clamp(mix(diffuseColor.a, 1.0, edge) + dot(reflectedLight.directSpecular, vec3(0.4)), 0.0, 1.0);
#include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'vidrio-auto'
  return m
}
