import type { CarKind, Rng } from '../rules'
import { frescos, marcar, seeded, shuffled } from '../rules'
import { SABOR, type Sorpresa } from '../sabor'
import { RARE, type Rare, vignette } from './vignettes'
import { type Ritmo, between } from './ritmo'
import type { Cuadra, World } from './world'

type Kind = 'lluvia' | 'gol' | 'filmando' | 'limo' | 'campeones' | 'ufo' | 'barrio'
interface Encounter { title: string; sub: string; seconds: number; car?: CarKind }
const ALL: Record<Exclude<Kind, 'barrio'>, Encounter> = {
  lluvia: { title: 'Se largó', sub: 'Bajo la lluvia pagan 30% más', seconds: 95 },
  gol: { title: '¡GOOOOL!', sub: 'Propinas x3 mientras dure el festejo', seconds: 26 },
  filmando: { title: 'Te están filmando', sub: 'Clavá el próximo y pagan x4', seconds: 70 },
  limo: { title: 'Cayó la quinceañera', sub: 'Es larguísima. Silbale', seconds: 80, car: 'limo' },
  campeones: { title: '¡Llegó el micro de los campeones!', sub: 'No lo rayes. Silbale', seconds: 90, car: 'bus' },
  ufo: { title: 'Eso no es un auto', sub: 'Silbale igual', seconds: 90, car: 'ufo' },
}

const QUIET = 30
const CHANCE = { barrio: 0.6, limo: 0.33, campeones: 0.17 }
const UFO_CHANCE = 0.1
const COMMON_CHANCE = 0.55
const FIRST_WAIT = [20, 70] as const
const surpriseId = (s: Sorpresa): string => `sorpresa/${s.title}`
const sceneId = (r: Rare): string => `escena/${r}`

export class Encounters {
  private on = new Map<Kind, number>()
  private bag: Kind[] = []
  private next: number
  private night = false
  private local: Sorpresa
  private scene: ReturnType<typeof vignette> | null = null
  private kept: readonly Kind[] = []
  private rare: Rare | null = null
  private rareIn = 0
  private rareLeft = 0
  private readonly wet: boolean
  special: CarKind | null = null
  get showing(): boolean { return this.on.has('barrio') || !!this.special }
  private here(k: Kind): boolean { const { car } = this.info(k); return !car || this.w.traffic.has(car) }
  private id(k: Kind): string { return k === 'barrio' ? `calle/${this.home.barrio.id}` : `calle/${k}` }
  private info(k: Kind): Encounter { return k === 'barrio' ? this.local : ALL[k] }

  constructor(private w: World, private rng: Rng, level: number, firstDay: boolean, private home: Cuadra, private ritmo: Ritmo) {
    this.local = frescos(w.save, shuffled(rng, SABOR[home.barrio.id].sorpresas), surpriseId)[0]
    this.wet = home.barrio.id === 'madero'
    if (this.wet) w.look.env.weather = 'mojado'
    const ambient = seeded(w.save.day * 3989 + home.edge.id)
    if (!firstDay && ambient() < 0.65) {
      this.rare = frescos(w.save, shuffled(ambient, RARE), sceneId)[0]
      this.rareIn = 145 + ambient() * 85
    }
    this.next = firstDay ? 75 : between(rng, FIRST_WAIT)
    const recent = (k: Kind) => (w.save.memoria?.[this.id(k)] ?? -1) >= w.save.day - 1
    this.night = firstDay || recent('ufo') || rng() >= UFO_CHANCE
    if (!this.night) ritmo.keep()
    this.kept = firstDay ? [] : (['barrio', 'limo', 'campeones'] as const).filter((k) => !recent(k) && rng() < CHANCE[k] && (k !== 'campeones' || level > 3))
    for (const _ of this.kept) ritmo.keep()
    const [common] = frescos(w.save, shuffled(rng, ['lluvia', 'filmando'] as const), (k) => this.id(k))
    this.bag = firstDay ? ['barrio', 'lluvia'] : shuffled(rng, rng() < COMMON_CHANCE ? [...this.kept, common] : this.kept)
  }

