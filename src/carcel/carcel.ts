import * as THREE from 'three'
import type { Car } from '../cars/types'
import type { Frame, Glow, Vec2 } from '../core/types'
import { U } from '../core/uniforms'
import deck from '../hud/baraja.webp?url'
import type { HudState } from '../hud/types'
import { ayudaPara, traeFianza, trapito, traicionado, visito } from '../imperio'
import { angleTo, clearLine, damp, overlaps } from '../people/solid'
import type { Gesture, Npc } from '../people/types'
import { barrioById, plata, type BarrioId } from '../rules'
import { type World, near } from '../play/world'
import { Celda, SPOTS, TABLE, at, point } from './celda'
import { Partida } from './partida'
import { vista } from './vista'

export type Salida = 'fianza' | 'visita' | 'truco' | 'noche'
export interface Arresto { patrol: Car; cops: Npc[]; bail: number; barrio: BarrioId; pay(money: number): void }
interface Stage { build(root: THREE.Object3D): void; snap(): void; home(): void }
interface Beat { seconds: number; on?(): void; go?(t: number, k: number): void }
type Shot = { pos: THREE.Vector3; look: THREE.Vector3; fov: number }

const NIGHT = 22.5
const REACH = 1.15
const SKIP_AFTER = 0.8
const FAR = 14
const OVER_CARS = 2.5
const LOST = 1.5
const GUARD = 'El guardia'
const MATE = 'El Tuerto'
const LINES = [
  'Yo estoy por estacionar en doble fila. Hace seis años.', '¿Un mate? Es de anteayer, pero está lindo.', 'La de arriba es mía. La de abajo es de la rata.',
  'El guardia tiene precio. Todos tienen precio. Yo no, porque no me quiere nadie.', 'Una vez me escapé. Volví porque afuera estaba caro.',
]
const smooth = (k: number) => k * k * (3 - 2 * k)
const clamp = THREE.MathUtils.clamp
const at3 = (o: Vec2, x: number, y: number, z: number) => new THREE.Vector3(o.x + x, y, o.z + z)

