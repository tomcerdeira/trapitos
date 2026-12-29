import type { Trouble, World } from './world'

const RING_SECONDS = 14
const RING_EVERY = 3
const BUZZ = [600, 350, 600] // ms, in time with the two rounds of the ringtone

export class Ring {
  private left = RING_SECONDS
  private bell = 0
  constructor(private w: World) {}

  update(dt: number): 'suena' | 'atiende' | 'pierde' {
    if (this.w.input.pressed('usar')) { navigator.vibrate?.(0); return 'atiende' }
    if ((this.left -= dt) < 0) return 'pierde'
    if ((this.bell -= dt) <= 0) { this.bell = RING_EVERY; this.w.sound.play('telefono'); navigator.vibrate?.(BUZZ) }
    return 'suena'
  }
}

export const missed = (w: World, who: string): void => { w.hud.say('Tu celu', `Llamada perdida de ${who}.`, 4) }

/** One of your people calls for help. While you are busy the phone waits. */
export class Pedido implements Trouble {
  over = false
  readonly talking = false
  readonly blips = []
  readonly prompts = []
  private held = false
  private readonly ring: Ring
  constructor(private w: World, private who: string, private done: (answered: boolean) => void) { this.ring = new Ring(w) }

  get active(): boolean { return !this.over }
  get ringing(): string | null { return this.over || this.held ? null : this.who }
  get objective(): string | null { return this.ringing && `Llama ${this.who}` }

  update(dt: number, held = false): void {
    this.held = held
    if (held) return
    const now = this.ring.update(dt)
    if (now === 'suena') return
    this.close()
    if (now === 'pierde') missed(this.w, this.who)
    this.done(now === 'atiende')
  }
  close(): void { this.over = true }
}
