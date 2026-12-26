import type { Blip } from '../hud/types'
import { angleTo } from '../people/solid'
import type { Npc } from '../people/types'
import { type Trouble, type World, near } from './world'

const REACH = 3
const THEIRS = 1.95
const STAND = 1.9
const TOUCH = 1.35
const WINDUP = 0.75
const FLIGHT = 0.24
const BACK = { speed: 4.6, seconds: 0.45 }
const THUD = 0.38
const STUCK_SECONDS = 1.6
const FALL_SECONDS = 1.3
const BLOCKS_FROM = 2
const BLOCKS_AFTER = 2
const COVER_SECONDS = 0.9
const CHASE_SECONDS = 1.8
const COVER_WALK = 1.4
const LINES = ['Esta cuadra tiene dueño, pichón.', '¿Quién te mandó? ¿Tu vieja?', 'Acá el trapo lo tengo yo.']

export interface Contrincante {
  npc: Npc
  who: string
  line: string
  hp: number
  goal: string
  lost: string
  keep?: boolean
  /** Covers after two hits in a row, until his own attack misses. */
  blocks?: boolean
}
export const jefe = (w: World, at: { x: number; z: number }, level: number): Contrincante =>
  ({ npc: w.crowd.spawn('jefe', at.x, at.z), who: 'El dueño de la cuadra', line: LINES[level % LINES.length], hp: 5 + level, goal: 'Ganale el duelo al jefe', lost: 'A tu barrio', blocks: level >= BLOCKS_FROM })

export class Duel implements Trouble {
  over = false
  private boss: Npc
  private hp: number
  private mine = 3
  private state: 'viene' | 'amaga' | 'cansado' | 'tirado' | 'nocaut' | 'perdido'
  private blow: { counter: boolean; blocked: boolean; t: number } | null = null
  private row = 0
  private covered = false
  private guarded = 0
  private t = 0
  private hits = 0
  private down = false

  constructor(private w: World, private foe: Contrincante, private done: (won: boolean) => void) {
    this.boss = foe.npc
    this.hp = foe.hp
    this.state = foe.keep ? 'cansado' : 'viene'
    this.boss.mood = 'guardia'
    w.player.guard(true)
    w.rig.foe = this.boss
    w.hud.say(foe.who, foe.line, 4)
  }

  update(dt: number, whipped: boolean): void {
    const { boss, w } = this
    w.player.face(boss)
    if (this.state === 'perdido') {
      this.t += dt
      if (!this.down && this.t > THUD) this.thud(w.player.pos)
      if (this.t > FALL_SECONDS + 0.4) this.end(false)
      return
    }
    if (this.blow) {
      const { blocked, counter } = this.blow
      if ((this.blow.t -= dt) <= 0) { if (blocked) this.bounce(); else this.land(counter) }
      if (!blocked) return
    }
    this.t += dt
    const d = near(boss, w.player.pos)
    if (this.state !== 'viene') boss.heading += angleTo(boss.heading, Math.atan2(w.player.pos.x - boss.x, w.player.pos.z - boss.z)) * (1 - Math.exp(-10 * dt))
    if (whipped && this.covered && d < REACH) {
      this.blow = { counter: false, blocked: true, t: FLIGHT }
      w.player.lunge(boss)
    } else if (whipped && d < REACH && this.state !== 'tirado' && this.state !== 'nocaut') {
      this.blow = { counter: this.state === 'amaga', blocked: false, t: FLIGHT }
      w.player.lunge(boss)
      return
    }
    if (this.state === 'viene') {
      if (this.covered) this.guarded += dt
      const swings = this.guarded > CHASE_SECONDS
      if (!swings && d > STAND && (d > REACH - 0.5 || this.t < STUCK_SECONDS)) { w.crowd.goTo(boss, w.player.pos, this.covered ? COVER_WALK : 3.4); return }
      if (this.covered && this.guarded < COVER_SECONDS) return
      this.go('amaga')
      boss.mood = 'trapazo'
      w.sound.play('whoosh', boss)
    } else if (this.state === 'amaga') {
      if (this.t > WINDUP * 0.6 && d > TOUCH) this.slip(dt, -2.4)
      if (this.t <= WINDUP) return
      w.sound.play('latigo', boss)
      this.row = 0
      const hit = d < THEIRS
      if (hit) this.hurt()
      if (!this.mine) return this.go('perdido')
      if (this.covered && hit) return this.go('viene')
      if (this.covered) w.hud.shout('¡Erró!', 'bien', 'Pegale ahora')
      this.covered = false
      this.go('cansado')
    } else if (this.state === 'cansado' && this.t > 1.1) this.go('viene')
    else if (this.state === 'tirado' || this.state === 'nocaut') {
      if (this.t < BACK.seconds) this.slip(dt, BACK.speed * (this.state === 'nocaut' ? 1.5 : 1) * (1 - this.t / BACK.seconds))
      if (this.state === 'nocaut' && !this.down && this.t > THUD) this.thud(boss)
      if (this.state === 'nocaut') { if (this.t > FALL_SECONDS) this.end(true) } else if (this.t > 0.7) this.go('viene')
    }
  }

