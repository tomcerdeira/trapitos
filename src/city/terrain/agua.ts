import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import { texturaManchas, texturaOlas } from './ondas'

/** River level below the street. */
export const NIVEL = -1.8

const CABEZA_V = 'varying vec3 vAgua;\nvoid main() {'
const FIN_V = '#include <project_vertex>\nvAgua = (modelMatrix * vec4(transformed, 1.0)).xyz;'
const CABEZA_F = `
varying vec3 vAgua;
uniform sampler2D olas;
uniform sampler2D manchas;
`
const RELOJ = 'uniform float uTime;\n'
const declarar = (s: string, linea: string, nombre: string) => (s.includes(`uniform float ${nombre}`) ? '' : linea)

/** Brown river: waves at three scales, sediment streaks and dark Riachuelo. `quieta` is for lakes and pools. */
function crearAgua(quieta: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: quieta ? '#3d4a3c' : '#857259', roughness: 0.16, metalness: 0, envMapIntensity: 1.15, polygonOffset: !quieta, polygonOffsetFactor: 3, polygonOffsetUnits: 24 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.olas = { value: texturaOlas() }
    s.uniforms.manchas = { value: texturaManchas() }
    s.vertexShader = s.vertexShader.replace('void main() {', CABEZA_V).replace('#include <project_vertex>', FIN_V)
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `${CABEZA_F}${declarar(s.fragmentShader, RELOJ, 'uTime')}float calma;\nvoid main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${quieta ? 'calma = 1.0;' : `
        vec2 eje = vec2(dot(vAgua.xz, vec2(0.78, 0.62)), dot(vAgua.xz, vec2(-0.62, 0.78)));
        vec4 lejos = texture2D(manchas, eje * vec2(0.00009, 0.00034) + uTime * 0.00004);
        vec4 cerca = texture2D(manchas, eje * vec2(0.0006, 0.0021) - uTime * 0.0002);
        float veta = smoothstep(0.34, 0.66, lejos.r * 0.65 + cerca.g * 0.35);
        diffuseColor.rgb *= mix(vec3(0.66, 0.68, 0.72), vec3(1.22, 1.17, 1.08), veta);
        float riachuelo = smoothstep(7900.0, 7350.0, vAgua.x) * smoothstep(1500.0, 2150.0, vAgua.z);
        float dique = smoothstep(6900.0, 6750.0, vAgua.x) * smoothstep(-2500.0, -2200.0, vAgua.z) * smoothstep(1500.0, 1300.0, vAgua.z);
        calma = max(riachuelo, dique);
        float aire = smoothstep(450.0, 900.0, cameraPosition.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.040, 0.043, 0.031) * (0.7 + 0.6 * cerca.b), riachuelo * 0.92);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.082, 0.078, 0.054), vec3(0.15, 0.115, 0.05), aire) * (0.8 + 0.4 * cerca.b), dique * 0.85);`}`)
      .replace('#include <normal_fragment_maps>', `
        float dist = length(vViewPosition);
        vec2 q = vAgua.xz;
        vec2 p1 = texture2D(olas, q * 0.115 + uTime * vec2(0.021, 0.013)).rg - 0.5;
        vec2 p2 = texture2D(olas, q.yx * 0.031 - uTime * vec2(0.009, 0.006)).rg - 0.5;
        vec2 p3 = texture2D(olas, q * 0.0047 + uTime * vec2(0.0016, 0.0011)).rg - 0.5;
        vec2 p4 = texture2D(olas, mat2(0.8, 0.6, -0.6, 0.8) * q * 0.0121 + uTime * vec2(-0.003, 0.002)).rg - 0.5;
        vec2 pend = p1 * 0.30 * (1.0 - smoothstep(120.0, 900.0, dist)) + p2 * 0.34 * (1.0 - smoothstep(700.0, 3500.0, dist)) + p4 * 0.2 + p3 * 0.22 * (1.0 - 0.6 * smoothstep(3000.0, 12000.0, dist));
        pend *= mix(1.0, 0.3, calma);
        vec3 nMundo = normalize(vec3(-pend.x, 1.0, -pend.y));
        normal = normalize((viewMatrix * vec4(nMundo, 0.0)).xyz);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.09, 0.34, smoothstep(20.0, 2600.0, length(vViewPosition))) * mix(1.0, 0.75, calma);`)
  }
  m.customProgramCacheKey = () => (quieta ? 'agua-quieta' : 'agua-rio')
  return m
}

let lago: THREE.MeshStandardMaterial | null = null
/** Water of lakes, small docks and pools. */
export const materialAgua = (): THREE.MeshStandardMaterial => (lago ??= crearAgua(true))

export function crearRio(): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.PlaneGeometry(100_000, 100_000, 26, 26).rotateX(-Math.PI / 2), crearAgua(false))
  o.position.y = NIVEL
  o.receiveShadow = true
  o.name = 'rio'
  return o
}

/** Foam and wet mud along the shore. uv.x = meters toward the water, uv.y = meters along. */
export function materialEspuma(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: '#d8ccb4', roughness: 0.75, blending: THREE.CustomBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 18 })
  m.defines = { USE_UV: '' }
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.olas = { value: texturaOlas() }
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `uniform sampler2D olas;\n${declarar(s.fragmentShader, RELOJ, 'uTime')}void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ruido = texture2D(olas, vUv.yx * vec2(0.043, 0.07) + vec2(uTime * 0.01, 0.0)).b;
        float fino = texture2D(olas, vUv * 0.21 - uTime * 0.02).b;
        float ola = fract(vUv.x * 0.11 + ruido * 0.9 + uTime * 0.055);
        float cresta = smoothstep(0.78, 0.97, ola) * smoothstep(1.0, 0.97, ola) * smoothstep(15.0, 3.0, vUv.x);
        float borde = smoothstep(2.6 + ruido * 3.0, 0.2, vUv.x);
        diffuseColor.a = clamp((cresta * 0.75 + borde * 0.8) * smoothstep(0.36, 0.62, fino), 0.0, 0.85);`)
  }
  m.customProgramCacheKey = () => 'agua-espuma'
  return m
}
