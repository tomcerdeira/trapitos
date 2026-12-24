import type { Box } from '../cars/types'
import type { Vec2 } from '../core/types'
import type { Blip, HudState } from '../hud/types'
import { insideBuilding, nearest, overlaps, solids } from '../people/solid'
import { Chorro } from './chorro'
import { type Trouble, type World, near } from './world'

const START = 0.55
/** Seconds from the first warning to an accident. */
const HOLD_SECONDS = 45
const RUNNING = 1.5
const EMPTY_SECONDS = 6.5
const LOOK = 34
const REACH = 1.5
const ASIDE = 0.95
const ROOM = 0.62
/** Half the width of a lamp post: it covers nobody. */
const THIN = 0.23
/** Who gets this close sees it: next to something that covers, or in the open. */
const EYES = { covered: 3.2, open: 11 }
const CAUGHT_SECONDS = 2
const DRY = 0.02
const SHAKE_SECONDS = 1.1
const DRIP = 0.45

interface Hideout { at: Vec2; face: Vec2; box: Box }

/** Nature calls: find something to hide behind and go before it is too late. */
export class Meada implements Trouble {
  over = false
  private full = START
  private phase: 'aguanta' | 'va' | 'mea' | 'sacude' = 'aguanta'
  private spots: Hideout[] = []
  private scan = 0
  private seen = 0
  private t = 0
  private drip = 0
  private covered = false
  private watched = false
  private stream: Chorro | null = null
  private goal: { at: Vec2; face: Vec2 } | null = null

  constructor(private w: World, private done: (how: 'bien' | 'visto' | 'encima') => void) {
    w.hud.shout('¡Me estoy meando!', 'mal', 'Buscá un árbol o algo que te tape')
    w.sound.play('mal')
  }

  get peeing() { return !this.over && this.phase !== 'aguanta' }

  /** `held`: the hands are on a car, so it waits. */
  update(dt: number, held = false): void {
    if (this.over) return
    const { w } = this
    if (this.phase === 'aguanta') {
      if (held) return
      this.full = Math.min(1, this.full + ((1 - START) / HOLD_SECONDS) * dt * (w.player.speed > 5 ? RUNNING : 1))
      if (w.player.speed < 0.3) w.player.gesture('aprieta')
      if ((this.scan -= dt) <= 0) { this.scan = 0.6; this.spots = this.find() }
      if (this.full >= 1) return this.accident()
      if (w.input.pressed('usar')) this.go()
      return
    }
    this.t += dt
    const { at, face } = this.goal!
    w.player.stand(at, face, 2.4)
    if (this.phase === 'va') {
      if (near(w.player.pos, at) > 0.12 && this.t < 1.6) return
      if (this.t < 0.5) return
      this.phase = 'mea'
      const heading = Math.atan2(face.x - at.x, face.z - at.z)
      this.stream = new Chorro(w.player.pos.clone(), heading, near(at, face), (x, z) => w.city.groundAt(x, z))
      w.player.root.add(this.stream.root)
      return
    }
    if (this.phase === 'sacude') { this.stream!.update(dt, 0, this.spilled); if (this.t > SHAKE_SECONDS) this.finish('bien'); return }
    w.player.gesture('mear')
    const flowing = w.input.held('usar')
    if (flowing) {
      this.full = Math.max(0, this.full - dt / EMPTY_SECONDS)
      if ((this.drip -= dt) <= 0) { this.drip = DRIP; w.sound.play('pis', w.player.pos) }
    }
    this.stream!.update(dt, flowing ? Math.min(1, 0.25 + this.full) : 0, this.spilled)
    this.watch(dt, flowing)
    if (this.over) return
    if (this.full <= DRY) { this.phase = 'sacude'; this.t = 0; w.player.gesture('sacude'); return }
    if (!flowing && Math.hypot(w.input.move.x, w.input.move.y) > 0.5) this.leave()
  }
  private get spilled() { return Math.max(0, 1 - this.full) }

  private watch(dt: number, flowing: boolean) {
    const { pos } = this.w.player
    const eyes = this.covered ? EYES.covered : EYES.open
    this.watched = this.w.crowd.positions().some((p) => near(p, pos) < eyes)
    this.seen = Math.max(0, this.seen + (this.watched && flowing ? dt : -dt * 0.6))
    if (this.seen > CAUGHT_SECONDS) this.finish('visto')
  }

