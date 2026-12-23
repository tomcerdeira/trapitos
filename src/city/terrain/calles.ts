import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import { release } from '../../core/device'
import { type City, type Edge, walkFor } from '../city'
import { COPAS, declarar } from './copas'
import { texturaManchas } from './ondas'

const VERTICE = /* glsl */ `
attribute vec4 aEje;
attribute vec4 aCalle;
varying vec4 vCalle;
varying vec3 vLugar;
varying vec2 vSuelo;
varying vec2 vRumbo;
void main() {`
const COLOCAR = /* glsl */ `
vec2 rumbo = normalize(aEje.zw - aEje.xy);
float largo = distance(aEje.xy, aEje.zw);
float t = mix(-aCalle.z, largo + aCalle.w, position.x);
float lado = position.z * aCalle.y;
vCalle = aCalle;
vLugar = vec3(t, lado, largo);
vRumbo = rumbo;
vSuelo = aEje.xy + rumbo * t + vec2(-rumbo.y, rumbo.x) * lado;
vec3 transformed = vec3(vSuelo.x, position.y, vSuelo.y);`

/** vCalle: curb to curb, wall to wall, setback at each end. */
const PINTAR = /* glsl */ `#include <color_fragment>
  float t = vLugar.x, lado = vLugar.y, d = abs(lado), medio = vCalle.x * 0.5;
  bool tramo = t > vCalle.z && t < vLugar.z - vCalle.w;
  if (!tramo && d > medio) discard;
  float px = length(fwidth(vSuelo)) * 0.7;
  vec4 macro = texture2D(manchas, vSuelo * 0.0031);
  vec3 c = vec3(0.085, 0.085, 0.088) * (0.8 + 0.5 * macro.r);
  bool avenida = vCalle.y >= 22.0;
  float carril = lado / 3.3;
  if (tramo) {
    if (avenida) {
      float raya = cubre(abs(fract(carril) - 0.5) * 3.3 - 1.5, px) * step(d, medio - 1.5) * mix(step(0.45, fract(t / 9.0)), 0.55, smoothstep(1.0, 4.0, px));
      c = mix(c, vec3(0.62), raya * 0.55);
      c = mix(c, vec3(0.6, 0.42, 0.06), cubre(0.4 - d, px) * 0.7);
    }
    float punta = min(t - vCalle.z, vLugar.z - vCalle.w - t);
    float cebra = cubre(1.8 - abs(punta - 3.0), px) * mix(step(0.5, fract(lado / 1.1)), 0.5, smoothstep(0.3, 1.0, px));
    c = mix(c, vec3(0.6), cebra * 0.7);
  }
  float fila = floor(carril), mano = lado > 0.0 ? 1.0 : -1.0;
  float corre = (t - mano * uTime * (7.0 + 3.0 * azar(vec2(fila, 3.0)))) / 13.0 + azar(vec2(fila, vLugar.z)) * 9.0;
  float suerte = azar(vec2(fila, floor(corre)));
  if (d < medio - 1.0 && suerte < (avenida ? 0.42 : 0.16)) {
    float auto_ = cubre(2.2 - abs(fract(corre) - 0.5) * 13.0, px) * cubre(0.95 - abs(fract(carril) - 0.5) * 3.3, px);
    float tono = fract(suerte * 91.7);
    c = mix(c, tono < 0.35 ? vec3(0.7) : tono < 0.55 ? vec3(0.05) : tono < 0.7 ? vec3(0.38, 0.05, 0.04) : tono < 0.85 ? vec3(0.62, 0.45, 0.03) : vec3(0.3, 0.33, 0.37), auto_);
  }
  c = mix(c, vec3(0.27, 0.255, 0.23) * (0.8 + 0.4 * macro.b), cubre(d - medio, px));
  // Garden strips: wide avenues have them in real life, and they fade before landing.
  float aire = smoothstep(450.0, 900.0, cameraPosition.y);
  if (tramo && vCalle.y >= 35.0 && aire > 0.0) {
    float jardin = vCalle.y >= 60.0 ? cubre(5.5 - abs(d - 15.0), px) : cubre(2.4 - d, px);
    c = mix(c, copas(vec3(0.1, 0.13, 0.045), vSuelo, 0.85, px, 0.5), jardin * aire);
  }
  if (tramo) {
    vec2 sol = vec2(dot(uSunDir.xz, vRumbo), dot(uSunDir.xz, vec2(-vRumbo.y, vRumbo.x)));
    for (int i = 0; i < 2; i++) {
      float s = i == 0 ? 1.0 : -1.0;
      float puesto = t / 9.0 + (i == 0 ? 0.0 : 0.5);
      float id = floor(puesto);
      vec2 az = vec2(azar(vec2(id + vLugar.z, s)), azar(vec2(s, id * 1.7 + vLugar.z)));
      float r = (2.3 + 1.9 * az.x) * step(az.y, 0.82);
      vec2 l = vec2((fract(puesto) - 0.5) * 9.0 + (az.x - 0.5) * 2.0, lado - s * (medio + 0.6));
      c *= 1.0 - 0.5 * cubre(r - length(l + sol * 4.0), px) * step(0.1, r);
      float luz = 0.8 + 0.45 * dot(l / max(r, 0.1), normalize(sol + 0.001));
      vec3 hoja = az.x > 0.9 ? vec3(0.2, 0.13, 0.3) : mix(vec3(0.05, 0.085, 0.025), vec3(0.105, 0.14, 0.042), fract(az.x * 7.0));
      c = mix(c, hoja * luz, cubre(r - length(l), px) * step(0.1, r));
    }
  }
  diffuseColor.rgb = c;
  farol = exp(-pow((d - medio) / 3.0, 2.0)) * mix(smoothstep(0.75, 1.0, cos(t * 0.21)), 0.2, smoothstep(2.0, 8.0, px)) * (avenida ? 1.0 : 0.45);`

