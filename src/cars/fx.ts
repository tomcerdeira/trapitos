import * as THREE from 'three'
import { sent } from '../core/drawn'
import { shareUniforms, U } from '../core/uniforms'
import type { Auto } from './auto'
import type { Catalog } from './catalog'
import type { Baked } from '../people/bake'
import type { FolkName } from '../people/clips'
import type { Dress } from '../people/batch'
import { dye, outfit } from '../people/wardrobe'
import { Hinchada } from './hinchada'
import { outward, SIDES } from '../people/rig'
import { bust, driverBust, driverFace, driverPants, driverShirt, stepOut, streetDriver } from './bust'
import { CRANK, crankGeometry, HELMET, PEDAL, standIn } from './moto'
import { bills, Conductor, driverMaterial, type DriverPose, LEG, lootGeometry, type RidePose, shin, thigh } from './occupants'
import { seeded } from '../rules'
import type { BotinId } from '../ventas'
import type { VehicleModel } from './vehicles'
import { Esquirlas } from './esquirlas'
import { Sprites } from './sprites'

const PLATES = { cols: 4, rows: 12 }
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ'
function plateSheet(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')!
  const [w, h] = [c.width / PLATES.cols, c.height / PLATES.rows]
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (let i = 0; i < PLATES.cols * PLATES.rows; i++) {
    const [x, y] = [(i % PLATES.cols) * w, Math.floor(i / PLATES.cols) * h]
    const old = i < 12
    g.fillStyle = old ? '#141517' : '#eef0ee'
    g.fillRect(x, y, w, h)
    g.fillStyle = old ? '#252529' : '#16408f'
    g.fillRect(x, y, w, h * 0.25)
    g.fillStyle = '#fff'
    g.font = `600 ${h * 0.16}px "Archivo Variable", sans-serif`
    g.fillText('REPÚBLICA ARGENTINA', x + w / 2, y + h * 0.14)
    const l = (k: number) => LETTERS[(i * 7 + k * 11 + 3) % LETTERS.length]
    g.fillStyle = old ? '#f7f6ee' : '#121317'
    g.font = `800 ${h * 0.62}px "Archivo Variable", sans-serif`
    g.fillText(old ? `${l(1)}${l(2)}${l(3)} ${i * 53 + 112}` : `A${'ABCDEFG'[i % 7]} ${String((i * 137 + 211) % 1000).padStart(3, '0')} ${l(1)}${l(2)}`, x + w / 2, y + h * 0.65, w * 0.92)
    g.strokeStyle = '#33363c'
    g.lineWidth = 3
    g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3)
  }
  const t = sent(new THREE.CanvasTexture(c))
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}
function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  return new THREE.CanvasTexture(c)
}
const shadowSheet = () => canvasTexture(64, 128, (g) => {
  g.filter = 'blur(6px)'
  g.fillStyle = '#000'
  g.beginPath()
  g.roundRect(13, 13, 38, 102, 9)
  g.fill()
})
const poolSheet = () => canvasTexture(128, 256, (g) => {
  g.fillStyle = '#000'
  g.fillRect(0, 0, 128, 256)
  g.globalCompositeOperation = 'lighter'
  for (const x of [46, 82]) {
    const f = g.createRadialGradient(x, 150, 4, x, 128, 118)
    f.addColorStop(0, 'rgba(255,232,190,.95)')
    f.addColorStop(0.35, 'rgba(255,214,150,.35)')
    f.addColorStop(1, 'rgba(0,0,0,0)')
    g.save()
    g.translate(x, 0)
    g.scale(0.42, 1)
    g.translate(-x, 0)
    g.fillStyle = f
    g.fillRect(-300, 0, 760, 256)
    g.restore()
  }
})

const m = new THREE.Matrix4()
const local = new THREE.Matrix4()
const p = new THREE.Vector3()
const q = new THREE.Quaternion()
const s = new THREE.Vector3()
const e = new THREE.Euler(0, 0, 0, 'YXZ')

