import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import { treeAtlas } from './treeAtlas'

const CUT = 0.42
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]

/** Viento: balanceo de la rama más temblor de la hoja. Lo comparten la copa y su sombra. */
const SWAY_PARS = 'varying float vHoja; attribute vec2 aHoja; uniform float uTime; uniform vec2 uWind;'
const SWAY = /* glsl */ `
  vHoja = aHoja.x;
#ifdef USE_INSTANCING
  vec2 pie = instanceMatrix[3].xz;
#else
  vec2 pie = vec2(0.0);
#endif
  float fuerza = length(uWind);
  float fase = dot(pie, vec2(0.13, 0.17));
  float vaiven = sin(uTime * 0.9 + fase) + 0.5 * sin(uTime * 2.1 + fase * 1.7);
  transformed.xz += uWind * vaiven * aHoja.y * 0.16;
  vec3 tiembla = sin(uTime * vec3(4.1, 5.3, 3.7) + transformed.yzx * 2.3 + fase);
  transformed += tiembla * aHoja.x * fuerza * 0.035;`

/** Los mipmaps adelgazan la hoja: se compensa el alfa con la distancia. */
const ALPHA = /* glsl */ `
#ifdef USE_MAP
  vec2 texel = vMapUv * 2048.0;
  float nivel = max(0.0, 0.5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
  diffuseColor.a *= 1.0 + nivel * 0.28 * vHoja;
#endif
CANTO
#include <alphatest_fragment>`

/** Una lámina vista de canto se lee como una pincelada: se borra. */
const EDGE_ON = /* glsl */ `
if (vHoja > 0.5) diffuseColor.a *= smoothstep(0.1, 0.38, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))));`

const swayed = (s: Shader, edge = '') => {
  shareUniforms(s)
  s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SWAY_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${SWAY}`)
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHoja;').replace('#include <alphatest_fragment>', ALPHA.replace('CANTO', edge))
}

/** La luz que atraviesa la hoja usa el último sol calculado, ya con su sombra. */
const THROUGH = /* glsl */ `
if (vHoja > 0.5) {
  // La normal inflada mira a veces para atrás: sin esto el borde de la copa brilla blanco.
  material.specularF90 *= 0.08;
  material.specularColor *= 0.35;
  material.specularColorBlended *= 0.35;
}
#include <lights_fragment_begin>
#if NUM_DIR_LIGHTS > 0
if (vHoja > 0.5) {
  float contra = saturate(dot(-geometryNormal, directLight.direction) * 0.6 + 0.4);
  float brillo = pow(saturate(dot(-geometryViewDir, directLight.direction)), 6.0);
  reflectedLight.directDiffuse += directLight.color * pow(material.diffuseColor, vec3(0.86)) * vec3(1.05, 1.1, 0.72) * RECIPROCAL_PI * (contra * 0.5 + brillo * 1.5);
}
#endif
// La luz de look termina a 11 m: el farol que se cuela entre las hojas ilumina el resto de la copa.
if (vHoja > 0.5) {
  float abajo = 0.65 - 0.35 * (vec4(geometryNormal, 0.0) * viewMatrix).y;
  reflectedLight.indirectDiffuse += material.diffuseColor * vec3(1.0, 0.74, 0.46) * abajo * uNight * uPower * 0.14;
}`

export function treeMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: treeAtlas(), alphaTest: CUT, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78 })
  m.onBeforeCompile = (s) => {
    swayed(s, EDGE_ON)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight, uPower;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (vHoja > 0.5) normal = normalize(vNormal);')
      .replace('#include <lights_fragment_begin>', THROUGH)
  }
  m.customProgramCacheKey = () => 'streets-arbol'
  return m
}
export function treeShadow(): THREE.MeshDepthMaterial {
  const m = new THREE.MeshDepthMaterial({ map: treeAtlas(), alphaTest: CUT, depthPacking: THREE.RGBADepthPacking })
  m.onBeforeCompile = (s) => swayed(s)
  m.customProgramCacheKey = () => 'streets-arbol-sombra'
  return m
}
