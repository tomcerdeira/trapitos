import './match.css'
import type { Input } from '../core/inputTypes'
import type { BannersState, DropKind, GameId, MatchState, News, PassKind, Prize, Team } from '../online/socket'
import { h, show, text } from './dom'
import { createLevel } from './level'
import type { Progress } from '../online/progress'
import { type Person, personLine } from './lobby'
import { KEY } from './prompts'
import { createSpeech } from './speech'
import { showTimeLeft } from './timeLeft'

export const TEAM_COLORS = ['#6db9f2', '#ff8a3d'] as const
const NAMES = ['Camisas', 'Chalecos'] as const
const WELCOME = ['Sos de las camisas celestes', 'Sos de los chalecos naranjas'] as const
const WON = ['¡Ganan las camisas!', '¡Ganan los chalecos!'] as const

/** The same numbers as POINTS_TO_WIN and TRAPOS_TO_WIN in the room server. */
const GOALS = { corners: 100, trapos: 3 }
const DOUBLE = { corners: 'La esquina del medio vale doble', trapos: 'Cada trapo vale 2' }
const START = { corners: '¡Copá la cuadra!', trapos: '¡Capturá el trapo!' }

const TOOK: Record<DropKind, readonly [string, string]> = {
  trapo: ['¡Trapo mojado!', 'Tu próximo trapazo empuja el doble'],
  mate: ['¡Un mate!', 'Corrés más rápido por 10 segundos'],
  conos: ['¡Conos!', 'Los rivales no pueden copar esa esquina'],
}
const COMING: Record<PassKind, string> = {
  colectivo: '¡Guarda, el bondi!', hinchada: '¡Viene la hinchada!', pelota: '¡Guarda la pelota!', caballos: '¡Guarda los caballos!',
  taxi: '¡Viene un tacho loco!', bicis: '¡Vienen las bicis!', limusina: '¡Pasa la limusina!', deportivo: '¡Guarda, un deportivo!',
}

type Line = readonly [title: string, detail?: string]
const NEWS: Record<News['kind'], { me?: Line; ours?: Line; theirs?: Line }> = {
  steal: { me: ['¡Lo tenés!', 'Llevalo a tu palo'], theirs: ['¡Se llevan tu trapo!', 'Frenalos a trapazos'] },
  catch: { me: ['¡Qué pase!', 'Llevalo a tu palo'] },
  lose: {},
  return: { me: ['¡Lo salvaste!'] },
  score: { me: ['¡Trapo capturado!', 'Fuiste vos'], ours: ['¡Trapo capturado!'], theirs: ['¡Punto para ellos!'] },
  throw: {},
}

interface Member extends Person { team: Team; prize: Prize | null }

/** What a player of that team has to do now. */
function taskOf({ trapos }: BannersState, mine: Team, me: number): readonly [task: string, mood: -1 | 0 | 1] {
  const own = trapos[mine], rival = trapos[mine ? 0 : 1]
  if (rival.state === 'held' && rival.seat === me) return ['Llevalo a tu palo', 1]
  if (own.state === 'ground') return ['Tocá tu trapo para salvarlo', -1]
  if (own.state !== 'home') return ['Recuperá tu trapo', -1]
  if (rival.state === 'held') return ['Cubrí a tu compañero', 1]
  if (rival.state === 'ground') return ['Agarrá el trapo del piso', 0]
  return ['Robá el trapo rival', 0]
}

