import type { Vec2 } from '../core/types'
import type { Rng } from '../rules'

// The game on the pitch, in stadium coordinates: x is the long axis, the home side attacks toward +x.

export const TEAMS = ['Boca', 'Riachuelo'] as const
const L = 52.5
const W = 34
/** Shirt by shirt, for the side that attacks toward +x. The keeper goes first. */
const FORMATION: readonly Vec2[] = [
  { x: -50, z: 0 }, { x: -32, z: -24 }, { x: -35, z: -8 }, { x: -35, z: 8 }, { x: -32, z: 24 },
  { x: -12, z: -16 }, { x: -16, z: 0 }, { x: -12, z: 16 }, { x: 11, z: -23 }, { x: 15, z: 0 }, { x: 11, z: 23 },
]
const SHOT_RANGE = 27
const CELEBRATE = 6
const RESTART = 3.2
const G = 9.8
/** Meters at which a player has the ball under control. */
const CONTROL = 1.5

export interface Footballer { x: number; z: number; heading: number; speed: number; team: 0 | 1 | 2; keeper: boolean; joy: boolean; home: Vec2; vmax: number }
interface Flight { from: Vec2 & { y: number }; to: Vec2 & { y: number }; t: number; seconds: number; lift: number; then: () => void }

const far = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export class Match {
  readonly score: [number, number] = [0, 0]
  /** Eleven, eleven and the referee. */
  readonly people: Footballer[]
  readonly ball = { x: 0, y: 0.11, z: 0 }
  /** Seconds since the teams came out. */
  age = 0
  /** 0 to 1: how close the stands are to shouting. */
  heat = 0
  /** Side that has just scored, while they celebrate. */
  goal: 0 | 1 | null = null
  /** The final whistle: they walk to the tunnel. */
  over = false
  onGoal: ((team: 0 | 1) => void) | null = null
  private owner: Footballer | null = null
  private flight: Flight | null = null
  private wait = 0
  private pause = 0
  private after: (() => void) | null = null

  constructor(private rng: Rng) {
    const side = (team: 0 | 1) => FORMATION.map((p, i): Footballer => {
      const s = team ? -1 : 1
      return { x: s * Math.min(p.x, -2), z: s * p.z, heading: s * Math.PI / 2, speed: 0, team, keeper: !i, joy: false, home: { x: s * p.x, z: s * p.z }, vmax: 6.2 + rng() * 1.6 }
    })
    this.people = [...side(0), ...side(1), { x: 4, z: 9, heading: 0, speed: 0, team: 2, keeper: false, joy: false, home: { x: 0, z: 0 }, vmax: 6.4 }]
    this.kickoff(rng() < 0.5 ? 0 : 1)
  }

  private squad(team: number) { return this.people.filter((p) => p.team === team) }
  private get attacking() { return this.owner?.team ?? this.people.find((p) => p === this.receiver)?.team ?? 0 }
  private receiver: Footballer | null = null

  private kickoff(team: 0 | 1) {
    this.goal = null
    for (const p of this.people) p.joy = false
    Object.assign(this.ball, { x: 0, y: 0.11, z: 0 })
    this.owner = this.flight = null
    this.receiver = this.squad(team)[9]
    this.hold(RESTART, () => { this.take(this.squad(team)[9]) })
  }
  private hold(seconds: number, then: () => void) { this.pause = seconds; this.after = then }
  private take(p: Footballer) { this.owner = p; this.receiver = null; this.flight = null; this.wait = 0.5 + this.rng() * (p.keeper ? 1.4 : 1.3) }

  private kick(to: Vec2 & { y: number }, speed: number, lift: number, then: () => void) {
    const from = { ...this.ball }
    this.owner = null
    this.flight = { from, to, t: 0, seconds: Math.max(0.25, far(from, to) / speed), lift, then }
  }

  private decide(p: Footballer) {
    const { rng } = this
    const s = p.team ? -1 : 1
    const goal = { x: s * L, z: 0 }
    const d = far(p, goal)
    if (!p.keeper && d < SHOT_RANGE && Math.abs(p.z) < 22 && rng() < 0.8) return this.shoot(p, s, d)
    const rivals = this.squad(1 - p.team)
    const options = this.squad(p.team).filter((q) => q !== p && !q.keeper && far(p, q) > 7 && far(p, q) < (p.keeper ? 60 : 36))
      .map((q) => ({ q, rank: (q.x - p.x) * s * 0.05 + Math.min(6, ...rivals.map((r) => far(r, q))) * 0.22 - far(p, q) * 0.02 + rng() * 1.3 }))
      .sort((a, b) => b.rank - a.rank)
    const mate = options[0]?.q
    if (!mate) return this.take(p)
    const lead = { x: clamp(mate.x + s * (1 + rng() * 4), -L + 1, L - 1), z: clamp(mate.z + (rng() - 0.5) * 3, -W + 1, W - 1), y: 0.11 }
    const long = far(p, lead) > 24
    const thief = rng() < (long ? 0.24 : 0.13) ? [...rivals].sort((a, b) => far(a, lead) - far(b, lead))[0] : null
    this.receiver = thief ?? mate
    this.kick(lead, long ? 19 : 14, long ? 4 + rng() * 3 : 0.25, () => this.take(this.receiver!))
  }

  private shoot(p: Footballer, s: number, d: number) {
    const { rng } = this
    const keeper = this.squad(1 - p.team)[0]
    const luck = rng()
    const z = (rng() - 0.5) * 6.2
    this.heat = 1
    if (luck < 0.55 - d * 0.005) return this.kick({ x: s * (L + 1.3), y: 0.3 + rng() * 1.5, z }, 25, 0.5, () => this.scored(p))
    if (luck < 0.76) {
      this.receiver = keeper
      return this.kick({ x: s * (L - 1.2), y: 0.4 + rng() * 1.3, z: z * 0.8 }, 25, 0.5, () => { this.take(keeper); this.wait = 2 })
    }
    this.kick({ x: s * (L + 9), y: 1 + rng() * 5, z: Math.sign(z || 1) * (5 + rng() * 5) }, 24, 1, () => this.hold(2.4, () => { Object.assign(this.ball, { x: s * (L - 5), y: 0.11, z: Math.sign(z || 1) * 5 }); this.take(keeper); this.wait = 1.2 }))
  }
  private scored(p: Footballer) {
    const team = p.team as 0 | 1
    this.score[team]++
    this.goal = team
    this.heat = 1
    this.ball.y = 0.11
    this.star = p
    this.onGoal?.(team)
    this.hold(CELEBRATE, () => this.kickoff((1 - team) as 0 | 1))
  }
  private star: Footballer | null = null

  update(dt: number): void {
    this.age += dt
    if (this.over) { this.heat *= 1 - dt * 0.3; this.goal = null; for (const p of this.people) this.run(p, { x: p.x * 0.3, z: -W - 5, v: 1.7 }, dt); return }
    this.heat += ((this.goal !== null ? 1 : Math.abs(this.ball.x) > 28 ? 0.45 : 0.15) - this.heat) * (1 - Math.exp(-dt * 0.8))
    if (this.pause > 0) { if ((this.pause -= dt) <= 0) { const next = this.after; this.after = null; next?.() } }
    else if (this.flight) this.fly(this.flight, dt)
    else if (this.owner) this.dribble(this.owner, dt)
    for (const p of this.people) this.run(p, this.target(p), dt)
  }

  private fly(f: Flight, dt: number) {
    f.t = Math.min(1, f.t + dt / f.seconds)
    const { ball } = this
    ball.x = f.from.x + (f.to.x - f.from.x) * f.t
    ball.z = f.from.z + (f.to.z - f.from.z) * f.t
    ball.y = f.from.y + (f.to.y - f.from.y) * f.t + f.lift * 4 * f.t * (1 - f.t)
    if (f.t < 1) return
    this.flight = null
    f.then()
  }
  private dribble(p: Footballer, dt: number) {
    this.ball.y = Math.max(0.11, this.ball.y - G * dt * 0.5)
    // It waits for the player: it never slides to the foot on its own.
    if (far(p, this.ball) > CONTROL) return
    const at = { x: p.x + Math.sin(p.heading) * 0.7, z: p.z + Math.cos(p.heading) * 0.7 }
    const k = 1 - Math.exp(-dt * 9)
    this.ball.x += (at.x - this.ball.x) * k
    this.ball.z += (at.z - this.ball.z) * k
    const rival = this.squad(1 - p.team).find((r) => !r.keeper && far(r, p) < 1.3)
    if (rival && this.rng() < dt * 0.8) { this.take(rival); return }
    if ((this.wait -= dt) <= 0) this.decide(p)
  }

  private target(p: Footballer): Vec2 & { v: number } {
    const { ball, owner, goal } = this
    const s = p.team === 1 ? -1 : 1
    if (p.team === 2) return { x: ball.x * 0.85 - 6, z: ball.z * 0.7 + 9, v: 5 }
    if (goal !== null) {
      if (p.team !== goal || p.keeper) return { ...p.home, x: s * Math.min(-3, s * p.home.x), v: 2 }
      const corner = { x: s * (L - 5), z: (Math.sign(this.star!.z) || 1) * (W - 7) }
      const i = this.squad(p.team).indexOf(p)
      return p === this.star ? { ...corner, v: 7 } : { x: corner.x + Math.sin(i * 2.4) * (1.4 + i * 0.16), z: corner.z + Math.cos(i * 2.4) * (1.4 + i * 0.16), v: 7 }
    }
    if (this.pause && !owner && !ball.x && !ball.z) return p === this.receiver ? { x: -s * 0.6, z: 0, v: 5 } : { x: s * Math.min(-1.5, s * p.home.x), z: p.home.z, v: 5 }
    if (p === owner && far(p, ball) > CONTROL) return { x: ball.x, z: ball.z, v: 8 }
    if (p === owner) return p.keeper ? { x: p.x + s * 0.4, z: p.z, v: 1 } : { x: s * L, z: p.z * 0.5 + Math.sin(p.home.z + p.x * 0.2) * 5, v: 4.6 }
    if (p === this.receiver && this.flight) return p.keeper ? { x: s * -(L - 1.2), z: this.flight.to.z, v: 7.5 } : { x: this.flight.to.x, z: this.flight.to.z, v: 8 }
    if (p.keeper) return { x: s * (-L + 1.5 + clamp((s * ball.x + L) * 0.05, 0, 5)), z: clamp(ball.z * 0.16, -3, 3), v: 4 }
    const ours = this.attacking === p.team
    if (!ours && !this.pause) {
      const near = this.squad(p.team).filter((q) => !q.keeper).sort((a, b) => far(a, ball) - far(b, ball))
      if (near[0] === p) return { x: ball.x - s * 0.5, z: ball.z, v: 6 }
      if (near[1] === p) return { x: ball.x - s * 6, z: ball.z * 0.85, v: 5.5 }
    }
    return { x: clamp(p.home.x + ball.x * 0.52 + s * (ours ? 9 : -4), -L + 6, L - 6), z: clamp(p.home.z * 0.92 + ball.z * 0.28, -W + 2, W - 2), v: 5.2 }
  }

  private run(p: Footballer, to: Vec2 & { v: number }, dt: number) {
    const d = far(p, to)
    const want = d < 0.5 ? 0 : Math.min(to.v, p.vmax, d * 1.4)
    p.speed += clamp(want - p.speed, -9 * dt, 6 * dt)
    p.joy = this.goal === p.team && d < 1.4
    const look = p.speed > 0.6 ? Math.atan2(to.x - p.x, to.z - p.z) : Math.atan2(this.ball.x - p.x, this.ball.z - p.z)
    const turn = Math.atan2(Math.sin(look - p.heading), Math.cos(look - p.heading))
    p.heading += turn * (1 - Math.exp(-dt * 7))
    if (p.speed < 0.05) return
    p.x += Math.sin(p.heading) * p.speed * dt
    p.z += Math.cos(p.heading) * p.speed * dt
  }
}
