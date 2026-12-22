import type { Vec2 } from '../core/types'
import type { Rng } from '../rules'
import type { Auto } from './auto'
import { hasLights, type Lane, lightPhase, type Pt, type Roads, type Track, type Turn } from './lanes'
import { nearBox, overlap } from './obb'
import type { Box } from './types'
import { Unjam, waits } from './unjam'

// Circulación: cada auto sigue su tramo con el modelo IDM y pide permiso para entrar a la esquina.

const ACC = 2
const BRAKE = 2.4
const HARD = 7.5
const GAP = 1.7
const ZEBRA = 4.8
const HEADWAY = 1.15
/** Hasta cuántos metros vuelve marcha atrás el que se pasó del lugar. */
export const REWIND = 30
/** Al que llamaron le ponen ganas: acelera, frena y dobla más fuerte. */
const RUSH = { acc: 7, brake: 6.5, headway: 0.6, top: 13 }
const CALM = { acc: ACC, brake: BRAKE, headway: HEADWAY }
const called = (a: Auto) => a.state === 'llega' && a.rushing
/** La curva pasa pegada a esta caja. */
const passes = (t: Turn, p: Box) => t.pts.some((q) => nearBox(p, q.x, q.z, 1.7))
export const roomAt = (p: { x: number; z: number; heading: number }): Box => ({ x: p.x, z: p.z, heading: p.heading, halfLen: 3, halfWidth: 1 })
const front = (a: Auto) => a.dims.len / 2

export class Flow {
  private onLane = new Map<Lane, Auto[]>()
  private atNode = new Map<number, { auto: Auto; turn: Turn }[]>()
  private loose: Auto[] = []
  private movers: readonly Auto[] = []
  people: readonly Vec2[] = []
  /** La cuadra del jugador: el tránsito de paso no la llena. */
  home = -1
  /** Los que tapan el camino de uno que llamaron, y los carriles que hay que vaciar. */
  private pushed = new Set<Auto>()
  private flush = new Set<Lane>()
  /** Los que están por estacionar o estacionando: atrás se les deja lugar para la maniobra. */
  private busy: Auto[] = []
  onImpatient: (a: Auto) => void = () => {}

  private jam = new Unjam((l) => this.on(l))

  constructor(private roads: Roads, private rng: Rng) {}

  watch(dt: number) { this.jam.watch(this.movers, dt) }

  /** Ordena quién está en cada carril y cada esquina. */
  sort(movers: readonly Auto[]) {
    this.onLane.clear()
    this.atNode.clear()
    this.loose = []
    this.movers = movers
    for (const a of movers) {
      if (a.lane) this.put(this.onLane, a.lane, a)
      for (const turn of [a.turn, a.next, a.clearing]) if (turn) this.put(this.atNode, turn.node, { auto: a, turn })
      if (a.loose && !(a.hold && a.aside)) this.loose.push(a)
    }
    for (const l of this.onLane.values()) l.sort((p, q) => p.s - q.s)
    this.pushed.clear()
    this.flush.clear()
    this.busy = movers.filter((a) => a.slot && !a.hail && !(a.goal?.stop && a.stuck > 1.5) && (a.loose || a.goal?.stop || (called(a) && a.lane === a.dest?.lane && a.dest!.s - a.s < 40)) && (a.state === 'llega' || a.state === 'listo' || a.state === 'guiado'))
    for (const a of movers) if (called(a) && a.dest) this.makeWay(a, a.dest.lane, a.dest.s)
  }
  private put<K, V>(map: Map<K, V[]>, k: K, v: V) { const l = map.get(k); if (l) l.push(v); else map.set(k, [v]) }