export function createMatchHud(host: HTMLElement, input: Input, game: GameId) {
  const what = game === 'captura-el-trapo' ? 'trapos' : 'corners'
  const goal = GOALS[what]
  const sides = NAMES.map((name, i) => {
    const points = h('b.fina', {}, '0')
    const you = h('small', { hidden: true }, 'Tu equipo')
    const bar = h('u')
    const el = h('div', {}, h('p', {}, points, h('small', {}, `/${goal}`)), h('div.meta', { 'aria-hidden': 'true' }, bar), h('span', {}, name), you)
    el.style.setProperty('--equipo', TEAM_COLORS[i])
    return { el, points, bar, you }
  })
  const clock = h('time.fina')
  const corners = [0, 1, 2].map(() => h('i', {}, h('u')))
  const double = h('b', { hidden: true }, 'x2')
  if (what === 'corners') corners[1].append(double)
  const lead = h('span.ventaja')
  const board = h('div.tanteador', { hidden: true }, sides[0].el, h('div.medio', {}, clock, what === 'corners' ? h('div.esquinas', { 'aria-hidden': 'true' }, ...corners) : double, lead), sides[1].el)
  board.classList.toggle('trapos', what === 'trapos')
  const act = h('span', {}, 'Trapazo')
  const hit = h('button.btn.lleno.trapazo', { type: 'button', hidden: true }, act, h('kbd.tecla', {}, KEY.latigazo))
  input.bind(hit, 'latigazo')
  const verdict = h('h2.fina')
  const teams = h('div.equipos')
  const onward = h('p', { role: 'timer' })
  const ending = h('div.fin', { hidden: true }, h('b.fina', {}, 'Fin de la partida'), onward)
  const result = h('section.espera.resultado', { hidden: true, 'aria-label': 'Resultado' }, verdict, teams)
  const level = createLevel()
  host.append(board, ending, result, level.el, level.pop)
  const speech = createSpeech(host, h('div'), () => false)
  let endsAt = 0
  let phase: MatchState['phase'] | null = null
  let isDouble = false, isExtra = false

  const paint = (el: HTMLElement, team: Team | null) => { el.style.background = team === null ? '' : TEAM_COLORS[team] }

  function tell({ winner, score }: MatchState, mine: Team | undefined, members: readonly Member[]) {
    text(verdict, winner === null ? 'Empate' : mine === undefined ? WON[winner] : winner === mine ? 'Ganó tu equipo' : 'Perdió tu equipo')
    const order: readonly Team[] = winner === 1 ? [1, 0] : [0, 1]
    teams.replaceChildren(...order.map(team => {
      const list = h(members.length > 4 ? 'ul.muchos' : 'ul', {}, ...members.filter(m => m.team === team).map(({ level: _, ...m }) => personLine(m, m.prize)))
      const el = h(winner === null || winner === team ? 'div' : 'div.pierde', {},
        h('header', {}, h('b', {}, winner === null ? NAMES[team] : winner === team ? 'Ganadores' : 'Perdedores'), h('b.fina', {}, String(score[team]))), list)
      el.style.setProperty('--equipo', TEAM_COLORS[team])
      return el
    }))
  }

  return {
    hit,
    earn: level.earn,
    progress(now: Progress | null) { if (phase === 'over') level.tell(now) },
    show(next: MatchState, mine: Team | undefined, me: number, members: readonly Member[]) {
      const before = phase
      phase = next.phase
      endsAt = performance.now() + next.ends_in_ms
      show(board, phase !== 'over')
      show(hit, phase === 'play' && mine !== undefined)
      show(result, phase === 'over')
      show(ending, phase === 'over')
      sides.forEach(({ points, bar, you }, i) => {
        text(points, String(next.score[i]))
        bar.style.transform = `scaleX(${Math.min(1, next.score[i] / goal)})`
        show(you, i === mine)
      })
      const ahead = mine === undefined ? 0 : next.score[mine] - next.score[mine ? 0 : 1]
      show(lead, mine !== undefined)
      const [task, mood] = 'trapos' in next && mine !== undefined ? taskOf(next, mine, me) : [ahead > 0 ? 'Vas ganando' : ahead < 0 ? 'Vas perdiendo' : 'Van iguales', Math.sign(ahead)]
      text(lead, task)
      lead.dataset.va = String(mood)
      if ('trapos' in next) text(act, next.trapos.some(({ state, seat }) => state === 'held' && seat === me) ? 'Tirar' : 'Trapazo')
      else next.corners.forEach(({ owner, taker, progress }, i) => {
        const fill = corners[i].firstElementChild as HTMLElement
        paint(corners[i], owner)
        paint(fill, taker)
        fill.style.transform = `scaleX(${taker === null ? 0 : progress})`
      })
      show(double, next.is_double)
      if (before && phase === 'play' && next.is_double && !isDouble) speech.shout('¡Se define!', 'neutro', DOUBLE[what], 'ya')
      isDouble = next.is_double
      const extra = 'is_extra' in next && next.is_extra
      if (before && phase === 'play' && extra && !isExtra) speech.shout('¡Alargue!', 'neutro', 'El próximo trapo gana', 'ya')
      isExtra = extra
      if (phase === before) return
      if (phase === 'over') tell(next, mine, members)
      if (phase === 'countdown' && mine !== undefined) speech.shout(START[what], 'neutro', WELCOME[mine], 'ya')
      if (phase === 'play' && before) speech.shout('¡Dale!', 'bien', undefined, 'ya')
      if (phase !== 'over' || !before) return
      const { winner } = next
      if (winner === null) speech.shout('¡Empate!', 'neutro', undefined, 'ya')
      else if (mine === undefined) speech.shout(WON[winner], 'neutro', undefined, 'ya')
      else speech.shout(winner === mine ? '¡Ganaste!' : '¡Perdiste!', winner === mine ? 'bien' : 'mal', WON[winner], 'ya')
    },
    tell(kind: News['kind'], me: boolean, ours: boolean) {
      const { [me ? 'me' : ours ? 'ours' : 'theirs']: line } = NEWS[kind]
      if (line) speech.shout(line[0], ours ? 'bien' : 'mal', line[1], 'ya')
    },
    took(kind: DropKind) { speech.shout(TOOK[kind][0], 'bien', TOOK[kind][1], 'ya') },
    warn(kind: PassKind) { speech.shout(COMING[kind], 'mal', 'Salí de la franja roja', 'ya') },
    strike(me: boolean, mine: boolean, fell: boolean, passed: boolean) {
      if (!fell) return
      if (me) speech.shout(passed ? '¡Te llevó puesto!' : '¡Te sacaron!', 'mal', undefined, 'ya')
      else if (mine) speech.shout('¡Afuera!', 'bien', undefined, 'ya')
    },
    tick() {
      level.tick()
      return phase !== null && showTimeLeft(endsAt, phase === 'over', clock, onward)
    },
    hide() { phase = null; show(board, false); show(hit, false); show(result, false); show(ending, false); level.clear(); speech.clear() },
  }
}
