import type { Blip } from '../hud/types'
import type { Npc } from '../people/types'
import { type Trouble, type World, near } from './world'

const REACH = 3
const WINDUP = 0.75
const LINES = ['Esta cuadra tiene dueño, pichón.', '¿Quién te mandó? ¿Tu vieja?', 'Acá el trapo lo tengo yo.']

/** Duelo de trapos con el jefe del barrio: esquivá o pegá justo cuando levanta el brazo. */
export class Duel implements Trouble {
  over = false
  private boss: Npc
  private hp: number
  private mine = 3
  private state: 'viene' | 'amaga' | 'cansado' | 'tirado' = 'viene'
  private t = 0

  constructor(private w: World, at: { x: number; z: number }, level: number, private done: (won: boolean) => void) {
    this.boss = w.crowd.spawn('jefe', at.x, at.z)
    this.hp = 5 + level
    w.hud.say('El dueño de la cuadra', LINES[level % LINES.length], 4)
    w.sound.music('tension')
  }

  update(dt: number, whipped: boolean): void {
    const { boss, w } = this
    this.t += dt
    const d = near(boss, w.player.pos)
    if (whipped && d < REACH) this.hit()
    if (this.over) return
    if (this.state === 'viene') {
      if (d > REACH - 0.5) { w.crowd.goTo(boss, w.player.pos, 3.4); return }
      this.go('amaga')
      boss.mood = 'festeja'
      w.sound.play('whoosh', boss)
    } else if (this.state === 'amaga' && this.t > WINDUP) {
      w.sound.play('latigo', boss)
      if (d < REACH) this.hurt()
      this.go('cansado')
      boss.mood = 'quieto'
    } else if (this.state === 'cansado' && this.t > 1.1) this.go('viene')
    else if (this.state === 'tirado' && this.t > 0.7) this.go('viene')
  }

  private go(s: Duel['state']) { this.state = s; this.t = 0 }
  private hit() {
    if (this.state === 'tirado') return
    const counter = this.state === 'amaga'
    this.hp -= counter ? 2 : 1
    this.w.hud.shout(counter ? '¡Contragolpe!' : '¡Trapazo!', 'bien')
    this.w.sound.play('golpe', this.boss, counter ? 1 : 0.6)
    this.w.rig.punch({ x: this.boss.x - this.w.player.pos.x, z: this.boss.z - this.w.player.pos.z }, counter ? 1 : 0.6)
    this.boss.mood = 'golpe'
    this.go('tirado')
    if (this.hp <= 0) this.end(true)
  }
  private hurt() {
    this.mine--
    const { pos } = this.w.player
    this.w.player.hurt(this.boss)
    this.w.rig.punch({ x: pos.x - this.boss.x, z: pos.z - this.boss.z }, 1)
    this.w.sound.play('golpe', this.w.player.pos)
    this.w.hud.shout(this.mine ? '¡Uh, te dio!' : 'A tu barrio', 'mal', this.mine ? `Aguantás ${this.mine} más` : undefined)
    if (!this.mine) this.end(false)
  }
  private end(won: boolean) { this.close(); this.done(won) }
  close(): void { if (this.over) return; this.over = true; this.w.crowd.remove(this.boss); this.w.sound.music('calle') }
  get blips(): Blip[] { return [{ x: this.boss.x, z: this.boss.z, kind: 'jefe' }] }
  get objective() { return this.state === 'amaga' ? '¡Ahora! Pegale o corréte' : `Ganale el duelo al jefe. Le quedan ${Math.max(0, this.hp)}` }
  get prompts() { return [{ action: 'latigazo' as const, label: 'Trapazo' }] }
}
