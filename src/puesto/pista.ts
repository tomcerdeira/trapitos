import * as THREE from 'three'
import type { Glow, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { enCelda } from './obra'
import { Kit, pintura } from '../city/hitos/kit'
import { CRUDO } from './paleta'
import type { Sonido } from './parlante'

const COMPAS = 60 / 96
const LADO = 26
/** Golpe del bombo: 1 en el pulso y se apaga antes del siguiente. */
const golpe = (t: number) => Math.exp(-6.5 * ((t / COMPAS) % 1)) * 0.75 + Math.exp(-9 * ((t / COMPAS + 0.5) % 1)) * 0.35

function membranas(s: Sonido): THREE.BufferGeometry | null {
  if (!s.bocinas.length) return null
  const k = new Kit()
  for (const b of s.bocinas) {
    // Embudo hundido: el borde queda en el plano de la malla y el centro atrás
    const g = enCelda(new THREE.CircleGeometry(b.r, LADO), 'bocina')
    const p = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) p.setZ(i, -b.r * 0.02)
    k.en(b.x, b.y, b.z, 0, () => { k.geo('liso', g, CRUDO) })
    g.dispose()
    const domo = enCelda(new THREE.SphereGeometry(b.r * 0.36, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).rotateX(Math.PI / 2), 'liso')
    k.en(b.x, b.y, b.z, 0, () => { k.geo('liso', domo, pintura('#4a4c50', 0.35, 0.4)) })
    domo.dispose()
  }
  return k.geometria('liso')
}

/** Lo que se mueve con la música: conos, faros de color y bola de espejos. */
export class Pista {
  readonly grupo = new THREE.Group()
  private conos: THREE.Mesh | null = null
  private bola: THREE.Mesh | null = null
  private lentes: THREE.Mesh | null = null
  private haces: THREE.Mesh | null = null
  private color = new THREE.Color()

  constructor(private s: Sonido, lamina: THREE.Material, luz: THREE.Material, haz: THREE.Material) {
    const g = membranas(s)
    if (g) { this.conos = new THREE.Mesh(g, lamina); this.grupo.add(this.conos) }
    if (s.bola) this.colgarBola(s.bola, lamina)
    if (s.faros.length) { this.armarLentes(luz); this.armarHaces(haz) }
  }
  private colgarBola(at: { x: number; y: number; z: number }, lamina: THREE.Material) {
    const k = new Kit()
    const espejos = [0.12, 0.2, 0.3].map((r) => pintura('#eef2f6', r, 1))
    const N = 9
    for (let i = 0; i < N; i++) {
      const la = ((i + 0.5) / N - 0.5) * Math.PI
      const n = Math.max(4, Math.round(Math.cos(la) * 20))
      for (let j = 0; j < n; j++) {
        const lo = (j / n) * Math.PI * 2
        const q = enCelda(new THREE.PlaneGeometry(0.041, 0.041).translate(0, 0, 0.13), 'liso', [0.4, 0.4, 0.6, 0.6]).rotateX(-la + ((i * 7 + j * 13) % 5) * 0.012).rotateY(lo)
        k.geo('liso', q, espejos[(i + j) % 3]); q.dispose()
      }
    }
    this.bola = new THREE.Mesh(k.geometria('liso'), lamina)
    this.bola.position.set(at.x, at.y, at.z)
    this.bola.castShadow = true
    this.grupo.add(this.bola)
  }
  private armarLentes(luz: THREE.Material) {
    const k = new Kit()
    for (const f of this.s.faros) k.con(k.giro(f.x, f.y - 0.045, f.z + 0.055, 0, 0.98), () => { const g = new THREE.CircleGeometry(0.073, 18); k.geo('liso', g, CRUDO); g.dispose() })
    this.lentes = new THREE.Mesh(k.geometria('liso'), luz)
    this.grupo.add(this.lentes)
  }

  private armarHaces(haz: THREE.Material) {
    const k = new Kit()
    for (const f of this.s.faros) k.con(k.giro(f.x, f.y - 0.05, f.z + 0.06, 0, -0.59), () => { const g = new THREE.CylinderGeometry(0.07, 0.62, 2.1, LADO, 6, true).translate(0, -1.05, 0); k.geo('liso', g, CRUDO); g.dispose() })
    const g = k.geometria('liso')
    const [c, uv] = [g.getAttribute('color') as THREE.BufferAttribute, g.getAttribute('uv') as THREE.BufferAttribute]
    // La UV v va de 1 en el faro a 0 en la punta
    for (let i = 0; i < c.count; i++) c.setW(i, uv.getY(i) ** 2)
    this.haces = new THREE.Mesh(g, haz)
    this.haces.renderOrder = 6
    this.grupo.add(this.haces)
  }

  private fuerza(i: number, t: number) { return (0.35 + 0.65 * golpe(t + i * COMPAS * 0.5)) * U.uPower.value }
  update(t: number) {
    const prendido = U.uPower.value
    if (this.conos) this.conos.position.z = golpe(t) * 0.02 * prendido
    if (this.bola) this.bola.rotation.y = t * 0.5
    if (!this.lentes) return
    this.tenir(this.lentes, t, 0.12)
    this.haces!.visible = U.uNight.value * prendido > 0.05
    if (this.haces!.visible) this.tenir(this.haces!, t, 0)
  }
  private tenir(m: THREE.Mesh, t: number, dia: number) {
    const c = m.geometry.getAttribute('color') as THREE.BufferAttribute
    const por = c.count / this.s.faros.length
    this.s.faros.forEach((f, i) => {
      this.color.set(f.color).multiplyScalar((dia + (1 - dia) * U.uNight.value) * this.fuerza(i, t))
      for (let k = 0; k < por; k++) c.setXYZ(i * por + k, this.color.r, this.color.g, this.color.b)
    })
    c.needsUpdate = true
  }
  /** Manchas de color que barren la vereda y la calle. */
  glows(t: number, mundo: (x: number, z: number) => Vec2): Glow[] {
    if (U.uPower.value < 0.5) return []
    if (this.s.dial !== null) return [{ ...mundo(this.s.dial, 0.9), radius: 2.6, color: '#ffc36a', power: 0.3 }]
    return this.s.faros.map((f, i) => ({ ...mundo(f.x * 1.5 + Math.sin(t * (0.7 + i * 0.13) + i * 2.1) * 1.5, 1.5 + Math.cos(t * (0.5 + i * 0.11) + i) * 1.1), radius: 4, color: f.color, power: 2.2 * this.fuerza(i, t) }))
  }
}
