import './lobby.css'
import { h, show, text } from './dom'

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
    h('p', {}, 'Quedate en las esquinas para sumar y sacá a los otros a trapazos. Agarrá lo que cae del cielo y cuidado con lo que cruza. Gana el primero en llegar a 100.'),
    places, clock)
  let startsAt = 0
  let shown = ''
  return {
    el,
    wait(ms: number) { startsAt = performance.now() + ms },
    show(people: readonly Person[], capacity: number) {
      show(el, true)
      const now = JSON.stringify([capacity, people])
      if (now === shown) return
      shown = now
      places.replaceChildren(...Array.from({ length: capacity }, (_, i) => people[i] ? personLine(people[i]) : h('li.libre', {}, h('i'), h('span', {}, 'Buscando…'))))
    },
    tick() {
      if (el.hidden) return
      const left = Math.ceil((startsAt - performance.now()) / 1000)
      text(clock, left > 0 ? `Empieza en ${minutes(left)} o antes` : 'Ya casi empieza')
    },
    hide() { show(el, false) },
  }
}
