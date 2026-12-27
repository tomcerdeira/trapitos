import type { CarKind, Rng } from '../rules'
import { pick, seeded } from '../rules'
import { SABOR, type Sorpresa } from '../sabor'
import { RARE, type Rare, vignette } from './vignettes'
import type { Cuadra, World } from './world'

type Kind = 'lluvia' | 'apagon' | 'gol' | 'dolar' | 'filmando' | 'limo' | 'campeones' | 'ufo' | 'barrio'
interface Encounter { title: string; sub: string; seconds: number; car?: CarKind }
const ALL: Record<Exclude<Kind, 'barrio'>, Encounter> = {
  lluvia: { title: 'Se largó', sub: 'Bajo la lluvia pagan 30% más', seconds: 95 },
  apagon: { title: 'Se cortó la luz', sub: 'Edesur, siempre presente', seconds: 32 },
  gol: { title: '¡GOOOOL!', sub: 'Propinas x3 mientras dure el festejo', seconds: 26 },
  dolar: { title: 'Subió el dólar', sub: 'Remarcás todo: +25%', seconds: 9999 },
  filmando: { title: 'Te están filmando', sub: 'Clavá el próximo y pagan x4', seconds: 70 },
  limo: { title: 'Cayó la quinceañera', sub: 'Es larguísima. Silbale', seconds: 80, car: 'limo' },
  campeones: { title: '¡Llegó el micro de los campeones!', sub: 'No lo rayes. Silbale', seconds: 90, car: 'bus' },
  ufo: { title: 'Eso no es un auto', sub: 'Silbale igual', seconds: 90, car: 'ufo' },
}

const QUIET = 30

export class Encounters {
  private on = new Map<Kind, number>()
  private bag: Kind[] = []
  private next: number
  private night = false
  private local: Sorpresa
  private scene: ReturnType<typeof vignette> | null = null
  private rare: Rare | null = null
  private rareIn = 0
  private rareLeft = 0
  private readonly wet: boolean
  special: CarKind | null = null
  private here(k: Kind): boolean { const { car } = this.info(k); return !car || this.w.traffic.has(car) }
  private info(k: Kind): Encounter { return k === 'barrio' ? this.local : ALL[k] }

  constructor(private w: World, private rng: Rng, level: number, firstDay: boolean, private home: Cuadra) {
    this.local = SABOR[home.barrio.id].sorpresa
    this.wet = home.barrio.id === 'madero'
    if (this.wet) w.look.env.weather = 'mojado'
    const ambient = seeded(w.save.day * 3989 + home.edge.id)
    if (!firstDay && ambient() < 0.65) {
      this.rare = pick(ambient, Object.keys(RARE) as Rare[])
      this.rareIn = 145 + ambient() * 85
    }
    this.next = firstDay ? 75 : 40
    this.night = firstDay
    this.bag = firstDay ? ['gol', 'lluvia'] : (['lluvia', 'gol', 'apagon', 'dolar', 'filmando', 'limo', ...(level > 3 ? ['campeones'] : [])] as Kind[]).sort(() => rng() - 0.5)
    this.bag.unshift('barrio')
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
    if (!this.night && this.here('ufo') && this.w.look.env.hours > 21.5) { this.night = true; this.start('ufo'); return }
    if ((this.next -= dt) > 0) return
    this.next = 55 + this.rng() * 30
    const k = this.bag.find((k) => this.here(k))
    if (!k) return
    this.bag = this.bag.filter((other) => other !== k)
    this.start(k)
  }
  private startRare(kind: Rare) {
    this.closeScene()
    this.rare = null
    this.rareLeft = 24
    this.scene = vignette(this.w, this.home, kind)
    const [title, sub] = RARE[kind]
    this.w.hud.shout(title, 'neutro', sub)
    this.w.sound.play('aviso')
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
    hud.shout(e.title, 'neutro', e.sub)
    if (k === 'barrio') {
      this.closeScene()
      this.scene = vignette(this.w, this.home, this.home.barrio.id)
    }
    if (e.car) this.special = e.car
    if (k === 'lluvia') { look.env.weather = 'lluvia'; look.env.flash(); sound.play('trueno', undefined, 0.8) }
    else if (k === 'apagon') { look.env.setPower(false); sound.play('apagon') }
    else if (k === 'gol') { sound.play('gol'); rig.shake(0.4) }
    else if (k === 'ufo') { sound.play('ovni'); look.env.flash() }
    else if (k === 'dolar') sound.play('caja')
    else if (k === 'filmando') { sound.play('obturador'); sound.play('aviso', undefined, undefined, 0.3) }
    else if (k === 'limo') sound.play('bocinaLimo')
    else if (k === 'campeones') { sound.play('corneta'); sound.play('cantito', undefined, undefined, 1.2) }
    else sound.play('aviso')
  }
  private stop(k: Kind) {
    this.on.delete(k)
    if (k === 'barrio') this.closeScene()
    if (k === 'lluvia') this.w.look.env.weather = this.wet ? 'mojado' : 'nublado'
    if (k === 'apagon') this.w.look.env.setPower(true)
    const { car } = this.info(k)
    if (car && this.special === car) this.special = null
  }
  boost(perfect: boolean): number {
    let k = 1
    if (this.on.has('lluvia')) k *= 1.3
    if (this.on.has('gol')) k *= 3
    if (this.on.has('barrio')) k *= this.local.boost
    if (this.on.has('dolar')) k *= 1.25
    if (perfect && this.on.has('filmando')) { k *= 4; this.stop('filmando') }
    return k
  }
  takeSpecial(): CarKind | null { const s = this.special; this.special = null; return s }
  clear(): void { this.closeScene(); this.rare = null; for (const k of [...this.on.keys()]) this.stop(k); this.w.look.env.weather = 'claro' }
}

export const wantsValet = (rng: Rng, kind: CarKind): boolean => !['limo', 'bus', 'ufo', 'flete'].includes(kind) && rng() < 0.22
export const thanks = (rng: Rng, local: readonly string[]): string => pick(rng, [...local, 'Impecable, maestro. Tomá.', 'Ni un rayón. Crack.', 'Gracias, jefe. Hasta mañana.', 'Está más limpio que cuando lo dejé.'])
