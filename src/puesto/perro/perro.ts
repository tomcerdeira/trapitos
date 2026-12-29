import * as THREE from 'three'
import type { Frame, Vec2 } from '../../core/types'
import { seeded } from '../../rules'
import { crearCuerpo } from './cuerpo'
import type { Hueso } from './huesos'
import { DUERME, ECHADO, LADRA, PARADO, type Pose, RASCA, SENTADO, acercar, posar } from './poses'

type Estado = 'duerme' | 'echado' | 'sentado' | 'rasca' | 'parado' | 'ladra'
const POSES: Record<Estado, Pose> = { duerme: DUERME, echado: ECHADO, sentado: SENTADO, rasca: RASCA, parado: PARADO, ladra: LADRA }
const CERCA = 2.6
const VISTA = 6.5
const LADRIDO = 0.42
const LADRIDOS = 4
const { clamp, damp } = THREE.MathUtils

export class Perro {
  readonly malla: THREE.SkinnedMesh
  private molde: THREE.Mesh
  estado: Estado = 'echado'
  private huesos: Record<Hueso, THREE.Bone>
  private pose = ECHADO
  private t = 0
  private cambio = 6
  private mira = { x: 0, y: 0, k: 0 }
  private alegria = 0
  private gusto: number | null = null
  private r = seeded(12)

