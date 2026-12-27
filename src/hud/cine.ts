import './cine.css'
import { h, replay, show, text } from './dom'
import type { Hud } from './types'

/** The film look of a scene: two black bars, a black cut, a camera flash, a title and what they say. */
export function createCine(host: HTMLElement): Hud['cine'] {
  const [title, sub, who, line] = [h('strong.fina'), h('span'), h('header'), h('p')]
  const card = h('div.cartel', { role: 'status', hidden: true }, title, sub)
  const said = h('div.dicho', { role: 'status', hidden: true }, who, line)
  const skip = h('span.saltar', {}, 'Tocá para saltar')
  const [dark, flash] = [h('div.negro'), h('div.flash')]
  const el = h('section.cine', { hidden: true }, h('i.banda'), h('i.banda.abajo'), dark, flash, card, said, skip)
  host.append(el)
  return {
    film(on) { el.classList.toggle('rodando', on) },
    open(on) { show(el, on); if (!on) { el.classList.remove('rodando'); dark.style.opacity = '0'; show(card, false); show(said, false) } },
    dark(k) { dark.style.opacity = String(k) },
    flash() { replay(flash, 'dispara') },
    title(big, small = '') { show(card, !!big); if (big) { text(title, big); text(sub, small); replay(card, 'entra') } },
    say(name, words) { show(said, !!words); if (words) { text(who, name); text(line, words) } },
  }
}
