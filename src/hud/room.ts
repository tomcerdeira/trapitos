import './room.css'
import { device, h, show, text } from './dom'
import type { Input } from '../core/inputTypes'
import { createMarkers } from './markers'
import { createMatchHud } from './match'
import { KEY } from './prompts'

export function roomHud(root: HTMLElement, input: Input, leave: () => void, whistle: () => void, start: () => void) {
  const status = h('p', { role: 'status' }, 'Entrando a la sala')
  const invite = h('input', { type: 'text', readonly: true, hidden: true, 'aria-label': 'Enlace de invitación' })
  const copy = h('button.btn.invitar', { type: 'button', hidden: true }, 'Copiar invitación')
  const play = h('button.btn.lleno', { type: 'button', hidden: true, onclick: start })
  const exit = h('button.btn', { type: 'button', onclick: leave }, 'Salir de la sala')
  const call = h('button.btn', { type: 'button', onclick: whistle, hidden: true }, 'Silbar', h('kbd.tecla', {}, KEY.silbar))
  const hint = h('p.indicacion', { hidden: true }, device.touch ? 'Arrastrá a la izquierda para moverte' : 'Movete con WASD o las flechas')
  const markers = createMarkers()
  const el = h('div.hud.sala', {}, markers.el,
    h('div.cabecera', {}, h('div.cartel', {}, h('b.fina', {}, 'La Boca'), status), play, copy, exit),
    invite, hint)
  const match = createMatchHud(el, input)
  el.append(h('div.manos', {}, call, match.hit))
  el.classList.toggle('tactil', device.touch)
  root.append(el)
  document.addEventListener('keydown', e => {
    // A clicked button keeps the focus, and Space would press it again in the middle of the game.
    if (e.key === 'Tab' || (e.key === 'Enter' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))) e.stopPropagation()
  })
  let reset = 0
  let moved = false
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(invite.value)
      text(copy, 'Invitación copiada')
      clearTimeout(reset)
      reset = window.setTimeout(() => text(copy, 'Copiar invitación'), 2300)
    } catch {
      show(invite, true)
      invite.focus()
      invite.select()
    }
  }
  return {
    markers,
    match,
    /** `waiting`: no match runs now. */
    offer(waiting: boolean, players: number, again: boolean) {
      show(play, waiting)
      play.disabled = players < 2
      text(play, players < 2 ? 'Copá la cuadra: falta un amigo' : again ? 'Revancha' : 'Jugar Copá la cuadra')
      copy.classList.toggle('lleno', players < 2)
      el.classList.toggle('en-partido', !waiting)
    },
    status(label: string, url = '', playing = false) {
      text(status, label)
      text(exit, playing ? 'Salir de la sala' : 'Volver')
      if (invite.value !== url) invite.value = url
      show(copy, !!url)
      if (!url) show(invite, false)
      show(call, playing)
      if (!playing) show(play, false)
      show(hint, playing && !moved)
    },
    moved() { moved = true; show(hint, false) },
  }
}
