import './level.css'
import { levelOf } from '../levels'
import type { Progress } from '../online/progress'
import { calm, h, show, text } from './dom'

const FILL_MS = 1400
/** The panel shows after the big word. See level.css. */
const FILL_AFTER_MS = 2600
const POP_MS = 1300

/** The points that a player gets, over the street and then in a panel at the end of the match. */
export function createLevel() {
  const pop = h('p.sumado.fina', { hidden: true })
  const title = h('h3.fina'), up = h('p.subio', { hidden: true }, '¡Subiste de nivel!')
  const bar = h('u'), gained = h('b.fina'), left = h('span')
  const count = (name: string) => {
    const value = h('b.fina')
    return { value, el: h('div', {}, value, h('span', {}, name)) }
  }
  const [matches, wins, streak] = ['Partidas', 'Victorias', 'Racha'].map(count)
  const failed = h('p', { hidden: true }, 'No se guardó tu XP')
  const body = h('div', {}, title, up, h('div.barra', { 'aria-hidden': 'true' }, bar), h('p.gana', {}, gained, left), h('div.cuentas', {}, matches.el, wins.el, streak.el))
  const el = h('section.espera.sucesos.nivel', { hidden: true, 'aria-label': 'Tu nivel' }, body, failed)
  let last = 0, sum = 0, poppedAt = 0

  return {
    el,
    pop,
    /** `xp` is the total of this match. Points that come together show as one number. */
    earn(xp: number) {
      const more = xp - last
      last = xp
      if (more <= 0) return
      sum = performance.now() - poppedAt < POP_MS ? sum + more : more
      poppedAt = performance.now()
      text(pop, `+${sum} XP`)
      show(pop, true)
      if (!calm.matches) pop.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
    },
    tick() { if (performance.now() - poppedAt > POP_MS) show(pop, false) },
    /** Null when the site did not save the match. */
    tell(progress: Progress | null) {
      show(el, true)
      show(body, !!progress)
      show(failed, !progress)
      if (!progress) return
      const before = levelOf(Math.max(0, progress.xp - last)), after = levelOf(progress.xp)
      const from = `scaleX(${before.into / before.need})`, to = `scaleX(${after.into / after.need})`
      text(title, `Nivel ${after.level}`)
      show(up, after.level > before.level)
      text(gained, `+${last} XP`)
      text(left, `Faltan ${after.need - after.into} para el nivel ${after.level + 1}`)
      text(matches.value, String(progress.matches))
      text(wins.value, String(progress.wins))
      text(streak.value, String(progress.streak))
      bar.style.transform = to
      if (calm.matches) return
      const steps = after.level > before.level ? [{ transform: from }, { transform: 'scaleX(1)', offset: 0.55 }, { transform: 'scaleX(0)', offset: 0.56 }, { transform: to }] : [{ transform: from }, { transform: to }]
      bar.animate(steps, { duration: FILL_MS, delay: FILL_AFTER_MS, fill: 'backwards', easing: 'ease-out' })
    },
    clear() { last = sum = poppedAt = 0; show(pop, false); show(el, false) },
  }
}