  private pace(a: Auto) { return called(a) || this.pushed.has(a) ? RUSH : CALM }
  private makeWay(a: Auto, lane: Lane, s: number) {
    if (a.lane && a.lane !== lane) for (const o of this.onLane.get(a.lane)!) if (o.s > a.s && !called(o)) { this.pushed.add(o); this.flush.add(a.lane) }
    for (const { auto: o } of this.atNode.get(lane.way.from) ?? []) if (o !== a && o.turn?.to === lane && !called(o)) this.pushed.add(o)
    const cross = a.next ?? a.wish
    if (a.lane && cross) for (const { auto: o, turn } of this.atNode.get(cross.node) ?? []) if (o !== a && o.turn && this.roads.clash(cross, turn)) this.pushed.add(o)
    if (a.turn) {
      for (const { auto: o } of this.atNode.get(a.turn.node) ?? []) if (o !== a && o.turn?.to === a.turn.to) this.pushed.add(o)
      if (a.turn.to !== lane) for (const o of this.onLane.get(a.turn.to) ?? []) this.pushed.add(o)
    }
    const from = a.lane === lane ? a.s : -1
    for (const o of this.onLane.get(lane) ?? []) {
      if (o === a || o.s < from || called(o)) continue
      this.pushed.add(o)
      if (lane.len - s < 48 || (o.speed < 1 && o.s - front(o) < s + 16)) this.flush.add(lane)
    }
  }
  /** Reserva la curva. */
  claim(a: Auto, turn: Turn) { this.put(this.atNode, turn.node, { auto: a, turn }) }
  /** ¿Se puede entrar a la curva ya? */
  open(turn: Turn, len: number): boolean {
    if ((this.atNode.get(turn.node) ?? []).some((h) => this.roads.clash(turn, h.turn) || h.turn.to === turn.to)) return false
    const last = this.onLane.get(turn.to)?.[0]
    return !last || last.s - front(last) > len + 3
  }
  /** Los que tienen tomada la esquina para una curva que se cruza con esta. */
  holders(turn: Turn): Auto[] { return (this.atNode.get(turn.node) ?? []).filter((h) => this.roads.clash(turn, h.turn) || h.turn.to === turn.to).map((h) => h.auto) }
  /** Metros que le lleva al final del carril el último que salió por la esquina. */
  ahead(lane: Lane): number { return Math.min(Infinity, ...(this.atNode.get(lane.way.to) ?? []).filter((h) => h.auto.turn?.from === lane).map((h) => h.auto.s - front(h.auto))) }
  on(lane: Lane): readonly Auto[] { return this.onLane.get(lane) ?? [] }
  crowded(edge: number, n: number): boolean {
    if (edge !== this.home) return false
    return this.movers.filter((o) => (o.lane?.way.edge.id === edge || o.turn?.to.way.edge.id === edge || o.next?.to.way.edge.id === edge)).length >= n
  }
  /** Hay uno maniobrando que tapa el carril. */
  blocked(lane: Lane): boolean {
    return this.loose.some((o) => { const q = this.roads.city.onEdge(lane.way.edge, o.x, o.z); return q.dist < lane.way.edge.road / 2 + 1 && q.t > 0 && q.t < lane.way.edge.length })
  }
  /** Alguien que dobla va a pasar por acá. */
  sweeps(p: Box, self: Auto): boolean { return this.movers.some((o) => { const t = o.turn ?? o.next; return o !== self && !!t && Math.hypot(o.x - p.x, o.z - p.z) < 26 && passes(t, p) }) }
  /** No hay nadie cruzando la esquina. */
  idle(node: number): boolean { return !this.atNode.get(node)?.length }
  /** El que viene es largo y necesita justo este lugar. */
  private asks(o: Auto, a: Auto): boolean { return !o.move && o.dims.len > 5 && Math.hypot(o.slot!.x - a.x, o.slot!.z - a.z) < 12 }
  wanted(a: Auto): boolean { return this.movers.some((o) => called(o) && o.slot && this.asks(o, a)) }
  /** Viene uno llamado por este carril y no es para este lugar. */
  expecting(a: Auto, lane: Lane): boolean {
    return this.movers.some((o) => o.state === 'llega' && (o.rushing || o.lane === lane) && o.dest?.lane === lane && !(o.slot && this.asks(o, a)))
  }