const DISTANT = 4
const CLOSE = 14
const SHARP = 11
const REMOTE = 85
const TALL = 1.62
const CUSHION = 0.56
const SPOTS = [[1, 0.06], [-1, 0.06], [1, 0.2]] as const
const STRANGERS = ['Recién recibida', 'Jubilado', 'Cheto', 'Tachero']
const smooth = THREE.MathUtils.smoothstep
const seat = new THREE.Matrix4()
const hand = new THREE.Vector3()
const hip = new THREE.Vector3()
const knee = new THREE.Vector3()
const foot = new THREE.Vector3()
const down = new THREE.Vector3(0, -1, 0)
const pose: DriverPose = { yaw: 0, nod: 0, steer: 0, panic: 0, reach: 0, wave: 0, sway: 0, turn: 0, out: 0, steps: { L: 0, R: 0 }, floor: 0, mood: 0, rider: false }
const idle: DriverPose = { ...pose, steps: { L: 0, R: 0 }, rider: true }

const GEARING = 0.4
const RIDERS: readonly FolkName[] = ['m01', 'f01', 'm08', 'm16']
const JACKETS = '#26282d #1f2c4a #3b4a3a #5a2420 #4b4e52 #6b5f4a #2c5560 #a83426'.split(' ').map((c) => dye(c, 1))
const cycling: RidePose = { hip: new THREE.Vector3(0, 1.03, -0.21), helmet: null, lean: 0.38, grip: new THREE.Vector3(0.237, 1.004, 0.282), feet: { L: new THREE.Vector3(), R: new THREE.Vector3() }, yaw: 0, nod: 0 }
const couriering: RidePose = { ...cycling, helmet: HELMET, lean: 0.34, grip: new THREE.Vector3(0.306, 1, 0.382), feet: { L: new THREE.Vector3(0.17, 0.32, 0.06), R: new THREE.Vector3(-0.17, 0.32, 0.06) } }
interface Rider { model: FolkName; dress: Dress }
interface Pedaller extends Rider { crank: number; spin: number }

class Copies {
  readonly mesh: THREE.InstancedMesh
  constructor(g: THREE.BufferGeometry, mat: THREE.Material, private cap: number, order = 0) {
    this.mesh = new THREE.InstancedMesh(g, mat, cap)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = order
    this.mesh.count = 0
  }
  push(matrix: THREE.Matrix4): number {
    if (this.mesh.count >= this.cap) return -1
    matrix.toArray(this.mesh.instanceMatrix.array, this.mesh.count * 16)
    return this.mesh.count++
  }
  end() { this.mesh.visible = this.mesh.count > 0; this.mesh.instanceMatrix.needsUpdate = true }
}

interface Puff { x: number; y: number; z: number; vx: number; vz: number; age: number; dark: number }

