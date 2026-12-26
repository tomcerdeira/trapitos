import type { Autor } from '../autores'
import type { Vec2 } from '../core/types'
import type { Blip, HudState } from '../hud/types'
import { type Esquina, type Lugar, type TrapitoId, animo, costoPaz, mias, pagarPaz, regatea, trapito } from '../imperio'
import type { Npc, NpcRole } from '../people/types'
import type { Look } from '../people/wardrobe'
import { type Rng, pick, plata } from '../rules'
import { count } from '../stats'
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
const TONO = { fiel: 'explica', bien: 'habla', raro: 'duda', traidor: 'discute' } as const
const ENEMIGO = ['Esta esquina ya tiene dueño. Seguí caminando.', '¿Qué mirás? Acá mando yo.'] as const

interface Parado { npc: Npc; at: Vec2; face: number; e: Esquina; quiet: number; walk: 'saluda' | 'vuelve' | null; left: number }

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
    const arrives = this.w.save.rulo === 'llega' && e.quien === 'rulo'
    const from = arrives ? afar(this.w) : at
    const npc = crowd.spawn(e.contra ? 'rival' : 'mio', from.x, from.z, e.quien ? trapito(e.quien).look : undefined)
    const face = Math.atan2(road.x - at.x, road.z - at.z)
    npc.heading = face
    return { npc, at: arrives ? at : { x: npc.x, z: npc.z }, face, e, quiet: 0, walk: arrives ? 'saluda' : null, left: PATIENCE }
  }
  /** Rulo's first day: says hello, then goes to the corner. */
  private arrive(p: Parado, dt: number, free: boolean) {
    const { w } = this
    p.left -= dt
    if (p.walk === 'vuelve') {
      p.npc.mood = 'camina'
      if (w.crowd.goTo(p.npc, p.at, WALK) || p.left < 0) p.walk = null
      return
    }
    if (near(p.npc, w.player.pos) > TALK) { p.npc.mood = 'camina'; w.crowd.goTo(p.npc, w.player.pos, WALK) }
    else p.npc.mood = 'habla'
    const met = p.npc.mood === 'habla' && free
    if (!met && p.left > 0) return
    if (met) w.hud.say(RULO, '¡Buen día, jefe! Acá estoy, como quedamos.', 4)
    w.update({ rulo: null })
    p.walk = 'vuelve'
    p.left = PATIENCE
    p.quiet = QUIET_SECONDS
  }

  update(dt: number, free: boolean): void {
    this.sync()
    this.t += dt
    const { w } = this
    const { pos } = w.player
    for (const p of this.list) {
      p.npc.talk = TONO[animo(p.e.leal)]
      if (p.walk) { this.arrive(p, dt, free); continue }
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
const RULO = trapito('rulo').name

function afar({ city, player: { pos } }: World): Vec2 {
  const edge = city.nearestEdge(pos.x, pos.z)!
  const { t, side } = city.onEdge(edge, pos.x, pos.z)
  return city.pointOn(edge, t + (t > edge.length / 2 ? -FROM : FROM), (Math.sign(side) || 1) * (edge.road / 2 + 1.4))
}

/** Someone who walks up to you, asks one thing and leaves. */
export abstract class Visitante implements Trouble {
  over = false
  protected npc: Npc
  private phase: 'llega' | 'charla' | 'va' = 'llega'
  private left = PATIENCE
  private exit: Vec2
  protected abstract readonly kind: Blip['kind']
  protected abstract readonly goal: string
  protected abstract talk(): Promise<void>
  protected abstract ignored(): void

  constructor(protected w: World, role: NpcRole, look?: Look, from: Vec2 = afar(w)) {
    this.exit = from
    this.npc = w.crowd.spawn(role, this.exit.x, this.exit.z, look)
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
      if (!held && w.player.mode === 'libre') { void this.talk(); return }
    }
    if (!held && (this.left -= dt) < 0) this.ignored()
  }
  protected start() {
    this.phase = 'charla'
    this.w.player.mode = 'quieto'
    this.w.player.face(this.npc)
  }
  protected finish() {
    this.w.player.face(null)
    this.w.player.mode = 'libre'
  }
  /** null: the shift closed while the question was open. */
  protected async ask(who: string, line: string, options: string[], by?: readonly Autor[]): Promise<number | null> {
    this.start()
    const i = await this.w.hud.choice(who, line, options, by)
    if (this.over) return null
    this.finish()
    return i
  }
  protected leave() { this.phase = 'va'; this.left = LEAVE_SECONDS }
  close(): void {
    if (this.over) return
    this.over = true
    if (this.phase === 'charla') { this.finish(); this.w.hud.close() }
    this.w.crowd.remove(this.npc)
  }
  get blips(): Blip[] { return this.active ? [{ x: this.npc.x, z: this.npc.z, kind: this.kind }] : [] }
  get objective() { return this.phase === 'llega' ? this.goal : null }
  get prompts() { return [] }
}

export class Rulo extends Visitante {
  protected readonly kind = 'cliente'
  protected readonly goal = 'Rulo quiere hablar con vos'
  constructor(w: World) {
    super(w, 'mio', trapito('rulo').look)
    w.hud.say(RULO, '¡Eh, maestro! ¿Tenés un minuto?', 4)
  }
  protected async talk() {
    const { w } = this
    const i = await this.ask(RULO, 'Te vi trabajar. ¿Necesitás a alguien? Te cuido una esquina y vamos a medias.', ['Dale, sumate', 'Ahora no'])
    if (i === null) return
    if (i) return this.ignored()
    w.update({ rulo: 'mañana' })
    count('rulo')
    w.sound.play('bien')
    w.hud.say(RULO, '¡Dale, mañana arranco!', 4)
    this.leave()
  }
  protected ignored() { this.w.hud.say(RULO, 'Bueno. Otro día, entonces.', 4); this.leave() }
}

export class Comisario extends Visitante {
  protected readonly kind = 'policia'
  protected readonly goal = 'El comisario quiere hablar con vos'
  private readonly alone: boolean
  constructor(w: World, private rng: Rng, private refused: () => void) {
    super(w, 'policia')
    this.alone = !mias(w.save).length
    w.sound.play('sirena', this.npc, 0.4)
    w.hud.say(COMISARIO, this.alone ? '¡Eh, vos! ¿Quién te dio permiso para trabajar acá?' : '¡Eh, vos! Me dijeron que ahora tenés empleados.', 4)
  }
  protected ignored() { this.w.hud.say(COMISARIO, this.alone ? 'Corré, nomás. Yo sé dónde trabajás.' : 'Corré, nomás. Yo sé dónde trabaja tu gente.', 4); this.refuse() }

  protected async talk() {
    const { w } = this
    const cost = costoPaz(w.save)
    const rich = w.save.money >= cost
    const i = await this.ask(COMISARIO, this.alone ? 'Esta vereda necesita protección. La protección soy yo.' : 'Tenés gente en la calle. Eso necesita protección. La protección soy yo.', [...(rich ? [`Pagar ${plata(cost)}`] : []), 'Regatear', 'No darle nada'])
    if (i === null) return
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
    this.w.hud.shout('Se fue enojado', 'mal', this.alone ? 'Te manda un patrullero' : 'Se pueden llevar a tu gente')
    this.refused()
    this.leave()
  }
}