  /** Metros libres en un carril alrededor de `s`. */
  isClear(lane: Lane, s: number, behind: number, ahead: number, self?: Auto): boolean {
    return (this.onLane.get(lane) ?? []).every((o) => o === self || o.s + front(o) < s - behind - o.speed * (called(o) ? 2.4 : 1.3) || o.s - front(o) > s + ahead + (o.speed < -0.3 ? REWIND : 0))
  }

  /** Hay alguien maniobrando al lado, o doblando por acá: no es momento de salir. */
  guidedNear(a: Auto): boolean { return this.sweeps(a.box(), a) || this.loose.some((o) => o !== a && o.state !== 'manejado' && !(o.state === 'llega' && !o.move) && Math.hypot(o.x - a.x, o.z - a.z) < 13 + front(o)) }

  step(a: Auto, t: number, dt: number) {
    if (a.hold) { a.held += dt; a.speed = 0; if (!a.hold()) return; a.hold = null }
    if (a.backing > 0) { this.back(a, dt); return }
    if (a.regret || (a.state === 'sale' && a.move && a.aside && a.stuck > 1.4 && a.s < a.move.len * 0.5)) { this.retreat(a, dt); return }
    if (this.missed(a)) {
      if (this.canBack(a)) { a.stuck = 0; this.rewind(a, dt); return }
      if (a.stuck < 8) { this.halt(a, dt); this.patience(a, t, dt); return }
    }
    const track = a.track
    if (!track) return
    if (a.lane) this.ask(a, a.lane, t)
    const doubt = a.state === 'sale' && a.move && a.aside && a.s < 1.2 && a.clear && !a.clear()
    if (doubt && a.stuck > 0.4) a.regret = true
    const acc = doubt ? -HARD : a.nudge > 0 ? this.push(a) : Math.min(this.cruise(a), this.obstacles(a), ...this.leaders(a).map(([gap, v]) => this.idm(a, gap, v)))
    a.speed = Math.max(0, a.speed + Math.max(-HARD, acc) * dt)
    const room = Math.min(...this.leaders(a).map(([gap]) => gap))
    const go = Math.min(a.speed * dt, Math.max(0, room - 0.5))
    if (go < a.speed * dt) a.speed = dt > 0 ? go / dt : 0
    a.s += go
    this.patience(a, t, dt)
    this.advance(a)
    if (a.track) this.pose(a)
  }
  /** Se abre paso: a paso de hombre, sin esperar más que al jugador. */
  private push(a: Auto): number { return Math.min((1.9 - a.speed) * 3, this.obstacles(a), ...this.leaders(a).map(([gap, v]) => this.idm(a, gap, v))) }
  /** Quedó trabado saliendo: vuelve al cordón y deja pasar. */
  private retreat(a: Auto, dt: number) {
    if (a.regret && this.movers.some((o) => o !== a && !o.hold && Math.hypot(o.x - a.x, o.z - a.z) < 12 && (o.x - a.x) * Math.sin(a.heading) + (o.z - a.z) * Math.cos(a.heading) < 0 && overlap(a.box(0.15), o.box()))) { a.regret = false; a.stuck = a.speed = 0; return }
    a.regret = a.s > 0
    a.stuck = 0
    a.speed = a.regret ? -1.8 : 0
    a.s = Math.max(0, a.s + a.speed * dt)
    if (!a.regret) { a.hold = a.again; a.next = null }
    this.pose(a)
  }
  private patience(a: Auto, t: number, dt: number) {
    const before = a.stuck
    a.stuck = a.speed < 0.25 ? a.stuck + dt : 0
    a.red = !!a.lane && !a.next && a.lane.len - a.s - front(a) < 4 + ZEBRA && !this.green(a, a.lane, t, 1)
    if (!a.red && Math.floor((a.stuck + a.id % 3) / 7) > Math.floor((before + a.id % 3) / 7) && a.stuck > 5) this.onImpatient(a)
  }

