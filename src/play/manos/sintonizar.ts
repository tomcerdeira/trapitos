import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import { BLACK, CHROME, Model, box, once, ring, rod } from '../../people/shapes'
import type { View } from '../../people/view'
import type { Rng } from '../../rules'
import type { Foco, FocoName } from '../../sound/focos'
import type { World } from '../world'
import type { Juego, Punta } from './faena'
import { aim, follow, onPlane } from './lado'

const ROUNDS = 2
const HOLD_SECONDS = 1.4
const TURN = 0.4
const LEAST_JUMP = 0.3
const NOISE_EVERY = 0.55
const PLACES = [[0, 0, 0, 0], [0.02, 0.252, 0.44, 0.16], [-0.32, 0.852, 0.42, 0], [0, 0.925, 0.42, 0]] as const
const DECOYS: readonly FocoName[] = ['relator', 'tango', 'folclore']
const [WIDE, TALL] = [512, 150]
const FOV = 36
const UP = new THREE.Vector3(0, 1, 0)
const KNOB = new THREE.Vector3(0.155, 0.062, 0.078)
const PINCH: Agarre = { at: new THREE.Vector3(-0.035, -0.09, 0.03), up: new THREE.Vector3(0, 0.25, 1), fingers: new THREE.Vector3(-0.1, 1, -0.2), curl: [0.55, 0.5, 0.62, 0.95, 1.05] }

const radioModel = once(() => {
  const m = new Model()
  m.add({ color: '#8f2f24', rough: 0.45 }, box(0.44, 0.24, 0.14, 0.018, 3), [0, 0.12, 0])
  m.add({ color: '#d9cba6', rough: 0.6 }, box(0.4, 0.2, 0.004, 0.002), [0, 0.12, 0.07])
  for (let i = 0; i < 9; i++) m.add(BLACK, box(0.23, 0.005, 0.004, 0.001), [-0.065, 0.03 + i * 0.0095, 0.073])
  m.add(CHROME, ring(0.034, 0.003, 28), [KNOB.x, KNOB.y, 0.073])
  m.add(CHROME, rod(0.003, 0.4, 8, 0.0018), [0.24, 0.4, -0.04], [0, 0, -0.25])
  return m
})
const knobModel = once(() => new Model().add(BLACK, rod(0.028, 0.026, 28, 0.025), [0, 0, 0], [Math.PI / 2, 0, 0]).add(CHROME, box(0.004, 0.024, 0.003, 0.001), [0, 0.012, 0.0135]))

export class Sintonizar implements Juego {
  readonly seconds = 28
  private root = new THREE.Group()
  private knob = knobModel().group(new THREE.Group())
  private mano: Mano
  private tool = new THREE.Group()
  private pen: CanvasRenderingContext2D
  private texture: THREE.CanvasTexture
  private glass: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  private needle = 0.5
  private station: number
  private decoys: readonly { at: number; name: FocoName }[]
  private wide: number
  private round = 0
  private held = 0
  private lastX: number | null = null
  private heard: { name: FocoName; foco: Foco } | null = null
  private noise = 0
  private at: THREE.Vector3 | null = null

