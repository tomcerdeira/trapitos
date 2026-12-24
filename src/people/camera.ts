import * as THREE from 'three'
import type { Box, Car } from '../cars/types'
import type { City } from '../city/city'
import type { Slot } from '../city/slots'
import type { Frame, Vec2 } from '../core/types'
import { Arrival, type Via, arrive } from './arrival'
import { Flight, type Ride, ascend, descend } from './flight'
import { Framing } from './framing'
import { type NearBoxes, angleTo, duty, nearest, pushBoxes, solids, thin, topOf } from './solid'
import type { CameraRig, Player, Stage } from './types'
import { AIR, Glide, type View, freeArm, newView } from './view'

type Mode = 'seguir' | 'guiar' | 'manejar' | 'cielo' | 'vuelo' | 'palco' | 'selfie'
type Look = { dx: number; dy: number; zoom: number }

const clamp = THREE.MathUtils.clamp
const damp = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-rate * dt))
const forward = (yaw: number, pitch: number, out: THREE.Vector3) => out.set(Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
/** Smooth handheld noise: sines with periods that don't line up. */
const hand = (t: number, k: number) => Math.sin(t * 0.83 + k) * 0.5 + Math.sin(t * 1.71 + k * 2.3) * 0.3 + Math.sin(t * 3.17 + k * 4.1) * 0.12
const PIVOT = 1.5
const PULL = 12
const EASE = 4
const HURRY = 3
/** Closer than this, a car or a trunk gets in the way in the frame. */
const LENS = 1.5
const FIGHT_ZOOM = 0.72
const BESIDE = 0.55
const limit = (from: number, to: number, down: number, up: number, dt: number) => (to < from ? Math.max(to, from - down * dt) : Math.min(to, from + up * dt))

class Rig implements CameraRig {
  yaw = 0
  private _foe: Vec2 | null = null
  get foe() { return this._foe }
  set foe(f: Vec2 | null) { if (this._foe && !f) this.zoom = 1; this._foe = f }
  private _stage: Stage | null = null
  get stage() { return this._stage }
  set stage(s: Stage | null) { if (this._stage && !s) this.zoom = 1; this._stage = s; this.idle = 9 }
  private pitch = 0.05
  private mode: Mode = 'cielo'
  private view = newView()
  private player: Player | null = null
  private car: Car | null = null
  private slot: Slot | null = null
  private framing: Framing
  private pivot = new Glide()
  private lag = new Glide()
  private aim = new Glide()
  private arm = 4
  private side = 1
  private offset = 0.9
  private swing = 0
  private rel = new THREE.Vector3()
  private relYaw = 0
  /** The first follow frame doesn't come from anywhere. */
  private fresh = true
  private zoom = 1
  private idle = 0
  private kick = 0
  private trauma = 0
  private isFree = false
  /** Push from a hit: spring that goes and returns. */
  private jolt = { x: new THREE.Vector3(), v: new THREE.Vector3() }
  private dodge = new THREE.Vector3()
  private orbit = { yaw: 0, pitch: 0 }
  private center = new THREE.Vector3()
  private altitude = 900
  private drop = 0
  private spin = 0.6
  private fov = 46
  private flight: Ride | null = null
  private finish: (() => void) | null = null
  private blend = 1
  private from = newView()
  private seat: Seat | null = null

  constructor(private camera: THREE.PerspectiveCamera, private city: City) { this.framing = new Framing(city) }

  // ---------- Modes ----------

  private enter(mode: Mode) {
    if (this.mode === mode) return
    if (this.mode === 'guiar') duty.post = null
    this.endFlight()
    this.from = this.snapshot()
    this.blend = 0
    this.mode = mode
  }
  private snapshot(): View { return { pos: this.view.pos.clone(), look: this.view.look.clone(), fov: this.view.fov, roll: this.view.roll } }
  /** A flight promise always resolves, even if another mode cuts it off. */
  private endFlight() { this.flight = null; const f = this.finish; this.finish = null; f?.() }

  /** When the descent ends it is already following the player: whoever awaits the promise may lag a frame. */
  private land() {
    const down = !this.flight!.climb
    this.endFlight()
    if (down && this.mode === 'vuelo') {
      this.mode = this.seat ? 'palco' : 'seguir'
      if (this.seat) { this.from = this.snapshot(); this.blend = 0 }
    }
  }

  follow(p: Player) {
    if (this.mode === 'seguir' && this.player === p) return
    const landed = this.mode === 'vuelo'
    if (this.mode === 'cielo') { this.yaw = p.heading; this.pitch = 0.05 }
    else if (!landed) { const d = this.view.look.clone().sub(this.view.pos); this.yaw = Math.atan2(d.x, d.z); this.pitch = clamp(-Math.asin(clamp(d.y / (d.length() || 1), -1, 1)), -0.2, 0.5) }
    this.player = p
    this.enter('seguir')
    if (landed) this.blend = 1
    else this.fresh = true
    this.pivot.set(p.pos)
  }
  guide(p: Player, car: Car, slot: Slot) {
    if (this.mode !== 'guiar' || this.slot?.id !== slot.id) { this.framing.reset(); this.orbit = { yaw: 0, pitch: 0 } }
    ;[this.player, this.car, this.slot] = [p, car, slot]
    if (this.mode === 'guiar') return
    this.enter('guiar')
    const first = newView()
    this.framing.view(p, car, slot, this.camera.aspect, 0, this.orbit, first)
    this.lag.set(first.pos)
    this.aim.set(first.look)
    this.fov = first.fov
  }
  /** Turns the player to the camera: what was in front is now behind. */
  selfie(p: Player) { this.isFree = false; p.heading = angleTo(0, this.yaw + Math.PI); this.player = p; this.enter('selfie'); this.blend = 1; this.pitch = 0.06; this.zoom = 1 }
  /** From the phone: a bit above the eyes, on the side of the arm that holds it. */
  private atArm(out: View) {
    const { pos, heading } = this.player!
    const [s, c] = [Math.sin(heading), Math.cos(heading)]
    const reach = (this.tall ? 1 : 0.86) * this.zoom
    const side = this.tall ? 0.1 : 0.2
    out.look.set(pos.x + c * -(this.tall ? 0.02 : 0.12), pos.y + 1.53, pos.z - s * -(this.tall ? 0.02 : 0.12))
    out.pos.set(pos.x + (s * Math.cos(this.pitch) * reach) + c * side, pos.y + 1.56 + Math.sin(this.pitch) * reach, pos.z + (c * Math.cos(this.pitch) * reach) - s * side)
    this.city.collide(out.pos, 0.15)
    this.yaw = Math.atan2(out.pos.x - pos.x, out.pos.z - pos.z)
    out.fov = this.tall ? 78 : 60
    out.roll = 0
  }
  drive(car: Car) {
    if (this.mode === 'manejar' && this.car === car) return
    this.car = car
    this.enter('manejar')
    this.yaw = car.heading
    this.pitch = 0.2
    this.pivot.set(new THREE.Vector3(car.x, 0, car.z))
  }
  sky(center: Vec2, altitude: number) {
    this.center.set(center.x, 0, center.z)
    this.altitude = altitude
    const first = this.view.pos.lengthSq() === 0
    if (!first) this.spin = Math.atan2(this.view.pos.x - center.x, this.view.pos.z - center.z)
    this.enter('cielo')
    if (first) this.blend = 1
  }

  dive(p: Player, seconds: number, via?: Via): Promise<void> {
    this.player = p
    const [from, end] = [this.snapshot(), this.landing(p.pos, p.heading)]
    const path = via && arrive(this.city, from, end, p.heading, via)
    return this.fly(path ? new Arrival(from, end, seconds, p.heading, via, this.camera.aspect, path) : descendTo(this.city, from, end, seconds, p.heading))
  }
  async travel(p: Player, to: Vec2 & { heading: number }, mid: () => void): Promise<void> {
    this.player = p
    const here = this.snapshot()
    const far = Math.hypot(to.x - here.pos.x, to.z - here.pos.z)
    const apex = new THREE.Vector3((here.pos.x + to.x) / 2, clamp(far * 0.32, 260, 1500), (here.pos.z + to.z) / 2)
    const top: View = { pos: apex, look: apex.clone().add(new THREE.Vector3(to.x - here.pos.x, -far * 0.55, to.z - here.pos.z).normalize().multiplyScalar(12)), fov: 52, roll: 0 }
    const heading = Math.atan2(to.x - here.pos.x, to.z - here.pos.z)
    await this.fly(new Flight(here, top, 2.6, ascend(this.city, here, apex), heading, true))
    mid()
    const goal = new THREE.Vector3(to.x, this.city.groundAt(to.x, to.z), to.z)
    await this.fly(descendTo(this.city, this.snapshot(), this.landing(goal, to.heading), 3.6, to.heading))
  }
  watch(seat: Seat): Promise<void> {
    this.seat = seat
    this.orbit = { yaw: 0, pitch: 0 }
    this.zoom = 1
    const [here, there] = [this.snapshot(), newView()]
    this.sit(0, there)
    return this.fly(new Flight(here, there, 4.2, [...this.low(seat.over, here).reverse(), there.pos], this.yaw))
  }
  leave(p: Player): Promise<void> {
    this.player = p
    const [here, end] = [this.snapshot(), this.landing(p.pos, p.heading)]
    const over = this.seat!.over
    this.seat = null
    return this.fly(new Flight(here, end, 3.6, [here.pos, ...this.low(over, end)], p.heading))
  }
  /** Any higher and the city would load around the camera, not around the player. */
  private low(over: THREE.Vector3, end: View) { return descend(this.city, over, end).filter((p) => p.y <= over.y + 1) }
  private sit(dt: number, out: View) {
    const s = this.seat!
    s.view(out)
    if (dt) out.look.copy(this.aim.step(out.look, this.tall ? 5 : 2.4, dt))
    else this.aim.set(out.look)
    const dir = out.look.clone().sub(out.pos)
    const flat = new THREE.Vector3(dir.z, 0, -dir.x).normalize()
    dir.applyAxisAngle(THREE.Object3D.DEFAULT_UP, this.orbit.yaw).applyAxisAngle(flat, this.orbit.pitch)
    out.look.copy(out.pos).add(dir)
    out.fov = clamp(out.fov * this.zoom * (this.tall ? 1.45 : 1), 14, 75)
  }
  /** The rest of the flight goes faster. */
  hurry() { this.pace = HURRY }
  private pace = 1
  private fly(f: Ride): Promise<void> {
    this.pace = 1
    this.endFlight()
    this.mode = 'vuelo'
    this.blend = 1
    this.flight = f
    return new Promise((r) => { this.finish = r })
  }
  /** The shot the flight ends on is the first follow shot: no cut. */
  private landing(pos: THREE.Vector3, heading: number): View {
    this.yaw = heading
    this.pitch = 0.05
    this.zoom = 1
    this.kick = 0
    this.idle = 0
    this.pivot.set(pos)
    const v = newView()
    this.arm = 99
    this.behind(0, 0, v)
    return v
  }

  setObstacles(near: NearBoxes) { solids.near = near }
  shake(k: number) { this.trauma = Math.min(1, this.trauma + k) }
  punch(dir: Vec2, k: number) {
    const l = Math.hypot(dir.x, dir.z) || 1
    this.jolt.v.x += (dir.x / l) * 5 * k
    this.jolt.v.z += (dir.z / l) * 5 * k
  }
  free(on: boolean) { this.isFree = on; this.zoom = 1; if (!on) this.pitch = clamp(this.pitch, -0.35, 0.95) }

  // ---------- Frame ----------

  update(f: Frame, look: Look) {
    const dt = Math.min(f.dt, 0.05)
    this.steer(dt, look)
    const goal = newView()
    if (this.mode === 'seguir') this.chasePlayer(dt, goal)
    else if (this.mode === 'guiar') this.watchSlot(dt, goal)
    else if (this.mode === 'manejar') this.chaseCar(dt, goal)
    else if (this.mode === 'cielo') this.drift(dt, goal)
    else if (this.mode === 'palco') this.sit(dt, goal)
    else if (this.mode === 'selfie') this.atArm(goal)
    else if (this.flight) this.flight.step(dt * this.pace, goal)
    else Object.assign(goal, this.snapshot())
    this.mixIn(dt, goal)
    this.recoil(dt)
    this.write(f.t)
    this.trauma = Math.max(0, this.trauma - dt * 1.5)
    if (this.flight?.done) this.land()
  }

  private steer(dt: number, look: Look) {
    const moved = Math.abs(look.dx) + Math.abs(look.dy) > 1e-4
    this.idle = moved ? 0 : this.idle + dt
    if (this.mode === 'guiar') {
      this.orbit.yaw = clamp(damp(this.orbit.yaw - look.dx, 0, this.idle > 1.5 ? 1.2 : 0, dt), -0.8, 0.8)
      this.orbit.pitch = clamp(damp(this.orbit.pitch + look.dy, 0, this.idle > 1.5 ? 1.2 : 0, dt), -0.12, 0.6)
      return
    }
    if (this.mode === 'cielo') { this.spin -= look.dx * 0.6; return }
    if (this.mode === 'vuelo') return
    if (this.mode === 'selfie') {
      this.player!.heading = angleTo(0, this.player!.heading - look.dx)
      this.pitch = clamp(this.pitch + look.dy, -0.35, 0.5)
      this.zoom = clamp(this.zoom * Math.exp(look.zoom * 0.18), 0.8, 1.6)
      return
    }
    if (this.mode === 'palco') {
      const back = this.idle > 1.5 ? 0.9 : 0
      this.orbit = { yaw: clamp(damp(this.orbit.yaw - look.dx, 0, back, dt), -1, 1), pitch: clamp(damp(this.orbit.pitch + look.dy, 0, back, dt), -0.45, 0.45) }
      this.zoom = clamp(this.zoom * Math.exp(look.zoom * 0.18), 0.45, 2)
      return
    }
    this.yaw = angleTo(0, this.yaw - look.dx)
    this.pitch = clamp(this.pitch + look.dy, this.isFree ? -0.5 : -0.42, this.isFree ? 1.35 : 1.05)
    this.zoom = clamp(this.zoom * Math.exp(look.zoom * 0.18), 0.5, this.isFree ? 5 : 1.9)
  }

  private get tall() { return this.camera.aspect < 0.8 }

  /** Free shoulder: right by preference, left if there is a wall on that side. */
  private shoulder(dt: number, base: THREE.Vector3, right: THREE.Vector3): number {
    const want = this.stage?.at ? 0 : (this.tall ? 0.42 : 1.05) * Math.min(1, this.zoom)
    const room = (s: number) => Math.min(want, Math.max(0, freeArm(this.city, base, base.clone().addScaledVector(right, s * (want + 0.1))) - 0.1))
    const [now, other] = [room(this.side), room(-this.side)]
    if (other > now + want * 0.35) this.side = -this.side
    const goal = this.side * Math.max(now, other > now + want * 0.35 ? other : 0)
    this.offset = dt ? limit(this.offset, goal, 2.6, 2.6, dt) : goal
    return THREE.MathUtils.clamp(this.offset, -room(-1), room(1))
  }

  /** Arm from the shoulder to the camera, shortened by whatever is in between. With dt 0 it snaps into place. */
  private behind(dt: number, speed: number, out: View) {
    const dir = forward(this.yaw, this.pitch, new THREE.Vector3())
    const right = new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw))
    const want = (this.tall ? 4.6 : 4.1) * this.zoom + this.kick * 0.6
    const base = this.pivot.x.clone().setY(this.pivot.x.y + PIVOT - this.drop)
    // The pivot spring can push into the wall when the player is right against it.
    this.city.collide(base, AIR + 0.03)
    const origin = base.clone().addScaledVector(right, this.shoulder(dt, base, right))
    const back = origin.clone().addScaledVector(dir, -want)
    back.y = Math.max(back.y, this.pivot.x.y + 0.25)
    // With an almost parallel wall it slides along it instead of sticking to the nape.
    this.city.collide(back, AIR + 0.03)
    const free = freeArm(this.city, origin, back)
    this.arm = dt ? limit(this.arm, free, PULL, EASE, dt) : free
    out.pos.lerpVectors(origin, back, clamp(this.arm / (origin.distanceTo(back) || 1), 0, 1))
    out.look.copy(origin).addScaledVector(dir, 9)
    this.sidestep(dt, free, base, right, dir, out)
    this.steady(dt, out)
    out.fov = (this.tall ? 66 : 54) + this.kick * 9 + (speed > 0 ? Math.min(speed, 4.2) * 0.5 : 0)
    this.hold(out)
    out.roll = 0
  }

  /** With the back to the wall there is no room behind: the camera swings out to the side and the player stays in frame. */
  private sidestep(dt: number, free: number, base: THREE.Vector3, right: THREE.Vector3, dir: THREE.Vector3, out: View) {
    const goal = clamp((1.7 - free) / 0.9, 0, 1)
    this.swing = dt ? limit(this.swing, goal, 1.8, 3.2, dt) : goal
    if (this.swing < 1e-3) return
    const k = this.swing * this.swing * (3 - 2 * this.swing)
    const s = this.offset < 0 ? -1 : 1
    const spot = base.clone().addScaledVector(right, s * 2.3).addScaledVector(dir, 0.15)
    spot.y += 0.35
    this.city.collide(spot, AIR + 0.03)
    spot.lerpVectors(base, spot.clone(), clamp(freeArm(this.city, base, spot) / (base.distanceTo(spot) || 1), 0, 1))
    const aim = out.look.clone().sub(out.pos)
    out.pos.lerp(spot, k)
    out.look.copy(out.pos).add(aim)
  }

  /** Turns the aim just enough so the player does not go past the outer third. */
  private hold(out: View) {
    const [dx, dz] = [this.pivot.x.x - out.pos.x, this.pivot.x.z - out.pos.z]
    if (Math.hypot(dx, dz) < 0.3) return
    const edge = Math.atan(0.46 * Math.tan((out.fov * Math.PI) / 360) * this.camera.aspect)
    const aim = out.look.clone().sub(out.pos)
    const off = angleTo(Math.atan2(aim.x, aim.z), Math.atan2(dx, dz))
    if (Math.abs(off) <= edge) return
    out.look.copy(out.pos).add(aim.applyAxisAngle(THREE.Object3D.DEFAULT_UP, off - Math.sign(off) * edge))
  }

  /** Never inside a wall or a trunk, and no jumps: everything except turning has a maximum speed. */
  private steady(dt: number, out: View) {
    this.avoid(dt, out)
    const aim = out.look.clone().sub(out.pos)
    this.expel(out.pos)
    const rel = out.pos.clone().sub(this.pivot.x)
    if (dt) {
      const was = this.rel.applyAxisAngle(THREE.Object3D.DEFAULT_UP, angleTo(this.relYaw, this.yaw))
      const step = rel.clone().sub(was)
      if (step.length() > PULL * dt) rel.copy(was).add(step.setLength(PULL * dt))
      out.pos.copy(this.pivot.x).add(rel)
      this.city.collide(out.pos, 0.2)
      rel.copy(out.pos).sub(this.pivot.x)
    }
    this.rel.copy(rel)
    this.relYaw = this.yaw
    out.look.copy(out.pos).add(aim)
  }
  /** Nothing stuck to the lens: go to the side of trunks and kiosks and, from there, over the cars. The look-at point does not change. */
  private avoid(dt: number, out: View) {
    const goal = new THREE.Vector3()
    const ahead = out.look.clone().sub(out.pos).setY(0).normalize()
    const boxes = solids.near(out.pos.x, out.pos.z, 4)
    for (const b of boxes) {
      const q = topOf(b) < 2 ? null : inFront(b, out.pos, ahead)
      if (!q) continue
      const s = (q.x - out.pos.x) * -ahead.z + (q.z - out.pos.z) * ahead.x > 0 ? -1 : 1
      goal.x += -ahead.z * s * (LENS - q.d)
      goal.z += ahead.x * s * (LENS - q.d)
    }
    goal.clampLength(0, 1.2)
    const spot = goal.clone().add(out.pos)
    for (const b of boxes) {
      const q = topOf(b) < 2 ? inFront(b, spot, ahead) : null
      if (q) goal.y = Math.max(goal.y, (topOf(b) + 1.15 - spot.y) * Math.min(1, (LENS - q.d) / 0.7))
    }
    if (dt) this.dodge.lerp(goal, 1 - Math.exp(-dt * 5))
    else this.dodge.copy(goal)
    out.pos.add(this.dodge)
  }
  private expel(pos: THREE.Vector3) {
    if (pos.y > 4) return
    pushBoxes(pos, 0.3, solids.near(pos.x, pos.z, 3).filter(thin))
    this.city.collide(pos, AIR)
  }

  private chasePlayer(dt: number, out: View) {
    const p = this.player!
    // Looks a little toward where they are going.
    const lead = Math.min(0.55, p.speed * 0.085)
    const goal = new THREE.Vector3(p.pos.x + Math.sin(p.heading) * lead, p.pos.y, p.pos.z + Math.cos(p.heading) * lead)
    if (this.stage?.at) goal.set(this.stage.at.x, p.pos.y, this.stage.at.z)
    this.pivot.step(goal, 13, dt)
    const off = this.pivot.x.clone().sub(p.pos)
    if (off.length() > 1.1) this.pivot.x.copy(p.pos).add(off.setLength(1.1))
    this.kick = damp(this.kick, clamp((p.speed - 4.6) / 1.9, 0, 1), 4, dt)
    if (this.stage && this.idle > 0.6) {
      this.yaw = angleTo(0, this.yaw + angleTo(this.yaw, this.stage.yaw) * (1 - Math.exp(-dt * 4)))
      this.pitch = damp(this.pitch, this.stage.pitch, 4, dt)
      this.zoom = damp(this.zoom, this.stage.zoom, 4, dt)
    } else if (this.foe && !this.isFree && this.idle > 0.6) {
      this.yaw = angleTo(0, this.yaw + angleTo(this.yaw, Math.atan2(this.foe.x - p.pos.x, this.foe.z - p.pos.z) + this.side * BESIDE) * (1 - Math.exp(-dt * 3.5)))
      this.pitch = damp(this.pitch, 0.05, 2, dt)
      this.zoom = damp(this.zoom, FIGHT_ZOOM, 2, dt)
    } else if (!this.isFree && this.idle > 1.1 && p.speed > 1) {
      const turn = angleTo(this.yaw, p.heading)
      if (Math.abs(turn) < 2.3) this.yaw = angleTo(0, this.yaw + turn * (1 - Math.exp(-dt * 0.32 * p.speed)))
      this.pitch = damp(this.pitch, 0.05, 0.8, dt)
    }
    this.drop = damp(this.drop, this.stage?.low ?? 0, 4, dt)
    this.behind(this.fresh ? 0 : dt, p.speed, out)
    this.fresh = false
  }

  private watchSlot(dt: number, out: View) {
    const goal = newView()
    this.framing.view(this.player!, this.car!, this.slot!, this.camera.aspect, dt, this.orbit, goal)
    out.pos.copy(this.lag.step(goal.pos, 2.6, dt))
    out.look.copy(this.aim.step(goal.look, 3.6, dt))
    out.fov = this.fov = damp(this.fov, goal.fov, 2.5, dt)
    duty.post = this.framing.post
    const d = out.look.clone().sub(out.pos)
    this.yaw = Math.atan2(d.x, d.z)
  }

  private chaseCar(dt: number, out: View) {
    const c = this.car!
    const reverse = c.speed < -1.2 && this.idle > 0.6
    if (this.idle > 0.6) { this.yaw = angleTo(0, this.yaw + angleTo(this.yaw, c.heading + (reverse ? Math.PI : 0)) * (1 - Math.exp(-dt * (1.6 + Math.abs(c.speed) * 0.22)))); this.pitch = damp(this.pitch, 0.2, 1.4, dt) }
    this.pivot.step(new THREE.Vector3(c.x, 0, c.z), 16, dt)
    const fast = clamp(Math.abs(c.speed) / 18, 0, 1)
    this.kick = damp(this.kick, fast, 3, dt)
    const dir = forward(this.yaw, this.pitch, new THREE.Vector3())
    const origin = this.pivot.x.clone().setY(1.75)
    const back = origin.clone().addScaledVector(dir, -((this.tall ? 7.4 : 5.9) * this.zoom + fast * 1.3))
    back.y = Math.max(back.y, 0.7)
    // Their own car does not block: the arm starts above the roof.
    const free = freeArm(this.city, origin, back)
    this.arm = limit(this.arm, free, PULL * 1.5, EASE, dt)
    out.pos.lerpVectors(origin, back, clamp(this.arm / (origin.distanceTo(back) || 1), 0, 1))
    out.look.copy(origin).addScaledVector(dir, 11)
    out.fov = (this.tall ? 68 : 56) + this.kick * 15
  }

  private drift(dt: number, out: View) {
    this.spin += dt * 0.022
    const r = this.altitude * 1.25
    out.pos.set(this.center.x + Math.sin(this.spin) * r, this.altitude, this.center.z + Math.cos(this.spin) * r)
    out.look.copy(this.center)
    out.fov = this.tall ? 58 : 42
  }

  /** From the previous shot to the new one. From the street to the sky it rises first and then advances. */
  private mixIn(dt: number, goal: View) {
    const v = this.view
    const leaving = this.mode === 'cielo' && this.from.pos.y < 200
    this.blend = Math.min(1, this.blend + dt / (this.mode === 'cielo' ? 2.4 : this.mode === 'guiar' ? 1.5 : 1.1))
    const k = this.blend * this.blend * (3 - 2 * this.blend)
    if (k >= 1) { v.pos.copy(goal.pos); v.look.copy(goal.look); v.fov = goal.fov; v.roll = goal.roll; return }
    const flat = leaving ? k ** 3 : k
    v.pos.lerpVectors(this.from.pos, goal.pos, flat)
    if (leaving) v.pos.y = THREE.MathUtils.lerp(this.from.pos.y, goal.pos.y, k ** 2 * 0.6 + k * 0.4)
    const a = this.from.look.clone().sub(this.from.pos).normalize()
    const b = goal.look.clone().sub(goal.pos).normalize()
    v.look.copy(v.pos).addScaledVector(a.lerp(b, k).normalize(), 10)
    v.fov = THREE.MathUtils.lerp(this.from.fov, goal.fov, k)
    v.roll = this.from.roll * (1 - k)
    if (this.mode !== 'cielo' && this.player) this.expel(v.pos)
  }

  private recoil(dt: number) {
    const { x, v } = this.jolt
    for (let i = 0; i < 2; i++) { v.addScaledVector(x, -190 * dt * 0.5).multiplyScalar(Math.exp(-13 * dt * 0.5)); x.addScaledVector(v, dt * 0.5) }
  }

  private write(t: number) {
    const { camera, view } = this
    camera.position.copy(view.pos).add(this.jolt.x)
    if (this.jolt.x.lengthSq() > 1e-6) this.expel(camera.position)
    camera.up.set(0, 1, 0)
    camera.lookAt(view.look)
    const calm = this.mode === 'cielo' || this.isFree ? 0.15 : 1
    const s = this.trauma * this.trauma
    camera.rotateZ(-this.jolt.x.dot(new THREE.Vector3(-Math.cos(this.yaw), 0, Math.sin(this.yaw))) * 0.14)
    camera.rotateX(hand(t, 1) * 0.0022 * calm + Math.sin(t * 61) * 0.028 * s)
    camera.rotateY(hand(t, 7) * 0.0026 * calm + Math.sin(t * 53 + 1) * 0.026 * s)
    camera.rotateZ(view.roll + hand(t, 13) * 0.0016 * calm + Math.sin(t * 47 + 2) * 0.03 * s)
    if (Math.abs(camera.fov - view.fov) > 0.01) { camera.fov = view.fov; camera.updateProjectionMatrix() }
    camera.updateMatrixWorld()
  }
}

export interface Seat { over: THREE.Vector3; view(out: View): void }

/** The point on the box closest to the lens, if it is within LENS and not left behind. */
function inFront(b: Box, p: Vec2, ahead: Vec2) {
  const q = nearest(b, p.x, p.z)
  const [dx, dz] = [q.x - p.x, q.z - p.z]
  const d = Math.hypot(dx, dz)
  return d > LENS || (d > 0.05 && dx * ahead.x + dz * ahead.z < -0.3 * d) ? null : { ...q, d }
}

const descendTo = (city: City, from: View, end: View, seconds: number, yaw: number) => new Flight(from, end, seconds, descend(city, from.pos, end), yaw)

export function createCamera(camera: THREE.PerspectiveCamera, city: City): CameraRig & { setObstacles(near: NearBoxes): void } { return new Rig(camera, city) }
