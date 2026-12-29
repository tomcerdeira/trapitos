import * as THREE from 'three'
import type { Auto } from './auto'
import { cabinGeometry } from './cabina'
import type { Catalog } from './catalog'
import { hingeOf, outlines } from './contornos'
import { release } from '../core/device'
import { trim } from '../look/trim'
import { carMaterial, farMaterial, glassMaterial, type Livery } from './material'
import { doorGeometry } from './puerta'
import { type Piel, skinOf } from './piel'
import type { VehicleKey, VehicleModel } from './vehicles'

type Attrs = { cabin?: THREE.InstancedBufferAttribute; tint: THREE.InstancedBufferAttribute; lamp: THREE.InstancedBufferAttribute; misc: THREE.InstancedBufferAttribute }
const instanced = (n: number, size: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); return a }

class Batch {
  readonly mesh: THREE.InstancedMesh
  readonly attrs: Attrs | null
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly cap: number, state: boolean, shadow: boolean, cabin = false) {
    release(geometry) // before the parts that change each frame
    this.attrs = state ? { tint: instanced(cap, 3), lamp: instanced(cap, 4), misc: instanced(cap, 4) } : null
    if (this.attrs) { geometry.setAttribute('aTint', this.attrs.tint); geometry.setAttribute('aLamp', this.attrs.lamp); geometry.setAttribute('aMisc', this.attrs.misc) }
    if (cabin && this.attrs) geometry.setAttribute('aCabin', this.attrs.cabin = instanced(cap, 4))
    this.mesh = new THREE.InstancedMesh(geometry, material, cap)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled = false
    this.mesh.castShadow = shadow
    this.mesh.receiveShadow = true
    this.mesh.count = 0
    geometry.computeBoundingSphere()
    const ball = geometry.boundingSphere!
    trim(this.mesh, () => ball.center.length() + ball.radius)
  }
  push(m: THREE.Matrix4, a?: Auto, lamps?: readonly number[], misc?: readonly number[]) {
    const i = this.mesh.count
    if (i >= this.cap) return
    this.mesh.count++
    m.toArray(this.mesh.instanceMatrix.array, i * 16)
    if (!this.attrs || !a) return
    this.attrs.cabin?.setXYZW(i, a.dentX, a.dentZ, a.dent, a.steer)
    this.attrs.tint.array.set(a.tint, i * 3)
    this.attrs.lamp.array.set(lamps!, i * 4)
    this.attrs.misc.array.set(misc!, i * 4)
  }
  flush() {
    this.mesh.visible = this.mesh.count > 0
    if (!this.mesh.count) return
    const n = this.mesh.count
    const list: [THREE.InstancedBufferAttribute, number][] = [[this.mesh.instanceMatrix, 16]]
    if (this.attrs) list.push([this.attrs.tint, 3], [this.attrs.lamp, 4], [this.attrs.misc, 4])
    if (this.attrs?.cabin) list.push([this.attrs.cabin, 4])
    for (const [a, size] of list) { a.clearUpdateRanges(); a.addUpdateRange(0, n * size); a.needsUpdate = true }
  }
}

interface Inside { door: Batch; cabin: Batch; hinge: readonly [number, number] }
interface Bank { model: VehicleModel; inside: Inside | null; body: Batch; mid: Batch; far: Batch; glass: Batch | null; wheel: Batch | null }
const NEAR_COPIES = 26
const MID_COPIES = 48
const FAR_COPIES = 130
const OPEN_COPIES = 6
const CASED: readonly VehicleKey[] = ['p405', 'taxi', 'limo']
const CRANKED: readonly VehicleKey[] = ['fiat147', 'p405', 'taxi', 'offroad', 'pickup', 'truck']

const euler = new THREE.Euler(0, 0, 0, 'YXZ')
const quat = new THREE.Quaternion()
const spot = new THREE.Vector3()
const one = new THREE.Vector3(1, 1, 1)
const size = new THREE.Vector3()
const base = new THREE.Matrix4()
const part = new THREE.Matrix4()
const shift = new THREE.Matrix4()
const partsOf = (b: Bank) => [b.body, b.mid, b.far, b.glass, b.wheel, b.inside?.door, b.inside?.cabin]

export class Fleet {
  readonly root = new THREE.Group()
  readonly skins = new Map<VehicleKey, Piel>()
  private banks = new Map<VehicleKey, Bank>()
  private readonly far = new Map<Livery, THREE.Material>()
  private lamps = [0, 0, 0, 0]
  private misc = [0, 0, 0, 0]

  constructor(readonly catalog: Catalog) {
    for (const model of catalog.values()) this.stock(model)
  }

