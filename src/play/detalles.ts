import type { SelfUp, SpotUp } from '../rules'
import type { Foco, FocoName } from '../sound/focos'
import { type World, near } from './world'

type Punto = { x: number; z: number }
interface Rincon { readonly grill: Punto | null; readonly speaker: Punto | null; dogAt(): Punto | null; readonly levels: Readonly<Record<SpotUp, number>> }

const STEP_SPEED = 0.7
const WET = 0.35
const SQUEAK_FROM = 5.2
const SQUEAK_TO = 3.2
const GESTURE_HELD = 0.7
const TURN_EVERY = 11
const HEAR = 14

export function whip({ sound, player, save }: World): void {
  const { trapo } = save.self
  if (trapo > 1) sound.play('trapazo', player.pos, trapo)
  else sound.play('latigo', player.pos)
}
export function whistle({ sound, player, save }: World): void {
  const { silbato } = save.self
  if (silbato) sound.play('silba', player.pos, silbato)
  else sound.play('silbido', player.pos)
}
/** Sweet talk is heard once you have bought some. */
export function sweetTalk({ sound, player, save }: World, wait = 0): void {
  if (save.self.labia) sound.play('chamuyo', player.pos, save.self.labia, wait)
}

const AFTER_BUYING = 0.35
export function bought({ sound }: World, what: SelfUp | SpotUp, level: number): void {
  const later = (name: Parameters<World['sound']['play']>[0], amount?: number) => sound.play(name, undefined, amount, AFTER_BUYING)
  switch (what) {
    case 'trapo': return level > 1 ? later('trapazo', level) : later('latigo')
    case 'llantas': return later('chillaSuela')
    case 'labia': return later('chamuyo', level)
    case 'mate': return later('cebar')
    case 'silbato': return later('silba', level)
    case 'conos': return later('cono')
    case 'parlante': return later('parlante')
    case 'chori': return later('fuego')
    case 'perro': return later('ladrido')
  }
}

/** The small sounds of the player and of the things on their spot. */
export function createDetalles(w: World, rincon: Rincon): { update(dt: number, power: boolean): void } {
  let stride = 0, wasFast = false, gesture: string | null = null, held = 0, turn = TURN_EVERY
  const puestos = new Map<string, { key: string; foco: Foco }>()

  function steps() {
    const { player, sound, city } = w
    const { pos, speed } = player
    const now = Math.floor(player.stride * 2)
    const wet = w.look.env.wet > WET
    if (now !== stride && speed > STEP_SPEED && !player.sitting && player.mode !== 'manejar') {
      const force = Math.min(1, 0.3 + speed / 9)
      sound.play(wet ? 'pasoCharco' : city.groundAt(pos.x, pos.z) < 0.1 ? 'pasoCalle' : 'pasoVereda', undefined, force)
    }
    stride = now
    if (speed > SQUEAK_FROM) wasFast = true
    else if (wasFast && speed < SQUEAK_TO) { wasFast = false; if (!wet && w.save.self.llantas > 1) sound.play('chillaSuela') }
  }
  function gestures(dt: number) {
    const { player, sound, save } = w
    const g = player.currentGesture
    if (g !== gesture) { gesture = g; held = 0 }
    const before = held
    held += dt
    if (before >= GESTURE_HELD || held < GESTURE_HELD) return
    if (g === 'mate') { sound.play('mate', player.pos, Math.max(1, save.self.mate)); sound.play('cebar', player.pos, undefined, 2.4) }
    else if (g === 'celular') sound.play('uiTap')
    else if (g === 'truco') sound.play('moneda', player.pos)
    else if (g === 'estira') sound.play('esfuerzo', player.pos)
  }
  function keep(slot: string, name: FocoName, at: Punto | null, level: number) {
    const key = at && level ? `${name}${level}:${at.x.toFixed(1)}:${at.z.toFixed(1)}` : ''
    const old = puestos.get(slot)
    if ((old?.key ?? '') === key) return
    old?.foco.stop()
    if (at && key) puestos.set(slot, { key, foco: w.sound.loop(name, at, level) })
    else puestos.delete(slot)
  }

  return {
    update(dt, power) {
      if (dt <= 0) return
      steps()
      gestures(dt)
      const { levels, grill, speaker } = rincon
      keep('chori', 'brasa', grill, levels.chori)
      keep('perro', 'jadeo', rincon.dogAt(), levels.perro)
      keep('parlante', levels.parlante > 2 ? 'boliche' : 'parlante', power ? speaker : null, levels.parlante)
      if (!grill || (turn -= dt) > 0) return
      turn = TURN_EVERY * (0.7 + 0.6 * Math.random())
      if (near(grill, w.player.pos) < HEAR) w.sound.play('vueltaChori', grill)
    },
  }
}
