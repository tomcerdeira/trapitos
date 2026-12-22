import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import type { P2 } from '../hitos/kit'
import { texturaManchas } from './ondas'

const COPAS = `
        float parque = smoothstep(0.34, 0.5, texture2D(manchas, vSuelo * 0.0047).g + 0.12 * medio);
        for (int i = 0; i < 4; i++) {
          vec2 c = vSuelo / 8.5 + vec2(i & 1, i >> 1) * 0.5 + float(i) * 7.3;
          vec2 id = floor(c);
          vec4 az = fract(sin(vec4(dot(id, vec2(12.98, 78.23)), dot(id, vec2(39.34, 11.13)), dot(id, vec2(73.15, 52.23)), dot(id, vec2(9.13, 27.17)))) * 43758.5);
          vec2 l = (c - id - 0.5 - (az.xy - 0.5) * 0.5) * 8.5;
          float r = (2.2 + 2.2 * az.z) * step(az.w, 0.25 + 0.5 * parque);
          diffuseColor.rgb *= 1.0 - 0.62 * (1.0 - smoothstep(r - 0.6, r + 0.6 + px, length(l + uSunDir.xz * 4.0))) * step(0.1, r);
          float copa = (1.0 - smoothstep(r - 0.4 - px * 0.5, r + 0.2 + px * 0.5, length(l) + (grano - 0.5) * 2.0)) * step(0.1, r);
          float lado = 0.75 + 0.45 * dot(l / max(r, 0.1), normalize(uSunDir.xz + 0.001));
          vec3 hoja = az.y > 0.86 ? vec3(0.2, 0.13, 0.3) : mix(vec3(0.05, 0.085, 0.025), vec3(0.1, 0.13, 0.04), az.x);
          diffuseColor.rgb = mix(diffuseColor.rgb, hoja * lado, copa);
        }`

const hechos = new Map<boolean, THREE.MeshStandardMaterial>()
/** `arbolado` pinta copas y sombras, para plazas vistas de lejos.
 *  Pasto, balasto y pista. El metal de la pintura es la parte cubierta de yuyos. Color por vértice con manchas en tres escalas, sin repetición a la vista. */
export function materialCampo(arbolado = false): THREE.MeshStandardMaterial {
  const antes = hechos.get(arbolado)
  if (antes) return antes
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: arbolado ? 4 : -4 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.manchas = { value: texturaManchas() }
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 pasta;\nvarying vec2 vSuelo;\nvarying float vYuyo;\nvoid main() {\nvYuyo = pasta.y;').replace('#include <project_vertex>', '#include <project_vertex>\nvSuelo = (modelMatrix * vec4(transformed, 1.0)).xz;')
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `varying vec2 vSuelo;\nvarying float vYuyo;\nuniform sampler2D manchas;\n${s.fragmentShader.includes('uniform vec3 uSunDir') ? '' : 'uniform vec3 uSunDir;\n'}void main() {`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 grande = texture2D(manchas, vSuelo * 0.0023);
        float medio = texture2D(manchas, vSuelo.yx * 0.031).g;
        float px = length(fwidth(vSuelo));
        float fino = 1.0 - smoothstep(0.04, 0.3, px);
        vec2 girado = mat2(0.8, 0.6, -0.6, 0.8) * vSuelo;
        float grano = mix(0.5, texture2D(manchas, vSuelo * 0.43).r * 0.5 + texture2D(manchas, girado * 1.73).g * 0.5, fino);
        float yuyo = vYuyo * smoothstep(0.42, 0.62, medio * 0.55 + grande.b * 0.45 + (grano - 0.5) * 0.3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.155, 0.05), yuyo);
        diffuseColor.rgb *= (0.62 + 0.76 * grande.r) * (0.72 + 0.56 * medio) * (0.3 + 1.4 * grano);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 1.05, 0.72), smoothstep(0.45, 0.75, grande.g) * 0.6);${arbolado ? COPAS : ''}`)
  }
  m.customProgramCacheKey = () => (arbolado ? 'campo-copas' : 'campo')
  hechos.set(arbolado, m)
  return m
}

/** Eje largo de un contorno: centro, dirección unitaria. */
export function ejeLargo(pts: readonly P2[]): { x: number; z: number; ux: number; uz: number } {
  let [a, x, z] = [0, 0, 0]
  let [xx, zz, xz] = [0, 0, 0]
  const puntos: P2[] = pts.flatMap((p, i) => { const q = pts[(i + 1) % pts.length]; const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 10)); return Array.from({ length: n }, (_, j): P2 => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]) })
  for (const [px, pz] of puntos) { a++; x += px; z += pz }
  x /= a; z /= a
  for (const [px, pz] of puntos) { xx += (px - x) ** 2; zz += (pz - z) ** 2; xz += (px - x) * (pz - z) }
  const t = Math.atan2(2 * xz, xx - zz) / 2
  return { x, z, ux: Math.cos(t), uz: Math.sin(t) }
}

/** Tramos interiores de la recta que pasa por (x, z) con dirección (ux, uz), en metros sobre la recta. */
export function cortes(pts: readonly P2[], x: number, z: number, ux: number, uz: number): P2[] {
  const t = pts.flatMap((a, i) => {
    const b = pts[(i + 1) % pts.length]
    const [da, db] = [a, b].map((p) => (p[0] - x) * uz - (p[1] - z) * ux)
    if (da > 0 === db > 0) return []
    const k = da / (da - db)
    return [(a[0] + (b[0] - a[0]) * k - x) * ux + (a[1] + (b[1] - a[1]) * k - z) * uz]
  }).sort((p, q) => p - q)
  return Array.from({ length: t.length >> 1 }, (_, i): P2 => [t[i * 2], t[i * 2 + 1]])
}
