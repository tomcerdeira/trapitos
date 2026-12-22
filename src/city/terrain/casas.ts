import * as THREE from 'three'
import type { Frame } from '../../core/types'
import { shareUniforms } from '../../core/uniforms'
import { type Rng, seeded } from '../../rules'
import type { City } from '../city'
import { CIUDAD, NORTE_OESTE, SUR, SUR_LEJOS } from './costa'
import { adentro } from './lugares'
import { CALLE, CELDA, PASO_X, PASO_Z, giroDe } from './suelo'

const CASAS = 22
const COPAS = 7
const CUPO = 700
const MS = 1.2
const TECHOS = ['#8f4a34', '#a45a3f', '#b9b4a8', '#8d8a84', '#6e6b66', '#9a8b78', '#c6c0b2', '#7a4a3a'].map((c) => new THREE.Color(c))

/** Las casas crecen desde el piso en el borde del radio: así no aparecen de golpe. */
function crecer(m: THREE.MeshStandardMaterial, clave: string, foco: { value: THREE.Vector3 }, casa: boolean) {
  m.onBeforeCompile = (s) => {
    shareUniforms(s)
    s.uniforms.foco = foco
    s.vertexShader = s.vertexShader
      .replace('void main() {', 'uniform vec3 foco;\nvarying vec3 vCasa;\nvarying float vTecho;\nvoid main() {')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec2 pie = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
        transformed.y *= 1.0 - smoothstep(foco.z * 0.78, foco.z * 0.98, distance(pie, foco.xy));
        vCasa = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) * position;
        vTecho = normal.y;`)
    if (casa) s.fragmentShader = s.fragmentShader
      .replace('void main() {', `varying vec3 vCasa;\nvarying float vTecho;\n${s.fragmentShader.includes('uniform float uNight') ? '' : 'uniform float uNight;\nuniform float uPower;\n'}float vidrio = 0.0;\nvoid main() {`)
      .replace('#include <color_fragment>', `
        vec3 pared = mix(vec3(0.62, 0.58, 0.5), vColor.rgb * 1.6, 0.25);
        diffuseColor.rgb = vTecho > 0.5 ? vColor.rgb : pared;
        if (vTecho < 0.5) {
          vec2 w = vec2(vCasa.x + vCasa.z, vCasa.y);
          vec2 f = abs(fract(w / vec2(3.1, 3.0)) - vec2(0.5, 0.52));
          vidrio = step(f.x, 0.17) * step(f.y, 0.22);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.055, 0.06), vidrio);
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * vidrio * step(0.45, fract(vColor.r * 37.0 + floor(vCasa.x / 3.1) * 0.37)) * uNight * uPower * 1.2;')
  }
  m.customProgramCacheKey = () => `gba-${clave}`
  return m
}

function geoCopa(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 2)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const r = 1 + 0.17 * Math.sin(v.x * 5.1 + v.y * 3) * Math.cos(v.z * 4.3) + 0.1 * Math.sin(v.y * 9 + v.x * 7)
    p.setXYZ(i, v.x * r * 0.5, v.y * r * 0.42 + 0.62, v.z * r * 0.5)
  }
  g.computeVertexNormals()
  return g
}

interface Manzana { clave: string; x: number; z: number; giro: number; d: number }

/** Casas y árboles del conurbano alrededor del foco, en un cupo fijo de manzanas. */
export class Casas {
  readonly root = new THREE.Group()
  private foco = { value: new THREE.Vector3(1e9, 1e9, 1) }
  private casas: THREE.InstancedMesh
  private copas: THREE.InstancedMesh
  private libres = Array.from({ length: CUPO }, (_, i) => CUPO - 1 - i)
  private puestas = new Map<string, number>()
  private cola: Manzana[] = []
  private ultimo = new THREE.Vector3(1e9, 0, 1e9)
  private m4 = new THREE.Matrix4()