  constructor(material: THREE.Material) {
    const c = crearCuerpo(material)
    this.malla = c.malla
    const { index, attributes: { position } } = c.malla.geometry
    this.molde = new THREE.Mesh(new THREE.BufferGeometry().setIndex(index).setAttribute('position', new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)), material)
    this.huesos = c.huesos
  }
  mimar(gusto: number | null) { this.gusto = gusto }
  hueso(h: Hueso, out: THREE.Vector3): THREE.Vector3 { return this.huesos[h].getWorldPosition(out) }
  tocado(ray: THREE.Raycaster): THREE.Vector3 | null {
    const { malla, molde } = this
    const { position } = molde.geometry.attributes
    const v = new THREE.Vector3()
    for (let i = 0; i < position.count; i++) { malla.getVertexPosition(i, v); position.setXYZ(i, v.x, v.y, v.z) }
    molde.geometry.computeBoundingSphere()
    molde.matrixWorld.copy(malla.matrixWorld)
    return ray.intersectObject(molde)[0]?.point ?? null
  }
  ladrar() { this.pasar('ladra', LADRIDO * LADRIDOS + 0.5) }
  private pasar(e: Estado, dura: number) { this.estado = e; this.t = 0; this.cambio = dura }

  private decidir(d: number) {
    if (this.gusto !== null) {
      const e = this.gusto > (this.estado === 'rasca' ? 0.45 : 0.7) ? 'rasca' : 'sentado'
      if (e !== this.estado) this.pasar(e, 1)
      return
    }
    if (this.estado === 'ladra' ? this.t < this.cambio : false) return
    if (d < CERCA) { if (this.estado !== 'parado' && this.estado !== 'sentado') this.pasar('parado', 3 + this.r() * 3); else if (this.t > this.cambio) this.pasar(this.estado === 'parado' ? 'sentado' : 'parado', 5 + this.r() * 5); return }
    if (this.t < this.cambio) return
    const sigue: Record<Estado, Estado> = { duerme: 'echado', echado: this.r() < 0.5 && d > VISTA ? 'duerme' : 'rasca', rasca: 'sentado', sentado: 'echado', parado: 'sentado', ladra: 'parado' }
    const e = sigue[this.estado]
    this.pasar(e, { duerme: 14, echado: 9, rasca: 2.6, sentado: 4, parado: 2, ladra: 2 }[e] * (0.7 + this.r() * 0.6))
  }

  update(f: Frame, quien: Vec2) {
    const { huesos: h, malla } = this
    this.t += f.dt
    const [dx, dz] = [quien.x - malla.position.x, quien.z - malla.position.z]
    const d = Math.hypot(dx, dz)
    this.decidir(d)
    this.pose = acercar(this.pose, POSES[this.estado], 1 - Math.exp(-f.dt * (this.estado === 'ladra' ? 9 : 4.2)))
    posar(h, this.pose)
    this.mirar(f.dt, dx, dz, d)
    this.detalles(f.t, f.dt, d)
  }
  private mirar(dt: number, dx: number, dz: number, d: number) {
    const { huesos: h, mira } = this
    const atento = d < VISTA && this.estado !== 'duerme' && this.estado !== 'rasca'
    const rumbo = Math.atan2(dx, dz) - this.malla.rotation.y
    const yaw = Math.atan2(Math.sin(rumbo), Math.cos(rumbo))
    const alto = this.pose.y + 0.25
    mira.k = damp(mira.k, atento ? 1 : 0, 4, dt)
    mira.x = damp(mira.x, atento ? clamp(yaw, -1.9, 1.9) : 0, 5, dt)
    mira.y = damp(mira.y, atento ? -clamp(Math.atan2(1.55 - alto, Math.max(0.6, d)), 0, 0.42) : 0, 5, dt)
    h.cuello.rotation.y = mira.x * 0.42; h.cabeza.rotation.y = mira.x * 0.38; h.pecho.rotation.y = mira.x * 0.1
    h.cabeza.rotation.x += mira.y * 0.75 * mira.k; h.cuello.rotation.x += mira.y * 0.25 * mira.k
    h.cabeza.rotation.z = Math.sin(this.t * 0.6) > 0.75 && mira.k > 0.8 ? damp(h.cabeza.rotation.z, 0.32, 6, dt) : damp(h.cabeza.rotation.z, 0, 6, dt)
  }
  private detalles(t: number, dt: number, d: number) {
    const { huesos: h, estado } = this
    this.alegria = damp(this.alegria, this.gusto ?? (d < CERCA ? 1 : d < VISTA && estado !== 'duerme' ? 0.35 : 0), 3, dt)
    const meneo = Math.sin(t * 13) * this.alegria
    h.cola1.rotation.z = meneo * 0.55; h.cola2.rotation.z = Math.sin(t * 13 - 0.7) * this.alegria * 0.4; h.cola3.rotation.z = Math.sin(t * 13 - 1.3) * this.alegria * 0.35
    if (estado === 'parado') h.cadera.rotation.y = meneo * 0.05
    const respira = Math.sin(t * (this.alegria > 0.6 ? 9 : 2.1))
    h.lomo.scale.setScalar(1 + respira * 0.008)
    h.pecho.scale.setScalar(1 / (1 + respira * 0.008))
    let boca = this.alegria > 0.6 ? 0.15 + respira * 0.035 : 0.02
    const sacude = Math.max(0, Math.sin(t * 0.83) - 0.985) * 60 * Math.sin(t * 40)
    let orejas = sacude * 0.4
    if (estado === 'ladra') {
      const g = this.t < LADRIDO * LADRIDOS + 0.25 && this.t > 0.25 ? Math.exp(-7 * (((this.t - 0.25) / LADRIDO) % 1)) : 0
      boca = 0.05 + g * 0.36
      h.cabeza.rotation.x -= g * 0.16; h.cuello.rotation.x += g * 0.14; h.cadera.position.z += g * 0.025; orejas = g * 0.5
    }
    if (estado === 'rasca' && this.t > 0.5) {
      const g = Math.sin(t * 38)
      h.rodillaD.rotation.x += g * 0.22; h.pataD.rotation.x += g * 0.2
      h.cabeza.rotation.z = -0.42 + g * 0.025; h.cuello.rotation.z = -0.22; boca = 0.12
    } else h.cuello.rotation.z = 0
    h.mandibula.rotation.x = boca
    h.orejaI.rotation.z = orejas; h.orejaD.rotation.z = -orejas
    h.ojos.scale.y = estado === 'duerme' || (t * 0.37) % 1 < 0.03 ? 0.08 : 1
  }
}