/** From the handcuffs to the way out. While it runs, the day stands still. */
export class Carcel {
  private set: Celda | null = null
  private a: Arresto | null = null
  private done: ((s: Salida) => void) | null = null
  private beats: Beat[] = []
  private t = 0
  private started = false
  private shot: Shot = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40 }
  private pose: Gesture | null = null
  private guard: Npc | null = null
  private mate: Npc | null = null
  private visitor: Npc | null = null
  private called = false
  private played = false
  private game: Partida | null = null
  private line = 0
  private before = { hours: 0, weather: 'claro' as World['look']['env']['weather'], power: 1 }
  private free = false
  private arriving = false
  private rush = false
  private age = 0
  private dt = 0
  inside = false

  constructor(private w: World, private stage: Stage) {}

  /** The player can walk around the cell. */
  get playing(): boolean { return this.free }
  get glows(): Glow[] { return this.set!.glows() }
  boxes(x: number, z: number, r: number) { return this.inside ? this.set!.boxes(x, z, r) : [] }

  start(a: Arresto): Promise<Salida> {
    const { w } = this
    this.a = a
    this.called = this.played = this.free = this.inside = false
    this.arriving = true
    if (!this.set) { this.set = new Celda(); this.stage.build(this.set.root) }
    w.player.mode = 'quieto'
    w.hud.cine.open(true)
    w.hud.cine.film(true)
    w.rig.film((v) => { v.pos.copy(this.shot.pos); v.look.copy(this.shot.look); v.fov = this.shot.fov * this.widen; v.roll = 0 })
    this.run([...this.arrest(a), ...this.ride(a), ...this.booking(), ...this.lockUp()])
    return new Promise((r) => { this.done = r })
  }
  private run(beats: Beat[]) { this.beats = beats; this.t = this.age = 0; this.started = this.rush = false }
  /** The way in goes straight to the cell. Any other film goes to its next shot, so what they say is always seen. */
  skip() {
    if (this.free || !this.beats.length || this.age < SKIP_AFTER) return
    if (!this.arriving) { this.rush = true; return }
    this.enter()
    this.lock()
  }

  update(f: Frame) {
    const { w } = this
    this.age += f.dt
    this.dt = f.dt
    let left = f.dt
    while (this.beats.length) {
      const [b] = this.beats
      if (!this.started) { this.started = true; b.on?.() }
      if (this.beats[0] !== b) continue
      this.t = this.rush ? b.seconds : this.t + left
      b.go?.(Math.min(this.t, b.seconds), clamp(this.t / b.seconds, 0, 1))
      if (this.t < b.seconds) break
      left = this.t - b.seconds
      if (this.rush) { this.rush = false; this.age = 0 }
      this.beats.shift()
      this.t = 0
      this.started = false
    }
    if (this.pose) w.player.gesture(this.pose)
    if (!this.inside) return
    this.set!.update(f.dt)
    if (!this.free) return
    if (this.game) { this.sit(); return this.game.update(f.dt) }
    this.watch()
    if (w.hud.open) return
    const here = this.spot
    if (here !== 'mate') w.player.face(null)
    if (!w.input.pressed('usar')) return
    if (here === 'reja') void this.bargain()
    else if (here === 'cama') void this.sleep()
    else if (here === 'mate') void (this.played ? this.chat() : this.invite())
  }

  // --- The street ---

  private arrest({ patrol, cops }: Arresto): Beat[] {
    const { w, shot } = this
    const { pos } = w.player
    const e = w.city.nearestEdge(pos.x, pos.z)!
    const road = w.city.pointOn(e, w.city.onEdge(e, pos.x, pos.z).t)
    const out = Math.atan2(road.x - pos.x, road.z - pos.z)
    const cop = cops[0]
    const orbit = (turn: number, far: number, high: number, low: number) => {
      shot.pos.set(pos.x + Math.sin(out + turn) * far, pos.y + high, pos.z + Math.cos(out + turn) * far)
      shot.look.set(pos.x, pos.y + low, pos.z)
    }
    /** No wall and no parked car between the camera and the player. */
    const clear = (turn: number, far: number) => {
      const from = { x: pos.x + Math.sin(out + turn) * far, z: pos.z + Math.cos(out + turn) * far }
      const cars = w.traffic.boxesNear(pos.x, pos.z, far + 4)
      return [1, 0.7, 0.4].every((k) => !cars.some((b) => overlaps(b, pos.x + (from.x - pos.x) * k, pos.z + (from.z - pos.z) * k, 0.4))) && clearLine(w.city, from, pos, 0.3)
    }
    const from = (list: number[], far: number) => list.find((turn) => clear(turn, far) && clear(turn + 0.3, far))
    const wide = from([-0.5, 0.2, -1.1, 0.8, 1.25, -1.8, 1.5], 3.4)
    const close = from([0.75, 0.4, -1.1, 1.1, -0.6, 1.4, -1.7], 2.5)
    return [
      { seconds: 2.5, on: () => {
        w.sound.play('sirena', pos)
        w.sound.play('silba', pos, 2)
        w.rig.foe = cop
        w.crowd.landing = { x: pos.x + Math.sin(out + (wide ?? -0.5)) * 2.8, z: pos.z + Math.cos(out + (wide ?? -0.5)) * 2.8 }
        w.player.face(null)
        w.player.heading = out
        this.pose = 'manosArriba'
        w.hud.cine.title('Quedaste preso')
        const side = out + 0.95
        cops.forEach((c, i) => { const s = i ? -1 : 1; c.x = pos.x + Math.sin(out + 0.95 * s) * 1.5; c.z = pos.z + Math.cos(out + 0.95 * s) * 1.5; c.heading = side + Math.PI - (i ? 1.9 : 0); c.mood = 'habla' })
      }, go: (_, k) => { shot.fov = 44; orbit((wide ?? -0.5) + k * 0.3, 3.4 - k * 0.7, wide === undefined ? OVER_CARS : 1.15, 1.25) } },
      { seconds: 2.1, on: () => {
        this.pose = 'esposado'
        w.hud.cine.title(null)
        w.sound.play('esposas', pos, undefined, 0.35)
        w.hud.cine.say('El oficial', '¿Este trapo es suyo? Queda secuestrado.')
        if (cop) { cop.x = pos.x - Math.sin(out) * 0.75 + Math.cos(out) * 0.35; cop.z = pos.z - Math.cos(out) * 0.75 - Math.sin(out) * 0.35; cop.heading = out }
      }, go: (_, k) => { shot.fov = 38; orbit((close ?? 0.75) + k * 0.3, 2.5, close === undefined ? OVER_CARS : 1.45, 1.3) } },
      { seconds: 0.01, on: () => { w.hud.cine.say('', null); if (near(patrol, pos) > FAR) w.traffic.bring(patrol, pos) } },
    ]
  }
  private ride({ patrol, cops }: Arresto): Beat[] {
    const { w, shot } = this
    let heading = patrol.heading
    const follow = (x: number, y: number, z: number, high = 0.9) => {
      heading += damp(0, angleTo(heading, patrol.heading), 5, this.dt)
      const [s, c] = [Math.sin(heading), Math.cos(heading)]
      w.player.pos.set(patrol.x, 0, patrol.z)
      shot.pos.set(patrol.x + c * x + s * z, y, patrol.z - s * x + c * z)
      w.city.collide(shot.pos, 0.3)
      shot.look.set(patrol.x, high, patrol.z)
      w.crowd.landing = { x: (shot.pos.x + patrol.x) / 2, z: (shot.pos.z + patrol.z) / 2 }
    }
    return [
      { seconds: 1.6, on: () => {
        this.pose = null
        w.rig.foe = w.crowd.landing = null
        for (const c of cops) w.crowd.remove(c)
        w.player.mode = 'manejar'
        heading = patrol.heading
        w.sound.play('puerta', patrol)
        w.sound.play('puerta', patrol, undefined, 0.45)
        w.sound.play('sirena', patrol, undefined, 0.9)
      }, go: (_, k) => { shot.fov = 40; follow(2.7, 0.75, 5.2 + k * 0.6) } },
      { seconds: 2.6, on: () => w.traffic.dismiss(patrol), go: (_, k) => { shot.fov = 46; follow(2.1 - k, 0.8, 7) } },
      { seconds: 2.4, on: () => w.sound.play('handy', patrol), go: () => { shot.fov = 42; follow(-3.6, 1.5, -1.5) } },
      { seconds: 2.8, on: () => { w.sound.play('sirena', patrol); follow(-1.7, 0.7, -6.5) }, go: (t, k) => { shot.fov = 40 - k * 8; w.player.pos.set(patrol.x, 0, patrol.z); shot.look.set(patrol.x, 0.9, patrol.z); w.hud.cine.dark(clamp((t - 2.3) / 0.5, 0, 1)) } },
    ]
  }

  // --- The station ---

  private enter() {
    if (this.inside) return
    const { w } = this
    const { patrol, cops } = this.a!
    w.rig.foe = w.crowd.landing = null
    for (const c of cops) w.crowd.remove(c)
    w.traffic.dismiss(patrol)
    const { env } = w.look
    this.before = { hours: env.hours, weather: env.weather, power: U.uPower.value }
    env.weather = 'claro'
    env.hours = NIGHT
    env.setPower(true)
    this.stage.snap()
    this.inside = true
    w.player.mode = 'quieto'
    w.hud.cine.say('', null)
    this.guard = w.crowd.spawn('policia', SPOTS.guard.x, SPOTS.guard.z)
    this.guard.heading = Math.PI + 0.5
    this.mate = w.crowd.spawn('mio', SPOTS.mate.x, SPOTS.mate.z, { model: 'm14', shirt: '#5d5a4a', pants: '#2b2d33', hair: '#8b8780' })
    this.mate.heading = -0.9
    this.mate.mood = 'toma'
    this.set!.gate = 1
    new Image().src = deck
  }
  private stand(p: Vec2, heading: number) { const { player } = this.w; player.stand(null); player.teleport(p.x, p.z, heading); player.pos.x = p.x; player.pos.z = p.z }

  private booking(): Beat[] {
    const { w, shot } = this
    const sign = (turn: number) => {
      const { pos } = w.player
      const o = this.set!.sign
      const local = pos.clone().sub(this.set!.root.position)
      o.position.set(local.x + Math.sin(turn) * 0.4, 1.17, local.z + Math.cos(turn) * 0.4)
      o.rotation.set(-0.1, turn, 0, 'YXZ')
      o.visible = true
    }
    const snapshot = () => { w.hud.cine.flash(); w.sound.play('obturador', w.player.pos) }
    let shots = 0
    const pose = (heading: number, far: number, seconds: number, line: string): Beat => ({
      seconds, on: () => { shots = 0; this.stand(SPOTS.photo, heading); this.pose = 'cartel'; sign(heading); w.hud.cine.say(GUARD, line) },
      go: (t, k) => {
        shot.fov = 34
        shot.pos.copy(point(-12, 1.5, 1.95 - far - k * 0.2))
        shot.look.copy(point(-12, 1.43, -0.9))
        if (!shots && t > seconds - 1.05) { shots++; snapshot() }
      },
    })
    return [
      { seconds: 1.7, on: () => { this.enter(); w.hud.cine.dark(1); w.hud.cine.title('Comisaría 24', barrioById(this.a!.barrio).name); this.stand(SPOTS.photo, 0); shot.pos.copy(point(-12, 1.5, 1.95)); shot.look.copy(point(-12, 1.43, -0.9)) } },
      { ...pose(0, 0, 2.5, 'Mirá al frente. Sin sonreír.'), on: () => { w.hud.cine.title(null); w.hud.cine.dark(0); shots = 0; this.pose = 'cartel'; sign(0); w.hud.cine.say(GUARD, 'Mirá al frente. Sin sonreír.') } },
      pose(Math.PI / 2, 0.35, 2.3, 'Ahora de perfil. Ese es tu lado bueno.'),
    ]
  }

  private lockUp(): Beat[] {
    const { w, shot } = this
    const set = () => this.set!
    return [
      { seconds: 2.3, on: () => {
        set().sign.visible = false
        w.hud.cine.say('', null)
        this.pose = 'esposado'
        this.stand(SPOTS.outside, Math.PI)
        w.player.stand(SPOTS.inside, undefined, 1.5)
      }, go: (_, k) => { shot.fov = 48; shot.pos.copy(point(-1.9 + k * 0.4, 1.35, 4.5)); shot.look.copy(point(1.1, 1.2, 1.6)) } },
      { seconds: 0.55, on: () => w.sound.play('reja', SPOTS.door), go: (_, k) => { set().gate = 1 - k * k } },
      { seconds: 1.9, on: () => { w.rig.shake(0.5); this.pose = null; w.hud.cine.title('En cana', 'Pagá la fianza o pasá la noche') }, go: (_, k) => { shot.fov = 40 - k * 3; shot.pos.copy(point(0.95, 1.45, 4.6 - k * 0.5)); shot.look.copy(point(1.28, 1.35, 0.9)) } },
      { seconds: 0.01, on: () => this.lock() },
    ]
  }
  /** The film is over: now the player moves. */
  private lock() {
    const { w } = this
    this.beats = []
    this.t = 0
    this.started = false
    this.pose = null
    this.set!.gate = 0
    this.set!.sign.visible = false
    this.stand(SPOTS.inside, Math.PI)
    w.hud.cine.title(null)
    w.hud.cine.say('', null)
    w.hud.cine.dark(0)
    w.hud.cine.film(false)
    w.player.mode = 'libre'
    this.free = true
    this.arriving = false
    this.watch(true)
  }

  // --- In the cell ---

  /** From the back wall, with the bars and the guard behind the player. */
  private watch(now = false) {
    const { shot, w } = this
    const p = w.player.pos
    const look = point(0, 1.05, 0)
    look.x += w.camera.aspect < 1 ? clamp(p.x - look.x, -1.6, 2) : 0.55 + clamp(p.x - look.x, -2, 2) * 0.35
    look.z += 1.1
    const from = point(-0.75, 2.5, -2.2)
    if (now) { shot.pos.copy(from); shot.look.copy(look) } else { const k = damp(0, 1, 3.7, this.dt); shot.pos.lerp(from, k); shot.look.lerp(look, k) }
    shot.fov = 66
  }
  private get spot(): 'reja' | 'cama' | 'mate' | null {
    const p = this.w.player.pos
    if (near(p, at(1.28, 1.6)) < REACH) return 'reja'
    if (near(p, SPOTS.bed) < REACH) return 'cama'
    return this.mate && near(p, this.mate) < REACH + 0.3 ? 'mate' : null
  }
  hud(): HudState {
    const { save } = this.w
    const label = { reja: 'Hablar con el guardia', cama: 'Dormir', mate: this.played ? 'Charlar' : 'Jugar al truco' }
    const here = this.free && !this.game ? this.spot : null
    return {
      money: save.money, today: 0, hours: this.before.hours, heat: 0, street: 'Comisaría 24', barrio: barrioById(this.a!.barrio).name, combo: 0, guide: null, phoneless: true,
      prompts: here ? [{ action: 'usar', label: label[here] }] : [], objective: this.game ? null : this.played ? 'Hablá con el guardia en la reja, o dormí en la cama' : 'Hablá con el guardia, jugá al truco con El Tuerto o dormí',
    }
  }

  private async bargain() {
    const { w } = this
    const { bail, pay } = this.a!
    const help = this.called ? null : ayudaPara(w.save)
    const rich = w.save.money >= bail
    const options = [...(rich ? [{ que: 'pagar', label: `Pagar ${plata(bail)}` }] : []), ...(help ? [{ que: 'llamar', label: `Llamar a ${trapito(help.quien).name}` }] : []), { que: 'nada', label: 'Volver a la celda' }]
    w.player.face(this.guard)
    const i = await w.hud.choice('Tu fianza', rich ? `Son ${plata(bail)}. Sin recibo.` : `Son ${plata(bail)}. No te alcanza.`, options.map((o) => o.label))
    w.player.face(null)
    if (!this.free) return
    const { que } = options[i]
    if (que === 'pagar') { pay(bail); w.sound.play('billete'); return this.release('fianza', GUARD, 'Un gusto hacer negocios.') }
    if (que !== 'llamar' || !help) return
    this.called = true
    const { name, look } = trapito(help.quien)
    const good = traeFianza(help.leal, Math.random)
    this.free = false
    w.player.mode = 'quieto'
    w.hud.cine.film(true)
    const wait: Beat = { seconds: 2, on: () => { w.sound.play('telefono'); w.hud.cine.title('Una hora después') }, go: (t) => w.hud.cine.dark(clamp(t / 0.4, 0, 1)) }
    if (!good) {
      const lost = Math.min(w.save.money, Math.round(bail / 200) * 100)
      return this.run([wait, { seconds: 3.4, on: () => {
        w.hud.cine.title(null)
        w.hud.cine.dark(0)
        w.update(traicionado(w.save, help))
        pay(lost)
        w.sound.play('mal')
        w.hud.cine.say(GUARD, lost ? `${name} pasó por tu casa, se llevó ${plata(lost)} y no vino.` : `${name} dijo que no te conoce.`)
      } }, { seconds: 0.01, on: () => this.lock() }])
    }
    this.run([wait, { seconds: 3.2, on: () => {
      w.hud.cine.title(null)
      w.hud.cine.dark(0)
      w.update(visito(w.save, help))
      this.visitor = w.crowd.spawn('mio', SPOTS.visit.x - 3.4, SPOTS.visit.z + 0.4, look)
      this.stand(at(1.28, 1.3), 0)
      w.hud.cine.say(name, 'Jefe, junté entre todos. Vámonos, que la cuadra está sola.')
    }, go: (_, k) => {
      const v = this.visitor!
      v.mood = w.crowd.goTo(v, SPOTS.visit, 2) ? 'habla' : 'camina'
      this.shot.fov = 42
      this.shot.pos.copy(point(2.1 - k * 0.2, 1.5, 5))
      this.shot.look.copy(point(0.7, 1.25, 2.5))
    } }, { seconds: 0.01, on: () => this.release('visita') }])
  }

  private chat() {
    const { w } = this
    w.hud.say(MATE, LINES[this.line++ % LINES.length], 4.5)
    w.player.face(this.mate)
    w.sound.play('mate', this.mate!, 1)
  }
  private async invite() {
    const { w } = this
    const { bail } = this.a!
    const more = Math.round((bail * LOST) / 100) * 100
    w.player.face(this.mate)
    const i = await w.hud.choice('Un truco con El Tuerto', `A dos manos. Si ganás, el guardia le debe un favor y salís gratis. Si perdés, tu fianza sube a ${plata(more)}.`, ['Jugar al truco', 'Charlar', 'Ahora no'])
    if (!this.free) return
    if (i === 1) return this.chat()
    if (i) return w.player.face(null)
    this.played = true
    w.player.mode = 'quieto'
    const mate = this.mate!
    this.cut(() => {
      this.set!.table.visible = true
      mate.mood = 'naipes'
      mate.heading = 0
      mate.x = SPOTS.mate.x + TABLE.x
      mate.z = SPOTS.mate.z
      this.stand(at3(SPOTS.mate, -0.9, 0, 2.1), 2.7)
      this.sit()
    }, () => { this.game = this.match(more) })
  }
  private get widen() { return this.w.camera.aspect < 0.8 ? 1.45 : 1 }
  private sit() {
    const { shot, w } = this
    const { fov, up, back, pitch } = vista(w.camera.aspect)
    shot.fov = fov / this.widen
    shot.pos.copy(at3(SPOTS.mate, TABLE.x, TABLE.y + up, TABLE.z + back))
    shot.look.copy(shot.pos).add(new THREE.Vector3(0, -Math.sin(pitch), -Math.cos(pitch)))
  }
  /** Black for a moment, so nobody sees them sit down or stand up. */
  private cut(behind: () => void, then: () => void) {
    const { cine } = this.w.hud
    this.free = false
    this.run([
      { seconds: 0.2, go: (_, k) => cine.dark(k) }, { seconds: 0.5, on: behind },
      { seconds: 0.35, on: () => { this.free = true; then() }, go: (_, k) => cine.dark(1 - k) },
    ])
  }
  private match(more: number): Partida {
    const { w } = this
    return new Partida(w.hud.mesa, {
      deal: () => w.sound.play('reparte'),
      say: (_, loud) => { if (loud) { w.sound.play('mesazo'); w.rig.shake(0.35) } },
      card: () => w.sound.play('carta'),
      point: (won) => w.sound.play(won ? 'bien' : 'mal'),
    }, (won) => {
      if (won) { this.leaveTable(); return this.release('truco', MATE, 'Bien jugado. Abrile, que me debés una.') }
      this.a = { ...this.a!, bail: more }
      this.cut(() => { this.leaveTable(); this.watch(true) }, () => {
        w.player.mode = 'libre'
        w.hud.say(MATE, `Perdiste, pibe. Ahora tu fianza es de ${plata(more)}.`, 5)
      })
    })
  }

  private leaveTable() {
    this.game = null
    this.w.player.face(null)
    this.set!.table.visible = false
    if (this.mate) { this.mate.mood = 'toma'; this.mate.heading = -0.9 }
  }

  private async sleep() {
    const { w } = this
    const i = await w.hud.choice('La cama de abajo', 'Si dormís acá, perdés lo que queda del día.', ['Dormir hasta mañana', 'Todavía no'])
    if (i || !this.free) return
    this.free = false
    w.player.mode = 'quieto'
    w.hud.cine.film(true)
    this.run([{ seconds: 2.6, on: () => w.hud.cine.title('Al otro día', 'La rata ronca'), go: (t) => w.hud.cine.dark(clamp(t / 0.8, 0, 1)) }, { seconds: 0.01, on: () => this.release('noche') }])
  }

  private release(how: Salida, who = '', line: string | null = null) {
    const { w, shot } = this
    this.free = false
    w.player.mode = 'quieto'
    w.hud.cine.film(true)
    w.hud.cine.say(who, line)
    const walk: Beat[] = [
      { seconds: 0.7, on: () => { w.sound.play('reja', SPOTS.door); this.stand(at(1.28, 1.3), 0) }, go: (_, k) => { this.set!.gate = smooth(k); shot.fov = 46; shot.pos.copy(point(-0.9, 1.4, 4.7)); shot.look.copy(point(1.25, 1.2, 1.9)) } },
      { seconds: 2, on: () => w.player.stand(SPOTS.outside, undefined, 1.8), go: (t) => w.hud.cine.dark(clamp((t - 1.5) / 0.5, 0, 1)) },
    ]
    this.run([...(how === 'noche' ? [] : walk), { seconds: 0.6, on: () => this.goHome() }, { seconds: 0.6, go: (_, k) => w.hud.cine.dark(1 - k) }, { seconds: 0.01, on: () => this.finish(how) }])
  }
  private goHome() {
    const { w } = this
    this.game?.close()
    this.leaveTable()
    const { env } = w.look
    for (const n of [this.guard, this.mate, this.visitor]) if (n) w.crowd.remove(n)
    this.guard = this.mate = this.visitor = null
    this.inside = false
    env.weather = this.before.weather
    env.hours = this.before.hours
    U.uPower.value = this.before.power
    w.player.stand(null)
    w.player.face(null)
    w.hud.cine.title(null)
    w.hud.cine.say('', null)
    this.stage.home()
    this.stage.snap()
    w.rig.follow(w.player)
  }
  /** Back to the title: nobody waits for the way out any more. */
  quit() {
    if (!this.inside) return
    this.beats = []
    this.free = false
    this.goHome()
    this.w.hud.cine.open(false)
  }
  private finish(how: Salida) {
    const { w, done } = this
    this.beats = []
    w.hud.cine.open(false)
    w.player.mode = 'libre'
    this.done = null
    done?.(how)
  }
}
