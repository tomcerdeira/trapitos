import * as THREE from 'three'
import type { Box } from '../cars/types'
import type { City } from '../city/city'
import { alMundo } from '../city/hitos/sitios'
import type { Frame, Quality, System, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { BAND, Batch } from '../people/batch'
import type { Seat } from '../people/camera'
import type { FolkName } from '../people/clips'
import { Person } from '../people/person'
import { temporary } from '../people/solid'
import type { Crowd } from '../people/types'
import { dye } from '../people/wardrobe'
import { type Footballer, Match } from './match'
import { type Mood, createFlags, createPapers, createStands } from './tribuna'
import { VENUES, type Venue } from './venues'

const FANS: Record<Quality, number> = { alta: 15_000, media: 9000, baja: 5000, minima: 3200 }
const MODELS: readonly FolkName[] = ['m01', 'm08', 'm16']
const GRASS = 0.27
const SEE_FANS = 700
const SEE_PLAYERS = 190
const FILL_SECONDS = 30
const SEE_GATES = 420
const GATE = { h: 3.1, thick: 0.3 }
/** The boards around the grass. They keep who walks in off the pitch. */
const BOARD = { x: 55, z: 35.7, h: 0.95, thick: 0.12 }
const IN = { x: 58, z0: -42, z1: 39 }
const role = (p: Footballer) => (p.team === 2 ? 'referee' : p.team ? (p.keeper ? 'awayKeeper' : 'away') : p.keeper ? 'homeKeeper' : 'home')

const holds = (at: Vec2 & { giro: number }, p: Vec2) => {
  const [c, s, dx, dz] = [Math.cos(at.giro), Math.sin(at.giro), p.x - at.x, p.z - at.z]
  const [x, z] = [c * dx - s * dz, s * dx + c * dz]
  return Math.abs(x) < (z < -36 ? 67 : IN.x) && z > IN.z0 && z < IN.z1
}

class Doors {
  readonly root = new THREE.Group()
  private open = false
  private shut: Box[]
  private fence: Box[]
  private leaves: THREE.Mesh[]

  constructor(readonly venue: Venue, private at: Vec2 & { giro: number }) {
    this.root.position.set(at.x, 0, at.z)
    this.root.rotation.y = at.giro
    const paint = new THREE.MeshStandardMaterial({ color: '#0b2f86', roughness: 0.6 })
    const wall = (x: number, z: number, halfWidth: number, halfLen: number, top?: number): Box => ({ ...alMundo(at, x, z), heading: at.giro, halfWidth, halfLen, ...(top && { top, low: true }) })
    this.shut = venue.gates!.map((g) => wall(g.x, (g.z0 + g.z1) / 2, GATE.thick / 2, (g.z1 - g.z0) / 2))
    this.fence = [-1, 1].flatMap((s) => [wall(0, s * BOARD.z, BOARD.x, BOARD.thick, BOARD.h), wall(s * BOARD.x, 0, BOARD.thick, BOARD.z, BOARD.h)])
    this.leaves = venue.gates!.map((g) => {
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(GATE.thick, GATE.h, g.z1 - g.z0), paint)
      leaf.castShadow = leaf.receiveShadow = true
      this.root.add(leaf)
      return leaf
    })
    this.place()
  }
  private place() {
    for (const [i, g] of this.venue.gates!.entries()) {
      const half = (g.z1 - g.z0) / 2
      this.leaves[i].position.set(this.open ? g.x + Math.sign(g.x) * half : g.x, GATE.h / 2 + 0.1, this.open ? g.z0 : g.z0 + half)
      this.leaves[i].rotation.y = this.open ? Math.PI / 2 : 0
    }
    for (const b of this.shut) if (this.open) temporary.delete(b); else temporary.add(b)
    for (const b of this.fence) if (this.open) temporary.add(b); else temporary.delete(b)
  }
  set(open: boolean) { if (open !== this.open) { this.open = open; this.place() } }
  update(f: Frame, wanted: boolean) {
    if (!wanted && !holds(this.at, f.focus)) this.set(false)
    this.root.visible = Math.hypot(f.focus.x - this.at.x, f.focus.z - this.at.z) < SEE_GATES
  }
}

export class Stadium implements System, Seat {
  readonly root = new THREE.Group()
  readonly over = new THREE.Vector3()
  at = { x: 0, z: 0, giro: 0 }
  match: Match | null = null
  private venue: Venue | null = null
  private open = false
  private fill = 0
  private mood: Mood = { heat: { value: 0.2 }, flood: { value: 0 }, paper: { value: 0 } }
  private inside = new THREE.Group()
  private stands: THREE.InstancedMesh | null = null
  private flags: THREE.InstancedMesh | null = null
  private papers: THREE.InstancedMesh | null = null
  private ball: THREE.Mesh | null = null
  private boards: THREE.Group | null = null
  private batches: Batch[] = []
  private squad: Person[] = []
  private m = new THREE.Matrix4()
  private show = new THREE.Group()
  private doors: Doors[] = []

  constructor(private city: City, private crowd: Crowd) {
    this.show.add(this.inside)
    this.show.visible = false
    this.root.add(this.show)
    this.doors = Object.values(VENUES).flatMap((v) => (v.gates ? [new Doors(v, v.lugar(city))] : []))
    for (const d of this.doors) this.root.add(d.root)
  }

