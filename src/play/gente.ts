import type { Vec2 } from '../core/types'
import type { Blip, HudState } from '../hud/types'
import { type Esquina, type Lugar, type TrapitoId, animo, costoPaz, pagarPaz, regatea, trapito } from '../imperio'
import type { Npc } from '../people/types'
import { type Rng, pick, plata } from '../rules'
import { type Cuadra, type Trouble, type World, near } from './world'

const APART = 17
const EDGE_ROOM = 5
const CLOSE = 5
const FACE_TO_FACE = 3.4
const QUIET_SECONDS = 45
const POSES = ['habla', 'quieto', 'festeja', 'quieto'] as const
const POSE_SECONDS = 4
const BANDA = 'Uno de la banda'

const DICE = {
  fiel: ['Todo tranquilo, jefe. La esquina es suya.', '¡Jefe! Le guardé una empanada.', 'Con usted voy a cualquier lado, jefe.'],
  bien: ['Acá andamos, jefe. Viene parejo.', 'Hoy pagan bien, jefe.', 'Una moneda más no me vendría mal, eh.'],
  raro: ['Hola. Sí, la plata está. Creo.', '¿Otra vez vos? Digo, hola, jefe.', 'Me ofrecieron laburo en otro lado. Digo, nomás.'],
  traidor: ['Un día de estos me pongo por mi cuenta.', 'No me mires así. No pasa nada. Todavía.', '¿Jefe de quién?'],
} as const
const ENEMIGO = ['Esta esquina ya tiene dueño. Seguí caminando.', '¿Qué mirás? Acá mando yo.'] as const

interface Parado { npc: Npc; at: Vec2; face: number; e: Esquina; quiet: number }

/** Your people and the ones who took a corner, standing on the block where you work today. */
export class Gente {
  private list: Parado[] = []
  private seen: readonly Esquina[] | null = null
  private t = 0
  constructor(private w: World, private rng: Rng, private home: Cuadra, private fight: (l: Lugar) => void) {}

  private get enemy(): Parado | null { return this.list.find((p) => p.e.contra && near(p.npc, this.w.player.pos) < FACE_TO_FACE) ?? null }

  private sync() {
    const { w, home } = this
    if (this.seen === w.save.esquinas) return
    this.seen = w.save.esquinas
    const want = w.save.esquinas.filter((e) => e.barrio === home.barrio.id && !e.preso)
    const is = (p: Parado, e: Esquina) => p.e.n === e.n && p.e.quien === e.quien && p.e.contra === e.contra
    for (const p of this.list) if (!want.some((e) => is(p, e))) w.crowd.remove(p.npc)
    this.list = want.map((e) => {
      const known = this.list.find((p) => is(p, e))
      return known ? { ...known, e } : this.enter(e)
    })
  }
  private enter(e: Esquina): Parado {
    const { city, crowd } = this.w
    const { edge } = this.home
    const mid = Math.min(edge.length - APART - EDGE_ROOM, Math.max(APART + EDGE_ROOM, city.onEdge(edge, this.home.x, this.home.z).t))
    const t = Math.min(edge.length - EDGE_ROOM, Math.max(EDGE_ROOM, mid + (e.n ? APART : -APART)))
    const side = e.n ? -1 : 1
    const at = city.pointOn(edge, t, side * (edge.road / 2 + 1.1))
    const road = city.pointOn(edge, t, 0)
    const npc = crowd.spawn(e.contra ? 'rival' : 'mio', at.x, at.z, e.quien ? trapito(e.quien).look : undefined)
    const face = Math.atan2(road.x - at.x, road.z - at.z)
    npc.heading = face
    return { npc, at: { x: npc.x, z: npc.z }, face, e, quiet: 0 }
  }

  update(dt: number, free: boolean): void {
    this.sync()
    this.t += dt
    const { w } = this
    const { pos } = w.player
    for (const p of this.list) {
      p.quiet -= dt
      const d = near(p.npc, pos)
      if (d > CLOSE) { p.npc.mood = POSES[Math.floor(this.t / POSE_SECONDS + p.e.n * 2) % POSES.length]; p.npc.heading = p.face; continue }
      p.npc.heading = Math.atan2(pos.x - p.npc.x, pos.z - p.npc.z)
      p.npc.mood = 'habla'
      if (!free || p.quiet > 0) continue
      p.quiet = QUIET_SECONDS
      w.hud.say(p.e.quien ? trapito(p.e.quien).name : BANDA, pick(this.rng, p.e.contra ? ENEMIGO : DICE[animo(p.e.leal)]), 3.5)
    }
    const { enemy } = this
    if (enemy && free && w.input.pressed('usar')) this.fight(enemy.e)
  }
  /** The duel brings its own fighter: the one on the corner leaves. */
  clear(l?: Lugar): void {
    const out = this.list.filter((p) => !l || p.e.n === l.n)
    for (const p of out) this.w.crowd.remove(p.npc)
    this.list = this.list.filter((p) => !out.includes(p))
  }
  refresh(): void { this.seen = null }
  get prompts(): HudState['prompts'] { return this.enemy ? [{ action: 'usar', label: 'Recuperar la esquina' }] : [] }
  get blips(): Blip[] { return this.list.filter((p) => p.e.contra).map((p) => ({ x: p.npc.x, z: p.npc.z, kind: 'jefe' })) }
}