  constructor(private city: City) {
    const caja = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
    this.casas = new THREE.InstancedMesh(caja, crecer(new THREE.MeshStandardMaterial({ roughness: 0.9 }), 'casa', this.foco, true), CUPO * CASAS)
    this.copas = new THREE.InstancedMesh(geoCopa(), crecer(new THREE.MeshStandardMaterial({ roughness: 1 }), 'copa', this.foco, false), CUPO * COPAS)
    for (const o of [this.casas, this.copas]) {
      o.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(o.count * 3).fill(1), 3)
      o.count = 0
      o.frustumCulled = false
      o.castShadow = o.receiveShadow = true
      this.root.add(o)
    }
    this.root.name = 'casas'
  }

  update(f: Frame): void {
    const radio = THREE.MathUtils.clamp(520 + f.altitude * 1.1, 520, 1500)
    this.foco.value.set(f.focus.x, f.focus.z, radio)
    if (Math.hypot(f.focus.x - this.ultimo.x, f.focus.z - this.ultimo.z) > 45 || Math.abs(radio - this.ultimo.y) > 60) {
      this.ultimo.set(f.focus.x, radio, f.focus.z)
      this.planear(f.focus.x, f.focus.z, radio)
    }
    const t0 = performance.now()
    while (this.cola.length && performance.now() - t0 < MS) this.poner(this.cola.pop()!)
  }

  private planear(x: number, z: number, radio: number) {
    const quiero = new Map<string, Manzana>()
    const [c0, c1] = [Math.floor((x - radio) / CELDA), Math.floor((x + radio) / CELDA)]
    for (let i = c0; i <= c1; i++) for (let j = Math.floor((z - radio) / CELDA); j <= Math.floor((z + radio) / CELDA); j++) this.juntar(quiero, i, j, x, z, radio)
    for (const [clave, lugar] of this.puestas) if (!quiero.has(clave)) { this.vaciar(lugar); this.libres.push(lugar); this.puestas.delete(clave) }
    this.cola = [...quiero.values()].filter((m) => !this.puestas.has(m.clave)).sort((p, q) => q.d - p.d)
  }
  private juntar(out: Map<string, Manzana>, i: number, j: number, x: number, z: number, radio: number) {
    const giro = giroDe(i, j)
    const [c, s] = [Math.cos(giro), Math.sin(giro)]
    const [ox, oz] = [(i + 0.5) * CELDA, (j + 0.5) * CELDA]
    const [rx, rz] = [x - ox, z - oz]
    const [qx, qz] = [c * rx + s * rz, -s * rx + c * rz]
    for (let u = Math.floor((qx - radio) / PASO_X); u <= (qx + radio) / PASO_X; u++) for (let v = Math.floor((qz - radio) / PASO_Z); v <= (qz + radio) / PASO_Z; v++) {
      const [lx, lz] = [(u + 0.5) * PASO_X, (v + 0.5) * PASO_Z]
      const [wx, wz] = [c * lx - s * lz, s * lx + c * lz]
      const d = Math.hypot(ox + wx - x, oz + wz - z)
      if (d > radio || Math.max(Math.abs(wx), Math.abs(wz)) > CELDA / 2 - 62) continue
      out.set(`${i},${j},${u},${v}`, { clave: `${i},${j},${u},${v}`, x: ox + wx, z: oz + wz, giro, d })
    }
  }
  private habitable(x: number, z: number): boolean {
    if (adentro(x, z, CIUDAD) || this.city.blocksNear(x, z, 70).length) return false
    return [NORTE_OESTE, SUR, SUR_LEJOS].some((p) => [[-55, -46], [55, -46], [55, 46], [-55, 46]].every(([a, b]) => adentro(x + a, z + b, p)))
  }
  private vaciar(lugar: number) {
    this.m4.makeScale(0, 0, 0)
    for (let k = 0; k < CASAS; k++) this.casas.setMatrixAt(lugar * CASAS + k, this.m4)
    for (let k = 0; k < COPAS; k++) this.copas.setMatrixAt(lugar * COPAS + k, this.m4)
    this.subir(lugar)
  }
  private subir(lugar: number) {
    for (const [o, n] of [[this.casas, CASAS], [this.copas, COPAS]] as const) {
      o.instanceMatrix.addUpdateRange(lugar * n * 16, n * 16)
      o.instanceMatrix.needsUpdate = true
      o.instanceColor!.addUpdateRange(lugar * n * 3, n * 3)
      o.instanceColor!.needsUpdate = true
      o.count = Math.max(o.count, (lugar + 1) * n)
    }
  }
  private poner(m: Manzana) {
    if (!this.libres.length || !this.habitable(m.x, m.z)) return
    const lugar = this.libres.pop()!
    this.puestas.set(m.clave, lugar)
    const rng = seeded([...m.clave].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7))
    this.vaciar(lugar)
    this.edificar(lugar, m, rng)
    this.subir(lugar)
  }
  private edificar(lugar: number, m: Manzana, rng: Rng) {
    const [c, s] = [Math.cos(-m.giro), Math.sin(-m.giro)]
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -m.giro)
    const color = new THREE.Color()
    const poner = (o: THREE.InstancedMesh, k: number, lx: number, lz: number, w: number, h: number, d: number, tono: THREE.Color) => {
      this.m4.compose(new THREE.Vector3(m.x + c * lx + s * lz, -0.12, m.z - s * lx + c * lz), q, new THREE.Vector3(w, h, d))
      o.setMatrixAt(k, this.m4)
      o.setColorAt(k, tono)
    }
    const [hx, hz] = [(PASO_X - CALLE) / 2 - 3.5, (PASO_Z - CALLE) / 2 - 3.5]
    const porLado = 7
    const [ancho, prof] = [(hx * 2) / porLado, 17]
    for (let k = 0; k < CASAS; k++) {
      if (rng() < 0.1) continue
      const h = rng() < 0.62 ? 3.3 + rng() * 0.8 : rng() < 0.9 ? 6.2 + rng() : 9.5
      const d = prof * (0.6 + rng() * 0.5)
      color.copy(TECHOS[Math.floor(rng() * TECHOS.length)]).multiplyScalar(0.75 + rng() * 0.45)
      if (k < porLado * 2) poner(this.casas, lugar * CASAS + k, -hx + ancho * ((k % porLado) + 0.5), (k < porLado ? -1 : 1) * (hz - d / 2), ancho * 0.97, h, d, color)
      else { const j = k - porLado * 2; poner(this.casas, lugar * CASAS + k, (j % 2 ? -1 : 1) * (hx - d / 2), -hz + 25 + Math.floor(j / 2) * 9.5, d, h, 9.2, color) }
    }
    for (let k = 0; k < COPAS; k++) {
      const h = 5 + rng() * 4
      const borde = rng() < 0.65
      color.setRGB(0.045 + rng() * 0.03, 0.075 + rng() * 0.035, 0.022)
      poner(this.copas, lugar * COPAS + k, borde ? (rng() - 0.5) * hx * 2 : (rng() - 0.5) * 40, borde ? (rng() < 0.5 ? -1 : 1) * (hz + 2) : (rng() - 0.5) * 26, h, h, h, color)
    }
  }
}
