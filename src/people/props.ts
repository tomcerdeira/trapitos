import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { CosaId } from '../ventas'
import type { Playing } from './batch'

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
export function makeBilletes(): THREE.Group {
  const g = new THREE.Group()
  ;['#5b7f5a', '#7a5a86', '#a8693f'].forEach((color, i) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.15, 0.0016).translate(0, 0.075, 0), new THREE.MeshStandardMaterial({ color, roughness: 0.85 }))
    const ink = new THREE.MeshStandardMaterial({ color: '#f4ebcf', roughness: 0.86 })
    o.add(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.009, 0.002).translate(0, 0.134, 0), ink),
      new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.002, 12).rotateX(Math.PI / 2).translate(0, 0.098, 0), ink))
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
    this.m.set(1, 0, d.x, this.a.x, 0, 1, d.y, this.a.y, 0, 0, d.z, this.a.z, 0, 0, 0, 1)
    this.leashes.setMatrixAt(this.n.leash++, this.m)
  }
  flush() {
    for (const [o, n] of [[this.phones, this.n.phone], [this.leashes, this.n.leash]] as const) { o.count = n; o.visible = n > 0; if (n) o.instanceMatrix.needsUpdate = true }
  }
}
const PHONE_GRIP = new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(-0.0, 0.035, 0.012)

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

export function makePhone() {
  const g = new THREE.Group()
  g.add(new THREE.Mesh(phoneGeometry().rotateZ(Math.PI / 2).rotateY(Math.PI).translate(0, 0.035, 0), phoneMaterial()))
  return g
}

export function makeGoods(id: CosaId) {
  if (id === 'flores') {
    const bouquet = makeRamo()
    bouquet.visible = true
    bouquet.scale.setScalar(1)
    bouquet.rotation.z = -Math.PI / 2
    return bouquet
  }
  const g = new THREE.Group()
  const put = (shape: THREE.BufferGeometry, color: string, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color, roughness: 0.48 }))
    o.position.set(x, y, z)
    o.castShadow = true
    g.add(o)
    return o
  }
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
  const rod = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 10)
  if (id === 'vidrios') {
    put(rod(0.017, 0.21), '#dfa526', 0, 0.055)
    put(rod(0.011, 0.33), '#d3dce6', 0, 0.32)
    put(box(0.34, 0.032, 0.034), '#067882', 0, 0.48)
    put(box(0.36, 0.016, 0.021), '#161b22', 0, 0.497, 0.021)
    g.rotation.x = 1.05
  } else if (id === 'cafe') {
    put(new THREE.CylinderGeometry(0.043, 0.031, 0.12, 20), '#f7e5ce', 0, 0.025)
    put(new THREE.CylinderGeometry(0.041, 0.036, 0.06, 20), '#965125', 0, 0.022)
    put(rod(0.046, 0.011), '#241b19', 0, 0.086)
    put(rod(0.04, 0.008), '#34221a', 0, 0.095)
  } else if (id === 'chupetines') {
    for (const [i, color] of ['#e82261', '#62b533', '#fead10'].entries()) {
      const angle = (i - 1) * 0.39
      put(rod(0.003, 0.135).translate(0, 0.0675, 0).rotateZ(angle), '#f9f2ed')
      put(new THREE.SphereGeometry(0.026, 12, 8), color, -Math.sin(angle) * 0.135, Math.cos(angle) * 0.135)
    }
  } else if (id === 'paraguas') {
    put(rod(0.013, 0.74), '#26282d', 0, 0.29)
    put(new THREE.CylinderGeometry(0.016, 0.075, 0.52, 9), '#b71839', 0, 0.36)
    put(rod(0.057, 0.036), '#512133', 0, 0.29)
    put(new THREE.TorusGeometry(0.036, 0.013, 6, 12, Math.PI).rotateZ(Math.PI), '#382a24', 0.036, -0.08)
  } else if (id === 'cargador') {
    put(box(0.06, 0.083, 0.042), '#e2ddd2', 0, 0.038)
    for (const x of [-0.011, 0.011]) put(box(0.005, 0.022, 0.009), '#878c92', x, 0.09)
    put(new THREE.TorusGeometry(0.052, 0.006, 6, 20), '#fcfaf7', 0.038, -0.05)
    put(box(0.019, 0.035, 0.012), '#504e56', 0.088, -0.025)
  } else {
    const candy = id === 'gomitas'
    put(box(0.104, 0.139, 0.043), candy ? '#d42556' : '#378bc8', 0, 0.044)
    for (const y of [-0.025, 0.113]) put(box(0.112, 0.012, 0.045), '#fff1c3', 0, y)
    if (candy) {
      for (const [i, color] of ['#faac17', '#9bcd41', '#ffef88'].entries()) put(new THREE.SphereGeometry(0.015, 8, 6), color, (i - 1) * 0.032, 0.063, 0.019).scale.y = 1.5
    } else put(box(0.063, 0.056, 0.014), '#faf8f6', 0, 0.127).rotation.z = -0.28
  }
  return g
}