  stock(model: VehicleModel) {
    this.skins.set(model.key, skinOf(model))
    const { far } = this
    if (!far.has(model.livery)) far.set(model.livery, farMaterial(model.livery, model.livery === 'dibujo' ? model.map : null))
    const paint = carMaterial(model.map, model.livery, model)
    const rare = ['limo', 'tow', 'campeones', 'ufo', 'patrulla'].includes(model.key)
    const copies = rare ? 6 : NEAR_COPIES
    const bank: Bank = {
      model, inside: null, body: new Batch(model.body, paint, copies + 1, true, true, !!model.seat), mid: new Batch(model.mid, far.get(model.livery)!, rare ? 8 : MID_COPIES, true, true), far: new Batch(model.far, far.get(model.livery)!, rare ? 8 : FAR_COPIES, true, false),
      glass: model.glass && new Batch(model.glass, glassMaterial(model), copies, true, false),
      wheel: model.wheel && new Batch(model.wheel, carMaterial(model.map, ''), copies * 4, true, true),
    }
    if (bank.glass) bank.glass.mesh.renderOrder = 2
    this.banks.set(model.key, bank)
    for (const b of partsOf(bank)) if (b) this.root.add(b.mesh)
  }

  begin() { for (const b of this.banks.values()) for (const x of partsOf(b)) if (x) x.mesh.count = 0 }
  end() { for (const b of this.banks.values()) for (const x of partsOf(b)) x?.flush() }

  add(a: Auto, near: boolean, remote: boolean, night: number, t: number) {
    const bank = this.banks.get(a.key)!
    const m = bank.model
    this.state(a, night, t)
    euler.set(a.pitch, a.heading, a.roll)
    base.compose(spot.set(a.x, a.y, a.z), quat.setFromEuler(euler), one)
    if (!near) { (remote ? bank.far : bank.mid).push(base, a, this.lamps, this.misc); return }
    bank.body.push(base, a, this.lamps, this.misc)
    bank.glass?.push(base, a, this.lamps, this.misc)
    if (a.door > 0 || a.windowDown > 0 || a.cracks > 2) this.open(bank, a)
    if (a.door > 0) {
      this.misc[3] = -a.door
      bank.body.push(base, a, this.lamps, this.misc)
      this.misc[3] = 2
    }
    if (!bank.wheel) return
    base.compose(spot, quat.setFromEuler(euler.set(0, a.heading, 0)), one)
    for (const w of m.wheels) {
      euler.set(a.spin * (w.x < 0 ? -1 : 1) * (0.31 / w.r), (w.steer ? a.steer : 0) + (w.x < 0 ? Math.PI : 0), 0)
      part.compose(spot.set(w.x, w.y, w.z), quat.setFromEuler(euler), size.setScalar(w.r)).premultiply(base)
      bank.wheel.push(part, a, this.lamps, this.misc)
    }
  }

  private open(bank: Bank, a: Auto) {
    const inside = bank.inside ??= this.furnish(bank.model)
    if (!inside) return
    const { door, cabin, hinge: [x, z] } = inside
    const misc = [this.misc[0], this.misc[1], this.misc[2], 0]
    cabin.push(base, a, this.lamps, misc)
    part.makeRotationY(-1.25 * a.door).setPosition(x, 0, z).multiply(shift.makeTranslation(-x, 0, -z)).premultiply(base)
    door.push(part, a, this.lamps, misc)
  }
  private furnish(model: VehicleModel): Inside | null {
    const outline = outlines[model.key]
    if (!outline || !model.seat) return null
    const cranked = CRANKED.includes(model.key)
    const paint = carMaterial(model.map, model.livery)
    const [door, cabin] = [doorGeometry(outline, cranked, CASED.includes(model.key)), cabinGeometry(model.key, outline, model.seat, cranked)].map((g) => new Batch(g, paint, OPEN_COPIES, true, true))
    this.root.add(door.mesh, cabin.mesh)
    return { door, cabin, hinge: hingeOf(outline) }
  }

  private state(a: Auto, night: number, t: number) {
    const on = a.moving ? 1 : 0
    const tick = (t * 1.5 + a.id * 0.37) % 1 < 0.52 ? 1 : 0
    const alarm = a.alarm > 0 && (t * 2.4) % 1 < 0.5 ? 1 : 0
    const wink = a.flash > 0 && (a.flash * 4) % 1 < 0.6 ? 1 : 0
    const l = this.lamps
    l[0] = Math.max(on * (0.12 + night * 0.88), wink * 1.6, alarm * 0.6)
    l[1] = on * a.brake
    l[2] = on && (a.speed < -0.05 || a.backing > 0 || a.parking) ? 1 : 0
    l[3] = Math.max(on * (0.1 + night * 0.9), alarm * 0.5)
    const s = this.misc
    if (a.key === 'patrulla' || a.key === 'tow') {
      const siren = a.hail ? 1 : 0
      s[0] = siren * ((t * 2.3) % 1 < 0.5 ? 1 : 0.02)
      s[1] = siren * ((t * 2.3 + 0.5) % 1 < 0.5 ? 1 : 0.02)
    } else {
      s[0] = Math.max(a.blinker > 0 || a.hazards ? tick : 0, alarm)
      s[1] = Math.max(a.blinker < 0 || a.hazards ? tick : 0, alarm)
    }
    s[2] = a.side * (Math.min(1.99, Math.abs(a.dirt)) + 2 * (32 * a.cracks + (a.dirt < 0 ? 128 : 0)))
    s[3] = a.key === 'colectivo' || a.key === 'moto' ? a.skin * 0.25 : a.door > 0 ? 2 : a.windowDown
  }
}
