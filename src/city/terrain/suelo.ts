import * as THREE from 'three'
import { texture } from '../../assets'
import { shareUniforms } from '../../core/uniforms'
import { seeded } from '../../rules'
import type { City } from '../city'
import { CIUDAD, NORTE_OESTE, SUR, SUR_LEJOS } from './costa'
import { COPAS, declarar } from './copas'
import { contorno, diques } from './lugares'
import { texturaManchas } from './ondas'

const forma = (xz: readonly number[], huecos: readonly (readonly (readonly [number, number])[])[] = []): THREE.BufferGeometry => {
  const s = new THREE.Shape(Array.from({ length: xz.length / 2 }, (_, i) => new THREE.Vector2(xz[i * 2], -xz[i * 2 + 1])))
  s.holes.push(...huecos.map((h) => new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))))
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2)
}
const MUNDO = '#include <project_vertex>\nvSuelo = (modelMatrix * vec4(transformed, 1.0)).xz;'

/** Asphalt for the whole city, under the detailed street. */
export function crearSueloCiudad(city: City): THREE.Mesh {
  const m = new THREE.MeshStandardMaterial({ map: texture('asphalt_d'), color: '#c9c8c6', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 6 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.manchas = { value: texturaManchas() }
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vSuelo;\nvoid main() {').replace('#include <project_vertex>', MUNDO)
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `varying vec2 vSuelo;\nuniform sampler2D manchas;\n${declarar(s.fragmentShader, 'vec3', 'uSunDir')}${COPAS}void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        diffuseColor.rgb *= 0.8 + 0.42 * texture2D(manchas, vSuelo * 0.0031).r;
        float aire = smoothstep(450.0, 900.0, cameraPosition.y);
        if (aire > 0.0) {
          float verde = smoothstep(0.36, 0.52, texture2D(manchas, vSuelo * 0.0061).g);
          vec3 baldio = mix(vec3(0.21, 0.2, 0.175), vec3(0.1, 0.125, 0.045), verde) * (0.7 + 0.6 * texture2D(manchas, vSuelo * 0.031).b);
          diffuseColor.rgb = mix(diffuseColor.rgb, copas(baldio, vSuelo, 0.12 + 0.4 * verde, length(fwidth(vSuelo)), 0.5), aire);
        }`)
  }
  m.customProgramCacheKey = () => 'suelo-ciudad'
  const g = forma(CIUDAD, diques(city).map(contorno))
  const uv = g.getAttribute('uv') as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5)
  const o = new THREE.Mesh(g, m)
  o.position.y = -0.05
  o.receiveShadow = true
  o.name = 'suelo'
  return o
}

/** Suburb neighborhoods: 2.4 km cells, each with its rotated grid. */
export const CELDA = 2400
export const PASO_X = 112
export const PASO_Z = 92
export const CALLE = 13
const GIROS = Uint8Array.from({ length: 64 * 64 }, ((rng) => () => rng() * 255)(seeded(1580)))
/** Radians of the grid in a cell. */
export const giroDe = (i: number, j: number): number => (GIROS[(j & 63) * 64 + (i & 63)] / 255) * 1.5 - 0.75
let giros: THREE.DataTexture | null = null
function texturaGiros() {
  if (giros) return giros
  giros = new THREE.DataTexture(GIROS, 64, 64, THREE.RedFormat)
  giros.needsUpdate = true
  return giros
}

