import type { Edge } from '../city/city'
import { route } from '../city/route'
import type { Vec2 } from '../core/types'
import { clearSpot } from '../people/solid'
import type { Npc } from '../people/types'
import { type Rng, shuffled } from '../rules'
import { type Cuadra, type World, near } from './world'

const LEAVE_SECONDS = 16
const GONE = 30
const TRIES = 12

export function vereda({ city }: World, rng: Rng, home: Cuadra, from: number, to: number): Vec2 {
  const edges = city.edgesNear(home.x, home.z, to).filter((e) => e.length > 30 && e.road > 5 && near(city.pointOn(e, e.length / 2), home) >= from)
  const on = (e: Edge) => clearSpot(city, city.pointOn(e, e.length * (0.2 + rng() * 0.6), (rng() < 0.5 ? -1 : 1) * (e.road / 2 + 1.1)), 0.4)
  for (const e of shuffled(rng, edges).slice(0, TRIES)) { const at = on(e); if (route(city, home, at).length) return at }
  return on(home.edge)
}

export class Despedida {
  private leaving: { npc: Npc; to: Vec2; left: number }[] = []
  constructor(private w: World, private rng: Rng, private home: Cuadra) {}

  send(npc: Npc): void { this.leaving = [...this.leaving, { npc, to: vereda(this.w, this.rng, this.home, 60, 200), left: LEAVE_SECONDS }] }
  update(dt: number): void {
    const { crowd, player: { pos } } = this.w
    this.leaving = this.leaving.filter((l) => {
      l.npc.mood = 'camina'
      crowd.goTo(l.npc, l.to, 1.5)
      if ((l.left -= dt) > 0 && near(l.npc, pos) < GONE) return true
      crowd.remove(l.npc)
      return false
    })
  }
  close(): void {
    for (const { npc } of this.leaving) this.w.crowd.remove(npc)
    this.leaving = []
  }
}
