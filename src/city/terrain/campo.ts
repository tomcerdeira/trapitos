import * as THREE from 'three'
import { shareUniforms } from '../../core/uniforms'
import type { P2 } from '../hitos/kit'
import { COPAS, declarar } from './copas'
import { texturaManchas } from './ondas'

/** Woods with clearings, winding paths and, in the reserve by the river, lagoons. */
const BOSQUE = `
        float monte = smoothstep(0.34, 0.5, texture2D(manchas, vSuelo * 0.0047).g + 0.12 * medio);
        float claro = smoothstep(0.5, 0.62, texture2D(manchas, vSuelo * 0.0019).a);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.62, 0.6, 0.7), smoothstep(450.0, 900.0, cameraPosition.y));
        diffuseColor.rgb = copas(diffuseColor.rgb, vSuelo, (0.2 + 0.5 * monte) * (1.0 - 0.75 * claro), px, grano);
        float curva = abs(texture2D(manchas, vSuelo.yx * 0.0017).b - 0.5) / max(length(vec2(dFdx(texture2D(manchas, vSuelo.yx * 0.0017).b), dFdy(texture2D(manchas, vSuelo.yx * 0.0017).b))) / px, 1e-5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.25, 0.17), 0.8 * (1.0 - smoothstep(2.0, 2.0 + px, curva)));
        float laguna = smoothstep(0.6, 0.63, texture2D(manchas, vSuelo * 0.00083 + 0.3).r) * smoothstep(7050.0, 7150.0, vSuelo.x);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.075, 0.045), laguna);`

const hechos = new Map<boolean, THREE.MeshStandardMaterial>()
/** `arbolado` paints treetops and shadows, for squares seen from far away.
 * Grass, ballast and runway. The paint's metalness is the part covered by weeds. Vertex color with blotches at three scales, no visible repetition. */
export function materialCampo(arbolado = false): THREE.MeshStandardMaterial {
  const antes = hechos.get(arbolado)
  if (antes) return antes
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: arbolado ? 4 : -4 })
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.manchas = { value: texturaManchas() }
    s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec4 pasta;\nvarying vec2 vSuelo;\nvarying float vYuyo;\nvoid main() {\nvYuyo = pasta.y;').replace('#include <project_vertex>', '#include <project_vertex>\nvSuelo = (modelMatrix * vec4(transformed, 1.0)).xz;')
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `varying vec2 vSuelo;\nvarying float vYuyo;\nuniform sampler2D manchas;\n${declarar(s.fragmentShader, 'vec3', 'uSunDir')}${arbolado ? COPAS : ''}void main() {`)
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
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 1.05, 0.72), smoothstep(0.45, 0.75, grande.g) * 0.6);${arbolado ? BOSQUE : ''}`)
  }
  m.customProgramCacheKey = () => (arbolado ? 'campo-copas' : 'campo')
  hechos.set(arbolado, m)
  return m
}

/** Long axis of an outline: center, unit direction. */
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

/** Inner spans of the line through (x, z) with direction (ux, uz), in meters along the line. */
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