  update(dt: number, busy: boolean): void {
    for (const [k, left] of this.on) if (left - dt > 0) this.on.set(k, left - dt); else this.stop(k)
    this.scene?.update(dt)
    if (this.rare) this.rareIn -= dt
    if (busy) return
    if (this.rareLeft > 0 && (this.rareLeft -= dt) <= 0) this.closeScene()
    if (this.rare && this.rareIn <= 0 && !this.scene) {
      this.startRare(this.rare)
      return
    }
    if (this.rareLeft > 0) { this.next -= dt; return }
    if (!this.night && this.here('ufo') && this.w.look.env.hours > 21.5 && this.ritmo.calm) { this.night = true; this.ritmo.startKept(); this.start('ufo'); return }
    if ((this.next -= dt) > 0) return
    const k = this.bag.find((k) => this.here(k) && (this.kept.includes(k) ? this.ritmo.calm : this.ritmo.open))
    if (!k) return
    this.next = 55 + this.rng() * 30
    this.bag = this.bag.filter((other) => other !== k)
    if (this.kept.includes(k)) this.ritmo.startKept(); else this.ritmo.start()
    this.start(k)
  }
  private startRare(kind: Rare) {
    this.closeScene()
    this.rare = null
    this.rareLeft = 24
    this.scene = vignette(this.w, this.home, kind)
    this.w.update(marcar(this.w.save, sceneId(kind)))
  }
  private closeScene() {
    this.scene?.close()
    this.scene = null
    this.rareLeft = 0
  }
  gol(): void { this.start('gol') }
  limo(): void { this.start('limo'); this.on.set('limo', Infinity); this.next = Math.max(this.next, QUIET) }
  private start(k: Kind) {
    const e = this.info(k)
    const { look, sound, hud, rig } = this.w
    this.on.set(k, e.seconds)
    this.w.update(marcar(this.w.save, this.id(k)))
    hud.shout(e.title, 'neutro', e.sub)
    if (k === 'barrio') {
      this.w.update(marcar(this.w.save, surpriseId(this.local)))
      this.closeScene()
      this.scene = vignette(this.w, this.home, this.local.scene ?? this.home.barrio.id)
    }
    if (e.car) this.special = e.car
    if (k === 'lluvia') { look.env.weather = 'lluvia'; look.env.flash(); sound.play('trueno', undefined, 0.8) }
    else if (k === 'gol') { sound.play('gol'); rig.shake(0.4) }
    else if (k === 'ufo') { sound.play('ovni'); look.env.flash() }
    else if (k === 'filmando') { sound.play('obturador'); sound.play('aviso', undefined, undefined, 0.3) }
    else if (k === 'limo') sound.play('bocinaLimo')
    else if (k === 'campeones') { sound.play('corneta'); sound.play('cantito', undefined, undefined, 1.2) }
    else sound.play('aviso')
  }
  private stop(k: Kind) {
    this.on.delete(k)
    if (k === 'barrio') this.closeScene()
    if (k === 'lluvia') this.w.look.env.weather = this.wet ? 'mojado' : 'nublado'
    const { car } = this.info(k)
    if (car && this.special === car) this.special = null
  }
  boost(perfect: boolean): number {
    let k = 1
    if (this.on.has('lluvia')) k *= 1.3
    if (this.on.has('gol')) k *= 3
    if (this.on.has('barrio')) k *= this.local.boost
    if (perfect && this.on.has('filmando')) { k *= 4; this.stop('filmando') }
    return k
  }
  takeSpecial(): CarKind | null { const s = this.special; this.special = null; return s }
  clear(): void { this.closeScene(); this.rare = null; for (const k of [...this.on.keys()]) this.stop(k); this.w.look.env.weather = 'claro' }
}

export const wantsValet = (rng: Rng, kind: CarKind): boolean => !['limo', 'bus', 'ufo', 'flete'].includes(kind) && rng() < 0.22
