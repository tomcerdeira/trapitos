import './speech.css'
import { h, sized } from './dom'
import { garland } from './filete'
import type { Hud, Turn } from './types'

const LEAST = 2.5
const TICK_MS = 100
const MAX_STEP = 0.25
const WAITING = 5
const QUICK = 1.1

/** Seconds that a line needs to be read. */
const reading = (line: string) => Math.max(LEAST, 1 + line.length * 0.04)

interface Text { seconds: number; least: number; turn?: Turn; show(): HTMLElement }

/** One place on the screen. Texts wait here, so a new one does not erase one that nobody read yet. */
function createLane(covered: () => boolean): { add(t: Text): boolean; clear(): void } {
  let now: { el: HTMLElement; text: Text; age: number } | null = null
  let waiting: readonly Text[] = []
  let timer = 0
  let last = 0

  const take = () => { now?.el.remove(); now = null }
  const clear = () => { clearInterval(timer); timer = 0; waiting = []; take() }
  const next = () => {
    take()
    const [text, ...rest] = waiting
    if (!text) return clear()
    waiting = rest
    now = { text, age: 0, el: text.show() }
  }
  const tick = () => {
    const t = performance.now()
    const dt = Math.min(MAX_STEP, (t - last) / 1000)
    last = t
    if (!now) return
    const hold = covered()
    now.el.style.animationPlayState = hold ? 'paused' : ''
    now.el.style.visibility = hold ? 'hidden' : ''
    if (hold) return
    now.age += dt
    if (now.age >= (waiting.length ? now.text.least : now.text.seconds)) next()
  }

  return {
    clear,
    add(text) {
      if (text.turn === 'charla' && (now || covered())) return false
      const atOnce = text.turn === 'ya' || now?.text.turn === 'charla'
      waiting = atOnce ? [text] : [...waiting, text].slice(-WAITING)
      if (atOnce || !now) next()
      if (!timer) { last = performance.now(); timer = window.setInterval(tick, TICK_MS) }
      return true
    },
  }
}

interface Speech extends Pick<Hud, 'say' | 'shout'> { clear(): void }

export function createSpeech(host: HTMLElement, stack: HTMLElement, covered: () => boolean): Speech {
  const talk = createLane(() => covered() || stack.classList.contains('fuera'))
  const loud = createLane(covered)

  return {
    clear() { talk.clear(); loud.clear() },
    say(who, line, seconds = Math.min(6, 1.6 + line.length * 0.055), turn) {
      const least = reading(line)
      return talk.add({ seconds: Math.max(seconds, least), least, turn, show() {
        const wave = h('span.onda', { 'aria-hidden': 'true' }, ...Array.from({ length: 7 }, () => h('i')))
        const el = h('div.subtitulo', { role: 'status' }, who ? h('header', {}, wave, who) : null, h('p', {}, line))
        stack.append(el)
        return el
      } })
    },
    shout(line, tone, sub, turn) {
      const seconds = turn === 'ya' && !sub ? QUICK : reading(`${line} ${sub ?? ''}`)
      loud.add({ seconds, least: seconds, turn, show() {
        const cv = h('canvas', { 'aria-hidden': 'true' })
        const el = h(`div.grito.${tone === 'plata' ? 'plata-t' : tone}`, { role: 'status' }, h('b', {}, line), tone === 'bien' && cv, sub ? h('span', {}, sub) : null)
        el.style.animationDuration = `${seconds}s`
        host.append(el)
        if (tone === 'bien') garland(sized(cv, cv.clientWidth, cv.clientHeight), cv.clientWidth / 2, cv.clientHeight / 2, cv.clientWidth / 2)
        return el
      } })
    },
  }
}
