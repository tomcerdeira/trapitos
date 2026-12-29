import * as THREE from 'three'
import type { Car } from '../../cars/types'
import type { Agarre, Mano } from '../../people/mano'
import type { View } from '../../people/view'
import { Model, RUBBER, box, noise, bend, once, rod } from '../../people/shapes'
import type { World } from '../world'
import { Calco, type Toque } from './calco'
import type { Juego, Punta } from './faena'
import { follow } from './lado'

const [X, Y] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)]
const SOAPED = 0.84
const WIPED = 0.92
const SOAP_SHARE = 0.4
const SPONGE = { wide: 0.3, tall: 0.23 }
const BLADE = { wide: 0.36, tall: 0.07, film: 0.012 }
const HOVER = 0.05
const MOST_TURN = 1.3
const FOLLOW = 26
const STROKE_STEP = 0.012
const RUB_EVERY = 0.34
const FOV = 46

const spongeModel = once(() => {
  const m = new Model()
  const porous = (g: THREE.BufferGeometry) => bend(g, (x, y, z) => { const n = noise(x * 2, y * 2, z * 2) * 0.004; return [x + n, y + n, z + n] })
  m.add({ color: '#e0ad2f', rough: 1 }, porous(new THREE.BoxGeometry(0.16, 0.105, 0.036, 14, 10, 4)), [0, 0, 0.032])
  m.add({ color: '#3f7a4d', rough: 1 }, porous(new THREE.BoxGeometry(0.16, 0.105, 0.013, 14, 10, 2)), [0, 0, 0.007])
  return m
})
const bladeModel = once(() => {
  const m = new Model()
  m.add(RUBBER, box(0.34, 0.03, 0.005, 0.002), [0, -0.013, 0])
  m.add({ color: '#c9ced2', rough: 0.3, metal: 0.85 }, box(0.345, 0.022, 0.016, 0.004), [0, -0.034, 0])
  m.add({ color: '#2b5fa8', rough: 0.5 }, box(0.07, 0.05, 0.02, 0.006), [0, -0.065, 0])
  m.add({ color: '#2b5fa8', rough: 0.5 }, rod(0.0145, 0.17, 16, 0.013), [0, -0.165, 0])
  return m
})
const FLAT_HAND: Agarre = { at: new THREE.Vector3(0.005, -0.02, 0.058), up: new THREE.Vector3(-1, 0, 0), fingers: new THREE.Vector3(0.12, 1, 0), curl: [0.25, 0.3, 0.28, 0.28, 0.32] }
const HANDLE: Agarre = { at: new THREE.Vector3(0, -0.17, 0), up: Y, fingers: new THREE.Vector3(-0.35, 0, -1) }

export class Limpiar implements Juego {
  readonly seconds = 30
  private dirt: Calco
  private foam: Calco
  private mano: Mano
  private sponge = spongeModel().group(new THREE.Group())
  private blade = bladeModel().group(new THREE.Group())
  private soaped = new Set<number>()
  private clean = new Set<number>()
  private wiping = false
  private shone = false
  private angle = 0
  private last: Toque | null = null
  private edge: readonly (readonly [number, number])[] | null = null
  private at: THREE.Vector3 | null = null
  private lift = HOVER
  private rub = 0
  private frame = new THREE.Matrix4()

  constructor(private w: World, private car: Car) {
    const { front } = w.traffic.skin(car)
    this.dirt = new Calco(front!, X, { roughness: 0.95 })
    this.foam = new Calco(front!, X, { roughness: 0.6 })
    this.foam.mesh.renderOrder++
    this.mano = w.player.arm()
    this.soil()
    w.crowd.root.add(this.dirt.mesh, this.foam.mesh, this.mano.root, this.sponge, this.blade)
    this.blade.visible = false
    w.traffic.react(car, 'ask')
  }

  get text() { return this.part >= 1 ? '¡Un espejo!' : this.wiping ? 'Sacá la espuma con el secador' : 'Apretá y pasá la esponja por todo el vidrio' }
  get part() {
    const n = this.dirt.cells
    const soap = Math.min(1, this.soaped.size / n / SOAPED)
    return this.wiping ? SOAP_SHARE + (1 - SOAP_SHARE) * Math.min(1, this.clean.size / n / WIPED) : Math.min(0.99, soap) * SOAP_SHARE
  }

