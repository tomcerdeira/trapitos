import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Playing } from './batch'

/** Gourd mate with bombilla and rim band. Origin at the center of the gourd. */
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

/** Key held between two fingers. +y goes out along the fingers. */
export function makeLlave(): THREE.Group {
  const g = new THREE.Group()
  const metal = new THREE.MeshStandardMaterial({ color: '#d2cfc4', roughness: 0.25, metalness: 1 })
  g.add(new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.004, 8, 20).translate(0, 0.02, 0), metal), new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.062, 0.003).translate(0, 0.062, 0), metal), new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.016, 0.003).translate(0.006, 0.084, 0), metal))
  g.visible = false
  g.scale.setScalar(0.001)
  return g
}
export function makeCascote(): THREE.Group {
  const g = new THREE.Group()
  const geo = new THREE.BoxGeometry(0.15, 0.085, 0.1, 5, 3, 4)
  const p = geo.attributes.position as THREE.BufferAttribute
  const bite = (i: number) => { const n = Math.sin(p.getX(i) * 91.7 + p.getY(i) * 153.1 + p.getZ(i) * 71.3) * 43758.5; return n - Math.floor(n) - 0.5 }
  for (let i = 0; i < p.count; i++) { const d = bite(i) * (p.getX(i) > 0.05 ? 0.035 : 0.007); p.setXYZ(i, p.getX(i) + d, p.getY(i) + d * 0.5, p.getZ(i) - d * 0.6) }
  geo.translate(0, 0.045, 0).computeVertexNormals()
  const brick = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#5a2a1b', roughness: 0.95, flatShading: true }))
  brick.castShadow = true
  g.add(brick)
  g.visible = false
  g.scale.setScalar(0.001)
  return g
}

/** Bouquet wrapped in paper, held in the fist: the flowers come out on the thumb side. */
export function makeRamo(): THREE.Group {
  const g = new THREE.Group()
  const up = new THREE.Group()
  up.rotation.z = Math.PI / 2
  g.add(up)
  const add = (geo: THREE.BufferGeometry, m: THREE.Material) => { const o = new THREE.Mesh(geo, m); o.castShadow = true; up.add(o) }
  add(new THREE.CylinderGeometry(0.092, 0.022, 0.19, 14, 1, true).translate(0, 0.07, 0), new THREE.MeshStandardMaterial({ color: '#b48a5c', roughness: 0.9, side: THREE.DoubleSide }))
  add(mergeGeometries([new THREE.CylinderGeometry(0.012, 0.016, 0.12, 8).translate(0, -0.08, 0), new THREE.SphereGeometry(0.088, 12, 8).scale(1, 0.45, 1).translate(0, 0.205, 0)]), new THREE.MeshStandardMaterial({ color: '#2f5a2c', roughness: 0.9 }))
  const petal = new THREE.SphereGeometry(0.017, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(1, 0.75, 1)
  const place = (i: number, k: number) => {
    const r = i ? 0.03 + (i % 2) * 0.034 : 0
    const [x, z] = [Math.cos(k * 1.047), Math.sin(k * 1.047)]
    return petal.clone().rotateX(z * 0.8).rotateZ(-x * 0.8).translate(Math.cos(i * 2.4) * r + x * 0.012, 0.25 - r * 0.45 + (k % 2) * 0.004, Math.sin(i * 2.4) * r + z * 0.012)
  }
  ;['#c2182f', '#e9e2d8', '#d8576f'].forEach((color, c) => add(mergeGeometries([0, 3, 6, 9].flatMap((n) => [0, 1, 2, 3, 4, 5].map((k) => place(n + c, k)))), new THREE.MeshStandardMaterial({ color, roughness: 0.75, side: THREE.DoubleSide })))
  g.visible = false
  g.scale.setScalar(0.001)
  return g
}
/** Three notes fanned out between the fingers. */
export function makeBilletes(): THREE.Group {
  const g = new THREE.Group()
  ;['#5b7f5a', '#7a5a86', '#a8693f'].forEach((color, i) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.0016).translate(0, 0.075, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }))
    o.rotation.z = (i - 1) * 0.26
    o.position.z = i * 0.003
    o.castShadow = true
    g.add(o)
  })
  g.visible = false
  g.scale.setScalar(0.001)
  return g
}

const NECK = 0.4
const PROPS = 20

/** Phones and leashes: two draw calls for the whole street. */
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
    // Column z = full span; column y = how much it hangs.
    this.m.set(1, 0, d.x, this.a.x, 0, 1, d.y, this.a.y, 0, 0, d.z, this.a.z, 0, 0, 0, 1)
    this.leashes.setMatrixAt(this.n.leash++, this.m)
  }
  flush() {
    for (const [o, n] of [[this.phones, this.n.phone], [this.leashes, this.n.leash]] as const) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true }
  }
}
/** The screen faces the palm and pokes out above the fist. */
const PHONE_GRIP = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(-0.0, 0.035, 0.012)

/** Box with the +z face pointed at the light texel: case and screen in a single material. */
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
