import './lobby.css'
import type { DropKind, GameId, PassKind, Prize, PrizeKind } from '../online/socket'
import { h, show, text } from './dom'

const PICTURES = import.meta.glob<string>('./peligros/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const DANGERS: Record<PassKind, string> = {
  pelota: 'Una pelota gigante', caballos: 'Caballos sueltos', taxi: 'Un tacho loco', bicis: 'Un montón de bicis',
  hinchada: 'La hinchada', limusina: 'Una limusina', deportivo: 'Un deportivo', colectivo: 'El bondi',
}
const DROPS: readonly [DropKind, string, string][] = [
  ['trapo', 'Trapo mojado', 'Tu próximo trapazo empuja el doble'],
  ['mate', 'Mate', 'Corrés más rápido por 10 segundos'],
  ['conos', 'Conos', 'Cierran una esquina a los rivales'],
]

export const GAMES: Record<GameId, { name: string; how: string }> = {
  'copa-la-cuadra': { name: 'Copá la cuadra', how: 'Quedate en las esquinas para sumar y sacá a los otros a trapazos. Gana el primero en llegar a 100.' },
  'a-ver-quien-clava': { name: 'A ver quién clava', how: 'Uno maneja con el vidrio empañado. Los otros le dicen qué hacer, y uno le miente. Todos manejan una vez.' },
}
const PARKING_GUIDE: readonly [string, string][] = [
  ['Si manejás', 'No ves casi nada. Escuchá, estacioná sin tocar nada y decí quién mintió'],
  ['Si ayudás', 'Ves una parte del auto. Gritale lo que ves'],
  ['Si sos el mentiroso', 'Hacé que estacione mal y que no te descubra'],
  ['Puntos', 'Auto bien, +1 para todos menos el mentiroso. Descubierto, +1 más. Cada cosa que sale mal, +2 para el mentiroso'],
]

const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The title, one of the things that it counts, and more than one. */
const PRIZES: Record<PrizeKind, readonly [string, string, string]> = {
  hits: ['Trapo de oro', 'trapazo', 'trapazos'],
  throws: ['Limpió la cuadra', 'rival afuera', 'rivales afuera'],
  falls: ['Besó el cordón', 'caída', 'caídas'],
  struck: ['Imán de trapazos', 'recibido', 'recibidos'],
  run_over: ['No miró al cruzar', 'golpe', 'golpes'],
  captures: ['Vino a copar', 'esquina', 'esquinas'],
  objects: ['Manoteó todo', 'objeto', 'objetos'],
}

export interface Person { name: string; face?: string; me: boolean; level?: number }

/** A line of a list of players. */
export function personLine({ name, face, me, level }: Person, prize?: Prize | null) {
  const label = h('span')
  label.textContent = name // a name is never translated
  if (prize) {
    const [title, one, many] = PRIZES[prize.kind]
    label.append(h('small', {}, h('b', {}, title), h('span', {}, `${prize.count} `, prize.count === 1 ? one : many)))
  }
  return h(me ? 'li.yo' : 'li', {}, face ? h('img', { src: face, alt: '' }) : h('i'), label, level === undefined ? null : h('em', {}, `Nv. ${level}`))
}

/** The queue of a mini game: one line for each place, and the time until it starts. */
export function createLobby(game: GameId, teamSize: number) {
  const { name, how } = GAMES[game], isParking = game === 'a-ver-quien-clava'
  const places = h(teamSize > 2 ? 'ul.muchos' : 'ul')
  const size = h('small')
  size.textContent = isParking ? '' : `${teamSize}v${teamSize}`
  const clock = h('p.reloj', { role: 'timer' })
  const el = h('section.espera', { hidden: true, 'aria-label': name },
    h('h2.fina', {}, name, size),
    h('p', {}, how),
    places, clock)
  const line = (name: string, what: string) => {
    const image = h('img', { alt: '' }), title = h('b', {}, name)
    return { image, title, el: h('li', {}, image, h('p', {}, title, h('span', {}, what))) }
  }
  const danger = line('', 'Si ves la franja roja, correte')
  const drops = new Map(DROPS.map(([kind, name, what]) => [kind, line(name, what)]))
  const guide = isParking ? h('section.espera.sucesos', { hidden: true, 'aria-label': 'Cómo se juega' },
    h('h3.fina', {}, 'Cómo se juega'), h('ul', {}, ...PARKING_GUIDE.map(([what, does]) => h('li', {}, h('p', {}, h('b', {}, what), h('span', {}, does))))),
    h('p.doble', {}, h('b.fina', {}, 'x2'), h('span', {}, 'El último auto vale doble'))) : h('section.espera.sucesos', { hidden: true, 'aria-label': 'Qué pasa en esta cuadra' },
    h('h3.fina', {}, 'Qué pasa en esta cuadra'), h('ul', {}, danger.el),
    h('h3.fina', {}, 'Qué cae del cielo'), h('ul', {}, ...[...drops.values()].map(({ el }) => el)),
    h('p.doble', {}, h('b.fina', {}, 'x2'), h('span', {}, 'Al final, el medio vale doble')))
  let startsAt = 0
  let isFull = false
  let shown = ''
  return {
    el,
    guide,
    warn(kind: PassKind) {
      text(danger.title, DANGERS[kind])
      danger.image.src = PICTURES[`./peligros/${kind}.webp`]
    },
    picture(kind: DropKind, image: string) { drops.get(kind)!.image.src = image },
    wait(ms: number) { startsAt = performance.now() + ms },
    show(people: readonly Person[], capacity: number) {
      show(el, true)
      show(guide, true)
      isFull = people.length === capacity
      const now = JSON.stringify([capacity, people])
      if (now === shown) return
      shown = now
      places.replaceChildren(...Array.from({ length: capacity }, (_, i) => people[i] ? personLine(people[i]) : h('li.libre', {}, h('i'), h('span', {}, 'Buscando…'))))
    },
    tick() {
      if (el.hidden) return
      const left = Math.ceil((startsAt - performance.now()) / 1000)
      text(clock, left > 0 && !isFull ? `Empieza en ${minutes(left)} o antes` : 'Ya casi empieza')
    },
    hide() { show(el, false); show(guide, false) },
  }
}