  private idm(a: Auto, gap: number, lead: number): number {
    const v = a.speed
    const { acc, brake, headway } = this.pace(a)
    const want = GAP + Math.max(0, v * headway * (0.3 + 0.7 * Math.min(1, lead / 3)) + (v * (v - lead)) / (2 * Math.sqrt(acc * brake)))
    return acc * (1 - (want / Math.max(0.15, gap)) ** 2)
  }
  /** Detenerse justo en un punto, sin la distancia que se le deja a otro auto. */
  private stopAt(gap: number): [number, number] { return [gap + GAP - 0.35, 0] }

  private cruise(a: Auto): number {
    const hot = called(a)
    const { acc, brake } = this.pace(a)
    let top = (a.lane?.way.vmax ?? a.turn?.vmax ?? 5) * a.temper * (a.state === 'busca' ? 0.5 : a.hail === 'patrulla' ? 1.35 : 1)
    if (hot) top = this.far(a) ? 21 : RUSH.top
    else if (this.pushed.has(a)) top = Math.max(top, 15)
    const soft = hot ? 5.6 : 1.7
    const slow = (v: number, gap: number) => { top = Math.min(top, Math.sqrt(v * v + 2 * soft * Math.max(0, gap))) }
    const bend = (t: Turn) => (hot || this.pushed.has(a) ? Math.max(t.vmax, Math.min(12, Math.sqrt((8 * t.len) / Math.max(0.2, t.angle)))) : t.vmax)
    if (a.turn) slow(bend(a.turn), 0)
    if (a.lane) {
      const gap = a.lane.len - a.s
      if (a.wish) slow(bend(a.wish), gap)
      if (a.goal?.lane === a.lane && a.s < a.goal.s + 3) slow(a.hail ? 0 : 8, a.goal.s - a.s)
      if (!hot && !this.pushed.has(a) && !hasLights(this.roads.city, a.lane.way.to) && a.wish && this.crossed(a.wish)) slow(5.6, gap - 3)
    }
    if (a.move) { top = hot ? 8 : a.state === 'sale' && a.s > 4 ? 6 : 3.8; slow(0, a.move.len - a.s) }
    const k = a.speed / Math.max(0.3, top)
    return k > 1 ? Math.max(-brake * 1.4, (top - a.speed) * 2.5) : acc * (1 - k ** 4)
  }
  /** Tuvo que entrar de lejos: en la recta le pisa. */
  private far(a: Auto) { const g = a.goal; return !!g && !!a.lane && (a.lane === g.lane ? g.s - a.s > 35 : a.lane.len - a.s + g.s > 60) }
  private crossed(t: Turn) { return this.roads.city.nodes[t.node].edges.length > 2 }

