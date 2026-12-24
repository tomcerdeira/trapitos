import * as THREE from 'three'
import { shareUniforms } from '../core/uniforms'
import { COLUMN_TILT } from './cabina'
import { beltOf, hingeOf, type Outline, outlines, skinAt } from './contornos'
import type { VehicleModel } from './vehicles'

// aMat = paint, roughness, metal, type. aLamp = high beams, brake, reverse, position. aMisc = left blinker, right blinker, grime, artwork offset on buses and bikes or window travel, 2 for open body, negative for swinging panel.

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
  if (kind > 8.5 && kind < 9.5) e = vec3(0.02, 0.09, 1.0) * vMisc.y * 3.5;
  totalEmissiveRadiance += e;
}`

const FLAKE = /* glsl */ `
#include <normal_fragment_maps>
{ float close = vMat.x * (1.0 - smoothstep(2.0, 7.0, length(vViewPosition)));
  if (close > 0.01) { vec3 c = floor(vLocal * 620.0); normal = normalize(normal + (vec3(carHash(c), carHash(c + 7.0), carHash(c + 13.0)) - 0.5) * 0.1 * close); } }`

const CORNERS = 22
const frameOf = ({ key, height }: VehicleModel): Omit<Outline, 'ends'> => {
  const [low, high] = [height * 0.77 - 0.2, height * 0.77 + 0.2]
  const pane = [[0.7, low], [0.7, high], [-0.3, high], [-0.3, low]] as const
  return outlines[key] ?? { pane, hole: pane, skin: [[low, 0.6], [high, 0.6]] }
}
const corners = (line: Outline['pane']) => Array.from({ length: CORNERS }, (_, i) => new THREE.Vector2(...line[Math.min(i, line.length - 1)]))
const bounds = ({ pane }: Pick<Outline, 'pane'>) => {
  const [z, y] = [pane.map((p) => p[0]), pane.map((p) => p[1])]
  return new THREE.Vector4(Math.min(...z), Math.max(...z), Math.min(...y), Math.max(...y))
}
/** x of the side at the belt line, height of the belt line, how much the side leans in per meter above it and how deep the door is there. */
const sideOf = (o: Omit<Outline, 'ends'>, deep: number) => {
  const [low, high] = [beltOf(o) - 0.06, Math.max(...o.hole.map(([, y]) => y))]
  return new THREE.Vector4(skinAt(o, low), low, (skinAt(o, low) - skinAt(o, high)) / (high - low), deep)
}
/** Distance to an outline, positive inside. */
const WITHIN = /* glsl */ `
float within(vec2 p, vec2 line[${CORNERS}]) {
  float d = 1e3, s = -1.;
  for (int i = 0, j = ${CORNERS - 1}; i < ${CORNERS}; j = i, i++) {
    vec2 e = line[j] - line[i], w = p - line[i];
    vec2 b = w - e * clamp(dot(w, e) / max(dot(e, e), 1e-8), 0., 1.);
    d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= line[i].y, p.y < line[j].y, e.x * w.y > e.y * w.x);
    if (all(c) || all(not(c))) s = -s;
  }
  return s * sqrt(d);
}`
/** Distance to the closest side of an outline and how far along it that is. */
const ALONG = /* glsl */ `
vec2 along(vec2 p, vec2 line[${CORNERS}]) {
  float d = 1e3, run = 0., place = 0.;
  for (int i = 0; i < ${CORNERS}; i++) {
    vec2 e = line[i < ${CORNERS - 1} ? i + 1 : 0] - line[i], w = p - line[i];
    float side = length(e), t = clamp(dot(w, e) / max(dot(e, e), 1e-8), 0., 1.), near = length(w - e * t);
    if (near < d) { d = near; place = run + t * side; }
    run += side;
  }
  return vec2(within(p, line) < 0. ? -d : d, place);
}`

function wire(m: THREE.MeshStandardMaterial, livery: Livery, map: boolean, model?: VehicleModel) {
  const seat = model?.seat
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${DECL}${VERT_IN}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vLocal = position; vCol = aCol; vMat = aMat; vTint = aTint; vLamp = aLamp; vMisc = aMisc;`)
    if (map && !seat && !livery) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nif (aMat.w > 0.29 && aMat.w < 0.31 && uv.y < 0.25) vMapUv.y += aMisc.w;')
    if (livery === 'dibujo') s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.y += aMisc.w * step(uv.y, 0.2495);')
    if (seat && model) {
      s.uniforms.uSeat = { value: new THREE.Vector3(...seat) }
      const o = frameOf(model)
      s.uniforms.uHole = { value: corners(o.hole) }
      s.uniforms.uPane = { value: corners(o.pane) }
      s.uniforms.uSide = { value: sideOf(o, model.key === 'sport' ? 0.17 : 0.055) }
      s.uniforms.uHinge = { value: new THREE.Vector2(...hingeOf(o)) }
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
attribute vec4 aCabin;
uniform vec3 uSeat;
uniform vec2 uHinge;
varying vec3 vImpact;
mat2 rotatePlane(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }`)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
if (aMisc.w < 0.) objectNormal.xz = rotatePlane(-aMisc.w * 1.25) * objectNormal.xz;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vImpact = aCabin.xyz;
if (aCabin.z > 0.) {
  float dent = aCabin.z * (1. - smoothstep(.04, .68, length(position - vec3(aCabin.x, .59, aCabin.y))));
  transformed.xz -= normalize(aCabin.xy + vec2(.0001)) * .16 * dent;
}
if (aMat.w > .99) {
  vec3 wheel = uSeat + vec3(0., -.338, .429);
  transformed -= wheel;
  transformed.yz = rotatePlane(-${COLUMN_TILT}) * transformed.yz;
  transformed.xy = rotatePlane(aCabin.w * 1.45) * transformed.xy;
  transformed.yz = rotatePlane(${COLUMN_TILT}) * transformed.yz;
  transformed += wheel;
}
if (aMisc.w < 0.) {
  transformed.xz = uHinge + rotatePlane(-aMisc.w * 1.25) * (transformed.xz - uHinge);
}`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform vec4 uSide; uniform vec2 uHole[${CORNERS}], uPane[${CORNERS}]; varying vec3 vImpact;${WITHIN}`).replace('#include <color_fragment>', `
if (vMisc.w < 0. || vMisc.w > 1.5) {
  float rise = max(0., vLocal.y - uSide.y), depth = uSide.x - rise * uSide.z - vLocal.x;
  bool fabric = vMat.y > .93 && vMat.x < .5;
  bool open = !fabric && depth < (rise > 0. ? uSide.w : .09) + (vMisc.w > 0. ? .035 : 0.) && within(vLocal.zy, uHole) > 0.;
  bool mirror = depth < -.035 && rise > 0. && vLocal.z > uPane[0].x - .4 && vLocal.z < uPane[0].x + .3;
  if (vMisc.w < 0. ? !(open || mirror) || (!mirror && within(vLocal.zy, uPane) > 0.) : open || mirror) discard;
}
#include <color_fragment>`)
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${DECL}${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>${COLOR(livery)}
${seat ? `if (vImpact.z > 0. && vMat.x > .5) {
  float r = length(vLocal - vec3(vImpact.x, .59, vImpact.y));
  float chip = 1. - smoothstep(.08, .4, r + .19 * (grime - .5));
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.035), vec3(.5), step(.53, grime)), chip * vImpact.z);
  carDirt = max(carDirt, chip);
}` : ''}`)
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

export const carMaterial = (map: THREE.Texture | null, livery: Livery, model?: VehicleModel): THREE.MeshPhysicalMaterial =>
  wire(new THREE.MeshPhysicalMaterial({ map, clearcoat: 1, clearcoatRoughness: 0.045, side: THREE.DoubleSide, envMapIntensity: 1 }), livery, !!map, model) as THREE.MeshPhysicalMaterial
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

export function glassMaterial(model: VehicleModel): THREE.MeshPhysicalMaterial {
  const { glassTint: tint, glassAlpha: opacity, seat, key } = model
  const gnc = key === 'taxi' || key === 'p405' || key === 'fiat147'
  const m = new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.03, metalness: 0, transparent: true, opacity, depthWrite: false, envMapIntensity: 1.25, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    const o = frameOf(model)
    s.uniforms.uDoor = { value: bounds(o) }
    s.uniforms.uHole = { value: corners(o.hole) }
    s.uniforms.uPane = { value: corners(o.pane) }
    s.uniforms.uSeat = { value: seat ? new THREE.Vector3(...seat) : new THREE.Vector3(10, 10, 10) }
    s.uniforms.uGnc = { value: gnc ? 1 : 0 }
    s.uniforms.uSticker = { value: gncSticker() }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLamp; attribute vec4 aMisc; varying float vRunning; varying vec4 vMisc; varying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vMisc = aMisc; vRunning = aLamp.x;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vRunning; uniform sampler2D uSticker; uniform float uWet, uTime, uGnc; uniform vec3 uSeat; uniform vec4 uDoor; uniform vec2 uHole[${CORNERS}], uPane[${CORNERS}]; varying vec4 vMisc; varying vec3 vLocal;${WITHIN}${ALONG}`)
      .replace('#include <opaque_fragment>', `${HARM}
vec3 face = normalize(cross(dFdx(vLocal), dFdy(vLocal)));
vec3 panel = vLocal - uSeat;
if (vMisc.w > 0. && vLocal.x > uSeat.x && abs(face.x) > .4) {
  if (vMisc.w > 1.5 ? within(vLocal.zy, uHole) > 0. : within(vLocal.zy, uPane) > -.02) {
    float lip = mix(uDoor.w, uDoor.z - .03, min(1., vMisc.w)) - vLocal.y;
    if (lip < 0. || vMisc.w > .99) discard;
    float rim = 1. - smoothstep(.002, .007, lip);
    outgoingLight += rim * vec3(.16, .27, .27);
    diffuseColor.a = max(diffuseColor.a, rim * .8);
  }
}
if (abs(face.x) > .58) diffuseColor.a *= .64;
float hits = floor(harm / 32.0);
if (hits > 0.5 && harmed > 0.5 && abs(face.x) > 0.7 && vLocal.z > uDoor.x && vLocal.z < uDoor.y) {
  vec2 q = vec2(vLocal.z, vLocal.y) - .5 * (uDoor.xz + uDoor.yw);
  q.y *= 1.25;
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
    vec2 frame = along(vLocal.zy, uPane);
    float inside = frame.x, place = frame.y / .085, slot = floor(place);
    float size = fract(sin(slot * 12.99 + 4.) * 4375.5), lean = .25 + .5 * fract(size * 7.3), f = fract(place);
    float spike = step(.5, size) * (.015 + .13 * (size - .5)) * (f < lean ? f / lean : (1. - f) / (1. - lean));
    float tip = .005 + spike * (vLocal.y < uDoor.z + .12 ? 1.35 : .8);
    if (inside > tip) discard;
    float cut = 1. - smoothstep(.0, .004, tip - inside);
    outgoingLight = outgoingLight * 1.3 + vec3(.05, .075, .075) + cut * vec3(.3, .42, .42);
    diffuseColor.a = mix(.5, .9, cut);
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