export const contrincante = (e: Esquina | null): { who: string; line: string; look?: ReturnType<typeof trapito>['look'] } => {
  const quien: TrapitoId | null = e?.contra ? e.quien : null
  return quien ? { who: trapito(quien).name, line: 'Yo ya no trabajo para vos.', look: trapito(quien).look } : { who: BANDA, line: 'Esta esquina ahora es nuestra.' }
}

const FROM = 24
const TALK = 1.7
const WALK = 2.6
const PATIENCE = 45
const LEAVE_SECONDS = 9
const COMISARIO = 'El comisario'

export class Comisario implements Trouble {
  over = false
  private npc: Npc
  private phase: 'llega' | 'charla' | 'va' = 'llega'
  private left = PATIENCE
  private exit: Vec2

  constructor(private w: World, private rng: Rng, private refused: () => void) {
    const { city, player: { pos } } = w
    const edge = city.nearestEdge(pos.x, pos.z)!
    const { t, side } = city.onEdge(edge, pos.x, pos.z)
    this.exit = city.pointOn(edge, t + (t > edge.length / 2 ? -FROM : FROM), (Math.sign(side) || 1) * (edge.road / 2 + 1.4))
    this.npc = w.crowd.spawn('policia', this.exit.x, this.exit.z)
    w.sound.play('sirena', this.npc, 0.4)
    w.hud.say(COMISARIO, '¡Eh, vos! Me dijeron que ahora tenés empleados.', 4)
  }
  get active(): boolean { return !this.over && this.phase !== 'va' }
  get talking(): boolean { return !this.over && this.phase === 'charla' }

  update(dt: number, held = false): void {
    const { w, npc } = this
    if (this.phase === 'va') {
      npc.mood = 'camina'
      if (w.crowd.goTo(npc, this.exit, WALK) || (this.left -= dt) < 0) this.close()
      return
    }
    if (this.phase === 'charla') return
    if (near(npc, w.player.pos) > TALK) { npc.mood = 'camina'; w.crowd.goTo(npc, w.player.pos, WALK) }
    else {
      npc.mood = 'habla'
      if (!held && w.player.mode === 'libre') { void this.ask(); return }
    }
    if (!held && (this.left -= dt) < 0) { w.hud.say(COMISARIO, 'Corré, nomás. Yo sé dónde trabaja tu gente.', 4); this.refuse() }
  }

  private async ask() {
    const { w, npc } = this
    this.phase = 'charla'
    w.player.mode = 'quieto'
    w.player.face(npc)
    const cost = costoPaz(w.save)
    const rich = w.save.money >= cost
    const i = await w.hud.choice(COMISARIO, 'Tenés gente en la calle. Eso necesita protección. La protección soy yo.', [...(rich ? [`Pagar ${plata(cost)}`] : []), 'Regatear', 'No darle nada'])
    if (this.over) return
    w.player.face(null)
    w.player.mode = 'libre'
    const what = rich ? i : i + 1
    if (what === 2) { w.hud.say(COMISARIO, 'Qué lástima. Con lo lindo que estaba todo.', 4); return this.refuse() }
    const half = Math.min(w.save.money, Math.round(cost / 200) * 100)
    if (what === 1 && !regatea(w.save.self.labia, this.rng)) { w.hud.say(COMISARIO, '¿Me estás cargando? Ahora no quiero nada.', 4); return this.refuse() }
    const paid = what === 1 ? half : cost
    w.update(pagarPaz(w.save, paid))
    w.sound.play('billete')
    w.hud.shout(`-${plata(paid)}`, 'neutro', 'La policía no molesta por cuatro días')
    this.leave()
  }
  private refuse() {
    this.w.update({ bronca: true })
    this.w.hud.shout('Se fue enojado', 'mal', 'Se pueden llevar a tu gente')
    this.refused()
    this.leave()
  }
  private leave() { this.phase = 'va'; this.left = LEAVE_SECONDS }
  close(): void {
    if (this.over) return
    this.over = true
    if (this.phase === 'charla') { this.w.player.face(null); this.w.player.mode = 'libre'; this.w.hud.close() }
    this.w.crowd.remove(this.npc)
  }
  get blips(): Blip[] { return this.active ? [{ x: this.npc.x, z: this.npc.z, kind: 'policia' }] : [] }
  get objective() { return this.phase === 'llega' ? 'El comisario quiere hablar con vos' : null }
  get prompts() { return [] }
}