  private inFront(a: Auto, lane: Lane) { return this.onLane.get(lane)?.find((o) => o !== a && (o.s > a.s || (o.s === a.s && o.id > a.id))) }
  /** Pares [metros libres, velocidad] de lo que hay adelante sobre el propio camino. */
  private leaders(a: Auto): [number, number][] {
    const out: [number, number][] = [[60, 60]]
    const nose = a.s + front(a)
    const lane = a.lane
    if (a.move) {
      return out
    }
    if (lane) {
      const ahead = this.inFront(a, lane)
      if (ahead && (!a.nudge || waits(ahead) || a.still < 8)) out.push([ahead.s - front(ahead) - nose, ahead.speed])
      if (a.goal?.stop && !a.hail && a.goal.lane === lane && a.s < a.goal.s + 3) out.push(this.stopAt(a.goal.s - a.s))
      if (!a.nudge) for (const o of this.busy) if (o !== a && !(o.lane === lane && o.s < a.s)) { const gap = this.gate(a, lane, o); if (gap > -1) out.push(this.stopAt(gap)) }
      const turn = a.next ?? a.wish
      if (!a.next && !(a.goal?.lane === lane && !a.hail && a.s < a.goal.s + 3)) out.push(this.stopAt(Math.max(0, lane.len - nose - this.zebra(a, lane))))
      if (turn && (!a.nudge || a.still < 8)) this.through(a, turn, lane.len - a.s, out)
    } else if (a.turn && (!a.nudge || a.still < 8)) this.through(a, a.turn, -a.s, out)
    return out
  }
  /** Frena en la línea, antes de la senda peatonal; si ya la pisó, sigue hasta la esquina. */
  private zebra(a: Auto, lane: Lane): number {
    return lane.way.cutOut < 3 || lane.len < 30 || called(a) || lane.len - a.s - front(a) < ZEBRA - 1.5 ? 0 : ZEBRA
  }
  /** Metros hasta donde hay que esperar a uno que estaciona en esta cuadra. */
  private gate(a: Auto, lane: Lane, o: Auto): number {
    const { way } = lane
    if (o.slot!.edge !== way.edge.id) return -Infinity
    const side = this.roads.city.onEdge(way.edge, o.slot!.x, o.slot!.z).side * way.dir
    return Math.abs(side - way.lanes[lane.index]) < 6.2 ? (o.lane && o.s > o.dest!.s + 1 ? o.dest!.s - 3.5 : this.roads.along(way, o.slot!) - 2.2) - o.dims.len / 2 - a.s - front(a) : -Infinity
  }
  /** `base`: metros desde el centro del auto hasta el principio de la curva. */
  private through(a: Auto, turn: Turn, base: number, out: [number, number][]) {
    for (const { auto: o, turn: other } of this.atNode.get(turn.node) ?? []) {
      if (o === a || o.turn !== other || other.from !== turn.from || o.s + base <= 0) continue
      const tail = o.s - front(o)
      const q = turn.at(Math.min(o.s, turn.len))
      if (other === turn || tail < 5 || Math.hypot(q.x - o.x, q.z - o.z) < 2.7) out.push([base + tail - front(a), o.speed])
    }
    const last = this.onLane.get(turn.to)?.[0]
    if (last && last !== a) out.push([base + turn.len + last.s - front(last) - front(a), last.speed])
  }

