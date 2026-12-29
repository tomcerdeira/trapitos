import * as THREE from 'three'
import { cut } from '../../cars/piel'
import type { Agarre, Mano } from '../../people/mano'
import { makeLlave } from '../../people/props'
import type { View } from '../../people/view'
import { Calco, type Toque } from './calco'
import type { Juego, Punta } from './faena'
import { type Lado, aim, follow } from './lado'

const REACH = 1.55
const PAN = 0.85
const LOW = 0.46
const HIGH = 1.02
const DONE_AT = 0.72
const STAYS_FROM = 0.12
const KEY_SCALE = 1.7
const KEY_TIP = 0.07
const SHARP_PIXELS = 2048
const FOV = 48
const FOLLOW = 30
const CHIP_EVERY = 0.07
const SOUND_EVERY = 0.22
const GRIP: Agarre = { at: new THREE.Vector3(0, -0.13, 0.012), up: new THREE.Vector3(0, 1, 0.25), fingers: new THREE.Vector3(-0.8, 0.1, -0.7), curl: [0.75, 0.95, 1.05, 1.1, 1.1] }

export class Rayar implements Juego {
  readonly seconds = 22
  private paint: Calco
  private mano: Mano
  private key = new THREE.Group()
  private columns = new Set<number>()
  private total: number
  private last: Toque | null = null
  private at: THREE.Vector3 | null = null
  private pan = 0
  private lift = 0.05
  private chip = 0
  private noise = 0

  constructor(private lado: Lado) {
    const { w, car, side } = lado
    const skin = cut(w.traffic.skin(car).side!, (_, p) => p.x * side > 0 && Math.abs(p.z) < REACH && p.y > LOW && p.y < HIGH)!
    this.paint = new Calco(skin, new THREE.Vector3(0, 0, -side), { roughness: 0.75 }, SHARP_PIXELS)
    this.total = new Set(this.paint.inside.flatMap((on, k) => (on ? [Calco.cell(k)[0]] : []))).size
    const blade = makeLlave()
    blade.visible = true
    blade.scale.setScalar(KEY_SCALE)
    blade.position.y = -KEY_TIP * KEY_SCALE
    this.key.add(blade)
    this.mano = w.player.arm()
    w.crowd.root.add(this.paint.mesh, this.key, this.mano.root)
  }

  get part() { return Math.min(1, this.columns.size / this.total / DONE_AT) }
  get text() { return this.part >= 1 ? 'Obra de arte' : 'Apretá y arrastrá la llave por todo el costado' }
  shot(out: View) {
    const { lado } = this
    const z = -lado.side * this.pan * PAN
    out.pos.copy(lado.at(lado.half + 1.02, 1.2, z))
    out.look.copy(lado.at(lado.half - 0.1, 0.78, z))
    out.fov = FOV
  }

  update(dt: number, p: Punta, rise: number) {
    const { lado, paint, key } = this
    lado.track()
    paint.place(lado.frame)
    this.pan += (p.x * rise - this.pan) * Math.min(1, dt * 5)
    const t = paint.under(p.ray)
    if (p.down && this.last) this.scratch(this.last, t, dt)
    this.last = p.down ? t : null
    this.lift += ((p.down ? 0 : 0.05) - this.lift) * Math.min(1, dt * 20)
    this.at = follow(this.at, t.at, dt * FOLLOW)
    key.position.copy(this.at).addScaledVector(t.normal, this.lift)
    key.position.y += (rise - 1) * 0.5
    const right = paint.across.clone().transformDirection(lado.frame)
    aim(key, t.normal.clone().multiplyScalar(-0.75).addScaledVector(right, -0.3).setY(0.5), t.normal)
    this.mano.hold(key, GRIP, lado.w.camera)
  }

  private scratch(a: Toque, b: Toque, dt: number) {
    const { paint, lado: { w, car } } = this
    const [from, to] = [paint.pixel(a), paint.pixel(b)]
    const far = Math.hypot(to[0] - from[0], to[1] - from[1])
    if (far < 1) return
    this.draw(from, to)
    this.count(a, b, far / paint.perMeter)
    if ((this.chip += dt) > CHIP_EVERY) { this.chip = 0; w.traffic.chips(b.at, b.normal) }
    if ((this.noise += dt) > SOUND_EVERY) { this.noise = 0; w.sound.play('rayon', car) }
  }
  private draw(from: [number, number], to: [number, number]) {
    const { paint, paint: { pen } } = this
    pen.lineCap = 'round'
    const shake = () => Math.random() - 0.5
    for (const [color, wide, off] of [['rgba(10, 10, 12, 0.45)', 3.4, 0.9], ['rgba(222, 219, 208, 0.95)', 1.3 + Math.random() * 1.1, 0]] as const) {
      pen.strokeStyle = color
      pen.lineWidth = wide
      pen.beginPath()
      pen.moveTo(from[0], from[1] + off)
      pen.lineTo(to[0] + shake(), to[1] + off + shake())
      pen.stroke()
    }
    paint.redraw()
  }
  private count(a: Toque, b: Toque, meters: number) {
    const steps = Math.ceil(meters / 0.03)
    for (let i = 0; i <= steps; i++) {
      const t = { ...b, u: a.u + ((b.u - a.u) * i) / steps, v: a.v + ((b.v - a.v) * i) / steps }
      for (const k of this.paint.near(t, 0.08, 0.08)) this.columns.add(Calco.cell(k)[0])
    }
  }

  close() {
    this.key.removeFromParent()
    this.mano.root.removeFromParent()
    if (this.part > STAYS_FROM) this.stay()
    else this.paint.dispose()
  }
  private stay() {
    const { paint, lado } = this
    paint.mesh.onBeforeRender = () => {
      if (!lado.w.traffic.cars.includes(lado.car)) return queueMicrotask(() => paint.dispose())
      lado.track()
      paint.place(lado.frame)
    }
  }
}
