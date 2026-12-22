import * as THREE from 'three'
import type { Frame } from '../core/types'
import { U } from '../core/uniforms'
import { seeded } from '../rules'
import type { Fogon } from './parrilla'

const HUMO = 60
const POLVO = 26
const CHISPAS = 14
const TOTAL = HUMO + POLVO
const VIDA_HUMO = 3.4
const VIDA_POLVO = 0.75

/** Nube blanda con bordes rotos. */
function nube(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const r = seeded(9)
  for (let i = 0; i < 46; i++) {
    const [a, d, s] = [r() * 6.28, r() * 30, 14 + r() * 20]
    const [x, y] = [64 + Math.cos(a) * d, 64 + Math.sin(a) * d]
    const k = g.createRadialGradient(x, y, 0, x, y, s)
    k.addColorStop(0, 'rgba(255,255,255,.13)'); k.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = k; g.fillRect(0, 0, 128, 128)
  }
  return new THREE.CanvasTexture(c)
}
const cuadros = (n: number, conUv: boolean) => {
  const g = new THREE.BufferGeometry()
  const uso = (a: Float32Array, k: number) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', uso(new Float32Array(n * 12), 3))
  g.setAttribute('color', uso(new Float32Array(n * 16), 4))
  if (conUv) {
    g.setAttribute('normal', uso(new Float32Array(n * 12), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(Array.from({ length: n }, () => [0, 0, 1, 0, 1, 1, 0, 1]).flat()), 2))
  }
  g.setIndex(Array.from({ length: n }, (_, i) => [0, 1, 2, 0, 2, 3].map((k) => i * 4 + k)).flat())
  return g
}
interface Mota { x: number; y: number; z: number; vx: number; vy: number; vz: number; edad: number; vida: number; talla: number; giro: number }
const muerta = (): Mota => ({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, edad: 9, vida: 1, talla: 0, giro: 0 })

const [der, arr, tinta] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()]
const HUMO_DIA = new THREE.Color('#d9d5cd')
const POLVO_COLOR = new THREE.Color('#b9a88e')

/** Humo de la parrilla, polvo de las compras y chispas. Dos mallas fijas: nunca se crea nada jugando. */
export class Humo {
  readonly humo: THREE.Mesh
  readonly chispas: THREE.Mesh
  private motas = Array.from({ length: TOTAL }, muerta)
  private puntos = Array.from({ length: CHISPAS }, muerta)
  private r = seeded(3)
  private proximo = 0
  private polvo = 0

  constructor(luz: THREE.Material) {
    this.humo = new THREE.Mesh(cuadros(TOTAL, true), new THREE.MeshStandardMaterial({ map: nube(), vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0 }))
    this.chispas = new THREE.Mesh(cuadros(CHISPAS, false), luz)
    this.humo.frustumCulled = this.chispas.frustumCulled = false
    this.humo.renderOrder = 5
  }

  /** Bocanada de polvo al ras del piso cuando cae algo nuevo. */
  golpe(x: number, y: number, z: number, radio: number) {
    for (let i = 0; i < 13; i++) {
      const [a, v] = [(i / 13) * 6.28 + this.r() * 0.4, 0.9 + this.r() * 1.1]
      Object.assign(this.motas[HUMO + (this.polvo++ % POLVO)], { x: x + Math.cos(a) * radio * 0.6, y: y + 0.08, z: z + Math.sin(a) * radio * 0.4, vx: Math.cos(a) * v, vy: 0.35 + this.r() * 0.4, vz: Math.sin(a) * v, edad: 0, vida: VIDA_POLVO * (0.7 + this.r() * 0.6), talla: 0.32 + this.r() * 0.25, giro: this.r() * 6 })
    }
  }

