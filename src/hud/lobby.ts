import './lobby.css'
import { h, show, text } from './dom'

const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

/** The queue of a mini game: one line for each place, and the time until it starts. */
export function createLobby() {
  const places = h('ul')
  const clock = h('p.reloj', { role: 'timer' })
  const el = h('section.espera', { hidden: true, 'aria-label': 'Copá la cuadra' },
    h('h2.fina', {}, 'Copá la cuadra'),
    h('p', {}, 'Dos contra dos. Quedate en las esquinas para sumar y sacá a los otros a trapazos. Gana el primero en llegar a 100.'),
    places, clock)
  let startsAt = 0
  let shown = ''
  return {
    el,
    wait(ms: number) { startsAt = performance.now() + ms },
    show(names: readonly string[], mine: string, capacity: number) {
      show(el, true)
      const now = [capacity, mine, ...names].join(' ')
      if (now === shown) return
      shown = now
      places.replaceChildren(...Array.from({ length: capacity }, (_, i) => {
        const place = h(names[i] ? 'li' : 'li.libre', {}, names[i] ? '' : 'Buscando…')
        if (names[i]) place.textContent = names[i] // a name is never translated
        place.classList.toggle('yo', !!names[i] && names[i] === mine)
        return place
      }))
    },
    tick() {
      if (el.hidden) return
      const left = Math.ceil((startsAt - performance.now()) / 1000)
      text(clock, left > 0 ? `Empieza en ${minutes(left)} o antes` : 'Ya casi empieza')
    },
    hide() { show(el, false) },
  }
}
