import * as THREE from 'three'
import type { City } from '../city/city'
import { lugar } from '../city/hitos/bombonera'
import { alMundo } from '../city/hitos/sitios'
import type { Frame, Quality, System, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { Batch, type Dress } from '../people/batch'
import type { Seat } from '../people/camera'
import type { FolkName } from '../people/clips'
import { Person } from '../people/person'
import type { Crowd } from '../people/types'
import { dye, kit } from '../people/wardrobe'
import { type Footballer, Match } from './match'
import { type Mood, createFlags, createPapers, createStands } from './tribuna'

const FANS: Record<Quality, number> = { alta: 15_000, media: 9000, baja: 5000, minima: 3200 }
const MODELS: readonly FolkName[] = ['m01', 'm08', 'm16']
const GRASS = 0.27
/** Beyond this from the camera nobody can tell whether the stands are full. */
const SEE_FANS = 700
const SEE_PLAYERS = 190
const SEAT = { y: 15.5, z: -40.5 }
const FILL_SECONDS = 30
const KITS: Record<'home' | 'homeKeeper' | 'away' | 'awayKeeper' | 'referee', Dress> = {
  home: kit('#0c2f8c', '#0a2468', true), homeKeeper: kit('#3f9a4b', '#23262c'),
  away: kit('#e9e7e0', '#8f1420'), awayKeeper: kit('#c9641c', '#15171b'), referee: kit('#15171b', '#15171b'),
}
const kitOf = (p: Footballer) => KITS[p.team === 2 ? 'referee' : p.team ? (p.keeper ? 'awayKeeper' : 'away') : p.keeper ? 'homeKeeper' : 'home']

/** What lives inside the Bombonera on match day: the stands, the players and the ball. Outside match day it costs nothing. */
export class Stadium implements System, Seat {
  readonly root = new THREE.Group()
  readonly over: THREE.Vector3
  readonly at: { x: number; z: number; giro: number }
  match: Match | null = null
  private open = false
  private fill = 0
  private mood: Mood = { heat: { value: 0.2 }, flood: { value: 0 }, paper: { value: 0 } }
  private inside = new THREE.Group()
  private stands: THREE.InstancedMesh | null = null
  private flags: THREE.InstancedMesh | null = null
  private papers: THREE.InstancedMesh | null = null
  private ball: THREE.Mesh | null = null
  private batches: Batch[] = []
  private squad: Person[] = []
  private m = new THREE.Matrix4()

  constructor(city: City, private crowd: Crowd) {
    this.at = lugar(city)
    this.inside.position.set(this.at.x, 0, this.at.z)
    this.inside.rotation.y = this.at.giro
    this.root.add(this.inside)
    this.root.visible = false
    this.over = new THREE.Vector3(this.at.x, 54, this.at.z)
  }

  /** The gates open and the stands start to fill. */
  gates(quality: Quality): void {
    this.open = true
    this.fill = 0
    this.match = null
    if (this.stands) return
    this.stands = createStands(FANS[quality], this.mood)
    this.flags = createFlags(this.mood)
    this.papers = createPapers(this.mood)
    const paint = document.createElement('canvas')
    paint.width = paint.height = 32
    const g = paint.getContext('2d')!
    g.fillStyle = '#f4f4f0'
    g.fillRect(0, 0, 32, 32)
    g.fillStyle = '#16181d'
    for (const [x, y] of [[4, 6], [20, 4], [12, 16], [26, 18], [5, 26], [19, 27]]) g.fillRect(x, y, 5, 5)
    // Bigger than a real one: from the stands it has to be seen.
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(paint), emissive: '#ffffff', emissiveIntensity: 0.25 }))
    this.ball.castShadow = true
    this.inside.add(this.stands, this.flags, this.papers, this.ball)
  }
  kickoff(match: Match): void {
    this.match = match
    this.squad = match.people.map((p, i) => {
      const who = new Person()
      who.model = MODELS[i % MODELS.length]
      who.dress = { ...kitOf(p), hair: dye(['#150f0c', '#2a1a10', '#6a4a2a'][i % 3], 0.75) }
      who.tall = 0.98 + ((i * 7) % 5) * 0.015
      who.set('quieto')
      return who
    })
  }
  close(): void {
    this.open = false
    this.match = null
    this.root.visible = false
  }

  /** The body models come from the street crowd, which bakes them bit by bit. */
  private dressRoom(): boolean {
    if (this.batches.length) return true
    const baked = MODELS.map((n) => this.crowd.baked(n))
    if (baked.some((b) => !b)) return false
    this.batches = baked.map((b) => new Batch(b!, 12, this.mood.flood))
    for (const b of this.batches) for (const o of b.meshes) { o.position.set(this.at.x, 0, this.at.z); this.root.add(o) }
    return true
  }

  /** From the boxes, on the side without a stand. */
  view(out: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }): void {
    const b = this.match?.ball ?? { x: 0, y: 0, z: 0 }
    const pos = alMundo(this.at, b.x * 0.42, SEAT.z)
    const look = alMundo(this.at, b.x * 0.92, b.z * 0.8 + 8)
    out.pos.set(pos.x, SEAT.y, pos.z)
    out.look.set(look.x, 1.5, look.z)
    out.fov = this.match?.goal != null ? 34 : 40 - Math.max(0, Math.abs(b.x) - 20) * 0.35
  }
  /** Distance from a point to the center of the pitch. */
  far(p: Vec2): number { return Math.hypot(p.x - this.at.x, p.z - this.at.z) }

  update(f: Frame): void {
    if (!this.open) return
    this.fill = Math.min(1, this.fill + f.dt / FILL_SECONDS)
    const d = this.far(f.camera.position)
    this.root.visible = d < SEE_FANS && (d < SEE_PLAYERS || f.altitude > 12)
    if (!this.root.visible) return
    const { heat, flood, paper } = this.mood
    flood.value = U.uNight.value * U.uPower.value * 0.8
    const { match } = this
    heat.value += ((match?.heat ?? 0.2) - heat.value) * (1 - Math.exp(-f.dt * 3))
    paper.value = Math.max(0, Math.min(1, (match ? (match.goal === 0 ? 1.4 : match.age < 12 ? 1 : 0) : 0) * f.dt * 1.5 + paper.value - f.dt * 0.09))
    this.papers!.visible = paper.value > 0.01
    this.stands!.count = Math.round(this.stands!.instanceMatrix.count * (0.06 + 0.94 * this.fill))
    const near = d < SEE_PLAYERS && !!match && this.dressRoom()
    this.ball!.visible = near
    if (near) this.play(match!, f)
    for (const b of this.batches) b.flush()
  }

  private play(match: Match, f: Frame) {
    const { x, y, z } = match.ball
    const moved = Math.hypot(x - this.ball!.position.x, z - this.ball!.position.z)
    this.ball!.position.set(x, GRASS + y + 0.06, z)
    this.ball!.rotation.x += moved * 3
    const origin = this.batches[0].far.mesh.position
    match.people.forEach((p, i) => {
      const who = this.squad[i]
      const batch = this.batches[i % MODELS.length]
      Object.assign(who, alMundo(this.at, p.x, p.z), { y: GRASS, floor: GRASS, heading: p.heading + this.at.giro, speed: p.speed })
      who.set(p.joy ? 'festeja' : p.speed > 2.6 ? 'corre' : p.speed > 0.3 ? 'camina' : 'quieto')
      who.animate(batch, Math.min(f.dt, 0.05))
      batch.far.add(who.matrix(origin, this.m), who.playing, who.dress, 1)
    })
  }
}
