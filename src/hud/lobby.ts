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
  'el-ultimo-en-la-calle': { name: 'El último en la calle', how: 'Esquivá los autos y empujá a los otros a trapazos para que los pisen. Gana el último en pie.' },
  'captura-el-trapo': { name: 'Captura el trapo', how: 'Robá el trapo gigante de los rivales y llevalo a tu palo. Gana el primer equipo que junta 3.' },
}
const STREET_GUIDE: readonly [string, string][] = [
  ['Carril rojo', 'Vienen autos. Salí rápido'],
  ['Trapazo', 'Empuja a los otros a otro carril'],
  ['Trapazo apretado', 'Agarra a uno. Llevalo al carril rojo'],
  ['Tres vidas', 'Cada auto que te pisa saca una'],
  ['Si quedás afuera', 'Elegís qué viene y por qué carril'],
]

const TRAPO_GUIDE: readonly [string, string][] = [
  ['Con el trapo encima', 'Corrés menos y no pegás. El trapazo lo tira a un compañero'],
  ['Tu trapo en el piso', 'Tocalo y vuelve a tu palo'],
  ['Pique', 'Un arranque corto. Mientras dura, no te pegan'],
  ['Cama elástica', 'Pisala y volás hasta el círculo amarillo'],
]

const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

const PRIZES: Record<PrizeKind, readonly [string, string, string]> = {
  hits: ['Trapo de oro', 'trapazo', 'trapazos'],
  throws: ['Limpió la cuadra', 'rival afuera', 'rivales afuera'],
  falls: ['Besó el cordón', 'caída', 'caídas'],
  struck: ['Imán de trapazos', 'recibido', 'recibidos'],
  run_over: ['No miró al cruzar', 'golpe', 'golpes'],
  captures: ['Vino a copar', 'esquina', 'esquinas'],
  sent: ['Manda desde la vereda', 'atropellado', 'atropellados'],
  grabs: ['Abrazo de oso', 'abrazo', 'abrazos'],
  trapos: ['Capitán del trapo', 'trapo', 'trapos'],
  returns: ['Guardián del palo', 'rescate', 'rescates'],
  passes: ['Pase de gol', 'pase', 'pases'],
  objects: ['Manoteó todo', 'objeto', 'objetos'],
}

export interface Person { name: string; face?: string; me: boolean; level?: number }

export function personLine({ name, face, me, level }: Person, prize?: Prize | null) {
  const label = h('span')
  label.textContent = name // a name is never translated
  if (prize) {
    const [title, one, many] = PRIZES[prize.kind]
    label.append(h('small', {}, h('b', {}, title), h('span', {}, `${prize.count} `, prize.count === 1 ? one : many)))
  }
  return h(me ? 'li.yo' : 'li', {}, face ? h('img', { src: face, alt: '' }) : h('i'), label, level === undefined ? null : h('em', {}, `Nv. ${level}`))
}

export function createLobby(game: GameId, teamSize: number) {
  const { name, how } = GAMES[game], isStreet = game === 'el-ultimo-en-la-calle', isTrapo = game === 'captura-el-trapo'
  const places = h(teamSize > 2 ? 'ul.muchos' : 'ul')
  const size = h('small')
  size.textContent = isStreet ? '' : `${teamSize}v${teamSize}`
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
  const drops = new Map(DROPS.filter(([kind]) => !isTrapo || kind !== 'conos').map(([kind, name, what]) => [kind, line(name, what)]))
  const howTo = (lines: typeof STREET_GUIDE) => [h('h3.fina', {}, 'Cómo se juega'), h('ul', {}, ...lines.map(([what, does]) => h('li', {}, h('p', {}, h('b', {}, what), h('span', {}, does)))))]
  const happens = isTrapo ? 'Qué pasa en este lugar' : 'Qué pasa en esta cuadra'
  const guide = isStreet ? h('section.espera.sucesos', { hidden: true, 'aria-label': 'Cómo se juega' }, ...howTo(STREET_GUIDE)) : h('section.espera.sucesos', { hidden: true, 'aria-label': happens },
    ...(isTrapo ? howTo(TRAPO_GUIDE) : []),
    h('h3.fina', {}, happens), h('ul', {}, danger.el),
    h('h3.fina.cielo', {}, 'Qué cae del cielo'), h('ul.cielo', {}, ...[...drops.values()].map(({ el }) => el)),
    h('p.doble', {}, h('b.fina', {}, 'x2'), h('span', {}, isTrapo ? 'Al final, cada trapo vale 2' : 'Al final, el medio vale doble')))
  guide.classList.toggle('largo', isTrapo)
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
    picture(kind: DropKind, image: string) { const drop = drops.get(kind); if (drop) drop.image.src = image },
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