  constructor(private w: World, private rng: Rng, level: number) {
    const { puesto, player } = w
    this.wide = 0.022 + level * 0.008
    this.station = rng() < 0.5 ? 0.08 + rng() * 0.2 : 0.72 + rng() * 0.2
    this.decoys = DECOYS.map((name, i) => ({ name, at: 0.2 + i * 0.3 }))
    const canvas = document.createElement('canvas')
    canvas.width = WIDE
    canvas.height = TALL
    this.pen = canvas.getContext('2d')!
    this.texture = new THREE.CanvasTexture(canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.1), new THREE.MeshBasicMaterial({ map: this.texture }))
    this.glass.position.set(0, 0.168, 0.0735)
    this.knob.position.copy(KNOB)
    radioModel().group(this.root)
    this.root.add(this.glass, this.knob)
    const [x, y, z, turn] = PLACES[level]
    this.root.position.set(x, y, z)
    this.root.rotation.y = turn
    this.mano = player.arm()
    puesto.tune(true)
    puesto.group('parlante')!.add(this.root)
    w.crowd.root.add(this.tool, this.mano.root)
  }

  get part() { return Math.min(1, (this.round + this.held / HOLD_SECONDS) / ROUNDS) }
  get text() {
    if (this.part >= 1) return '¡Cumbia para toda la cuadra!'
    if (this.near(this.station) > 0.5) return '¡Ahí está! No la muevas'
    if (this.round) return 'Se fue la señal. Buscala de nuevo'
    return 'Apretá y arrastrá a los costados. Buscá la cumbia'
  }
  private near(at: number) { return Math.max(0, 1 - Math.abs(this.needle - at) / (this.wide * 2)) }

  shot(out: View) {
    this.root.updateWorldMatrix(true, false)
    out.look.copy(this.root.localToWorld(new THREE.Vector3(0.02, 0.115, 0.07)))
    out.pos.copy(this.root.localToWorld(new THREE.Vector3(0.05, 0.3, 0.85)))
    out.fov = FOV
  }

  update(dt: number, p: Punta, rise: number) {
    const { root } = this
    root.updateWorldMatrix(true, false)
    if (p.down && this.lastX !== null) this.needle = THREE.MathUtils.clamp(this.needle + (p.x - this.lastX) * TURN, 0, 1)
    this.lastX = p.down ? p.x : null
    if (this.part < 1) this.lock(dt)
    this.listen(dt)
    this.draw()
    this.knob.rotation.z = -this.needle * Math.PI * 4
    const out = new THREE.Vector3(0, 0, 1).transformDirection(root.matrixWorld)
    const knob = root.localToWorld(KNOB.clone())
    const goal = p.down ? knob.clone() : onPlane(p.ray, out, knob).lerp(knob, 0.45).addScaledVector(out, 0.05)
    this.at = follow(this.at, goal, dt * 20)
    this.tool.position.copy(this.at).addScaledVector(out, 0.03)
    this.tool.position.y += (rise - 1) * 0.5
    const roll = p.down ? Math.sin(this.needle * Math.PI * 4) * 0.5 : 0
    aim(this.tool, out.clone().negate().addScaledVector(UP, 0.35), UP.clone().applyAxisAngle(out, roll))
    this.mano.hold(this.tool, PINCH, this.w.camera)
  }

  private lock(dt: number) {
    this.held = this.near(this.station) > 0.5 ? this.held + dt : Math.max(0, this.held - dt * 2)
    if (this.held < HOLD_SECONDS) return
    this.held = 0
    this.round++
    this.w.sound.play('bien', this.w.player.pos)
    if (this.round < ROUNDS) this.station = (this.station + LEAST_JUMP + this.rng() * (1 - LEAST_JUMP * 2)) % 0.9 + 0.05
  }
  private listen(dt: number) {
    const { w: { sound, player } } = this
    const cumbia = this.round >= ROUNDS || this.near(this.station) > 0.1
    const name = cumbia ? 'parlante' : this.decoys.find((d) => this.near(d.at) > 0.1)?.name
    if (name !== this.heard?.name) {
      this.heard?.foco.stop()
      this.heard = name ? { name, foco: sound.loop(name, player.pos, 2) } : null
    }
    if (name || (this.noise -= dt) > 0) return
    this.noise = NOISE_EVERY
    sound.play('handy', player.pos, 0.5)
  }
  private draw() {
    const { pen, needle } = this
    const x = (f: number) => 24 + f * (WIDE - 48)
    pen.fillStyle = '#ffdf9a'
    pen.fillRect(0, 0, WIDE, TALL)
    pen.fillStyle = '#3a2412'
    pen.textAlign = 'center'
    pen.font = '700 26px "Archivo Variable", sans-serif'
    for (let i = 0; i <= 40; i++) pen.fillRect(x(i / 40) - 1, 50, 2, i % 10 ? 14 : 30)
    ;[88, 93, 98, 103, 108].forEach((n, i) => pen.fillText(String(n), x(i / 4), 38))
    const lit = this.round >= ROUNDS ? 5 : Math.ceil(Math.max(0, 1 - Math.abs(needle - this.station) / 0.3) * 5)
    for (let i = 0; i < 5; i++) { pen.fillStyle = i < lit ? (i > 3 ? '#2f9e44' : '#e8590c') : '#b89a60'; pen.beginPath(); pen.arc(WIDE / 2 - 80 + i * 40, 118, 13, 0, 7); pen.fill() }
    pen.fillStyle = '#d6201c'
    pen.fillRect(x(needle) - 3, 6, 6, 88)
    this.texture.needsUpdate = true
  }

  close() {
    for (const o of [this.root, this.tool, this.mano.root]) o.removeFromParent()
    this.heard?.foco.stop()
    this.texture.dispose()
    this.glass.geometry.dispose()
    this.glass.material.dispose()
    this.w.puesto.tune(false)
  }
}
