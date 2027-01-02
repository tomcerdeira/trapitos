import { h, show, text } from './dom'

const LINE_LIMIT = 4
const LINE_MS = 5000

/** What the player needs while they have the rag: how far the pole is, and if one more hit takes it away. */
export function createCarry() {
  const fill = h('u'), far = h('b.fina'), risk = h('small')
  const el = h('div.llevas', { hidden: true }, h('p', {}, h('b', {}, 'Tenés el trapo'), far), h('div.meta', { 'aria-hidden': 'true' }, fill), risk)
  return {
    el,
    show(now: { left: number; whole: number; hits: number } | null, color: string) {
      show(el, !!now)
      if (!now) return
      el.style.setProperty('--equipo', color)
      if (Number.isFinite(now.left)) {
        text(far, `${Math.round(now.left)} m`)
        fill.style.transform = `scaleX(${Math.min(1, Math.max(0.02, 1 - now.left / now.whole))})`
      }
      el.classList.toggle('riesgo', now.hits > 0)
      text(risk, now.hits > 0 ? 'Un trapazo más y lo perdés' : 'Aguantás un trapazo')
    },
  }
}

/** The last things that happened, with the name of who did them. */
export function createFeed() {
  const el = h('ul.relato', { 'aria-hidden': 'true' })
  const clear = () => el.replaceChildren()
  return {
    el,
    clear,
    add(name: string, color: string, did: string) {
      const who = h('b')
      who.textContent = name // a name is never translated
      who.style.color = color
      const line = h('li', {}, who, ' ', h('span', {}, did))
      el.prepend(line)
      while (el.children.length > LINE_LIMIT) el.lastElementChild!.remove()
      setTimeout(() => line.remove(), LINE_MS)
    },
  }
}
