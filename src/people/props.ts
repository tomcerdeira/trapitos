import * as THREE from 'three'
import type { Playing } from './batch'

/** Mate de calabaza con bombilla y virola. Origen en el centro de la calabaza. */
export function makeMate(): THREE.Group {
  const g = new THREE.Group()
  const part = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; g.add(o); return o }
  const v = (x: number, y: number) => new THREE.Vector2(x, y)
  part(new THREE.LatheGeometry([v(0.001, -0.045), v(0.022, -0.043), v(0.037, -0.026), v(0.042, -0.004), v(0.037, 0.02), v(0.029, 0.036), v(0.028, 0.045)], 24), new THREE.MeshStandardMaterial({ color: '#4a2413', roughness: 0.38 }))
  const metal = new THREE.MeshStandardMaterial({ color: '#d9dcdf', roughness: 0.22, metalness: 1 })
  part(new THREE.TorusGeometry(0.029, 0.0038, 10, 28).rotateX(Math.PI / 2), metal).position.y = 0.045
  part(new THREE.CircleGeometry(0.027, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5d6b22', roughness: 1 })).position.y = 0.041
  const straw = new THREE.CatmullRomCurve3([[0.006, 0.02, 0], [-0.004, 0.08, -0.008], [-0.012, 0.118, -0.024], [-0.014, 0.132, -0.044]].map(([x, y, z]) => new THREE.Vector3(x, y, z)))
  part(new THREE.TubeGeometry(straw, 18, 0.0034, 8), metal)
  g.visible = false
  g.scale.setScalar(0.001)
  return g
}

const NECK = 0.4
const PROPS = 20

/** Teléfonos y correas: dos llamadas de dibujo para toda la calle. */
export class CrowdProps {
  private phones = new THREE.InstancedMesh(phoneGeometry(), phoneMaterial(), PROPS)
  private leashes = new THREE.InstancedMesh(leashGeometry(), new THREE.MeshStandardMaterial({ color: '#8c2320', roughness: 0.7 }), PROPS)
  private n = { phone: 0, leash: 0 }
  private m = new THREE.Matrix4()
  private a = new THREE.Vector3()
  private b = new THREE.Vector3()
  readonly meshes = [this.phones, this.leashes]

  constructor() { for (const o of this.meshes) { o.frustumCulled = false; o.castShadow = o === this.phones; o.visible = false } }

  begin(origin: THREE.Vector3) { for (const o of this.meshes) o.position.copy(origin); this.n = { phone: 0, leash: 0 } }

  private handAt(p: Playing) { const { hands, frames } = p.track; return hands[Math.floor((((p.at % 1) + 1) % 1) * frames) % frames] }

  phone(person: THREE.Matrix4, p: Playing) {
    const h = this.handAt(p)
    if (!h || p.mix > 0.5 || this.n.phone >= PROPS) return
    this.phones.setMatrixAt(this.n.phone++, this.m.multiplyMatrices(person, h).multiply(PHONE_GRIP))
  }
  leash(person: THREE.Matrix4, p: Playing, dog: { x: number; z: number; heading: number }, y: number, origin: THREE.Vector3) {
    const h = this.handAt(p)
    if (!h || this.n.leash >= PROPS) return
    this.a.setFromMatrixPosition(h).applyMatrix4(person)
    this.b.set(dog.x - origin.x + Math.sin(dog.heading) * 0.17, y + NECK, dog.z - origin.z + Math.cos(dog.heading) * 0.17)
    const d = this.b.sub(this.a)
    // Columna z = tramo completo; columna y = cuánto cuelga.
    this.m.set(1, 0, d.x, this.a.x, 0, 1, d.y, this.a.y, 0, 0, d.z, this.a.z, 0, 0, 0, 1)
    this.leashes.setMatrixAt(this.n.leash++, this.m)
  }
  flush() {
    for (const [o, n] of [[this.phones, this.n.phone], [this.leashes, this.n.leash]] as const) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true }
  }
}
/** La pantalla mira a la palma y asoma por arriba del puño. */
const PHONE_GRIP = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(-0.0, 0.035, 0.012)

/** Caja con la cara +z apuntada al texel claro: carcasa y pantalla en un solo material. */
function phoneGeometry() {
  const g = new THREE.BoxGeometry(0.148, 0.074, 0.009)
  const uv = g.attributes.uv as THREE.BufferAttribute
  const nz = g.attributes.normal as THREE.BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, nz.getZ(i) > 0.5 ? 0.75 : 0.25, 0.5)
  g.clearGroups()
  return g
}
function phoneMaterial() {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255, 255, 255, 255, 255]), 2, 1)
  t.needsUpdate = true
  return new THREE.MeshStandardMaterial({ color: '#0b0c10', roughness: 0.25, emissive: '#a9cbff', emissiveIntensity: 0.9, emissiveMap: t })
}

function leashGeometry() {
  const g = new THREE.CylinderGeometry(0.0055, 0.0055, 1, 5, 10, true).rotateX(Math.PI / 2).translate(0, 0, 0.5)
  const p = g.attributes.position as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) { const k = p.getZ(i); p.setY(i, p.getY(i) - 4 * k * (1 - k) * 0.14) }
  g.computeVertexNormals()
  return g
}