  gates(venue: Venue, quality: Quality): void {
    this.open = true
    this.fill = 0
    this.match = null
    this.doors.find((d) => d.venue === venue)?.set(true)
    if (this.venue === venue) return
    this.settle(venue)
    this.stands = createStands(venue, FANS[quality], this.mood)
    this.flags = createFlags(venue, this.mood)
    this.papers = createPapers(venue, this.mood)
    this.inside.add(this.stands, this.flags, this.papers)
    this.inside.add(this.boards ??= this.fence())
    if (!this.ball) this.inside.add((this.ball = this.leather()))
  }
  private settle(venue: Venue) {
    this.venue = venue
    this.at = venue.lugar(this.city)
    const { x, z, giro } = this.at
    this.over.set(x, venue.over, z)
    this.inside.position.set(x, 0, z)
    this.inside.rotation.y = giro
    for (const b of this.batches) for (const o of b.meshes) o.position.set(x, 0, z)
    BAND.value.set(...venue.band.street, venue.band.slant)
    for (const o of [this.stands, this.flags, this.papers]) if (o) {
      o.removeFromParent()
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
      o.dispose()
    }
  }
  private fence(): THREE.Group {
    const paint = document.createElement('canvas')
    paint.width = 1024; paint.height = 96
    const g = paint.getContext('2d')!
    for (const [i, [back, ink, word]] of ([['#0a2a78', '#f2b700', 'TRAPITOS'], ['#f2b700', '#0a2a78', 'LA CUADRA']] as const).entries()) {
      g.fillStyle = back
      g.fillRect(i * 512, 0, 512, 96)
      g.fillStyle = ink
      g.font = '800 68px "Archivo Variable", sans-serif'
      g.textAlign = 'center'
      g.fillText(word, i * 512 + 256, 72)
    }
    const map = new THREE.CanvasTexture(paint)
    map.colorSpace = THREE.SRGBColorSpace
    map.wrapS = THREE.RepeatWrapping
    const group = new THREE.Group()
    for (const [x, z, turn, long] of [[0, BOARD.z, 0, BOARD.x * 2], [0, -BOARD.z, Math.PI, BOARD.x * 2], [BOARD.x, 0, Math.PI / 2, BOARD.z * 2], [-BOARD.x, 0, -Math.PI / 2, BOARD.z * 2]]) {
      const tile = map.clone()
      tile.repeat.set(Math.round(long / 10), 1)
      const board = new THREE.Mesh(new THREE.BoxGeometry(long, BOARD.h, BOARD.thick), new THREE.MeshStandardMaterial({ map: tile, roughness: 0.7 }))
      board.position.set(x, GRASS + BOARD.h / 2, z)
      board.rotation.y = turn
      group.add(board)
    }
    return group
  }
  private leather(): THREE.Mesh {
    const paint = document.createElement('canvas')
    paint.width = paint.height = 32
    const g = paint.getContext('2d')!
    g.fillStyle = '#f4f4f0'
    g.fillRect(0, 0, 32, 32)
    g.fillStyle = '#16181d'
    for (const [x, y] of [[4, 6], [20, 4], [12, 16], [26, 18], [5, 26], [19, 27]]) g.fillRect(x, y, 5, 5)
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(paint), emissive: '#ffffff', emissiveIntensity: 0.25 }))
    ball.castShadow = true
    return ball
  }
  kickoff(match: Match): void {
    this.match = match
    this.squad = match.people.map((p, i) => {
      const who = new Person()
      who.model = MODELS[i % MODELS.length]
      who.dress = { ...this.venue!.kits[role(p)], hair: dye(['#150f0c', '#2a1a10', '#6a4a2a'][i % 3], 0.75) }
      who.tall = 0.98 + ((i * 7) % 5) * 0.015
      who.set('quieto')
      return who
    })
  }
  close(): void {
    this.open = false
    this.match = null
    this.show.visible = false
  }

  private dressRoom(): boolean {
    if (this.batches.length) return true
    const baked = MODELS.map((n) => this.crowd.baked(n))
    if (baked.some((b) => !b)) return false
    this.batches = baked.map((b) => new Batch(b!, 12, this.mood.flood))
    for (const b of this.batches) for (const o of b.meshes) { o.position.set(this.at.x, 0, this.at.z); this.show.add(o) }
    return true
  }

  view(out: { pos: THREE.Vector3; look: THREE.Vector3; fov: number }): void {
    const b = this.match?.ball ?? { x: 0, y: 0, z: 0 }
    const { seat } = this.venue!
    const pos = alMundo(this.at, b.x * 0.42, seat.z)
    const look = alMundo(this.at, b.x * 0.92, b.z * 0.8 + 8)
    out.pos.set(pos.x, seat.y, pos.z)
    out.look.set(look.x, 1.5, look.z)
    out.fov = this.match?.goal != null ? 34 : 40 - Math.max(0, Math.abs(b.x) - 20) * 0.35
  }
  /** True from the gates inward, so a gate does not close on who is still inside. */
  holds(p: Vec2): boolean { return !!this.venue && holds(this.at, p) }
  /** The closest open gate, seen from outside. */
  gate(p: Vec2): Vec2 | null {
    const list = this.open ? (this.venue?.gates ?? []).map((g) => alMundo(this.at, g.x + Math.sign(g.x) * 3, (g.z0 + g.z1) / 2)) : []
    return list.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null
  }
  far(p: Vec2): number { return Math.hypot(p.x - this.at.x, p.z - this.at.z) }

  update(f: Frame): void {
    for (const d of this.doors) d.update(f, this.open && d.venue === this.venue)
    if (!this.open) return
    this.fill = Math.min(1, this.fill + f.dt / FILL_SECONDS)
    const d = this.far(f.camera.position)
    this.show.visible = d < SEE_FANS && (d < SEE_PLAYERS || f.altitude > 12)
    if (!this.show.visible) return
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
