import type { Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import { Pelea } from '../people/pelea'
import type { Gesture } from '../people/types'
import type { World } from '../play/world'
import type { Room } from './match'

const SWINGS: readonly Gesture[] = ['latigazo', 'reves', 'giro']
const SWING_MS = 620
const LUNGE_FROM = 3
const PUSHED_MS = 450
const THUD_SECONDS = 0.38

/** The rag hits of the mini games. The room server decides which ones land. `rivals` lists the seats that this seat can hit. */
export function createFight({ sound }: World, room: Room, rivals: (seat: number) => readonly number[], clock = () => performance.now()) {
  const blows = new Pelea()
  const swings = new Map<number, number>()
  const pushedUntil = new Map<number, number>()
  let swungAt = 0

  const pushed = (seat: number) => clock() < (pushedUntil.get(seat) ?? 0)

  function swing(seat: number) {
    const actor = room.actor(seat)
    if (!actor?.root.visible) return
    const n = swings.get(seat) ?? 0
    swings.set(seat, n + 1)
    actor.gesture(SWINGS[n % SWINGS.length])
    sound.play('latigo', actor.pos)
    const far = (p: Vec2) => Math.hypot(p.x - actor.pos.x, p.z - actor.pos.z)
    const [rival] = rivals(seat).flatMap(id => room.actor(id)?.pos ?? []).filter(p => far(p) < LUNGE_FROM).sort((a, b) => far(a) - far(b))
    if (rival) actor.lunge({ x: rival.x, z: rival.z })
  }

  return {
    root: blows.root,
    pushed,
    swing,
    /** The local player swings before the server answers. Returns false when it is too soon. */
    hit() {
      const now = performance.now()
      if (pushed(room.me()) || now - swungAt < SWING_MS) return false
      swungAt = now
      swing(room.me())
      room.send({ type: 'hit' })
      return true
    },
    /** Returns the direction of the push. */
    blow(seat: number, from: Vec2, fell: boolean): Vec2 | null {
      const actor = room.actor(seat)
      if (!actor) return null
      pushedUntil.set(seat, clock() + PUSHED_MS)
      actor.hurt(from, fell)
      const { x, y, z } = actor.pos
      const far = Math.hypot(x - from.x, z - from.z) || 1
      const push = { x: (x - from.x) / far, z: (z - from.z) / far }
      blows.burst({ x, y: y + 1.25, z }, push)
      sound.play('golpe', actor.pos)
      if (fell) sound.play('desplome', actor.pos, undefined, THUD_SECONDS)
      return push
    },
    update(dt: number, t: number) { blows.update(dt, t, null, 0, U.uWind.value) },
  }
}