  /** Autos sueltos y gente sobre el camino que viene. */
  private obstacles(a: Auto): number {
    const reach = 3 + a.speed * 1.4 + (a.speed * a.speed) / 5
    const far = reach + 8
    const [fx, fz] = [Math.sin(a.heading), Math.cos(a.heading)]
    const ahead = (p: Vec2, back: number) => { const [dx, dz] = [p.x - a.x, p.z - a.z]; return dx * dx + dz * dz < far * far && dx * fx + dz * fz > -back }
    // Fuera del carril no hay fila que respetar: mira a todos.
    const pool = a.nudge ? this.movers.filter(waits) : a.move ? this.movers : a.lane ? [...this.loose, ...this.beside(a.lane)] : this.loose
    const cars = pool.filter((o) => o !== a && ahead(o, 1) && !(o.state === 'sale' && o.aside && o.s < 0.3)).map((o) => ({ box: o.box(), pad: o.state === 'listo' ? 0.12 : a.stuck > 2 || o.stuck > 2 ? 0.05 : 0.3 }))
    if (!a.move) for (const o of pool) if (o !== a && o.state === 'sale' && o.move && !o.hold && o.s > 1.2 && ahead(o, 1)) {
      const p = o.move.at(Math.min(o.move.len, o.s + 1.5 + o.speed))
      cars.push({ box: { ...o.box(), x: p.x, z: p.z, heading: p.heading }, pad: 0.2 })
    }
    const folk = a.nudge ? [] : this.people.filter((p) => ahead(p, 0))
    const shy = a.stuck > 1.2 ? 0.1 : 0.5
    if (!cars.length && !folk.length) return Infinity
    const wide = a.dims.width / 2
    for (let d = front(a) + 0.2; d < front(a) + reach; d += 0.7) {
      const p = this.at(a, d)
      const blocked = cars.some(({ box, pad }) => nearBox(box, p.x, p.z, wide + pad)) || folk.some((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < (wide + shy) ** 2)
      // El que ya está parado se arrima de a poco: si no, dos se esperan para siempre.
      if (blocked) return this.idm(a, d - front(a) - 0.1 + (d < front(a) + 0.5 ? 0 : a.move ? 1.4 : Math.min(1.4, a.stuck * 0.4)), 0)
    }
    return Infinity
  }

  /** Los que ya doblan desde los otros carriles de la misma mano. */
  private beside(lane: Lane): Auto[] {
    return (this.atNode.get(lane.way.to) ?? []).filter(({ auto, turn }) => auto.turn === turn && turn.from !== lane && turn.from.way === lane.way).map((h) => h.auto)
  }
  /** Pide paso en la esquina cuando está por llegar. */
  private ask(a: Auto, lane: Lane, t: number) {
    a.wish ??= this.choose(a, lane)
    const gap = lane.len - a.s - front(a)
    if (a.next) {
      const late = a.speed < 0.6 && !this.green(a, lane, t, gap)
      const polite = !called(a) && !this.flush.has(lane) && gap > (a.speed * a.speed) / 8 + 1 && this.urgent(lane, a.next)
      if (gap > 0.3 && !a.nudge && (late || polite)) a.next = null
      return
    }
    if (!a.wish || gap > Math.max(called(a) ? 30 : 8, (a.speed * a.speed) / 3.2 + 4) || (a.goal?.lane === lane && a.s < a.goal.s + 3)) return
    const first = this.inFront(a, lane)
    if (first && !first.next && !a.nudge) return
    if (this.green(a, lane, t, gap) && (this.free(a, a.wish) || (a.nudge > 0 && this.holders(a.wish).every((o) => o === a || o.speed < 1))) && (called(a) || a.nudge > 0 || this.flush.has(lane) || (!this.yields(a, lane) && !this.courtesy(a, lane, a.wish, t)))) {
      a.next = a.wish
      a.nudge = a.still = 0
      this.put(this.atNode, a.next.node, { auto: a, turn: a.next })
    }
  }
  private green(a: Auto, lane: Lane, t: number, gap: number): boolean {
    const { way } = lane
    if (!hasLights(this.roads.city, way.to) || a.hail === 'patrulla' || this.flush.has(lane) || called(a)) return true
    const c = lightPhase(this.roads.city, way.to, way.edge, t)
    return c === 'verde' || (c === 'amarillo' && gap < (a.speed * a.speed) / 6.5)
  }
  private free(a: Auto, turn: Turn): boolean {
    const taken = (this.atNode.get(turn.node) ?? []).some((h) => h.auto !== a && ((h.turn.from !== turn.from && h.turn.from.way === turn.from.way && Math.max(a.dims.len, h.auto.dims.len) > 6) || (this.roads.clash(turn, h.turn) && this.crossing(h.auto, h.turn, turn))))
    if (this.busy.some((o) => o !== a && (o.loose || o.goal?.stop) && (passes(turn, o.box()) || passes(turn, roomAt(o.slot!))))) return false
    if (a.dims.len > 6 && a.stuck < 4 && this.flanked(a, turn.from)) return false
    return !taken && this.fits(a, turn) && !this.cuts(a, turn)
  }
  /** Un colectivo que dobla barre el carril de al lado: espera a que no haya nadie pegado. */
  private flanked(a: Auto, lane: Lane): boolean {
    return lane.way.lanes.some((_, i) => i !== lane.index && this.on(this.roads.lane(lane.way, i)).some((o) => Math.abs(o.s - a.s) < front(a) + 6))
  }
  /** ¿Al que está cruzando todavía le falta pasar por esta curva? */
  private crossing(o: Auto, his: Turn, mine: Turn): boolean {
    if (o.turn !== his && o.clearing !== his) return true
    const tail = (o.turn === his ? 0 : his.len) + o.s - front(o) - 1
    for (let s = Math.max(0, tail); s <= his.len; s += 1) { const p = his.at(s); if (mine.pts.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 2.6)) return true }
    return false
  }
  /** En una esquina torcida, la curva puede pasar por la trompa del que espera al lado. */
  private cuts(a: Auto, turn: Turn): boolean {
    const { way } = turn.from
    return way.lanes.some((_, i) => {
      const l = this.roads.lane(way, i)
      const o = l === turn.from ? null : this.onLane.get(l)?.at(-1)
      return !!o && !o.next && l.len - o.s < 14 && turn.pts.some((p) => nearBox(o.box(0.2), p.x, p.z, a.dims.width / 2))
    })
  }
  /** ¿Entra del otro lado sin quedar cruzado en la esquina? */
  private fits(a: Auto, turn: Turn): boolean {
    let need = a.dims.len + 1.6
    for (const h of this.atNode.get(turn.node) ?? []) {
      if (h.auto !== a && h.turn.to === turn.to && h.auto.lane !== turn.to) need += h.auto.dims.len + 1.6
    }
    const last = this.onLane.get(turn.to)?.[0]
    if (last && last.s - front(last) < need) return false
    return !this.loose.some((o) => { const q = turn.at(turn.len); return Math.hypot(o.x - q.x, o.z - q.z) < 5 })
  }
  /** Sin semáforo pasa primero el que viene por la calle más ancha. */
  private yields(a: Auto, lane: Lane): boolean {
    if (hasLights(this.roads.city, lane.way.to) || a.stuck > 5) return false
    for (const [l, list] of this.onLane) {
      if (l.way.to !== lane.way.to || l.way === lane.way || l.way.edge.width < lane.way.edge.width * 1.25) continue
      const o = list[list.length - 1]
      if (o.speed > 2 && l.len - o.s < 4 + o.speed * 2.2) return true
    }
    return false
  }
  /** Hay uno que llamaron, la fila que lo tapa o uno que ya esperó demasiado, esperando para cruzarse con esta curva. */
  private urgent(lane: Lane, turn: Turn): boolean {
    for (const [l, list] of this.onLane) {
      const o = list[list.length - 1]
      if (l.way.to === lane.way.to && l !== lane && (called(o) || this.flush.has(l) || o.nudge > 0) && !o.next && o.wish && l.len - o.s < 32 && this.roads.clash(turn, o.wish)) return true
    }
    return false
  }
  /** Al que espera hace rato en la esquina se le da paso, si tiene lugar para salir. */
  private courtesy(a: Auto, lane: Lane, turn: Turn, t: number): boolean {
    if (this.urgent(lane, turn)) return true
    for (const [l, list] of this.onLane) {
      if (l.way.to !== lane.way.to || l === lane) continue
      const o = list[list.length - 1]
      if (o.stuck < 5 || o.stuck < a.stuck + 1 || !o.wish || o.next || !this.roads.clash(turn, o.wish)) continue
      if (this.fits(o, o.wish) && this.green(o, l, t, 0)) return true
    }
    return false
  }
  private choose(a: Auto, lane: Lane): Turn | null {
    const next = a.route[0]
    if (next && next.from === lane) { a.route.shift(); return next }
    a.route = []
    const list = this.roads.options(lane)
    if (!list.length) return null
    const score = (l: Lane) => {
      if (this.crowded(l.way.edge.id, 2)) return 9
      const same = l.way.edge.street === lane.way.edge.street ? 0.6 : 0
      return -(same + Math.min(1, l.way.edge.width / 30) + this.rng() * 1.3)
    }
    const best = list.map((l) => [score(l), l] as const).sort((p, q) => p[0] - q[0])[0][1]
    return this.roads.turn(lane, best)
  }

