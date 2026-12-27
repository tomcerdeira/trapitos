import './speech.css'
import { h, sized } from './dom'
import { garland } from './filete'
import type { Hud } from './types'

const SHOUT_MS = 1100
const SHOUT_SUB_MS = 1600
const SHOUT_LETTER_MS = 30

export function createSpeech(host: HTMLElement, stack: HTMLElement): Pick<Hud, 'say' | 'shout'> & { hush(): void } {
  let bubble: HTMLElement | null = null
  let timer = 0
  let loud: HTMLElement | null = null
  const hush = () => { clearTimeout(timer); bubble?.remove(); bubble = null }

  return {
    hush,
    say(who, line, seconds = Math.min(6, 1.6 + line.length * 0.055)) {
      hush()
      const wave = h('span.onda', { 'aria-hidden': 'true' }, ...Array.from({ length: 7 }, () => h('i')))
      bubble = h('div.subtitulo', { role: 'status' }, who ? h('header', {}, wave, who) : null, h('p', {}, line))
      stack.append(bubble)
      timer = window.setTimeout(hush, seconds * 1000)
    },
    shout(line, tone, sub) {
      loud?.remove()
      const cv = h('canvas', { 'aria-hidden': 'true' })
      const el = h(`div.grito.${tone === 'plata' ? 'plata-t' : tone}`, { role: 'status' }, h('b', {}, line), tone === 'bien' && cv, sub ? h('span', {}, sub) : null)
      const ms = sub ? SHOUT_SUB_MS + sub.length * SHOUT_LETTER_MS : SHOUT_MS
      el.style.animationDuration = `${ms}ms`
      loud = el
      host.append(el)
      if (tone === 'bien') garland(sized(cv, cv.clientWidth, cv.clientHeight), cv.clientWidth / 2, cv.clientHeight / 2, cv.clientWidth / 2)
      setTimeout(() => el.remove(), ms)
    },
  }
}
