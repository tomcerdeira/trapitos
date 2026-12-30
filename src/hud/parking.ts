import './parking.css'
import type { Input } from '../core/inputTypes'
import type { ParkingState } from '../online/socket'
import type { Progress } from '../online/progress'
import { device, h, show, text } from './dom'
import { createGuide } from './guide'
import { createLevel } from './level'
import type { Person } from './lobby'
import { KEY } from './prompts'
import { createSpeech } from './speech'
import type { HudState } from './types'

const STUCK_MS = 2000
/** From here on, "¡ahí!" counts. The same number as in src/play/job.ts. */
const CLOSE = 0.72
const PICK_KEYS = ['precio1', 'precio2', 'precio3', 'precio4'] as const

export type Parker = ParkingState['players'][number] & { person: Person }

const name = (el: HTMLElement, { person }: Parker) => { el.textContent = person.name; return el } // a name is never translated
const points = (n: number) => n === 1 ? '1 punto' : `${n} puntos`

export function createParkingHud(host: HTMLElement, input: Input, choose: (seat: number) => void) {
  const count = h('b.fina'), clock = h('time.fina'), double = h('span', { hidden: true }, 'Vale doble')
  const board = h('div.autos', { hidden: true }, count, clock, double)
  const list = h('ol.clavadas', { hidden: true, 'aria-label': 'Posiciones' })
  const help = h('p.ayuda', { hidden: true }, device.touch ? 'Pulgar abajo: dale, dale. A los costados: quebrá.' : 'S: dale, dale. A y D: quebrá. Espacio: ¡ahí!')
  const hit = h('button.btn.lleno.trapazo', { type: 'button', hidden: true }, '¡Ahí!', h('kbd.tecla', {}, KEY.ahi))
  input.bind(hit, 'ahi')
  const guide = createGuide()
  const title = h('p'), rivals = h('div')
  const picker = h('div.marear', { hidden: true, role: 'status' }, title, rivals)
  const verdict = h('h2.fina'), ranking = h('ol.clavadas')
  const result = h('section.espera.resultado', { hidden: true, 'aria-label': 'Resultado' }, verdict, ranking)
  const onward = h('p', { role: 'timer' })
  const ending = h('div.fin', { hidden: true }, h('b.fina', {}, 'Fin de la partida'), onward)
  const level = createLevel()
  host.append(board, list, help, guide.el, picker, ending, result, level.el, level.pop)
  const speech = createSpeech(host, h('div'), () => false)
  let phase: ParkingState['phase'] | null = null
  let round = -1
  let endsAt = 0
  let choices: readonly number[] = []

  function line(p: Parker, status: string, total: string) {
    const what = h('small')
    text(what, status)
    return h(p.person.me ? 'li.yo' : 'li', {}, p.person.face ? h('img', { src: p.person.face, alt: '' }) : h('i'), h('span', {}, name(h('b'), p), what), h('b.fina', {}, total))
  }
  const far = (p: Parker) => p.cm ?? (p.done ? 1e6 : 1e7)
  const statusOf = (p: Parker) => p.cm !== null ? `a ${p.cm} cm` : p.done ? phase === 'reveal' ? 'Nada' : '¡Crunch!' : p.dizzy ? 'Con mareo' : 'Estacionando'

  function pick(i: number) {
    if (picker.hidden || choices[i] === undefined) return false
    choose(choices[i])
    choices = []
    show(picker, false)
    return true
  }

  function offer({ picker: seat, players }: ParkingState, me: number, parkers: readonly Parker[]) {
    const dizzy = parkers.find(p => p.dizzy), chooser = parkers.find(p => p.seat === seat)
    show(picker, phase === 'reveal' && !!(dizzy || chooser))
    if (picker.hidden) return
    choices = seat === me ? parkers.filter(p => p.seat !== me).sort((a, b) => b.points - a.points).map(p => p.seat) : []
    rivals.replaceChildren(...choices.map((id, i) => h('button.btn', { type: 'button', onclick: () => pick(i) }, !!PICK_KEYS[i] && h('kbd.tecla', {}, KEY[PICK_KEYS[i]]), name(h('span'), parkers.find(p => p.seat === id)!))))
    if (seat === me) return text(title, 'Quedaste último. ¿A quién mareás?')
    if (dizzy) return dizzy.seat === me ? text(title, 'Te marearon. El próximo auto va a costar') : title.replaceChildren(name(h('b'), dizzy), ' ', h('span', {}, 'va con mareo al próximo auto'))
    title.replaceChildren(name(h('b'), chooser!), ' ', h('span', {}, players.length > 2 ? 'elige a quién marear' : ''))
  }

  function finish({ winners }: ParkingState, me: number, parkers: readonly Parker[], isNew: boolean) {
    const won = winners.includes(me), tied = winners.length > 1
    if (won) text(verdict, tied ? 'Empate' : 'Clavaste mejor que nadie')
    else {
      const best = parkers.filter(p => winners.includes(p.seat)) // a winner can leave before the end of the result
      if (best.length) verdict.replaceChildren(h('span', {}, best.length > 1 ? 'Ganaron' : 'Ganó'), ' ', ...best.flatMap((p, i) => i ? [', ', name(h('span'), p)] : [name(h('span'), p)]))
    }
    ranking.replaceChildren(...[...parkers].sort((a, b) => b.points - a.points || (a.best ?? 1e6) - (b.best ?? 1e6)).map(p => line(p, p.best === null ? 'No clavó ninguno' : `Su mejor auto: ${p.best} cm`, String(p.points))))
    if (isNew) speech.shout(won ? tied ? '¡Empate!' : '¡Ganaste!' : '¡Perdiste!', won ? 'bien' : 'mal', undefined, 'ya')
  }

  return {
    hit,
    pick,
    shout: speech.shout,
    earn: level.earn,
    /** The site answers after the end of the match, or too late, in the next lobby. */
    progress(now: Progress | null) { if (phase === 'over') level.tell(now) },
    show(next: ParkingState, me: number, parkers: readonly Parker[]) {
      const before = phase, isNew = next.phase !== phase || next.round !== round
      phase = next.phase
      round = next.round
      endsAt = performance.now() + next.ends_in_ms
      const isOver = phase === 'over'
      show(board, phase === 'park' || phase === 'reveal')
      show(list, phase === 'park' || phase === 'reveal')
      show(result, isOver)
      show(ending, isOver)
      show(double, next.is_double)
      text(count, `Auto ${next.round + 1} de ${next.cars.length}`)
      const order = [...parkers].sort((a, b) => phase === 'reveal' ? far(a) - far(b) : b.points - a.points)
      list.replaceChildren(...order.map(p => line(p, statusOf(p), phase === 'reveal' ? `+${p.gained}` : String(p.points))))
      offer(next, me, parkers)
      if (isOver) finish(next, me, parkers, isNew && !!before)
      if (!isNew) return
      const mine = parkers.find(p => p.seat === me)
      if (phase === 'countdown') speech.shout('¡A ver quién clava!', 'neutro', 'El más cerca del cordón gana el auto', 'ya')
      if (phase === 'park') {
        if (mine?.dizzy) speech.shout('¡Tenés mareo!', 'mal', 'Este auto va a costar', 'ya')
        else if (next.is_double) speech.shout('¡Último auto!', 'neutro', 'Vale doble', 'ya')
      }
      if (phase !== 'reveal' || !before || !mine) return
      const isBest = mine.cm !== null && order[0].cm === mine.cm
      speech.shout(isBest ? '¡La clavaste!' : mine.cm === null ? '¡Nada!' : `a ${mine.cm} cm`, isBest ? 'bien' : mine.gained ? 'neutro' : 'mal', mine.gained ? `+${points(mine.gained)}` : 'Sin puntos', 'ya')
    },
    guide(state: HudState['guide']) {
      guide.set(state)
      show(hit, !!state)
      hit.classList.toggle('lejos', !!state && state.progress <= CLOSE)
      show(help, !!state && round === 0)
    },
    /** Returns true when the server did not take this player to the next lobby, because they did not play. */
    tick() {
      level.tick()
      if (!phase) return false
      const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000))
      if (phase !== 'over') { text(clock, `0:${String(left).padStart(2, '0')}`); return false }
      const isStuck = performance.now() > endsAt + STUCK_MS
      text(onward, left > 0 ? `Vamos a otra cuadra en ${left}` : isStuck ? '¿Seguís ahí?' : 'Buscando otra cuadra')
      return isStuck
    },
    hide() {
      phase = null
      round = -1
      for (const el of [board, list, help, picker, result, ending, hit]) show(el, false)
      guide.set(null)
      level.clear()
      speech.clear()
    },
  }
}