const CONURBANO = `#include <color_fragment>
  vec2 celda = floor(vSuelo / ${CELDA}.0);
  float g = texelFetch(giros, ivec2(celda) & 63, 0).r * 1.5 - 0.75;
  vec2 rel = vSuelo - (celda + 0.5) * ${CELDA}.0;
  vec2 q = vec2(cos(g) * rel.x + sin(g) * rel.y, -sin(g) * rel.x + cos(g) * rel.y);
  vec2 paso = vec2(${PASO_X}.0, ${PASO_Z}.0);
  vec2 id = floor(q / paso);
  vec2 l = q - (id + 0.5) * paso;
  vec2 borde = paso * 0.5 - abs(l);
  float px = max(length(fwidth(vSuelo)) * 0.7, 0.001);
  float azarM = azar(id + celda * 17.0);
  vec4 macro = texture2D(manchas, vSuelo * 0.00021);
  float verde = step(azarM, 0.05 + 0.1 * smoothstep(0.5, 0.75, macro.g));
  float galpon = step(0.93 - 0.2 * smoothstep(0.55, 0.8, macro.b), azarM) * (1.0 - verde);
  vec2 lote = floor(l / vec2(9.3, 15.0));
  float h = azar(lote + id * 7.0);
  vec3 techo = h < 0.24 ? vec3(0.30, 0.125, 0.075) : h < 0.42 ? vec3(0.42, 0.41, 0.39) : h < 0.55 ? vec3(0.17, 0.165, 0.16) : h < 0.75 ? vec3(0.075, 0.105, 0.035) : vec3(0.24, 0.215, 0.185);
  techo *= 0.75 + 0.5 * azar(lote.yx + id);
  vec3 pulmon = mix(vec3(0.075, 0.1, 0.035), vec3(0.17, 0.15, 0.11), azar(floor(l / 7.0) + id));
  float fondo = smoothstep(26.0, 30.0, min(borde.x, borde.y));
  // On foot, roofs painted on the floor turn into a courtyard
  vec3 manzana = mix(techo, pulmon, max(fondo, 1.0 - smoothstep(12.0, 70.0, cameraPosition.y)));
  float copa = smoothstep(0.62, 0.78, texture2D(manchas, vSuelo * 0.021).r + 0.12 * texture2D(manchas, vSuelo * 0.11).g);
  manzana = mix(manzana, vec3(0.036, 0.058, 0.018), copa * 0.85);
  manzana = mix(manzana, vec3(0.085, 0.125, 0.04) * (0.7 + 0.6 * macro.a), verde);
  manzana = mix(manzana, vec3(0.34, 0.34, 0.33) * (0.7 + 0.5 * azar(id.yx)), galpon * (1.0 - fondo * 0.4));
  vec3 medio = mix(vec3(0.27, 0.215, 0.175) * (0.8 + 0.4 * azarM), vec3(0.11, 0.13, 0.06), 0.16 + 0.42 * smoothstep(0.38, 0.7, macro.r));
  manzana = mix(manzana, medio, smoothstep(3.0, 11.0, px));
  float calle = 1.0 - smoothstep(${(CALLE / 2).toFixed(1)} - px, ${(CALLE / 2).toFixed(1)} + px, min(borde.x, borde.y));
  float vereda = (1.0 - smoothstep(9.0 - px, 9.0 + px, min(borde.x, borde.y))) * (1.0 - calle);
  vec3 asfalto = vec3(0.075, 0.074, 0.072);
  manzana = mix(manzana, vec3(0.24, 0.23, 0.21), vereda * 0.7);
  vec3 c = mix(manzana, asfalto, calle * (1.0 - smoothstep(16.0, 60.0, px)));
  vec2 bc = ${CELDA}.0 * 0.5 - abs(rel);
  vec2 linde = floor(vSuelo / ${CELDA}.0 + 0.5);
  float ancho = bc.x < bc.y ? azar(vec2(linde.x, celda.y) + 3.0) : azar(vec2(celda.x, linde.y) + 71.0);
  float avenida = (1.0 - smoothstep(15.0, 15.0 + px * 1.5, min(bc.x, bc.y))) * step(0.55, ancho);
  c = mix(c, asfalto * 1.15, avenida * (1.0 - smoothstep(30.0, 90.0, px)));
  float rural = smoothstep(17000.0, 34000.0, length(vSuelo + macro.xy * 6000.0));
  vec2 campo = floor((vSuelo + macro.ba * 90.0) / vec2(620.0, 480.0));
  vec3 pampa = mix(vec3(0.115, 0.13, 0.045), vec3(0.2, 0.165, 0.085), azar(campo));
  diffuseColor.rgb = mix(c, pampa, rural);
  luzCalle = calle * (1.0 - rural) * smoothstep(0.985, 1.0, max(cos(l.x * 0.21), 0.0) + 0.02) + 0.035 * (1.0 - rural) * smoothstep(2.0, 10.0, px);`

/** Greater Buenos Aires up to the horizon: low blocks, avenues, greenery and then countryside. */
export function crearConurbano(): THREE.Object3D {
  const m = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.96, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.manchas = { value: texturaManchas() }
    s.uniforms.giros = { value: texturaGiros() }
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec2 vSuelo;\nvoid main() {').replace('#include <project_vertex>', MUNDO)
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `varying vec2 vSuelo;\nuniform sampler2D manchas;\nuniform sampler2D giros;\n${s.fragmentShader.includes('uniform float uNight') ? '' : 'uniform float uNight;\nuniform float uPower;\n'}float luzCalle = 0.0;\nfloat azar(vec2 p) { vec3 r = fract(vec3(p.xyx) * 0.1031); r += dot(r, r.yzx + 33.33); return fract((r.x + r.y) * r.z); }\nvoid main() {`)
      .replace('#include <color_fragment>', CONURBANO)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * luzCalle * uNight * uPower * 1.4;')
  }
  m.customProgramCacheKey = () => 'suelo-conurbano'
  const root = new THREE.Group()
  root.name = 'conurbano'
  // The south shore sits higher to beat the floor that follows the player; the other passes under the city
  for (const [xz, y] of [[NORTE_OESTE, -0.12], [SUR, 0.09], [SUR_LEJOS, 0.09]] as const) {
    const o = new THREE.Mesh(forma(xz), m)
    o.position.y = y
    o.receiveShadow = true
    root.add(o)
  }
  return root
}