  update(f: Frame, fogon: (Fogon & { u: number }) | null) {
    if (fogon) this.nacer(f, fogon)
    this.mover(this.motas, f.dt, fogon ? 0.35 : 0)
    this.mover(this.puntos, f.dt, 0.5)
    const e = f.camera.matrixWorld.elements
    der.set(e[0], e[1], e[2]); arr.set(e[4], e[5], e[6])
    this.dibujarHumo(e, fogon)
    this.dibujarChispas()
  }
  /** `u` es el rumbo del largo de la parrilla. */
  private nacer(f: Frame, g: Fogon & { u: number }) {
    const { r } = this
    const suelto = () => { const k = (r() - 0.5) * g.ancho; return { x: g.x + Math.cos(g.u) * k, z: g.z - Math.sin(g.u) * k + (r() - 0.5) * 0.2 } }
    this.proximo -= f.dt
    if (this.proximo < 0) {
      this.proximo = VIDA_HUMO / HUMO
      const m = this.motas.slice(0, HUMO).find((q) => q.edad >= q.vida)
      if (m) Object.assign(m, suelto(), { y: g.y + 0.1, vx: (r() - 0.5) * 0.12, vy: 0.62 + r() * 0.3, vz: (r() - 0.5) * 0.12, edad: 0, vida: VIDA_HUMO * (0.75 + r() * 0.4), talla: 0.26 + r() * 0.12, giro: r() * 6 })
    }
    const c = this.puntos[Math.floor(r() * CHISPAS)]
    if (c.edad >= c.vida && r() < f.dt * 7) Object.assign(c, suelto(), { y: g.y + 0.05, vx: (r() - 0.5) * 0.5, vy: 0.9 + r() * 0.9, vz: (r() - 0.5) * 0.5, edad: 0, vida: 0.5 + r() * 0.8, talla: 0.0035 + r() * 0.003, giro: 0 })
  }
  private mover(l: Mota[], dt: number, viento: number) {
    const w = U.uWind.value
    for (const m of l) {
      if (m.edad >= m.vida) continue
      m.edad += dt
      const k = Math.min(1, m.edad / 1.5) * viento
      m.x += (m.vx + w.x * k + Math.sin(m.giro + m.edad * 2.3) * 0.07) * dt
      m.y += m.vy * dt
      m.z += (m.vz + w.y * k + Math.cos(m.giro * 1.7 + m.edad * 2) * 0.07) * dt
      m.vx *= 1 - 2.2 * dt; m.vz *= 1 - 2.2 * dt; m.vy *= 1 - 0.35 * dt
    }
  }
  private dibujarHumo(e: number[], g: Fogon | null) {
    const [p, n, c] = ['position', 'normal', 'color'].map((k) => this.humo.geometry.getAttribute(k) as THREE.BufferAttribute)
    this.motas.forEach((m, i) => {
      const t = Math.min(1, m.edad / m.vida)
      const polvo = i >= HUMO
      const s = t >= 1 ? 0 : m.talla * (polvo ? 0.5 + t * 1.3 : 1 + t * 3.4)
      const a = polvo ? 0.5 * (1 - t) ** 1.5 : (0.17 - 0.08 * U.uNight.value) * Math.min(1, t * 5) * (1 - t) ** 1.4
      tinta.copy(polvo ? POLVO_COLOR : HUMO_DIA)
      // Abajo lo tiñen las brasas: se nota de noche
      if (!polvo && g) { const k = Math.exp(-(m.y - g.y) * 2.6) * U.uNight.value; tinta.r += k * 0.35; tinta.g += k * 0.12; tinta.b += k * 0.05 }
      const [sn, cs] = [Math.sin(m.giro + m.edad * 0.3) * s, Math.cos(m.giro + m.edad * 0.3) * s]
      ;[[-cs + sn, -sn - cs], [cs + sn, sn - cs], [cs - sn, sn + cs], [-cs - sn, -sn + cs]].forEach(([u, v], k) => {
        const q = i * 4 + k
        p.setXYZ(q, m.x + (der.x * u + arr.x * v) / 2, m.y + (der.y * u + arr.y * v) / 2, m.z + (der.z * u + arr.z * v) / 2)
        n.setXYZ(q, e[8] * 0.5 + der.x * u, 0.7 + arr.y * v, e[10] * 0.5 + der.z * u)
        c.setXYZW(q, tinta.r, tinta.g, tinta.b, a)
      })
    })
    p.needsUpdate = n.needsUpdate = c.needsUpdate = true
  }
  private dibujarChispas() {
    const [p, c] = ['position', 'color'].map((k) => this.chispas.geometry.getAttribute(k) as THREE.BufferAttribute)
    this.puntos.forEach((m, i) => {
      const t = Math.min(1, m.edad / m.vida)
      const s = t >= 1 ? 0 : m.talla * (1 - t * 0.6)
      ;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], k) => {
        p.setXYZ(i * 4 + k, m.x + (der.x * u + arr.x * v) * s, m.y + (der.y * u + arr.y * v) * s, m.z + (der.z * u + arr.z * v) * s)
        c.setXYZW(i * 4 + k, 1.4, 0.55 * (1 - t), 0.1 * (1 - t), 1)
      })
    })
    p.needsUpdate = c.needsUpdate = true
  }
}
