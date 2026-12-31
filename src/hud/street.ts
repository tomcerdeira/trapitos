import './street.css'
import type { Input } from '../core/inputTypes'
import type { StreetState } from '../online/socket'
import type { Progress } from '../online/progress'
import { h, show, text } from './dom'
import { createLevel } from './level'
import type { Person } from './lobby'
import { KEY } from './prompts'
import { createSpeech } from './speech'

/** The same number as LIVES in the room server. */
const LIVES = 3
const STUCK_MS = 2000
const LANE_KEYS = ['precio1', 'precio2', 'precio3'] as const

type Walker = StreetState['players'][number] & { person: Person }

function line({ person, lives, rank }: Walker, isOver: boolean) {
  const label = h('b')
  label.textContent = person.name // a name is never translated
  const dots = h('span.vidas', { 'aria-label': `Vidas: ${lives}` }, ...Array.from({ length: LIVES }, (_, i) => h(i < lives ? 'i.viva' : 'i')))
  const el = h(person.me ? 'li.yo' : 'li', {}, person.face ? h('img', { src: person.face, alt: '' }) : h('i.cara'), label, isOver ? h('b.fina', {}, `${rank}º`) : dots)
  el.classList.toggle('fuera', !lives && !isOver)
  return el
}

export function createStreetHud(host: HTMLElement, input: Input, pick: (lane: number) => void) {
  const count = h('b.fina'), clock = h('time.fina')
  const board = h('div.quedan', { hidden: true }, count, clock)
  const list = h('ol.vivos', { hidden: true, 'aria-label': 'Jugadores' })
  const hit = h('button.btn.lleno.trapazo', { type: 'button', hidden: true }, 'Trapazo', h('kbd.tecla', {}, KEY.latigazo))
  input.bind(hit, 'latigazo')
  const lanes = LANE_KEYS.map((key, i) => h('button.btn', { type: 'button', onclick: () => pick(i) }, h('kbd.tecla', {}, KEY[key]), `Carril ${i + 1}`))
  const picker = h('div.carriles', { hidden: true }, h('p', {}, '¿Por dónde mandás los autos?'), h('div', {}, ...lanes))
  const verdict = h('h2.fina'), ranking = h('ol.vivos')
  const result = h('section.espera.resultado', { hidden: true, 'aria-label': 'Resultado' }, verdict, ranking)
  const onward = h('p', { role: 'timer' })
  const ending = h('div.fin', { hidden: true }, h('b.fina', {}, 'Fin de la partida'), onward)
  const level = createLevel()
  host.append(board, list, picker, ending, result, level.el, level.pop)
  const speech = createSpeech(host, h('div'), () => false)
  let endsAt = 0
  let phase: StreetState['phase'] | null = null

  return {
    hit,
    progress(now: Progress | null) { if (phase === 'over') level.tell(now) },
    show(next: StreetState, mySeat: number, walkers: readonly Walker[]) {
      const before = phase, isOver = next.phase === 'over', me = walkers.find(w => w.seat === mySeat)
      phase = next.phase
      endsAt = performance.now() + next.ends_in_ms
      const isOut = phase === 'play' && me?.lives === 0
      level.earn(me?.xp ?? 0)
      show(board, !isOver)
      show(list, !isOver)
      show(hit, phase === 'play' && !!me?.lives)
      show(picker, isOut)
      show(result, isOver)
      show(ending, isOver)
      lanes.forEach((button, i) => button.classList.toggle('lleno', me?.lane === i))
      text(count, `Quedan ${walkers.filter(w => w.lives).length}`)
      const order = [...walkers].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0) || b.lives - a.lives || a.seat - b.seat)
      if (!isOver) list.replaceChildren(...order.map(w => line(w, false)))
      if (phase === before) return
      if (phase === 'countdown') speech.shout('¡El último en la calle!', 'neutro', 'Si tu carril se pone rojo, salí', 'ya')
      if (phase === 'play' && before) speech.shout('¡Dale!', 'bien', undefined, 'ya')
      if (!isOver) return
      const winners = walkers.filter(w => w.rank === 1), won = me?.rank === 1
      text(verdict, winners.length > 1 ? 'Empate' : won ? 'Sos el último en pie' : `Saliste ${me?.rank}º`)
      ranking.replaceChildren(...order.map(w => line(w, true)))
      if (before) speech.shout(winners.length > 1 && won ? '¡Empate!' : won ? '¡Ganaste!' : '¡Perdiste!', won ? 'bien' : 'mal', undefined, 'ya')
    },
    /** `by` pushed the player in front of the car. */
    crash(me: boolean, by: { me: boolean; name: string } | null) {
      if (me) speech.shout('¡Te pisaron!', 'mal', by ? `Te empujó ${by.name}` : undefined, 'ya')
      else if (by?.me) speech.shout('¡Al asfalto!', 'bien', 'Fue tu empujón', 'ya')
    },
    /** Returns true when the server did not take this player to the next lobby, because they did not play. */
    tick() {
      level.tick()
      if (!phase) return false
      const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000))
      if (phase === 'over') {
        const isStuck = performance.now() > endsAt + STUCK_MS
        text(onward, left > 0 ? `Vamos a otra cuadra en ${left}` : isStuck ? '¿Seguís ahí?' : 'Buscando otra cuadra')
        return isStuck
      }
      text(clock, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)
      return false
    },
    hide() {
      phase = null
      for (const el of [board, list, hit, picker, result, ending]) show(el, false)
      level.clear()
      speech.clear()
    },
  }
}
