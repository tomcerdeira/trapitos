import './match.css'
import type { Input } from '../core/inputTypes'
import type { Banner, BannersState, DropKind, GameId, MatchState, News, PassKind, Prize, Team } from '../online/socket'
import { createCarry, createFeed } from './carry'
import { h, show, text } from './dom'
import { createLevel } from './level'
import { createRadar } from './radar'
import type { Progress } from '../online/progress'
import { type Person, personLine } from './lobby'
import { KEY } from './prompts'
import { createSpeech } from './speech'
import { TEAM_COLORS } from './teams'
import { showTimeLeft } from './timeLeft'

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
  steal: { me: ['¡Lo tenés!'], theirs: ['¡Se llevan tu trapo!', 'Frenalos a trapazos'] },
  catch: { me: ['¡Qué pase!'] },
  lose: {},
  return: { me: ['¡Lo salvaste!'] },
  score: { me: ['¡Trapo capturado!', 'Fuiste vos'], ours: ['¡Trapo capturado!'], theirs: ['¡Punto para ellos!'] },
  throw: {},
}

const DID: Partial<Record<News['kind'], string>> = { steal: 'robó el trapo', lose: 'perdió el trapo', return: 'salvó su trapo', catch: 'atajó el pase', score: '¡capturó el trapo!' }
/** A bit more than DASH_COOLDOWN_MS in the room server, because the messages do not all take the same time. */
export const DASH_RECHARGE_MS = 3_620

const whereIs = ({ state, left }: Banner) => state === 'home' ? 'Trapo en casa' : state === 'held' ? '¡Trapo robado!' : left === null ? 'Trapo en el aire' : `Trapo en el piso ${left}`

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
  // In this game the player has to see the rag and the way, so only the points get big letters.
  const [good, bad] = what === 'trapos' ? ['meta', 'alerta'] as const : ['bien', 'mal'] as const
  const sides = NAMES.map((name, i) => {
    const points = h('b.fina', {}, '0')
    const you = h('small', { hidden: true }, 'Tu equipo')
    const bar = h('u')
    const rag = h('em')
    const el = h('div', {}, h('p', {}, points, h('small', {}, `/${goal}`)), h('div.meta', { 'aria-hidden': 'true' }, bar), h('span', {}, name), what === 'trapos' && rag, you)
    el.style.setProperty('--equipo', TEAM_COLORS[i])
    return { el, points, bar, you, rag }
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
  const dash = h('button.btn.pique', { type: 'button', hidden: true }, h('span', {}, 'Pique'), h('kbd.tecla', {}, KEY.ahi), h('u'))
  input.bind(dash, 'ahi')
  const carry = createCarry(), feed = createFeed(), radar = createRadar()
  let dashedAt = -Infinity
  const verdict = h('h2.fina')
  const teams = h('div.equipos')
  const onward = h('p', { role: 'timer' })
  const ending = h('div.fin', { hidden: true }, h('b.fina', {}, 'Fin de la partida'), onward)
  const result = h('section.espera.resultado', { hidden: true, 'aria-label': 'Resultado' }, verdict, teams)
  const level = createLevel()
  host.append(board, ending, result, level.el, level.pop)
  if (what === 'trapos') host.append(carry.el, feed.el, radar.el)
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
    buttons: what === 'trapos' ? [dash, hit] : [hit],
    carry(now: Parameters<typeof carry.show>[0], mine: Team | undefined, hasMate: boolean) {
      carry.show(phase === 'play' ? now : null, TEAM_COLORS[mine ?? 0])
      if (what === 'trapos') text(act, now ? hasMate ? 'Pasar' : 'Tirar' : 'Trapazo')
    },
    radar: (now: Parameters<typeof radar.draw>[0], t: number) => radar.draw(phase === 'play' || phase === 'countdown' ? now : null, t),
    dashed() { dashedAt = performance.now() },
    earn: level.earn,
    progress(now: Progress | null) { if (phase === 'over') level.tell(now) },
    show(next: MatchState, mine: Team | undefined, me: number, members: readonly Member[]) {
      const before = phase
      phase = next.phase
      endsAt = performance.now() + next.ends_in_ms
      show(board, phase !== 'over')
      for (const button of [dash, hit]) show(button, phase === 'play' && mine !== undefined)
      show(result, phase === 'over')
      show(ending, phase === 'over')
      sides.forEach(({ points, bar, you }, i) => {
        const score = String(next.score[i])
        if (what === 'trapos' && before && score !== points.textContent && score !== '0') points.animate([{ transform: 'scale(2.1) rotate(-9deg)' }, { transform: 'scale(0.9)', offset: 0.6 }, { transform: 'none' }], { duration: 550, easing: 'ease-out' })
        text(points, score)
        bar.style.transform = `scaleX(${Math.min(1, next.score[i] / goal)})`
        show(you, i === mine)
      })
      const ahead = mine === undefined ? 0 : next.score[mine] - next.score[mine ? 0 : 1]
      show(lead, mine !== undefined)
      const [task, mood] = 'trapos' in next && mine !== undefined ? taskOf(next, mine, me) : [ahead > 0 ? 'Vas ganando' : ahead < 0 ? 'Vas perdiendo' : 'Van iguales', Math.sign(ahead)]
      text(lead, task)
      lead.dataset.va = String(mood)
      if ('trapos' in next) next.trapos.forEach((trapo, i) => { text(sides[i].rag, whereIs(trapo)); sides[i].rag.classList.toggle('falta', trapo.state !== 'home') })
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
    tell(kind: News['kind'], me: boolean, ours: boolean, name: string, team: Team) {
      const did = DID[kind]
      if (did) feed.add(name, TEAM_COLORS[team], did)
      const { [me ? 'me' : ours ? 'ours' : 'theirs']: line } = NEWS[kind]
      const isBig = kind === 'score'
      if (line) speech.shout(line[0], ours ? isBig ? 'bien' : good : isBig ? 'mal' : bad, line[1], 'ya')
    },
    took(kind: DropKind) { speech.shout(TOOK[kind][0], good, TOOK[kind][1], 'ya') },
    warn(kind: PassKind) { speech.shout(COMING[kind], bad, 'Salí de la franja roja', 'ya') },
    strike(me: boolean, mine: boolean, fell: boolean, passed: boolean) {
      if (!fell) return
      if (me) speech.shout(passed ? '¡Te llevó puesto!' : '¡Te sacaron!', bad, undefined, 'ya')
      else if (mine) speech.shout('¡Afuera!', good, undefined, 'ya')
    },
    tick() {
      level.tick()
      const k = Math.min(1, (performance.now() - dashedAt) / DASH_RECHARGE_MS)
      dash.style.setProperty('--carga', String(k))
      dash.classList.toggle('lista', k === 1)
      return phase !== null && showTimeLeft(endsAt, phase === 'over', clock, onward)
    },
    hide() { phase = null; show(board, false); show(hit, false); show(dash, false); show(carry.el, false); show(radar.el, false); feed.clear(); show(result, false); show(ending, false); level.clear(); speech.clear() },
  }
}