const FUNCIONES = /* glsl */ `
varying vec4 vCalle;
varying vec3 vLugar;
varying vec2 vSuelo;
varying vec2 vRumbo;
uniform sampler2D manchas;
float farol = 0.0;
float azar(vec2 p) { vec3 r = fract(vec3(p.xyx) * 0.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }
float cubre(float dentro, float px) { return clamp(dentro / max(px, 0.05) + 0.5, 0.0, 1.0); }
`

function material(): THREE.MeshStandardMaterial {
  // Without depth writes the later street wins at each crossing: no flicker between flat pieces.
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 3 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.manchas = { value: texturaManchas() }
    s.vertexShader = s.vertexShader.replace('void main() {', VERTICE).replace('#include <begin_vertex>', COLOCAR)
    const f = s.fragmentShader
    const propios = [['vec3', 'uSunDir'], ['float', 'uTime'], ['float', 'uNight'], ['float', 'uPower']].map(([tipo, nombre]) => declarar(f, tipo, nombre)).join('')
    s.fragmentShader = f
      .replace('void main() {', `${FUNCIONES}${propios}${COPAS}void main() {`)
      .replace('#include <color_fragment>', PINTAR)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * farol * uNight * uPower * 0.8;')
  }
  m.customProgramCacheKey = () => 'calles-lejos'
  return m
}

/** Wide avenues, dock crossings and port roads that city.bin leaves as a gap: x, z, x, z, meters from wall to wall. */
const FALTAN = [
  [4734, -2170, 4753, -2487, 74], [4828, -237, 4891, 33, 74], [4850, 370, 4850, 550, 56], [4849, 766, 4990, 1274, 74],
  [6071, -1084, 6711, -1132, 26], [6172, -313, 6771, -366, 26], [6231, 337, 6991, 272, 26], [6541, 1012, 7003, 1309, 36], [7981, 1042, 8468, 893, 26],
  [3114, -4988, 4328, -4087, 40], [5845, -2196, 6492, -1875, 40], [2169, -5210, 2658, -4795, 40], [1994, -4856, 2445, -4463, 36], [2989, -5352, 3095, -5078, 36],
  [5482, -3772, 5667, -3231, 36], [5738, -2714, 6051, -2844, 36], [5227, -3622, 5346, -3850, 26], [4425, -4181, 4675, -4009, 26], [5889, -688, 5978, -402, 36], [5629, -2927, 5811, -2912, 26], [5940, 110, 5940, 270, 26],
]

/** Half the width of the widest street that crosses at that end. */
function retiro(city: City, e: Edge, nodo: number): number {
  const cruzan = city.nodes[nodo].edges.map((id) => city.edges[id]).filter((o) => o.id !== e.id && Math.abs(o.dx * e.dx + o.dz * e.dz) < 0.85)
  return Math.min(e.length * 0.4, Math.max(0, ...cruzan.map((o) => o.road / 2)))
}

/** Every street of the city seen from the air: one instance per segment, all in one draw. */
export function crearCalles(city: City): THREE.Mesh {
  const tramos = [
    ...FALTAN.map(([ax, az, bx, bz, ancho]) => ({ eje: [ax, az, bx, bz], calle: [ancho - walkFor(ancho) * 2, ancho, 0, 0] })),
    ...[...city.edges].sort((p, q) => p.width - q.width).map((e) => {
      const [a, b] = [city.pointOn(e, 0), city.pointOn(e, e.length)]
      return { eje: [a.x, a.z, b.x, b.z], calle: [e.road, Math.max(e.width, e.road + 3), retiro(city, e, e.a), retiro(city, e, e.b)] }
    }),
  ]
  const g = new THREE.InstancedBufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -0.04, -0.5, 1, -0.04, -0.5, 1, -0.04, 0.5, 0, -0.04, 0.5], 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3))
  g.setIndex([0, 2, 1, 0, 3, 2])
  g.setAttribute('aEje', new THREE.InstancedBufferAttribute(Float32Array.from(tramos.flatMap((q) => q.eje)), 4))
  g.setAttribute('aCalle', new THREE.InstancedBufferAttribute(Float32Array.from(tramos.flatMap((q) => q.calle)), 4))
  g.instanceCount = tramos.length
  const o = new THREE.Mesh(release(g), material())
  o.name = 'calles'
  o.frustumCulled = false
  o.receiveShadow = true
  o.renderOrder = 1
  return o
}
