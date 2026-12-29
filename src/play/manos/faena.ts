import * as THREE from 'three'
import type { Car } from '../../cars/types'
import type { HudState, Medida } from '../../hud/types'
import type { View } from '../../people/view'
import type { World } from '../world'

const HIDE_AT = 0.22
const RISE_SPEED = 3.2
const SAVOR_SECONDS = 0.75
const CAR_LEFT_AT = 0.6
const ABOVE_FINGER = 0.16

export type Fin = 'hecho' | 'tiempo' | 'dejado' | 'arranco'
export interface Punta { ray: THREE.Raycaster; x: number; y: number; down: boolean; hit: boolean }
export interface Juego {
  readonly text: string
  readonly part: number
  readonly seconds: number
  readonly gauge?: Medida
  shot(out: View): void
  update(dt: number, p: Punta, rise: number): void
  close(): void
}

export class Faena {
  private age = 0
  private rise = 0
  private left: number
  private savor = SAVOR_SECONDS
  private over = false
  private ray = new THREE.Raycaster()
  private from: { x: number; z: number } | null

  constructor(private w: World, private juego: Juego, private car: Car | null, private done: (how: Fin, part: number) => void, private spot?: { x: number; z: number; heading: number }) {
    this.left = juego.seconds
    this.from = car && { x: car.x, z: car.z }
    w.player.mode = 'quieto'
    w.input.pointing = true
    w.crowd.root.add(w.player.arm().root)
    w.rig.film((v) => { juego.shot(v); v.roll = 0 }, true)
  }

  update(dt: number): void {
    const { w, juego } = this
    this.age += dt
    if (this.age > HIDE_AT && w.player.root.visible) this.hide()
    if (w.rig.still) this.rise = Math.min(1, this.rise + dt * RISE_SPEED)
    const ready = this.rise >= 1 && juego.part < 1
    if (ready) this.left -= dt
    juego.update(dt, this.aim(ready), this.rise)
    w.hud.tarea({ text: juego.text, part: Math.min(1, juego.part), left: Math.max(0, this.left / juego.seconds), gauge: juego.gauge })
    if (juego.part >= 1 && (this.savor -= dt) < 0) return this.end('hecho')
    if (juego.part >= 1) return
    if (this.left <= 0) return this.end('tiempo')
    if (w.input.pressed('silbar')) return this.end('dejado')
    if (this.car && this.from && Math.hypot(this.car.x - this.from.x, this.car.z - this.from.z) > CAR_LEFT_AT) this.end('arranco')
  }

  private hide() {
    const { w: { player }, spot } = this
    player.root.visible = false
    if (spot) player.teleport(spot.x, spot.z, spot.heading)
  }
  private aim(ready: boolean): Punta {
    const { input, camera } = this.w
    const { x, y, down, hit } = input.pointer
    const at = new THREE.Vector2(x, Math.min(1, y + (input.touch ? ABOVE_FINGER : 0)))
    this.ray.setFromCamera(at, camera)
    return { ray: this.ray, x: at.x, y: at.y, down: ready && down, hit: ready && hit }
  }

  private end(how: Fin) {
    const { part } = this.juego
    this.close()
    this.done(how, Math.min(1, part))
  }
  close(): void {
    if (this.over) return
    this.over = true
    const { w } = this
    this.juego.close()
    w.player.arm().root.removeFromParent()
    w.input.pointing = false
    w.hud.tarea(null)
    w.player.root.visible = true
    w.player.mode = 'libre'
    w.rig.follow(w.player)
  }
  get prompts(): HudState['prompts'] { return this.juego.part < 1 ? [{ action: 'silbar', label: 'Dejarlo' }] : [] }
}
