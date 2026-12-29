import { AUTORES } from '../autores'
import type { Car } from '../cars/types'
import type { Look } from '../people/wardrobe'
import { type Barrio, pick, plata } from '../rules'
import { Visitante } from './gente'
import type { World } from './world'

const FAFA = 'El Fafa'
const COST = 4000
const HELLO = ['Psst. Eh, vos, el del trapo.', 'Psst. Acá, atrás del árbol. Bueno, no hay árbol.', '¿Tenés un minuto? Yo tengo uno muy largo.', 'No me mires. Hacé como que te vendo medias.', 'Che, trapito. Vos no me viste.']
const AGAIN = [
  'Volviste. Yo sabía. Un minuto mareado, 50% más de propina. Después te saca la energía.',
  'Mi mejor cliente. Bueno, el único. Un minuto mareado, 50% más de propina. Después te saca la energía.',
  'La receta es la misma. Un minuto mareado, 50% más de propina. Después te saca la energía.',
  'Hoy está fresquita. Un minuto mareado, 50% más de propina. Después te saca la energía.',
]
const LOOK: Look = { model: 'm14', shirt: '#5b2a86', pants: '#e9e6de', tall: 1.02 }
const door = (c: Car) => ({ x: c.x + Math.cos(c.heading) * 1.7, z: c.z - Math.sin(c.heading) * 1.7 })

export class Transa extends Visitante {
  protected readonly kind = 'mision'
  protected readonly goal = 'Alguien raro quiere hablar con vos'
  private timer: { left: number; go: () => void } | null = null
  constructor(w: World, private barrio: Barrio, private taste: (cost: number) => void, private car: Car | null) {
    super(w, 'peaton', LOOK, car ? door(car) : undefined)
    if (car) w.sound.play('puerta', car)
    w.hud.say(FAFA, pick(Math.random, HELLO), 3)
  }
  private wait(seconds: number) { return new Promise<void>((go) => { this.timer = { left: seconds, go } }) }
  update(dt: number, held = false): void {
    super.update(dt, held)
    const { timer } = this
    if (!timer || (timer.left -= dt) > 0) return
    this.timer = null
    timer.go()
  }
  protected async talk() {
    const { w } = this
    if (!w.save.fafafa) return this.gift()
    const cost = Math.round((COST * this.barrio.mult) / 100) * 100
    if (w.save.money < cost) return this.goodbye('Sin plata no hay fafafa, maestro.')
    const i = await this.ask(FAFA, pick(Math.random, AGAIN), [`Comprar por ${plata(cost)}`, 'No, gracias'], AUTORES.fafafa)
    if (i === null) return
    if (i) return this.goodbye('Bueno. Ya vas a volver.')
    this.start()
    await this.take(cost)
  }
  private async gift() {
    const { hud } = this.w
    this.watch()
    const i = await this.ask(FAFA, '¿Nunca probaste la fafafa? La primera va de regalo. Un minuto mareado, 50% más de propina. Después te saca la energía.', ['Probar', 'No, gracias'], AUTORES.fafafa)
    if (i === null) return
    if (i) { this.unwatch(); return this.goodbye('Bueno. Yo ando siempre por acá.') }
    this.start()
    hud.say('Vos', 'Bueno. Una sola.', 1.6)
    await this.wait(1.3)
    if (!this.over) await this.take(0)
  }
  private watch() {
    const { crowd, rig, player: { pos } } = this.w
    const tall = this.w.camera.aspect < 1
    const at = { x: (pos.x + this.npc.x) / 2, z: (pos.z + this.npc.z) / 2 }
    crowd.scene = at
    rig.stage = { yaw: Math.atan2(this.npc.x - pos.x, this.npc.z - pos.z) + 0.75, pitch: 0.03, zoom: tall ? 0.9 : 0.7, low: 0.28, at }
  }
  private unwatch() { this.w.crowd.scene = this.w.rig.stage = null }
  private async take(cost: number) {
    const { w } = this
    w.player.gesture('sudor')
    w.sound.play('fafafa', w.player.pos)
    await this.wait(1.5)
    if (this.over) return
    this.taste(cost)
    this.unwatch()
    this.finish()
    this.goodbye('Tranquilo. Eso se pasa. Creo.')
  }
  private goodbye(line: string) { this.w.hud.say(FAFA, line, 3); this.leave() }
  protected ignored() { this.goodbye('Estás ocupado. Paso otro día.') }
  close() {
    if (this.car && !this.over) this.w.traffic.dismiss(this.car)
    if (this.talking) this.unwatch()
    super.close()
  }
}