  private slip(dt: number, speed: number) {
    const { boss, w } = this
    const d = near(boss, w.player.pos) || 1
    w.crowd.push(boss, ((boss.x - w.player.pos.x) / d) * speed * dt, ((boss.z - w.player.pos.z) / d) * speed * dt)
  }
  private go(s: Duel['state']) { this.state = s; this.t = 0; if (s === 'viene') { this.boss.mood = this.covered ? 'cubre' : 'guardia'; this.guarded = 0 } }
  private bounce() {
    this.blow = null
    this.w.hud.shout('¡La frenó!', 'mal')
    this.w.sound.play('toque', this.boss)
  }
  private land(counter: boolean) {
    this.blow = null
    this.hp -= counter ? 2 : 1
    this.covered = !!this.foe.blocks && ++this.row >= BLOCKS_AFTER
    this.w.hud.shout(counter ? '¡Contragolpe!' : '¡Trapazo!', 'bien')
    this.w.sound.play('golpe', this.boss, counter ? 1 : 0.6)
    this.w.rig.punch({ x: this.boss.x - this.w.player.pos.x, z: this.boss.z - this.w.player.pos.z }, counter ? 1 : 0.6)
    this.dust(this.w.player.pos, this.boss)
    this.boss.mood = this.hp <= 0 ? 'cae' : this.hits++ % 2 ? 'dobla' : 'golpe'
    if (this.hp > 0) this.w.slow(0.08, counter ? 0.11 : 0.07)
    else this.w.slow(0.28, 0.9)
    if (this.hp <= 0) this.w.rig.stage = { yaw: Math.atan2(this.boss.x - this.w.player.pos.x, this.boss.z - this.w.player.pos.z) + 0.75, pitch: 0, zoom: 0.8 }
    this.go(this.hp > 0 ? 'tirado' : 'nocaut')
  }
  private thud(at: { x: number; z: number }) {
    this.down = true
    const { w } = this
    for (const x of [1, -1]) w.crowd.burst({ x: at.x, y: w.player.pos.y + 0.12, z: at.z }, { x: x * 0.25, z: 0 })
    w.sound.play('desplome', at)
    w.rig.shake(0.35)
  }
  private dust(from: { x: number; z: number }, to: { x: number; z: number }) {
    const d = near(from, to) || 1
    const dir = { x: (to.x - from.x) / d, z: (to.z - from.z) / d }
    this.w.crowd.burst({ x: to.x - dir.x * 0.25, y: this.w.player.pos.y + 1.25, z: to.z - dir.z * 0.25 }, dir)
  }
  private hurt() {
    this.mine--
    this.dust(this.boss, this.w.player.pos)
    const { pos } = this.w.player
    this.w.player.hurt(this.boss, !this.mine)
    if (this.mine) this.w.slow(0.1, 0.09)
    else this.w.slow(0.28, 0.9)
    this.w.rig.shake(0.25)
    this.w.rig.punch({ x: pos.x - this.boss.x, z: pos.z - this.boss.z }, 1)
    this.w.sound.play('golpe', this.w.player.pos)
    this.w.hud.shout(this.mine ? '¡Uh, te dio!' : this.foe.lost, 'mal', this.mine ? `Aguantás ${this.mine} más` : undefined)
    if (this.mine) return
    this.w.player.mode = 'quieto'
    this.w.rig.stage = { yaw: Math.atan2(this.boss.x - pos.x, this.boss.z - pos.z) + 1.1, pitch: 0.05, zoom: 0.8, low: 0.35 }
  }
  private end(won: boolean) { this.close(); this.done(won) }
  close(): void { if (this.over) return; this.over = true; if (this.state === 'perdido') this.w.player.mode = 'libre'; this.w.player.face(null); this.w.player.guard(false); this.w.rig.foe = null; this.w.rig.stage = null; if (!this.foe.keep) this.w.crowd.remove(this.boss) }
  get blips(): Blip[] { return [{ x: this.boss.x, z: this.boss.z, kind: 'jefe' }] }
  get objective() {
    if (this.covered && this.state !== 'nocaut' && this.state !== 'perdido') return this.state === 'amaga' ? '¡Corréte!' : 'Se cubre. Alejate y esperá que ataque'
    return this.state === 'amaga' ? '¡Ahora! Pegale o corréte' : `${this.foe.goal}. Le quedan ${Math.max(0, this.hp)}`
  }
  get prompts() { return this.state === 'nocaut' || this.state === 'perdido' ? [] : [{ action: 'latigazo' as const, label: 'Trapazo' }] }
}
