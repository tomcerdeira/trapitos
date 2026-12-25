import type { Vec2 } from '../core/types'
import type { Blip } from '../hud/types'
import { type World, near } from './world'

const HALF = 0.5
const TIRED = 0.25
const RUNNING = 5
const RUN_SECONDS = 150
const WALK_SECONDS = 900
const COUNTER = 2.7
const IN_SIGHT = 160

export class Energia {
  level = 1
  private warned = false
  constructor(private w: World) {}

  spend(part: number): void { this.level = Math.max(0, this.level - part) }
  add(part: number): void {
    this.level = Math.min(1, this.level + part)
    if (this.level > TIRED) this.warned = false
  }

  /** In trouble the player always runs. */
  update(dt: number, trouble: boolean, quiet: boolean): void {
    const { player, hud } = this.w
    if (player.mode === 'libre' && player.speed > 0.3) this.spend(dt / (player.speed > RUNNING ? RUN_SECONDS : WALK_SECONDS))
    const low = this.level < TIRED
    player.tired = low && !trouble
    if (!low || this.warned || !quiet) return
    this.warned = true
    hud.shout('Te quedaste sin nafta', 'neutro', 'Comprá algo en el kiosco para volver a correr')
  }

  get shown(): number | null { return this.level < HALF ? this.level : null }
  private get closest(): Vec2 | undefined {
    const { kiosks, player: { pos } } = this.w
    return [...kiosks].sort((a, b) => near(a, pos) - near(b, pos))[0]
  }
  get atKiosk(): boolean { const k = this.closest; return !!k && near(k, this.w.player.pos) < COUNTER }
  get blips(): Blip[] {
    const k = this.shown === null ? undefined : this.closest
    return k && near(k, this.w.player.pos) < IN_SIGHT ? [{ x: k.x, z: k.z, kind: 'kiosco' }] : []
  }
}