  /** Trees, posts and kiosks with free sidewalk on one side of them, nearest first. */
  private find(): Hideout[] {
    const { city, player: { pos } } = this.w
    const edge = city.nearestEdge(pos.x, pos.z)
    if (!edge) return []
    const all = solids.near(pos.x, pos.z, LOOK)
    return all.filter((b) => !b.low && b.halfLen < 1.4 && b.halfWidth < 1.4 && Math.min(b.halfLen, b.halfWidth) > THIN && city.groundAt(b.x, b.z) > 0.1).flatMap((box) => [1, -1].map((s): Hideout => {
      const face = nearest(box, box.x + edge.dx * s * 3, box.z + edge.dz * s * 3)
      return { box, face, at: { x: face.x + edge.dx * s * ROOM, z: face.z + edge.dz * s * ROOM } }
    })).filter(({ at, box }) => city.groundAt(at.x, at.z) > 0.1 && !insideBuilding(city, at.x, at.z, 0.35) && !all.some((b) => b !== box && overlaps(b, at.x, at.z, 0.38)))
      .sort((a, b) => near(a.at, pos) - near(b.at, pos))
  }
  private get here() { return this.spots.find((s) => near(s.at, this.w.player.pos) < REACH) ?? null }

  private go() {
    const { w } = this
    const { pos, heading } = w.player
    const spot = this.here
    this.covered = !!spot
    this.goal = spot ?? { at: { x: pos.x, z: pos.z }, face: { x: pos.x + Math.sin(heading) * 1.1, z: pos.z + Math.cos(heading) * 1.1 } }
    this.phase = 'va'
    this.t = this.seen = 0
    w.player.mode = 'quieto'
    const { at, face } = this.goal
    const yaw = Math.atan2(face.x - at.x, face.z - at.z)
    // From the left the trapo does not cover the stream, unless there is a wall there.
    const blocked = insideBuilding(w.city, at.x - Math.sin(yaw - ASIDE) * 2.6, at.z - Math.cos(yaw - ASIDE) * 2.6, 0.2)
    w.rig.stage = { yaw: yaw + (blocked ? ASIDE : -ASIDE), pitch: 0.14, zoom: 0.6, low: 0.42 }
  }
  private leave() {
    const { w } = this
    this.phase = 'aguanta'
    this.stream?.update(0, 0, this.spilled)
    w.player.stand(null)
    w.player.mode = 'libre'
    w.rig.stage = null
  }
  private accident() {
    this.w.sound.play('pis', this.w.player.pos)
    this.w.hud.shout('Te measte encima', 'mal', 'Perdiste la racha')
    this.finish('encima')
  }
  private finish(how: 'bien' | 'visto' | 'encima') {
    if (how === 'bien') { this.w.hud.shout('¡Qué alivio!', 'bien'); this.w.sound.play('bien') }
    if (how === 'visto') this.w.hud.shout('¡Te vieron!', 'mal', 'Alguien llamó a la policía')
    this.close()
    this.done(how)
  }

  /** The puddle stays on the sidewalk until `clean`. */
  close(): void {
    if (this.over) return
    if (this.phase !== 'aguanta') this.leave()
    this.over = true
  }
  clean(): void { this.close(); this.stream?.dispose(); this.stream = null }

  get pee(): HudState['pee'] { return { full: this.full, peeing: this.phase === 'mea', watched: this.phase === 'mea' && this.watched } }
  get blips(): Blip[] { return this.phase === 'aguanta' ? this.spots.slice(0, 2).map(({ box }) => ({ x: box.x, z: box.z, kind: 'mision' })) : [] }
  get objective() {
    if (this.phase === 'aguanta') return this.here ? 'Acá no te ve nadie' : 'Buscá dónde esconderte para mear'
    return this.phase === 'sacude' ? 'La última gotita' : this.watched ? '¡Viene gente! Cortá' : 'Mantené apretado para mear'
  }
  get prompts(): HudState['prompts'] {
    if (this.phase === 'aguanta') return [{ action: 'usar', label: this.here ? 'Mear acá' : 'Mear igual' }]
    return this.phase === 'mea' ? [{ action: 'usar', label: 'Mear' }] : []
  }
}
