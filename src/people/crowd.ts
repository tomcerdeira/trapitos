import * as THREE from 'three'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { clips, model } from '../assets'
import type { City } from '../city/city'
import type { Frame, Quality, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { Actor, RADIUS } from './actor'
import { bakeDog, bakePerson } from './bake'
import { Batch, type Dress, NO_DYE, type Playing } from './batch'
import { FOLK, type FolkName, extraClips, folkModel } from './clips'
import { cornerOf, corners } from './nav'
import { Pelea } from './pelea'
import type { Person } from './person'
import { CrowdProps } from './props'
import { Cartera } from './cartera'
import { type NearBoxes, clearSpot, slide, solids } from './solid'
import type { Crowd, FanGoal, Npc, NpcRole } from './types'
import { NOVIA } from './wardrobe'
import { Walker } from './walkers'

const MAX = 80
const RAGS: Partial<Record<NpcRole, number>> = { rival: 3, jefe: 4 }
const FAN_SHARE = 0.75
const REACH = 70
const ROOM = 26
export const CALM = 34
const SLICE_MS = 2.2
/** Meters around a scene without passers-by. */
const STAGE = 3.4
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
  private props = new CrowdProps()
  private pelea = new Pelea()
  private cartera = new Cartera()
  private jobs: Generator<void, void>[] = []
  private target = CALM
  private neighbors = Infinity
  private fans: FanGoal | null = null
  scene: Vec2 | null = null
  private near: NearBoxes = (x, z, r) => solids.near(x, z, r)
  private dt = 1 / 60
  private turn = 0
  private serial = 1
  private origin = new THREE.Vector3()
  private frustum = new THREE.Frustum()
  private sphere = new THREE.Sphere(new THREE.Vector3(), 1.3)
  private m = new THREE.Matrix4()
  private people: Vec2[] = []

  constructor(private city: City) {
    this.root.add(...this.props.meshes, this.pelea.root, this.cartera.root)
    void this.load()
  }

  /** Models arrive one at a time and are baked bit by bit: they never stall a frame. */
  private async load() {
    const all = new Map([...clips, ...(await extraClips())])
    this.jobs.push(this.prepareDogs())
    for (const name of FOLK) this.jobs.push(this.prepare(name, await folkModel(name), all))
  }
  private *prepare(name: FolkName, scene: THREE.Group, all: ReadonlyMap<string, THREE.AnimationClip>): Generator<void, void> {
    const b = new Batch(yield* bakePerson(scene, all, name === NOVIA), ROOM)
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

  // ---------- Contract ----------

  setDensity(n: number) { this.target = Math.max(0, Math.min(MAX, Math.round(n))) }
  setFans(goal: FanGoal | null) { this.fans = goal }
  baked(name: FolkName) { return this.batches.get(name)?.baked ?? null }
  positions(): Vec2[] { return this.people }
  spawn(role: NpcRole, x: number, z: number): Npc {
    const p = clearSpot(this.city, { x, z }, 0.35)
    const a = new Actor(role, p.x, p.z)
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

  // ---------- Frame ----------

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
    this.walkers.forEach((w, i) => this.stepWalker(w, i, f, crowd))
    this.actors.forEach((a, i) => { a.tick(this.dt); if ((this.turn + i) % 3 === 0) a.floor = this.city.groundAt(a.x, a.z) })
    this.draw(f)
  }

  private stepWalker(w: Walker, i: number, f: Frame, crowd: readonly Vec2[]) {
    const far = Math.hypot(w.x - f.focus.x, w.z - f.focus.z) > 45
    // Far away it is enough to think one frame in three.
    if (far && (this.turn + i) % 3) { this.coast(w); return }
    w.walk(this.city, this.dt, this.near, crowd)
    if ((this.turn + i) % 5 === 0) w.floor = this.city.groundAt(w.x, w.z)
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
    this.walkers = this.walkers.filter((w) => { const d = Math.hypot(w.x - f.focus.x, w.z - f.focus.z); return d < REACH + 12 && !(d > 26 && w.leaving(f.focus) && !this.watched(w)) && (!!w.goal || ++others <= this.neighbors || this.watched(w)) })
    if (this.walkers.length > want) this.walkers.length = want
    const empty = this.walkers.length < want * 0.4
    for (let n = 0; n < (empty ? 14 : 3) && this.walkers.length < want; n++) this.arrive(f, empty)
  }

  private watched(w: Vec2) { this.sphere.center.set(w.x, 1, w.z); return this.frustum.intersectsSphere(this.sphere) }
  /** Appears where nobody sees it: far away or off frame. */
  private arrive(f: Frame, anywhere: boolean) {
    const blocks = this.city.blocksNear(f.focus.x, f.focus.z, REACH - 8)
    if (!blocks.length) return
    const b = blocks[Math.floor(Math.random() * blocks.length)]
    const side = Math.floor(Math.random() * corners(b))
    const w = new Walker()
    w.dressUp(this.serial++)
    const fan = !!this.fans && this.walkers.filter((x) => !x.goal).length >= this.neighbors
    if (fan) w.dressFan(this.fans!)
    w.place(b, side, Math.random())
    const d = Math.hypot(w.x - f.focus.x, w.z - f.focus.z)
    // Most go along the player's street: around the corner nobody sees them.
    const street = this.city.nearestEdge(f.focus.x, f.focus.z)
    if (street && Math.random() < 0.8 && this.city.onEdge(street, w.x, w.z).dist > street.width / 2 + 1) return
    if (fan && w.leaving(f.focus)) return
    if (d > REACH || d < 4 || (!anywhere && d < (fan ? 46 : 62) && this.watched(w))) return
    this.walkers.push(w)
    if (!fan && Math.random() < 0.24) this.linger(w, b, side)
  }

  /** One looks at their phone against the wall, or two stay chatting. */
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
    w.stand(at, h, 'charla', 'habla')
    const other = new Walker()
    other.dressUp(this.serial++)
    other.stand({ x: at.x + ux * 0.95, z: at.z + uz * 0.95 }, h + Math.PI, 'charla', 'escucha')
    this.walkers.push(other)
  }

  private draw(f: Frame) {
    for (const m of [...this.batches.values(), ...(this.dogs ? [this.dogs] : [])]) for (const o of m.meshes) o.position.copy(this.origin)
    this.props.begin(this.origin)
    // Near to far: so each pass cuts the list where it stops seeing (look/trim).
    const { x, z } = f.camera.position
    const near = (p: Person) => Math.hypot(p.x - x, p.z - z)
    for (const w of [...this.walkers].sort((a, b) => near(a) - near(b))) if (this.show(w, f) && w.dog) this.showDog(w, w.dog)
    let armed: Actor | null = null
    this.cartera.root.visible = false
    for (const a of this.actors) {
      if (!this.show(a, f)) continue
      if (RAGS[a.role]) armed = a
      if (a.role === 'novia') this.cartera.wear(this.m, this.origin, a.playing, a.clip === 'huele')
    }
    this.pelea.update(this.dt, f.t, armed, armed ? RAGS[(armed as Actor).role]! : 0, U.uWind.value)
    for (const b of this.batches.values()) b.flush()
    this.dogs?.flush()
    this.props.flush()
  }

  private show(p: Person, f: Frame): boolean {
    const batch = this.batches.get(p.model)
    if (!batch) return false
    p.animate(batch, this.dt)
    const d = Math.hypot(p.x - f.camera.position.x, p.z - f.camera.position.z)
    this.sphere.center.set(p.x, p.y + 1, p.z)
    const aside = !!this.scene && !(p instanceof Actor) && Math.hypot(p.x - this.scene.x, p.z - this.scene.z) < STAGE
    p.fade = Math.min(1, Math.max(0, p.fade + this.dt * (aside ? -2.6 : 1.6)))
    const fade = Math.min(p.fade, (REACH + 10 - d) / 14)
    // Behind the camera and close it is still drawn: its shadow may enter the frame.
    if (fade <= 0 || f.altitude > 140 || (d > 9 && !this.frustum.intersectsSphere(this.sphere))) return false
    const layer = d < SHARP[f.quality] ? batch.near : batch.far
    p.matrix(this.origin, this.m)
    layer.add(this.m, p.playing, p.dress, fade)
    if (p.clip === 'celular' || p.clip === 'celularCamina') this.props.phone(this.m, p.playing)
    return true
  }

  private showDog(w: Walker, d: NonNullable<Walker['dog']>) {
    if (!this.dogs) return
    this.props.leash(this.m, w.playing, d, w.y, this.origin)
    this.dogPlay.track = this.dogs.baked.tracks.get('trota')!
    this.dogPlay.at = d.at
    const [s, c] = [Math.sin(d.heading), Math.cos(d.heading)]
    this.m.set(c, 0, s, d.x - this.origin.x, 0, 1, 0, w.y, -s, 0, c, d.z - this.origin.z, 0, 0, 0, 1)
    this.dogs.near.add(this.m, this.dogPlay, BARE, Math.min(1, w.fade))
  }
}

export function createCrowd(city: City): Crowd { return new Multitud(city) }
