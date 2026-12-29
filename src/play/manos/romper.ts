import * as THREE from 'three'
import type { Agarre, Mano } from '../../people/mano'
import { makeCascote } from '../../people/props'
import type { View } from '../../people/view'
import type { Juego, Punta } from './faena'
import { type Lado, aim } from './lado'

const BLOWS = 3
const CHARGE_SECONDS = 0.45
const STRONG = 0.6
const SWING = 0.1
const BACK = 0.3
const REST = 0.2
const PANE = { wide: 0.36, tall: 0.2 }
const FACE = 0.055
const FOV = 46
const GRIP: Agarre = { at: new THREE.Vector3(0, 0.03, 0.075), up: new THREE.Vector3(-1, 0.1, 0), fingers: new THREE.Vector3(0.1, 1, -0.45), curl: [0.45, 0.42, 0.42, 0.45, 0.5] }

type Swing = { t: number; force: number; to: THREE.Vector3 }
/** Hold to raise the brick, let go to hit. A weak hit does nothing. */
export class Romper implements Juego {
  readonly seconds = 20
  private mano: Mano
  private brick = new THREE.Group()
  private blows = 0
  private charge = 0
  private held = false
  private swing: Swing | null = null
  private at: THREE.Vector3 | null = null
  private tip = ''
  private pane: { x: number; y: number; z: number }

  constructor(private lado: Lado) {
    const { w, car } = lado
    this.pane = w.traffic.pane(car)
    const rock = makeCascote()
    rock.visible = true
    rock.scale.setScalar(1)
    rock.position.set(0, -0.036, 0)
    this.brick.add(rock)
    this.mano = w.player.arm()
    w.crowd.root.add(this.brick, this.mano.root)
  }
  get part() { return this.blows / BLOWS }
  get text() { return this.part >= 1 ? '¡Crash!' : this.tip || 'Mantené apretado para tomar envión y soltá' }
  shot(out: View) {
    const { lado, pane } = this
    out.pos.copy(lado.at(lado.half + 0.98, pane.y + 0.17, pane.z + 0.12))
    out.look.copy(lado.at(pane.x, pane.y - 0.05, pane.z))
    out.fov = FOV
    out.roll = 0
  }

  update(dt: number, p: Punta, rise: number) {
    const { lado, pane, brick } = this
    lado.track()
    const out = lado.way(1, 0, 0)
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(out, lado.at(pane.x, pane.y, pane.z))
    const aimed = p.ray.ray.intersectPlane(plane, new THREE.Vector3()) ?? lado.at(pane.x, pane.y, pane.z)
    if (!this.swing) {
      if (p.down) this.charge = Math.min(1, this.charge + dt / CHARGE_SECONDS)
      else if (this.held) { this.swing = { t: 0, force: this.charge, to: aimed.clone() }; lado.w.sound.play('whoosh', lado.car, 0.4 + this.charge * 0.5) }
      else this.charge = 0
    }
    this.held = p.down
    const raised = aimed.clone().addScaledVector(out, REST + BACK * this.charge)
    raised.y += 0.1 * this.charge
    if (this.swing) this.hit(this.swing, dt)
    const goal = this.swing && this.swing.t < 1 ? raised.lerp(this.swing.to.clone().addScaledVector(out, FACE), this.swing.t ** 2) : raised
    this.at = this.at ? this.at.lerp(goal, 1 - Math.exp(-dt * (this.swing ? 60 : 16))) : goal.clone()
    brick.position.copy(this.at)
    brick.position.y += (rise - 1) * 0.5
    aim(brick, new THREE.Vector3(0, 1, 0).addScaledVector(out, 0.5 * this.charge), out)
    this.mano.hold(brick, GRIP, lado.w.camera)
  }

  private hit(s: Swing, dt: number) {
    const before = s.t
    s.t += dt / SWING
    if (before < 1 && s.t >= 1) this.land(s)
    if (s.t < 2) return
    this.swing = null
    this.charge = 0
  }
  private land({ to, force }: Swing) {
    const { lado, pane } = this
    const { w, car } = lado
    const local = to.clone().applyMatrix4(lado.frame.clone().invert())
    const onGlass = Math.abs(local.z - pane.z) < PANE.wide && Math.abs(local.y - pane.y) < PANE.tall
    if (!onGlass || force < STRONG) {
      this.tip = onGlass ? 'Más envión, mantené apretado' : 'Apuntale al vidrio'
      w.sound.play('golpe', car, 0.4)
      return
    }
    this.tip = ''
    this.blows++
    const last = this.blows === BLOWS
    w.traffic.damage(car, 'vidrio', lado.at(lado.half + 0.44, 0, pane.z), this.part)
    w.sound.play(last ? 'estallido' : 'vidrio', car)
    if (last) { w.sound.play('alarma', car); w.slow(0.25, 0.55) }
    const inward = lado.way(-1, 0, 0)
    w.rig.punch(inward, last ? 0.5 : 0.3)
    w.rig.shake(last ? 0.45 : 0.25)
  }
  close() { this.brick.removeFromParent(); this.mano.root.removeFromParent() }
}