  private soil() {
    const { dirt: { pen, canvas: { width, height }, perMeter } } = this
    const blob = (x: number, y: number, r: number, color: string) => { const g = pen.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)'); pen.fillStyle = g; pen.fillRect(x - r, y - r, r * 2, r * 2) }
    pen.fillStyle = 'rgba(142, 118, 82, 0.5)'
    pen.fillRect(0, 0, width, height)
    for (let i = 0; i < 90; i++) blob(Math.random() * width, Math.random() * height, 30 + Math.random() * 110, `rgba(${Math.random() < 0.5 ? '96, 76, 50' : '168, 146, 108'}, ${0.12 + Math.random() * 0.2})`)
    for (let i = 0; i < 700; i++) { pen.fillStyle = `rgba(70, 54, 36, ${0.2 + Math.random() * 0.4})`; pen.fillRect(Math.random() * width, Math.random() * height, 1 + Math.random() * 2.4, 1 + Math.random() * 2.4) }
    for (let i = 0; i < 14; i++) this.bug(Math.random() * width, Math.random() * height)
    for (let i = 0; i < 3; i++) this.dropping((0.2 + i * 0.3 + Math.random() * 0.1) * width, (0.25 + Math.random() * 0.35) * height, perMeter * (0.018 + Math.random() * 0.016))
    this.dirt.redraw()
  }
  private bug(x: number, y: number) {
    const { dirt: { pen } } = this
    pen.fillStyle = 'rgba(58, 62, 26, 0.85)'
    pen.beginPath(); pen.ellipse(x, y, 5, 3, Math.random() * 3, 0, 7); pen.fill()
    pen.strokeStyle = 'rgba(120, 124, 52, 0.7)'; pen.lineWidth = 2
    for (let k = 0; k < 4; k++) { const a = Math.random() * 7; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + Math.cos(a) * 13, y + Math.sin(a) * 13); pen.stroke() }
  }
  private dropping(x: number, y: number, r: number) {
    const { dirt: { pen } } = this
    pen.fillStyle = 'rgba(238, 238, 228, 0.96)'
    for (let k = 0; k < 9; k++) { const a = Math.random() * 7, d = Math.random() * r; pen.beginPath(); pen.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (0.35 + Math.random() * 0.45), 0, 7); pen.fill() }
    for (let k = 0; k < 3; k++) { const dx = (k - 1) * r * 0.7; pen.beginPath(); pen.roundRect(x + dx - r * 0.14, y, r * 0.28, r * (2 + Math.random() * 3), r * 0.14); pen.fill() }
    pen.fillStyle = 'rgba(66, 74, 48, 0.9)'
    pen.beginPath(); pen.arc(x, y, r * 0.42, 0, 7); pen.fill()
  }

  shot(out: View) {
    const { dirt, w: { camera } } = this
    this.w.traffic.place(this.car, this.frame)
    const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const far = Math.max((dirt.size.x * 0.56) / (tan * camera.aspect), (dirt.size.y * 0.75) / tan, 0.78)
    const n = dirt.normal.clone().multiplyScalar(0.75).addScaledVector(Y, 0.12).add(new THREE.Vector3(0, 0, 0.4)).normalize()
    out.look.copy(dirt.center).addScaledVector(dirt.up, -0.03)
    out.pos.copy(out.look).addScaledVector(n, far)
    out.look.applyMatrix4(this.frame)
    out.pos.applyMatrix4(this.frame)
    out.fov = FOV
  }

  update(dt: number, p: Punta, rise: number) {
    const { dirt, foam, w, car } = this
    w.traffic.place(car, this.frame)
    dirt.place(this.frame)
    foam.place(this.frame)
    const t = dirt.under(p.ray)
    if (this.part >= 1) this.shine()
    else if (this.last && p.down) this.stroke(this.last, t, dt)
    if (!p.down) this.edge = null
    this.last = t
    if (!this.wiping && this.soaped.size >= dirt.cells * SOAPED) this.swap()
    this.lift += ((p.down ? 0 : HOVER) - this.lift) * Math.min(1, dt * 18)
    this.at = follow(this.at, t.at, dt * FOLLOW)
    const up = dirt.up.clone().transformDirection(this.frame)
    const across = dirt.across.clone().transformDirection(this.frame)
    const tool = this.wiping ? this.blade : this.sponge
    tool.position.copy(this.at).addScaledVector(t.normal, this.lift).addScaledVector(Y, (rise - 1) * 0.6)
    const lean = this.wiping ? up.clone().multiplyScalar(0.62).addScaledVector(t.normal, -0.78) : up
    if (this.wiping) lean.applyAxisAngle(t.normal, this.angle)
    const side = this.wiping ? across.applyAxisAngle(t.normal, this.angle) : across
    tool.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, lean, side.clone().cross(lean)))
    this.mano.hold(tool, this.wiping ? HANDLE : FLAT_HAND, w.camera)
  }

  private shine() {
    if (this.shone) return
    this.shone = true
    this.dirt.mesh.visible = this.foam.mesh.visible = false
    this.w.sound.play('bien', this.w.player.pos)
  }
  private swap() {
    this.wiping = true
    this.blade.visible = true
    this.sponge.visible = false
    this.at = null
    this.w.sound.play('bien', this.w.player.pos)
  }

  private stroke(a: Toque, b: Toque, dt: number) {
    const { x, y } = this.dirt.size
    const [dx, dy] = [(b.u - a.u) * x, (b.v - a.v) * y]
    const far = Math.hypot(dx, dy)
    if (this.wiping && far > 0.002) this.turnBlade(Math.atan2(dy, dx) - Math.PI / 2, dt)
    const n = Math.max(1, Math.ceil(far / STROKE_STEP))
    for (let i = 1; i <= n; i++) {
      const t = { ...b, u: a.u + ((b.u - a.u) * i) / n, v: a.v + ((b.v - a.v) * i) / n }
      if (this.wiping) this.wipe(t)
      else this.soap(t)
    }
    this.foam.redraw()
    this.rub += far > 0.003 ? dt : 0
    if (this.rub < RUB_EVERY) return
    this.rub = 0
    this.w.sound.play('limpiavidrios', this.car, this.wiping ? 0.8 : 0.4)
  }
  private turnBlade(goal: number, dt: number) {
    const off = goal - this.angle
    const shortWay = off - Math.round(off / Math.PI) * Math.PI
    this.angle = THREE.MathUtils.clamp(this.angle + shortWay * Math.min(1, dt * 14), -MOST_TURN, MOST_TURN)
  }
  private soap(t: Toque) {
    this.lather(t)
    for (const c of this.foam.near(t, SPONGE.wide, SPONGE.tall)) this.soaped.add(c)
  }
  private lather(t: Toque) {
    const { foam, foam: { pen, perMeter: k } } = this
    const [x, y] = foam.pixel(t)
    const spot = (wide: number): [number, number] => { const a = Math.random() * 7, d = Math.sqrt(Math.random()) * wide; return [x + Math.cos(a) * d * SPONGE.wide * 0.5 * k, y + Math.sin(a) * d * SPONGE.tall * 0.5 * k] }
    for (let i = 0; i < 2; i++) {
      const [px, py] = spot(0.75)
      const r = SPONGE.tall * (0.2 + Math.random() * 0.2) * k
      const g = pen.createRadialGradient(px, py, r * 0.2, px, py, r)
      g.addColorStop(0, 'rgba(240, 246, 250, 0.42)')
      g.addColorStop(1, 'rgba(240, 246, 250, 0)')
      pen.fillStyle = g
      pen.fillRect(px - r, py - r, r * 2, r * 2)
    }
    for (let i = 0; i < 8; i++) {
      const [px, py] = spot(1)
      const r = (0.002 + Math.random() ** 3 * 0.013) * k
      pen.fillStyle = `rgba(252, 254, 255, ${0.35 + Math.random() * 0.4})`
      pen.beginPath(); pen.arc(px, py, r, 0, 7); pen.fill()
      pen.strokeStyle = 'rgba(120, 150, 170, 0.35)'; pen.lineWidth = 1
      pen.stroke()
    }
  }
  private wipe(t: Toque) {
    const { foam, dirt } = this
    const [x, y] = foam.pixel(t)
    const k = foam.perMeter
    const [ax, ay] = [Math.cos(this.angle) * (BLADE.wide / 2) * k, -Math.sin(this.angle) * (BLADE.wide / 2) * k]
    const edge = [[x - ax, y - ay], [x + ax, y + ay]] as const
    const [from, to] = this.edge ?? edge
    for (const { pen } of [dirt, foam]) {
      pen.save()
      pen.globalCompositeOperation = 'destination-out'
      pen.lineJoin = 'round'
      pen.lineWidth = BLADE.film * k
      pen.beginPath()
      for (const [px, py] of [from, to, edge[1], edge[0]]) pen.lineTo(px, py)
      pen.closePath()
      pen.fill()
      pen.stroke()
      pen.restore()
    }
    this.edge = edge
    dirt.redraw()
    for (const c of dirt.near(t, BLADE.wide, BLADE.tall + 0.02, this.angle)) this.clean.add(c)
  }

  close() {
    for (const o of [this.mano.root, this.sponge, this.blade]) o.removeFromParent()
    this.dirt.dispose()
    this.foam.dispose()
  }
}
