import * as THREE from 'three'
import { type Surface, texture } from '../../assets'
import { shareUniforms } from '../../core/uniforms'
import { materialCampo } from '../terrain/campo'

/** `liso` has no texture: color, roughness and metalness are per vertex. */
export type Clave = Exclude<Surface, 'asphalt'> | 'asphalt' | 'liso' | 'calado' | 'campo'

/** Meters covered by one repeat of each texture. */
export const PASO: Record<Clave, number> = { asphalt: 5, cobble: 3.2, tiles: 2, plaster: 3.4, worn: 3.4, chapa: 1.7, brick: 2, concrete: 4, panel: 3.6, grass: 7, liso: 1, calado: 1, campo: 1 }
/** Compensates for very dark or yellow textures. */
const TINTE: Partial<Record<Clave, THREE.Color>> = { brick: new THREE.Color(3.4, 2.5, 2.2), grass: new THREE.Color(0.62, 1.05, 0.95), tiles: new THREE.Color(2.2, 2.2, 2.2), cobble: new THREE.Color(1.1, 1.1, 1.1) }
export const BRILLO_MAX = 16

/** Roughness and metalness per vertex, plus own light at night. */
export function conBrillo<T extends THREE.MeshStandardMaterial>(m: T, clave: string, extra?: (s: Parameters<THREE.Material['onBeforeCompile']>[0]) => void): T {
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'attribute vec4 brillo;\nattribute vec4 pasta;\nvarying vec3 vBrillo;\nvarying vec2 vPasta;\nvoid main() {\nvBrillo = brillo.rgb * 16.0; vPasta = pasta.xy;')
    s.fragmentShader = s.fragmentShader
      .replace('void main() {', `${s.fragmentShader.includes('uniform float uNight') ? '' : 'uniform float uNight;\nuniform float uPower;\n'}varying vec3 vBrillo;\nvarying vec2 vPasta;\nvoid main() {`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vPasta.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vPasta.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vBrillo * uNight * uPower;')
    extra?.(s)
  }
  m.customProgramCacheKey = () => `hito-${clave}`
  // Wins against the sidewalk floor, which is at the same height
  Object.assign(m, { polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 })
  return m
}

/** Railing or wire mesh: looks see-through without spending triangles. */
function reja(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.strokeStyle = '#fff'
  g.lineWidth = 5
  for (const d of [0, 32, 64]) { g.beginPath(); g.moveTo(d, 0); g.lineTo(d, 64); g.moveTo(0, d); g.lineTo(64, d); g.stroke() }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.setScalar(6)
  return t
}

const hechos = new Map<string, THREE.MeshStandardMaterial>()
function crear(k: Clave): THREE.MeshStandardMaterial {
  if (k === 'liso') return conBrillo(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.1 }), 'v')
  if (k === 'campo') return materialCampo()
  if (k === 'calado') return conBrillo(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, alphaMap: reja(), alphaTest: 0.35, side: THREE.DoubleSide }), 'v')
  return conBrillo(new THREE.MeshStandardMaterial({ vertexColors: true, color: TINTE[k] ?? '#fff', map: texture(`${k}_d`), normalMap: texture(`${k}_n`), roughnessMap: texture(`${k}_r`), roughness: 1, metalness: 1 }), 'v')
}
export function material(k: Clave): THREE.MeshStandardMaterial {
  if (!hechos.has(k)) hechos.set(k, crear(k))
  return hechos.get(k)!
}
