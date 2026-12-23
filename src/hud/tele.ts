import { device, h, text } from './dom'
import type { Hud } from './types'

/** Inside the stadium: the score, the shout of the goal and the way out. */
export function createTele(host: HTMLElement): Hud['tele'] {
  let el: HTMLElement | null = null
  let keys: AbortController | null = null
  const [score, goal] = [h('b'), h('strong')]
  return (s, leave) => {
    if (!s) { keys?.abort(); el?.remove(); el = null; return }
    if (!el) {
      const out = () => leave?.()
      el = h('section.tele', { 'aria-label': 'Adentro de la Bombonera' }, h('p.tanteador', {}, score), goal,
        h('div.mandos', {}, h('button.btn', { type: 'button', onclick: out }, 'Volver a la cuadra'), h('span.ayuda', {}, device.touch ? 'Arrastrá para mirar' : 'V para volver')))
      host.append(el)
      keys = new AbortController()
      addEventListener('keydown', (e) => { if (!e.repeat && ['KeyV', 'KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); out() } }, { signal: keys.signal })
    }
    text(score, s.score)
    text(goal, s.goal ?? '')
  }
}
