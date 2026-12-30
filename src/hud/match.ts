import './match.css'
import type { Input } from '../core/inputTypes'
import type { MatchState, Team } from '../online/socket'
import { h, show, text } from './dom'
import { KEY } from './prompts'
import { createSpeech } from './speech'

export const TEAM_COLORS = ['#6db9f2', '#ff8a3d'] as const
const NAMES = ['Camisas', 'Chalecos'] as const
const WELCOME = ['Sos de las camisas celestes', 'Sos de los chalecos naranjas'] as const
const WON = ['¡Ganan las camisas!', '¡Ganan los chalecos!'] as const

export type MatchHud = ReturnType<typeof createMatchHud>

export function createMatchHud(host: HTMLElement, input: Input) {
  const sides = NAMES.map((name, i) => {
    const points = h('b.fina', {}, '0')
    const you = h('small', { hidden: true }, 'Tu equipo')
    const el = h('div', {}, points, h('span', {}, name), you)
    el.style.setProperty('--equipo', TEAM_COLORS[i])
    return { el, points, you }
  })
  const clock = h('time.fina')
  const corners = [0, 1, 2].map(() => h('i', {}, h('u')))
  const board = h('div.tanteador', { hidden: true }, sides[0].el, h('div.medio', {}, clock, h('div.esquinas', { 'aria-hidden': 'true' }, ...corners)), sides[1].el)
  const hit = h('button.btn.lleno.trapazo', { type: 'button', hidden: true }, 'Trapazo', h('kbd.tecla', {}, KEY.latigazo))
  input.bind(hit, 'latigazo')
  host.append(board)
  const speech = createSpeech(host, h('div'), () => false)
  let endsAt = 0
  let phase: MatchState['phase'] | null = null

  const paint = (el: HTMLElement, team: Team | null) => { el.style.background = team === null ? '' : TEAM_COLORS[team] }

  return {
    hit,
    show(next: MatchState, mine: Team | undefined) {
      const before = phase
      phase = next.phase
      endsAt = performance.now() + next.ends_in_ms
      show(board, phase !== 'over')
      show(hit, phase === 'play' && mine !== undefined)
      sides.forEach(({ points, you }, i) => { text(points, String(next.score[i])); show(you, i === mine) })
      next.corners.forEach(({ owner, taker, progress }, i) => {
        const fill = corners[i].firstElementChild as HTMLElement
        paint(corners[i], owner)
        paint(fill, taker)
        fill.style.transform = `scaleX(${taker === null ? 0 : progress})`
      })
      if (phase === before) return
      if (phase === 'countdown' && mine !== undefined) speech.shout('¡Copá la cuadra!', 'neutro', WELCOME[mine], 'ya')
      if (phase === 'play' && before) speech.shout('¡Dale!', 'bien', undefined, 'ya')
      if (phase !== 'over' || !before) return
      const { winner, score } = next
      const left = winner !== null && score[winner] <= score[winner ? 0 : 1]
      speech.shout(winner === null ? '¡Empate!' : WON[winner], winner === null ? 'neutro' : winner === mine ? 'bien' : 'mal', left ? 'El otro equipo se fue' : `${score[0]} - ${score[1]}`, 'ya')
    },
    strike(me: boolean, mine: boolean, fell: boolean) {
      if (!fell) return
      if (me) speech.shout('¡Te sacaron!', 'mal', undefined, 'ya')
      else if (mine) speech.shout('¡Afuera!', 'bien', undefined, 'ya')
    },
    tick() {
      if (!phase || phase === 'over') return
      const left = Math.max(0, Math.ceil((endsAt - performance.now()) / 1000))
      text(clock, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)
    },
    hide() { phase = null; show(board, false); show(hit, false); speech.clear() },
  }
}