export class CarFx {
  readonly debris = new Esquirlas()
  readonly root = new THREE.Group()
  private shadow: Copies
  private plate: Copies
  folk: ((name: FolkName) => Baked | null) | null = null
  private people = new Map<FolkName, Conductor>()
  private drivers: Copies[]
  private trousers = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 })
  private thighs = new Copies(thigh(driverPants), this.trousers, 8)
  private shins = new Copies(shin(driverPants), this.trousers, 8)
  private steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.5 })
  private cranks = new Copies(crankGeometry(), this.steel, 40)
  private dolls = { bici: new Copies(standIn('bici'), this.trousers, 40), moto: new Copies(standIn('moto'), this.trousers, 40) }
  private pedallers = new WeakMap<Auto, Pedaller>()
  private couriers = new WeakMap<Auto, Rider>()
  private fans: Hinchada | null = null
  private cash = bills()
  private loot = new Map<BotinId, Copies>()
  private cloth = driverMaterial()
  private beam: Copies
  private pool: Copies
  private flares = new Sprites(420, true)
  private smoke = new Sprites(90, false)
  private puffs: Puff[] = []
  private cell = new THREE.InstancedBufferAttribute(new Float32Array(160 * 2), 2)
  private beamMat: THREE.ShaderMaterial

  constructor(private catalog: Catalog, private groundAt: (x: number, z: number) => number) {
    const flat = () => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    const decal = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
    this.shadow = new Copies(flat(), new THREE.MeshBasicMaterial({ map: shadowSheet(), color: '#000', opacity: 0.85, ...decal }), 420, 1)
    this.pool = new Copies(flat(), new THREE.MeshBasicMaterial({ map: poolSheet(), blending: THREE.AdditiveBlending, ...decal }), 24, 1)
    this.pool.mesh.setColorAt(0, new THREE.Color())
    this.plate = new Copies(new THREE.PlaneGeometry(0.4, 0.13).setAttribute('aCell', this.cell), this.plateMaterial(), 160)
    this.drivers = [0, 1, 2, 3, DISTANT].map(i => this.crew(i === DISTANT ? bust('#ffffff', 0, 0, 1).build() : driverBust(i)))
    this.root.add(this.cash, this.thighs.mesh, this.shins.mesh, this.cranks.mesh, this.dolls.bici.mesh, this.dolls.moto.mesh)
    this.dolls.bici.mesh.castShadow = this.dolls.moto.mesh.castShadow = true
    this.beamMat = this.beamMaterial()
    this.beam = new Copies(this.cone(), this.beamMat, 40, 3)
    this.root.add(this.shadow.mesh, this.pool.mesh, this.plate.mesh, ...this.drivers.map(d => d.mesh), this.beam.mesh, this.flares.points, this.smoke.points, this.debris.root)
  }

  private plateMaterial() {
    const mat = new THREE.MeshStandardMaterial({ map: plateSheet(), roughness: 0.45 })
    mat.onBeforeCompile = (sh) => {
      shareUniforms(sh)
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aCell;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv = (uv + aCell) / vec2(${PLATES.cols}.0, ${PLATES.rows}.0);`)
    }
    mat.customProgramCacheKey = () => 'patente'
    return mat
  }
  private crew(g: THREE.BufferGeometry) {
    const zeros = (n: number) => new THREE.InstancedBufferAttribute(new Float32Array(40 * n), n)
    if (!g.attributes.aJoint) g.setAttribute('aJoint', new THREE.Uint8BufferAttribute(new Uint8Array(g.attributes.position.count), 1))
    g.setAttribute('color', g.attributes.aCol).setAttribute('aTint', zeros(3)).setAttribute('aPose', zeros(4)).setAttribute('aPay', zeros(4))
    return new Copies(g, this.cloth, 40)
  }
  private cone() {
    const g = new THREE.CylinderGeometry(0.06, 1, 1, 20, 6, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2)
    return g.scale(1, 0.62, 1)
  }
  private beamMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uHaz: { value: 0 } },
      vertexShader: `varying float vAlong; varying float vHigh; varying vec3 vN; varying vec3 vV;
void main() { vAlong = position.z; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vHigh = w.y; vec4 mv = viewMatrix * w;
vN = normalMatrix * mat3(instanceMatrix) * normalize(vec3(position.x, position.y * 2.6, 0.0001)); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uHaz; varying float vAlong; varying float vHigh; varying vec3 vN; varying vec3 vV;
void main() { float f = abs(dot(normalize(vN), normalize(vV))); float near = smoothstep(0.5, 4.0, length(vV));
float a = pow(f, 2.6) * pow(max(0.0, 1.0 - vAlong), 2.6) * smoothstep(0.02, 0.5, vHigh) * smoothstep(0.0, 0.03, vAlong) * near;
gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * a * uHaz, 1.0);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    })
  }

  begin() {
    for (const c of [this.shadow, this.plate, ...this.drivers, this.thighs, this.shins, this.cranks, this.dolls.bici, this.dolls.moto, ...this.loot.values(), this.beam, this.pool]) c.mesh.count = 0
    for (const c of this.people.values()) c.begin()
    this.fans?.begin()
    this.cash.visible = false
    this.flares.begin()
  }

  add(a: Auto, near: boolean, dist: number, camera: THREE.Vector3, night: number, t: number, focus: THREE.Vector3) {
    const v = this.catalog.get(a.key)!
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    e.set(0, a.heading, 0)
    q.setFromEuler(e)
    const ufo = a.key === 'ufo'
    if (dist < 150) this.shadow.push(m.compose(p.set(a.x, 0.018, a.z), q, s.set(v.dims.width * (ufo ? 1.3 : 1.62), 1, v.dims.len * 1.24)))
    e.set(a.pitch, a.heading, a.roll)
    m.compose(p.set(a.x, a.y, a.z), q.setFromEuler(e), s.set(1, 1, 1))
    if (near && dist < 32) this.close(a, v, dist, t, focus)
    if (a.key === 'bici' && dist <= REMOTE) this.cycle(a, dist, t)
    if (a.key === 'moto' && near) {
      const who = this.courier(a)
      if (!this.person(who.model)?.ride(m, couriering, who.dress, dist < SHARP)) this.dolls.moto.push(m)
    }
    if (a.key === 'campeones' && dist < REMOTE) this.party(dist, t)
    if (dist < 160) this.lights(a, v, dist, camera, night, t, fx, fz)
    if (night > 0.15 && a.moving && dist < 70) this.beams(a, v, night, fx, fz)
  }

  private cycle(a: Auto, dist: number, t: number) {
    const who = this.pedaller(a)
    this.cranks.push(local.makeRotationX(who.crank).setPosition(CRANK).premultiply(m))
    for (const s of SIDES) {
      const side = outward(s)
      cycling.feet[s].set(side * PEDAL.x, CRANK.y + side * PEDAL.arm * Math.cos(who.crank), CRANK.z + side * PEDAL.arm * Math.sin(who.crank))
    }
    cycling.yaw = a.steer * 0.7 + 0.16 * Math.sin(t * 0.6 + a.id)
    cycling.nod = 0.03 * Math.sin(t * 0.9 + a.id)
    if (!this.person(who.model)?.ride(m, cycling, who.dress, dist < SHARP)) this.dolls.bici.push(m)
  }
  private courier(a: Auto): Rider {
    let who = this.couriers.get(a)
    if (!who) {
      const rng = seeded(a.id * 31 + 7)
      const model = RIDERS[Math.floor(rng() * RIDERS.length)]
      who = { model, dress: { ...outfit(model, rng, null), shirt: JACKETS[Math.floor(rng() * JACKETS.length)], gloves: true } }
      this.couriers.set(a, who)
    }
    return who
  }
  private party(dist: number, t: number) {
    if (!this.fans) {
      const bakes = Hinchada.CAST.flatMap((name) => this.folk?.(name) ?? [])
      if (bakes.length < Hinchada.CAST.length) return
      this.fans = new Hinchada(bakes)
      this.root.add(this.fans.root)
    }
    this.fans.ride(m, t, dist < SHARP)
  }
  /** `spin` is the turn of the wheels and wraps at each lap, so the crank adds up its steps. */
  private pedaller(a: Auto): Pedaller {
    let who = this.pedallers.get(a)
    if (!who) {
      const rng = seeded(a.id)
      const model = RIDERS[Math.floor(rng() * RIDERS.length)]
      who = { model, dress: outfit(model, rng, null), crank: rng() * Math.PI * 2, spin: a.spin }
      this.pedallers.set(a, who)
    }
    const step = a.spin - who.spin
    who.crank += Math.atan2(Math.sin(step), Math.cos(step)) * GEARING
    who.spin = a.spin
    return who
  }

  private close(a: Auto, v: VehicleModel, dist: number, t: number, focus: THREE.Vector3) {
    if (v.key !== 'bici' && v.key !== 'ufo') for (const [i, at] of v.plates.entries()) {
      if (v.key === 'moto' && !i) continue
      const k = this.plate.push(local.makeRotationY(i ? Math.PI : 0).setPosition(...at).premultiply(m))
      if (k < 0) break
      const classic = v.key === 'fiat147' || v.key === 'p405'
      const n = classic ? a.id % 12 : 12 + (a.id * 5) % (PLATES.cols * PLATES.rows - 12)
      this.cell.setXY(k, n % PLATES.cols, PLATES.rows - 1 - Math.floor(n / PLATES.cols))
    }
    if (!v.seat || v.key === 'ufo' || dist > 28) return
    const [x, y, z] = v.seat
    const exit = a.reaction === 'refuse' ? t - a.reactedAt : -1
    if (!a.moving && !a.reaction || exit >= stepOut) {
      if (dist < 12 && a.loot.length) this.contents(a, x, y, z)
      return
    }
    this.read(a, t, exit, focus)
    const who = streetDriver(a.plan)
    const person = this.person(who.model)
    const { out, reach } = pose
    const tall = person?.tall ?? TALL
    const rise = smooth(out, 0.47, 1)
    const ground = out ? this.groundAt(p.set(1.6, 0, a.exitZ).applyMatrix4(m).x, p.z) - a.y : 0
    seat.compose(p.set(x + (1.6 - x) * out + 0.08 * reach, y + (tall + ground - y) * rise - 0.14 * Math.sin(out * Math.PI), z + (a.exitZ - z) * out),
      q.setFromEuler(e.set(0, pose.turn * 1.52, -0.055 * reach)), s.set(1, 1, 1)).premultiply(m)
    pose.floor = ground - p.y
    const paying = a.reaction === 'pay' && t - a.reactedAt < 0.8 && dist <= CLOSE
    if (person?.add(seat, pose, who.dress, dist < SHARP)) {
      if (paying) this.pay(person.cash)
    } else {
      if (!this.sketch(a, dist)) return
      if (out > 0) this.legs()
      if (paying) this.pay(local.makeRotationY(reach * 1.57).setPosition(hand))
    }
    if (dist < CLOSE && !a.reaction && a.dims.len < 6 && (a.plan.driver.name === 'Mamá al volante' || a.id % 4 === 0)) this.passenger(a, dist, t)
  }

  private read(a: Auto, t: number, exit: number, focus: THREE.Vector3) {
    const dx = focus.x - a.x, dz = focus.z - a.z
    const target = Math.atan2(dx * Math.cos(a.heading) - dz * Math.sin(a.heading), dx * Math.sin(a.heading) + dz * Math.cos(a.heading))
    const attends = a.state === 'listo' || a.state === 'guiado'
    const time = t - a.reactedAt
    const mad = a.reaction === 'angry'
    const pay = a.reaction === 'pay'
    const yaw = attends || a.reaction ? THREE.MathUtils.clamp(target, -1.1, 1.1) : a.steer * 0.7 + 0.09 * Math.sin(t + a.id)
    const returning = a.state === 'busca' || a.state === 'llega' || attends ? a.plan.returning : null
    const wave = returning === 'happy' ? smooth(Math.sin(t * 2.6), -0.4, 0.35) : 0
    const shake = returning === 'upset' ? 0.48 * Math.sin(t * 14) : mad ? 0.45 * Math.sin(22 * time) : 0
    const panic = mad ? smooth(time, 0, 0.32) * (1 - smooth(time, 1.16, 1.5)) : 0
    const turn = smooth(exit, 0.21, 0.61)
    pose.out = smooth(exit, 0.32, stepOut)
    pose.turn = turn
    pose.steps.L = smooth(exit, 0.32, 0.64)
    pose.steps.R = smooth(exit, 0.48, stepOut)
    pose.reach = pay ? smooth(time, 0.12, 0.65) * (1 - smooth(time, 0.8, 1.15)) : 0
    pose.wave = wave
    pose.sway = 0.068 * Math.sin(t * 16)
    pose.panic = panic
    pose.steer = a.steer
    pose.yaw = (yaw + shake) * (1 - turn)
    pose.nod = (wave ? wave * 0.23 * Math.sin(t * 11) : pay ? 0.23 * Math.sin(10 * time) : 0.035 * Math.sin(t * 2 + a.id)) + panic * 0.21
    pose.mood = mad || a.reaction === 'refuse' ? -1 : returning === 'upset' ? -0.7 : returning === 'happy' ? 1 : pay ? 0.7 : 0
  }
  private person(name: FolkName): Conductor | null {
    const known = this.people.get(name)
    if (known) return known
    const baked = this.folk?.(name)
    if (!baked) return null
    const made = new Conductor(baked)
    this.people.set(name, made)
    this.root.add(...made.meshes)
    return made
  }
  private sketch(a: Auto, dist: number): boolean {
    const driver = this.drivers[dist > CLOSE ? DISTANT : driverFace(a.plan)]
    const { reach, wave } = pose
    const k = driver.push(seat)
    if (k < 0) return false
    const [r, g, b] = driverShirt(a.plan)
    const attrs = driver.mesh.geometry.attributes
    attrs.aTint.setXYZ(k, r, g, b)
    attrs.aPose.setXYZW(k, pose.yaw, pose.nod, a.steer, pose.panic - pose.turn)
    hand.set(0.16 + 0.58 * reach, -0.338 + 0.26 * reach + 0.11 * Math.sin(Math.PI * reach), 0.429 - 0.36 * reach)
    if (wave) hand.lerp(p.set(0.31 + pose.sway, 0.02, 0.18), wave)
    attrs.aPay.setXYZW(k, hand.x, hand.y, hand.z, reach || wave)
    return true
  }
  private legs() {
    for (const s of SIDES) {
      const side = outward(s)
      const step = pose.steps[s]
      const stride = (side > 0 ? 0.23 : -0.1) * Math.sin(Math.PI * step)
      hip.set(side * 0.1, -0.7, 0)
      foot.set(side * 0.1, pose.floor + 0.11 + (1 - step) * 0.28, stride + (1 - step) * 0.32)
      knee.lerpVectors(hip, foot, 0.5)
      const bend = Math.sqrt(Math.max(0, LEG ** 2 - hip.distanceToSquared(foot) / 4))
      knee.addScaledVector(hand.set(0, foot.z - hip.z, hip.y - foot.y).normalize(), bend)
      this.segment(this.thighs, hip, knee)
      this.segment(this.shins, knee, foot)
    }
  }
  private pay(at: THREE.Matrix4) {
    this.cash.matrix.multiplyMatrices(seat, at)
    this.cash.matrixWorldNeedsUpdate = true
    this.cash.visible = true
  }
  private passenger(a: Auto, dist: number, t: number) {
    const [x, y, z] = this.catalog.get(a.key)!.seat!
    seat.makeRotationY(-0.2).setPosition(-x, y - 0.045, z - 0.03).premultiply(m)
    const plan = { ...a.plan, color: `#0${a.id % 9}0000`, driver: { ...a.plan.driver, name: STRANGERS[(a.id + driverFace(a.plan)) % 4] } }
    const who = streetDriver(plan)
    idle.yaw = 0.25 * Math.sin(t * 0.5 + a.id)
    idle.nod = 0.04 * Math.sin(t * 0.9 + a.id)
    if (this.person(who.model)?.add(seat, idle, who.dress, dist < SHARP)) return
    const batch = this.drivers[DISTANT]
    const k = batch.push(seat)
    if (k < 0) return
    const [r, g, b] = driverShirt(plan)
    batch.mesh.geometry.attributes.aTint.setXYZ(k, r, g, b)
  }

  private segment(batch: Copies, from: THREE.Vector3, to: THREE.Vector3) {
    const length = from.distanceTo(to)
    q.setFromUnitVectors(down, hand.subVectors(to, from).normalize())
    batch.push(local.compose(hand.lerpVectors(from, to, 0.5), q, s.set(1, length / LEG, 1)).premultiply(seat))
  }

  private contents(a: Auto, x: number, y: number, z: number) {
    for (const [i, id] of a.loot.entries()) {
      let items = this.loot.get(id)
      if (!items) {
        items = new Copies(lootGeometry(id), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), 8)
        this.loot.set(id, items)
        this.root.add(items.mesh)
      }
      const [side, along] = SPOTS[i % SPOTS.length]
      items.push(local.makeRotationY(a.side * 0.2 * (i - 1)).setPosition(side * x * a.side, y - CUSHION, z + along).premultiply(m))
    }
  }

  private lights(a: Auto, v: { heads: [number, number, number][]; tails: [number, number, number][]; key: string; height: number }, dist: number, cam: THREE.Vector3, night: number, t: number, fx: number, fz: number) {
    const face = ((cam.x - a.x) * fx + (cam.z - a.z) * fz) / Math.max(1, dist)
    const [on, dim] = [a.moving ? 1 : 0, 0.25 + night * 0.75]
    const tick = (t * 1.5 + a.id * 0.37) % 1 < 0.52 ? 1 : 0
    const alarm = a.alarm > 0 && (t * 2.4) % 1 < 0.5 ? 1 : 0
    const wink = a.flash > 0 && (a.flash * 4) % 1 < 0.6 ? 1 : 0
    const list = face > 0 ? v.heads : v.tails
    const k = Math.min(1, Math.abs(face) * 1.4)
    for (const [i, at] of list.entries()) {
      p.set(...at).applyMatrix4(m)
      const y = p.y
      if (face > 0) {
        const w = k * k * Math.max(on * night, wink * 1.3)
        if (w > 0.03) this.flares.add(p.x, y, p.z, 0.34 + 0.75 * w, 1.5 * w, 1.25 * w, 0.85 * w)
      } else {
        const w = k * on * (night * 0.22 + a.brake * dim * 0.8)
        if (w > 0.03) this.flares.add(p.x, y, p.z, 0.26 + w * 0.5, 1.5 * w, 0.05 * w, 0.02 * w)
        if (on && (a.speed < -0.05 || a.parking)) this.flares.add(p.x, y - 0.06, p.z, 0.3, 0.6 * dim, 0.58 * dim, 0.5 * dim)
      }
      const side = i === 0 ? 1 : -1
      if (Math.max(a.blinker === side || a.hazards ? tick : 0, alarm)) this.flares.add(p.x + fz * side * 0.12, y, p.z - fx * side * 0.12, 0.42, 1.3 * dim + 0.2, 0.42 * dim + 0.06, 0.02)
    }
    if (!a.hail || (a.key !== 'patrulla' && a.key !== 'tow')) return
    const red = (t * 2.3) % 1 < 0.5
    p.set(red ? 0.33 : -0.33, v.height + (a.key === 'tow' ? 0.02 : 0.1), a.key === 'tow' ? 1.6 : 0.05).applyMatrix4(m)
    this.flares.add(p.x, p.y, p.z, 0.8 + night * 0.8, red ? 2 * dim : 0.05, 0.06 * dim, red ? 0.05 : 2.6 * dim)
  }

  private beams(a: Auto, v: { heads: [number, number, number][]; key: string; dims: { len: number } }, night: number, fx: number, fz: number) {
    const one = v.heads[0][0] < 0.3 || a.key === 'moto' || a.key === 'bici'
    e.set(0.01 + a.pitch, a.heading, 0)
    q.setFromEuler(e)
    for (const at of one ? [[0, v.heads[0][1], v.heads[0][2]] as const] : v.heads) {
      p.set(at[0], at[1], at[2]).applyMatrix4(m)
      this.beam.push(local.compose(p, q, s.set(1.15, 1.15, 8)))
    }
    const reach = v.dims.len / 2 + 6.4
    e.set(0, a.heading, 0)
    const k = this.pool.push(local.compose(p.set(a.x + fx * reach, 0.022, a.z + fz * reach), q.setFromEuler(e), s.set(6.5, 1, 14)))
    if (k >= 0) this.pool.mesh.setColorAt(k, poolTone.setScalar(night * 0.3))
  }

  paneOf(a: Auto): number { return this.catalog.get(a.key)!.height * 0.77 }

  puff(a: Auto) {
    if (this.puffs.length > 80) return
    const back = a.dims.len / 2 + 0.05
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    const side = -a.dims.width * 0.28
    this.puffs.push({ x: a.x - fx * back + fz * side, y: 0.32, z: a.z - fz * back - fx * side, vx: -fx * 0.7, vz: -fz * 0.7, age: 0, dark: a.key === 'colectivo' || a.key === 'truck' ? 1 : 0.35 })
  }

  end(dt: number, night: number) {
    this.debris.update(dt)
    this.smoke.begin()
    this.puffs = this.puffs.filter((o) => o.age < 1.5)
    const lit = 0.34 * (1 - night * 0.85)
    for (const o of this.puffs) {
      o.age += dt
      o.x += (o.vx * (1 - o.age * 0.5) + U.uWind.value.x * 0.5 * o.age) * dt
      o.z += (o.vz * (1 - o.age * 0.5) + U.uWind.value.y * 0.5 * o.age) * dt
      o.y += 0.32 * dt
      const k = o.age / 1.5
      this.smoke.add(o.x, o.y, o.z, 0.13 + k * 0.6, lit, lit, lit, (1 - k) * (0.08 + 0.22 * o.dark) * Math.min(1, o.age * 8))
    }
    this.smoke.end()
    this.flares.end()
    this.beamMat.uniforms.uHaz.value = night * 0.1
    for (const c of [this.shadow, this.plate, ...this.drivers, this.thighs, this.shins, this.cranks, this.dolls.bici, this.dolls.moto, ...this.loot.values(), this.beam, this.pool]) c.end()
    for (const c of this.people.values()) c.end()
    this.fans?.end()
    for (const d of this.drivers) if (d.mesh.count) {
      d.mesh.geometry.attributes.aTint.needsUpdate = true
      d.mesh.geometry.attributes.aPose.needsUpdate = true
      d.mesh.geometry.attributes.aPay.needsUpdate = true
    }
    for (const x of [this.cell, this.pool.mesh.instanceColor!]) x.needsUpdate = true
  }
}
const poolTone = new THREE.Color()
