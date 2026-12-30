import './lobby.css'
import type { DropKind, PassKind } from '../online/socket'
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

const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

export interface Person { name: string; face?: string; me: boolean }

/** A line of a list of players. */
export function personLine({ name, face, me }: Person) {
  const label = h('span')
  label.textContent = name // a name is never translated
  return h(me ? 'li.yo' : 'li', {}, face ? h('img', { src: face, alt: '' }) : h('i'), label)
}

/** The queue of a mini game: one line for each place, and the time until it starts. */
export function createLobby(teamSize: number) {
  const places = h(teamSize > 2 ? 'ul.muchos' : 'ul')
  const size = h('small')
  size.textContent = `${teamSize}v${teamSize}`
  const clock = h('p.reloj', { role: 'timer' })
  const el = h('section.espera', { hidden: true, 'aria-label': 'Copá la cuadra' },
    h('h2.fina', {}, 'Copá la cuadra', size),
    h('p', {}, 'Quedate en las esquinas para sumar y sacá a los otros a trapazos. Gana el primero en llegar a 100.'),
    places, clock)
  const line = (name: string, what: string) => {
    const image = h('img', { alt: '' }), title = h('b', {}, name)
    return { image, title, el: h('li', {}, image, h('p', {}, title, h('span', {}, what))) }
  }
  const danger = line('', 'Si ves la franja roja, correte')
  const drops = new Map(DROPS.map(([kind, name, what]) => [kind, line(name, what)]))
  const guide = h('section.espera.sucesos', { hidden: true, 'aria-label': 'Qué pasa en esta cuadra' },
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
