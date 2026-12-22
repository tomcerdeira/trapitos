import * as THREE from 'three'
import { GREEN, HALF, YELLOW } from '../../cars/lanes'
import { shareUniforms } from '../../core/uniforms'
import { signAtlas } from './signAtlas'

/** El adelanto del ciclo, en segundos, viaja en el tinte de cada semáforo. */
export const lightTint = (offset: number) => 0.8 + offset / 200
const VERTEX = /* glsl */ `
vMat = aMat;
#ifdef USE_INSTANCING_COLOR
if (aMat.z > 2.5 && aMat.z < 5.5) vMat.w = floor((instanceColor.r - 0.8) * 200.0 + 0.5);
#endif
if (aMat.z > 8.5) {
  // Un cable lejano no puede medir menos que un píxel: titila.
  float lejos = -(modelViewMatrix * vec4(position, 1.0)).z;
  transformed += objectNormal * max(0.0, lejos * 0.0007 - 0.01);
}`
/** El mismo ciclo que obedecen los autos: `lightPhase` de cars/lanes. */
const EMISSIVE = /* glsl */ `
{
  float g = vMat.z;
  float noche = uNight * uPower;
  if (abs(g - 7.0) < 0.1) diffuseColor.rgb = mix(vColor.rgb, vec3(0.82), texture2D(map, vMapUv).r);
  if (g > 0.5 && g < 1.5) totalEmissiveRadiance += vec3(1.0, 0.52, 0.17) * 14.0 * noche;
  else if (g > 1.5 && g < 2.5) totalEmissiveRadiance += vec3(1.0, 0.93, 0.82) * 11.0 * noche;
  else if (g > 5.5 && g < 6.5) totalEmissiveRadiance += diffuseColor.rgb * (0.9 * noche);
  else if (g > 2.5 && g < 5.5) {
    float c = mod(uTime + vMat.w, ${(HALF * 2).toFixed(1)});
    float cual = c < ${GREEN.toFixed(1)} ? 5.0 : (c < ${(GREEN + YELLOW).toFixed(1)} ? 4.0 : 3.0);
    vec3 luz = g < 3.5 ? vec3(1.0, 0.06, 0.03) : (g < 4.5 ? vec3(1.0, 0.5, 0.03) : vec3(0.05, 1.0, 0.45));
    totalEmissiveRadiance += luz * step(abs(g - cual), 0.1) * uPower * mix(26.0, 9.0, uNight);
  }
}`

export function furnitureMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: signAtlas(), vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aMat; varying vec4 vMat;').replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERTEX}`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vMat; uniform float uNight, uPower, uTime;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <emissivemap_fragment>', EMISSIVE)
  }
  m.customProgramCacheKey = () => 'streets-muebles'
  return m
}