  private advance(a: Auto) {
    if (a.clearing && a.lane && a.s > a.dims.len / 2 + 0.6) a.clearing = null
    if (a.goal && a.lane === a.goal.lane && a.s >= a.goal.s - 0.7 && a.s < a.goal.s + 3) {
      if (a.goal.go()) { a.goal = null; return }
      a.goal.stop = true
    }
    const track = a.track!
    if (a.s < track.len - (a.move ? 0.03 : 0)) return
    if (a.move) { const done = a.arrive; a.arrive = null; done?.(); return }
    if (a.lane) {
      if (!a.next) { a.s = track.len; return }
      a.s -= track.len
      this.enter(a, track)
      a.turn = a.next
      a.next = a.wish = null
      a.lane = null
    } else {
      a.s -= track.len
      this.enter(a, track)
      a.lane = a.turn!.to
      a.clearing = a.turn
      a.turn = null
    }
  }
  private enter(a: Auto, left: Track) { a.past = [left, ...a.past].slice(0, 3) }

  /** Punto del camino a `d` metros del centro del auto. */
  private at(a: Auto, d: number): Pt {
    let s = a.s + d
    let track = a.track!
    for (const p of s < 0 ? a.past : []) { track = p; s += p.len; if (s >= 0) break }
    if (a.move) return track.at(s)
    const ahead: Track[] = a.turn ? [a.turn.to] : a.next ? [a.next, a.next.to] : []
    for (const n of ahead) { if (s <= track.len) break; s -= track.len; track = n }
    return track.at(s)
  }
  /** El eje de adelante y el de atrás van por el camino: la cola corta las curvas como en la calle. */
  pose(a: Auto) {
    const { axle, wheelbase } = a.dims
    const [f, r] = [this.at(a, wheelbase - axle), this.at(a, -axle)]
    a.heading = Math.atan2(f.x - r.x, f.z - r.z)
    a.x = r.x + Math.sin(a.heading) * axle
    a.z = r.z + Math.cos(a.heading) * axle
  }
  /** Se pasó del lugar por poco: vuelve marcha atrás, como cualquiera, cuando no viene nadie. */
  private missed(a: Auto): boolean {
    const g = a.goal
    return !!g && !a.next && a.lane === g.lane && a.s >= g.s + 3 && a.s <= g.s + REWIND && a.state === 'llega' && !a.hail
  }
  private canBack(a: Auto): boolean {
    const g = a.goal!
    const tail = [1, 2.5, 4].map((d) => this.at(a, -front(a) - d))
    return this.isClear(g.lane, g.s, front(a) - 2.5, a.s - g.s, a) && !this.loose.some((o) => { const b = o.box(0.3); return tail.some((p) => nearBox(b, p.x, p.z, a.dims.width / 2)) })
  }
  private halt(a: Auto, dt: number) {
    a.speed -= Math.sign(a.speed) * Math.min(Math.abs(a.speed), HARD * dt)
    a.s += a.speed * dt
    this.pose(a)
  }
  private rewind(a: Auto, dt: number) {
    const want = -Math.max(1.5, Math.min(6.5, Math.sqrt(5 * Math.max(0, a.s - a.goal!.s))))
    a.speed += Math.max(-6 * dt, Math.min(6 * dt, want - a.speed))
    a.s += a.speed * dt
    this.advance(a)
    if (a.track) this.pose(a)
  }
  private back(a: Auto, dt: number) {
    a.speed += (-0.9 - a.speed) * Math.min(1, dt * 3)
    const d = Math.min(a.backing, -a.speed * dt)
    a.x -= Math.sin(a.heading) * d
    a.z -= Math.cos(a.heading) * d
    a.backing -= d
    if (a.backing < 0.01) { a.backing = 0; a.speed = 0 }
  }
}
