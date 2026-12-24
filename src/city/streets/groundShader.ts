import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import { noiseTexture } from './noise'

/** Everything on the ground repeats every 512 m: avoids float32 artifacts far from the origin. */
const PERIOD = 512
export const walkerStep = { value: new THREE.Vector3(0, 0, -10) }
export const footstep = { value: new THREE.Vector3(0, 0, -10) }

const GROUND_PARS = /* glsl */ `
uniform sampler2D tRuido;
uniform sampler2D uReflect;
uniform float uTime, uWet, uNight, uReflectOn;
uniform vec3 uFootstep, uWalkerStep;
varying vec2 vP;
varying vec4 vEspejo;
vec2 footDelta(vec3 foot){ return mod(vP-foot.xy+256.,512.)-256.; }
vec4 azar(vec2 c) {
  vec4 a = texelFetch(tRuido, ivec2(mod(c, 256.0)), 0);
  vec4 b = texelFetch(tRuido, ivec2(mod(c.yx * 1.0 + vec2(91.0, 37.0), 256.0)), 0);
  vec4 d = texelFetch(tRuido, ivec2(mod(c + vec2(133.0, 171.0), 256.0)), 0);
  return vec4(a.a, b.a, d.a, fract(a.a * 7.3 + b.a * 3.1));
}
float caja(vec2 p, vec2 h) { vec2 q = abs(p) - h; return max(q.x, q.y); }
float franja(float x, float w) { float f = fwidth(x) + 1e-4; return 1.0 - smoothstep(w - f, w + f, abs(x)); }
float relleno(float d) { float f = fwidth(d) + 1e-4; return 1.0 - smoothstep(-f, f, d); }

float gAgua, gHumedo;
/** Puddles: low spots and against the curb. */
void mojar(inout vec3 color, inout float rough, inout vec3 n, float cordon, float hueco) {
  float bajo = texture2D(tRuido, vP / 32.0).g * 0.62 + texture2D(tRuido, vP / 8.0).g * 0.2 + 0.3 * smoothstep(1.1, 0.0, cordon) + hueco * 0.16;
  float corte = mix(1.15, 0.47, uWet);
  gAgua = smoothstep(corte, corte + 0.07, bajo) * step(0.02, uWet);
  gHumedo = uWet * smoothstep(0.1, 0.5, uWet * 0.7 + bajo * 0.45);
  color *= mix(vec3(1.0), vec3(0.34, 0.35, 0.38), gHumedo);
  color *= mix(1.0, 0.5, gAgua);
  rough = mix(rough, rough * 0.42 + 0.06, gHumedo);
  rough = mix(rough, 0.03, gAgua);
  vec2 onda = texture2D(tRuido, vP / 2.0 + vec2(uTime * 0.05, uTime * 0.03)).gb - texture2D(tRuido, vP / 2.0 + vec2(0.13 - uTime * 0.04, uTime * 0.05)).gb;
  n = normalize(mix(n, vec3(0.0, 1.0, 0.0), gHumedo * 0.35));
  n = normalize(mix(n, vec3(onda.x * 0.012, 1.0, onda.y * 0.012), gAgua));
}`

const DROPS = /* glsl */ `
#ifdef LOOK_LIT
if (gHumedo > 0.1 && dot(vViewPosition, vViewPosition) < 900.0) {
  if (gAgua>.02) for(int i=0;i<2;i++){
    vec3 foot=i==0?uFootstep:uWalkerStep;
    float age=uTime-foot.z;
    if(age<0. || age>.65) continue;
    vec2 p=footDelta(foot);
    if(dot(p,p)>1.) continue;
    float wave=(length(p)-age*.95)*34.;
    float ripple=sin(wave)*exp(-wave*wave*.02)*(.65-age)*gAgua;
    gN=normalize(gN+vec3(p.x,0.,p.y)*ripple*1.8);
    diffuseColor.rgb+=vec3(.22,.28,.33)*max(ripple,0.);
  }
  vec3 gota = lookDrops(vP) * (1.0 - smoothstep(12.0, 30.0, length(vViewPosition)));
  gN = normalize(gN + vec3(gota.x, 0.0, gota.y) * (0.06 + 0.2 * gAgua));
}
#endif`

/** Goes before opaque_fragment: adds the planar reflection where there is water. */
const REFLECT = /* glsl */ `
if (uReflectOn > 0.0 && uWet > 0.0) {
  vec3 nMundo = (vec4(normal, 0.0) * viewMatrix).xyz;
  float ndv = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
  float fres = 0.02 + 0.98 * pow(1.0 - ndv, 5.0);
  vec2 uvR = vEspejo.xy / vEspejo.w * 0.5 + 0.5 + nMundo.xz * vec2(0.09, 0.14);
  float abre = mix(0.022, 0.0015, gAgua);
  vec3 espejo = vec3(0.0);
  for (int i = 0; i < 6; i++) {
    float k = (float(i) - 2.5) / 2.5;
    espejo += texture2D(uReflect, clamp(uvR + vec2(k * k * k * abre * 0.25, k * abre), 0.001, 0.999)).rgb;
  }
  espejo /= 6.0;
  float cuanto = max(gAgua, gHumedo * 0.7) * uReflectOn;
  outgoingLight += (espejo * fres - reflectedLight.indirectSpecular) * cuanto;
}
#include <opaque_fragment>`

interface GroundParts { key: string; vertexPars: string; vertex: string; pars: string; color: string; textures: Record<string, THREE.Texture> }

export function groundMaterial(p: GroundParts, params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, ...params })
  // The floor computes its own puddles: the global look patch does not repeat them.
  m.defines = { ...m.defines, LOOK_SECO: '' }
  const own = Object.fromEntries(Object.entries({ tRuido: noiseTexture(), ...p.textures }).map(([k, value]) => [k, { value }]))
  m.onBeforeCompile = (shader) => {
    shareUniforms(shader)
    Object.assign(shader.uniforms, own, { uFootstep: footstep, uWalkerStep: walkerStep })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vP;\nvarying vec4 vEspejo;\nuniform mat4 uReflectFrom;\n${p.vertexPars}`)
      .replace('#include <project_vertex>', '#include <project_vertex>\nvEspejo = uReflectFrom * (modelMatrix * vec4(transformed, 1.0));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvP = (modelMatrix * vec4(position, 0.0)).xz + mod(modelMatrix[3].xz, ${PERIOD.toFixed(1)});\n${p.vertex}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GROUND_PARS}\nfloat gRough, gMetal; vec3 gN;\n${p.pars}`)
      .replace('#include <map_fragment>', `${p.color}\n${DROPS}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(gN, 0.0)).xyz);')
      .replace('#include <opaque_fragment>', REFLECT)
  }
  m.customProgramCacheKey = () => `streets-${p.key}`
  return m
}
