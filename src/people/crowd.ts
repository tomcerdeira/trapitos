import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { clips, model } from '../assets'
import type { Car } from '../cars/types'
import type { Block, City, Edge } from '../city/city'
import type { Frame, Quality, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { Actor, CHAT, RADIUS } from './actor'
import { bakeDog, bakePerson } from './bake'
import { Batch, type Dress, NO_DYE, type Playing } from './batch'
import { FOLK, type FolkName, extraClips, folkModel } from './clips'
import { cornerOf, corners } from './nav'
import { Pelea } from './pelea'
import type { Person } from './person'
import { CrowdProps } from './props'
import { Cartera, attachment } from './cartera'
import { type NearBoxes, clearSpot, slide, solids } from './solid'
import type { Crowd, Dog, FanGoal, GuestPose, Npc, NpcRole, PhotoPartner } from './types'
import { rivalCap, tattoo } from './style'
import { StreetProps } from './streetProps'
import { type Look, anyone, dye, shade, twins } from './wardrobe'
import { type Shelter, Walker } from './walkers'

const ZERO = new THREE.Vector3()
const MAX = 80
const RAGS: Partial<Record<NpcRole, number>> = { rival: 3, traidor: 3, jefe: 4 }
const FAN_SHARE = 0.75
const REACH = 70
const ROOM = 26
export const CALM = 34
const LEASH = 0.2
const SLICE_MS = 2.2
const STAGE = 3.4
const APART = 15
const LANDING = 8
const SHARE: Record<Quality, number> = { alta: 1, media: 0.62, baja: 0.36, minima: 0.26 }
const SHARP: Record<Quality, number> = { alta: 11, media: 7, baja: 4, minima: 3 }
const BARE: Dress = { shirt: NO_DYE, pants: NO_DYE, hair: NO_DYE }

class Multitud implements Crowd {
  readonly root = new THREE.Group()
  private walkers: Walker[] = []
  private actors: Actor[] = []
  private batches = new Map<FolkName, Batch>()
  private dogs: Batch | null = null
  private dogPlay: Playing = { track: null!, at: 0, prev: null, prevAt: 0, mix: 0 }
  private streetProps = new StreetProps()
  private moving: Car[] = []
  private foe: Vec2 | null = null
  private rain = false
  private total = 0
  private selfie = false
  private partner: PhotoPartner | null = null
  private guest: Actor | null = null
  private onlookers: Walker[] = []
  private applause: Vec2 | null = null
  private cheer = 0
  private props = new CrowdProps()
  private pelea = new Pelea()
  private cap = rivalCap()
  private cartera = new Cartera()
  private jobs: Generator<void, void>[] = []
  private target = CALM
  private neighbors = Infinity
  private fans: FanGoal | null = null
  scene: Vec2 | null = null
  landing: Vec2 | null = null
  private near: NearBoxes = (x, z, r) => solids.near(x, z, r)
  private dt = 1 / 60
  private turn = 0
  private serial = 1
  private origin = new THREE.Vector3()
  guestPose: GuestPose | null = null
  private frustum = new THREE.Frustum()
  private sphere = new THREE.Sphere(new THREE.Vector3(), 1.3)
  private m = new THREE.Matrix4()
  private people: Person[] = []

  constructor(private city: City, private shelters: ReadonlySet<Shelter>) {
    this.root.add(...this.props.meshes, this.streetProps.root, this.pelea.root, this.cartera.root, this.cap)
    void this.load()
  }

  private async load() {
    const all = new Map([...clips, ...(await extraClips())])
    this.jobs.push(this.prepareDogs())
    for (const name of FOLK) this.jobs.push(this.prepare(name, await folkModel(name), all))
  }
  private *prepare(name: FolkName, scene: THREE.Group, all: ReadonlyMap<string, THREE.AnimationClip>): Generator<void, void> {
    const baked = yield* bakePerson(scene, all, name)
    if (name === 'rival') tattoo(baked.source.map!)
    const b = new Batch(baked, ROOM)
    this.batches.set(name, b)
    this.root.add(...b.meshes)
  }
  private *prepareDogs(): Generator<void, void> {
    this.dogs = new Batch(bakeDog(cloneSkinned(model('perro')) as THREE.Group), 10)
    this.root.add(...this.dogs.meshes)
    yield
  }
  private work() {
    const end = performance.now() + SLICE_MS
    while (this.jobs.length && performance.now() < end) if (this.jobs[0].next().done) this.jobs.shift()
  }

  street(cars: readonly Car[], foe: Vec2 | null, selfie: boolean, rain: boolean, partner: PhotoPartner | null = null, total = 0) {
    this.total = total
    this.moving.length = 0
    for (const c of cars) if (Math.abs(c.speed) > 1.3) this.moving.push(c)
    if (this.selfie !== selfie || this.foe !== foe) this.onlookers.length = 0
    this.foe = foe
    this.selfie = selfie
    this.rain = rain
    this.partner = selfie ? partner : null
    if (!this.partner || this.partner === 'perro') this.guest = null
  }

  applaud(at: Vec2) {
    this.applause = { x: at.x, z: at.z }
    this.cheer = 2.6
  }

  setDensity(n: number) { this.target = Math.max(0, Math.min(MAX, Math.round(n))) }
  setFans(goal: FanGoal | null) { this.fans = goal }
  baked(name: FolkName) { return this.batches.get(name)?.baked ?? null }
  positions(): Vec2[] { return this.people }
  mate(at: Vec2): Npc | null {
    const d = (a: Actor) => Math.hypot(a.x - at.x, a.z - at.z)
    return this.actors.filter((a) => a.role === 'mio' && d(a) < 65).sort((a, b) => d(a) - d(b))[0] ?? null
  }
  spawn(role: NpcRole, x: number, z: number, look?: Look): Npc {
    const p = clearSpot(this.city, { x, z }, 0.35)
    const a = new Actor(role, p.x, p.z, look)
    a.floor = a.y = this.city.groundAt(p.x, p.z)
    this.actors.push(a)
    this.root.add(a.root)
    return a
  }
  goTo(npc: Npc, to: Vec2, speed: number): boolean { return npc instanceof Actor && npc.goTo(this.city, to, speed, this.dt, this.near) }
  push(npc: Npc, dx: number, dz: number) { slide(this.city, npc, dx, dz, RADIUS, this.near(npc.x, npc.z, 3)) }
  burst(at: Vec2 & { y: number }, dir: Vec2) { this.pelea.burst(at, dir) }
  remove(npc: Npc) {
    this.actors = this.actors.filter((a) => a !== npc)
    npc.root.removeFromParent()
  }
  setObstacles(near: NearBoxes) { this.near = near }

  update(f: Frame) {
    this.dt = Math.min(f.dt, 0.05)
    this.work()
    this.origin.set(Math.round(f.focus.x / 64) * 64, 0, Math.round(f.focus.z / 64) * 64)
    f.camera.updateMatrixWorld()
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(f.camera.projectionMatrix, f.camera.matrixWorldInverse))
    if (f.altitude < 260) this.populate(f)
    this.turn++
    this.people = [...this.walkers, ...this.actors]
    const crowd = [...this.people, { x: f.focus.x, z: f.focus.z }]
    if (this.applause && (this.cheer -= this.dt) <= 0) this.applause = null
    if ((this.selfie || this.foe) && !this.onlookers.length) {
      const dist = (w: Walker) => Math.hypot(w.x - f.focus.x, w.z - f.focus.z)
      this.onlookers = this.walkers.filter((w) => !w.dog && !w.goal && w.habit === 'pasea' && dist(w) < (this.selfie ? 13 : 20))
        .sort((a, b) => dist(a) - dist(b)).slice(0, this.selfie ? 1 : 7)
    }
    this.walkers.forEach((w, i) => this.stepWalker(w, i, f, crowd))
    this.actors.forEach((a, i) => { if (!a.checked) this.setApart(a); a.tick(this.dt); if ((this.turn + i) % 3 === 0) a.floor = this.city.groundAt(a.x, a.z) })
    this.draw(f)
  }

  private stepWalker(w: Walker, i: number, f: Frame, crowd: readonly Vec2[]) {
    const far = Math.hypot(w.x - f.focus.x, w.z - f.focus.z) > 45
    if (far && (this.turn + i) % 3) { this.coast(w); return }
    w.resume(this.rain)
    if (far || !(w.avoidCars(this.city, this.near, this.dt, this.moving) || this.react(w, f))) w.walk(this.city, this.dt, this.near, crowd)
    if ((this.turn + i) % 5 === 0) w.floor = this.city.groundAt(w.x, w.z)
  }
  private react(w: Walker, f: Frame) {
    if (w.dog || w.goal) return false
    const at = this.onlookers.indexOf(w)
    if (at >= 0 && this.selfie) {
      const yaw = Math.atan2(f.camera.position.x - f.focus.x, f.camera.position.z - f.focus.z)
      const x = f.focus.x - Math.cos(yaw) * 0.55 - Math.sin(yaw) * 0.9
      const z = f.focus.z + Math.sin(yaw) * 0.55 - Math.cos(yaw) * 0.9
      if (!w.approach(this.city, this.near, this.dt, x, z, 3.3)) w.watch(f.camera.position, 'burla', this.dt)
    } else if (at >= 0 && this.foe) {
      const x = (this.foe.x + f.focus.x) / 2, z = (this.foe.z + f.focus.z) / 2
      const a = Math.atan2(w.x - x, w.z - z)
      const r = 3.4 + (at % 3) * 0.45
      if (!w.approach(this.city, this.near, this.dt, x + r * Math.sin(a), z + r * Math.cos(a), 2.3))
        w.watch({ x, z }, at % 2 ? 'aplaude' : 'filma', this.dt)
    } else if (this.applause && Math.hypot(w.x - this.applause.x, w.z - this.applause.z) < 15) {
      w.watch(this.applause, 'aplaude', this.dt)
    } else if (this.rain) return w.shelter(this.city, this.near, this.dt, this.shelters, this.walkers)
    else return !this.foe && !this.selfie && w.greet(f.focus, this.total, this.dt)
    return true
  }

  private coast(w: Walker) {
    if (w.habit !== 'pasea') return
    w.x += Math.sin(w.heading) * w.speed * this.dt
    w.z += Math.cos(w.heading) * w.speed * this.dt
  }

  private populate(f: Frame) {
    const want = Math.round(this.target * SHARE[f.quality])
    this.neighbors = this.fans ? Math.ceil(want * (1 - FAN_SHARE)) : Infinity
    let others = 0
    this.walkers = this.walkers.filter((w) => { if (w.fade <= 0 && this.landsOn(w)) return false; const d = Math.hypot(w.x - f.focus.x, w.z - f.focus.z); return d < REACH + 12 && !(d > 26 && w.leaving(f.focus) && !this.watched(w)) && (!!w.goal || ++others <= this.neighbors || this.watched(w)) })
    if (this.walkers.length > want) this.walkers.length = want
    const empty = this.walkers.length < want * 0.4
    for (let n = 0; n < (empty ? 14 : 3) && this.walkers.length < want; n++) this.arrive(f, empty)
  }

  private nearby(blocks: Block[], p: Vec2, street: Edge) {
    const along = (this.walkers.length < 2 ? 10 : 13) * (this.serial % 2 ? 1 : -1)
    const tx = p.x + along * street.dx, tz = p.z + along * street.dz
    let best = 10
    let spot: { b: Block; side: number; at: number } | null = null
    for (const b of blocks) {
      if (Math.hypot(b.cx - tx, b.cz - tz) > b.radius + best + 1) continue
      let a = cornerOf(b, 0, 1)
      for (let side = 0; side < corners(b); side++) {
        const q = cornerOf(b, side + 1, 1)
        const dx = q.x - a.x, dz = q.z - a.z
        const at = THREE.MathUtils.clamp(((tx - a.x) * dx + (tz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
        const x = a.x + dx * at, z = a.z + dz * at
        const d = Math.hypot(x - tx, z - tz)
        if (d < best && Math.hypot(x - p.x, z - p.z) > LANDING && this.walkers.every(w => Math.hypot(w.x - x, w.z - z) > 2.5)) {
          best = d
          spot = { b, side, at }
        }
        a = q
      }
    }
    return spot
  }

  private landsOn(w: Vec2) { return !!this.landing && Math.hypot(w.x - this.landing.x, w.z - this.landing.z) < LANDING }
  private watched(w: Vec2) { this.sphere.center.set(w.x, 1, w.z); return this.frustum.intersectsSphere(this.sphere) }
  private passerBy(b: Block): Walker {
    const w = new Walker()
    const leash = Math.random() < LEASH && !this.walkers.some((p) => p.dog)
    for (let i = 0; i < 9; i++) {
      w.dressUp(this.serial++, b)
      if ((leash || !w.dog) && ![...this.walkers, ...this.actors].some((p) => twins(w, p))) break
    }
    return w
  }
  /** A scene dresses its people after `spawn`, so the look is checked in their first frame. */
  private setApart(a: Actor) {
    a.checked = true
    if (a.role !== 'peaton') return
    const near = this.people.filter((p) => p !== a && Math.hypot(p.x - a.x, p.z - a.z) < APART)
    const clash = () => near.some((p) => twins(a, p))
    for (let i = 0; i < 9 && clash(); i++) {
      if (a.model === a.cast && !a.root.children.length) a.model = a.cast = anyone(Math.random)
      else a.dress.shirt = shade(a.dress.shirt)
    }
  }
  private arrive(f: Frame, anywhere: boolean) {
    const blocks = this.city.blocksNear(f.focus.x, f.focus.z, REACH - 8)
    if (!blocks.length) return
    const street = this.city.nearestEdge(f.focus.x, f.focus.z)
    const close = anywhere && street && !this.fans && this.walkers.length < 4 ? this.nearby(blocks, f.focus, street) : null
    const b = close?.b ?? blocks[Math.floor(Math.random() * blocks.length)]
    const side = close?.side ?? Math.floor(Math.random() * corners(b))
    const w = this.passerBy(b)
    const fan = !!this.fans && this.walkers.filter((x) => !x.goal).length >= this.neighbors
    if (fan) w.dressFan(this.fans!)
    w.place(b, side, close?.at ?? Math.random())
    const d = Math.hypot(w.x - f.focus.x, w.z - f.focus.z)
    if (street && Math.random() < 0.8 && this.city.onEdge(street, w.x, w.z).dist > street.width / 2 + 1) return
    if (fan && w.leaving(f.focus)) return
    if (d > REACH || d < LANDING || this.landsOn(w) || (!anywhere && d < (fan ? 46 : 62) && this.watched(w))) return
    this.walkers.push(w)
    if (!fan && !close && Math.random() < 0.24) this.linger(w, b, side)
  }

  private linger(w: Walker, b: Parameters<typeof cornerOf>[0], side: number) {
    const [p, q] = [cornerOf(b, side, 0.6), cornerOf(b, side + 1, 0.6)]
    const l = Math.hypot(q.x - p.x, q.z - p.z)
    if (l < 12) return
    const k = 0.2 + Math.random() * 0.6
    const at = { x: p.x + (q.x - p.x) * k, z: p.z + (q.z - p.z) * k }
    const out = Math.atan2(q.z - p.z, -(q.x - p.x))
    if (Math.random() < 0.45) { w.stand(at, out, 'mira', 'celular'); return }
    const [ux, uz] = [(q.x - p.x) / l, (q.z - p.z) / l]
    const h = Math.atan2(ux, uz)
    const cops = Math.random() < 0.14
    w.stand(at, h, 'charla', cops ? 'firme' : CHAT[this.serial % CHAT.length])
    const other = this.passerBy(b)
    other.stand({ x: at.x + ux * 0.95, z: at.z + uz * 0.95 }, h + Math.PI, 'charla', 'escucha')
    if (cops) {
      w.suit = other.suit = false
      w.model = other.model = 'policia'
      w.dress = other.dress = BARE
    }
    this.walkers.push(other)
  }

  private draw(f: Frame) {
    for (const m of [...this.batches.values(), ...(this.dogs ? [this.dogs] : [])]) for (const o of m.meshes) o.position.copy(this.origin)
    this.props.begin(this.origin)
    this.streetProps.begin(this.origin)
    // Near to far: so each pass cuts the list where it stops seeing (look/trim).
    const { x, z } = f.camera.position
    const near = (p: Person) => Math.hypot(p.x - x, p.z - z)
    for (const w of [...this.walkers].sort((a, b) => near(a) - near(b))) if (this.show(w, f) && w.dog) this.showDog(w, w.dog)
    let armed: Actor | null = null
    this.cartera.root.visible = this.cap.visible = false
    for (const a of this.actors) {
      if (a.role === 'novia' && this.partner === 'novia') continue
      if (!this.show(a, f)) continue
      for (const dog of a.dogs ?? []) this.showDog(a, dog)
      if (RAGS[a.role]) armed = a
      if (a.role === 'rival') {
        this.cap.visible = true
        a.matrix(ZERO, this.cap.matrix).multiply(attachment(a.playing, 'head'))
        this.cap.matrixWorldNeedsUpdate = true
      }
      if (a.role === 'novia') this.cartera.wear(this.m, this.origin, a.playing, a.clip === 'huele')
    }
    if (this.partner) this.photo(f, this.partner)
    this.pelea.update(this.dt, f.t, armed, armed ? RAGS[(armed as Actor).role]! : 0, U.uWind.value)
    for (const b of this.batches.values()) b.flush()
    this.dogs?.flush()
    this.props.flush()
    this.streetProps.flush()
  }

  private photo(f: Frame, partner: PhotoPartner) {
    if (!this.guestPose) return
    const { x, z, heading: yaw, side } = this.guestPose
    const s = Math.sin(yaw), c = Math.cos(yaw)
    if (partner === 'perro') {
      if (!this.dogs) return
      this.dogPlay.track = this.dogs.baked.tracks.get('quieto')!
      this.dogPlay.at = f.t % 1
      this.m.set(c, 0, s, x - this.origin.x, 0, 1, 0, this.city.groundAt(x, z), -s, 0, c, z - this.origin.z, 0, 0, 0, 1)
      this.dogs.near.add(this.m, this.dogPlay, BARE, 1)
      return
    }
    const role = partner === 'novia' ? 'novia' : 'peaton'
    if (this.guest?.role !== role) {
      this.guest = new Actor(role, x, z)
      if (partner === 'ayudante') {
        const mate = this.actors.find((a) => a.role === 'mio')
        this.guest.model = mate?.model ?? 'm01'
        this.guest.dress = mate?.dress ?? { ...BARE, shirt: dye('#4775b5'), pants: dye('#213044') }
      }
      this.guest.set(partner === 'novia' ? 'foto' : 'burla')
      this.guest.fade = 1
    }
    const guest = this.guest
    guest.x = x
    guest.z = z
    guest.heading = yaw - Math.sign(side) * 0.19
    guest.y = guest.floor = this.city.groundAt(x, z)
    if (this.show(guest, f) && role === 'novia') this.cartera.wear(this.m, this.origin, guest.playing, false)
  }

  private show(p: Person, f: Frame): boolean {
    const batch = this.batches.get(p.model)
    if (!batch) return false
    p.animate(batch, this.dt)
    const d = Math.hypot(p.x - f.camera.position.x, p.z - f.camera.position.z)
    this.sphere.center.set(p.x, p.y + 1, p.z)
    const aside = !(p instanceof Actor) && (this.landsOn(p) || (!!this.scene && Math.hypot(p.x - this.scene.x, p.z - this.scene.z) < STAGE))
    p.fade = Math.min(1, Math.max(0, p.fade + this.dt * (aside ? -2.6 : 1.6)))
    const fade = Math.min(p.fade, (REACH + 10 - d) / 14)
    // Behind the camera and close it is still drawn: its shadow may enter the frame.
    if (fade <= 0 || f.altitude > 140 || (d > 9 && !this.frustum.intersectsSphere(this.sphere))) return false
    const layer = d < SHARP[f.quality] ? batch.near : batch.far
    if (p instanceof Walker && !p.goal) p.glance(f.focus, this.dt)
    p.matrix(this.origin, this.m)
    layer.add(this.m, p.playing, p.dress, fade)
    const item = p instanceof Walker ? p.carry : p.clip === 'toma' ? 'mate' : null
    if (d < (f.quality === 'minima' ? 12 : 24) && fade > 0.4) {
      if (p instanceof Walker && p.suit) this.streetProps.add('corbata', this.m, p.playing)
      if (p.model === 'policia') this.streetProps.add('policia', this.m, p.playing)
      if (item) this.streetProps.add(item, this.m, p.playing)
    }
    if (p.clip === 'revisaCelu' || p.clip === 'celular' || p.clip === 'celularCamina' || p.clip === 'filma' && !item && !(p instanceof Actor && p.root.children.length)) this.props.phone(this.m, p.playing)
    return true
  }

  private showDog(w: Person, d: Dog) {
    if (!this.dogs) return
    w.matrix(this.origin, this.m)
    this.props.leash(this.m, w.playing, d, w.y, this.origin)
    this.dogPlay.track = this.dogs.baked.tracks.get('trota')!
    this.dogPlay.at = d.at
    const [s, c] = [Math.sin(d.heading), Math.cos(d.heading)]
    this.m.set(c, 0, s, d.x - this.origin.x, 0, 1, 0, w.y, -s, 0, c, d.z - this.origin.z, 0, 0, 0, 1)
    this.dogs.near.add(this.m, this.dogPlay, BARE, Math.min(1, w.fade))
  }
}

export function createCrowd(city: City, shelters: ReadonlySet<Shelter>): Crowd { return new Multitud(city, shelters) }
