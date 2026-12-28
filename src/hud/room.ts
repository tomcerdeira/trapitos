import './room.css'
import { device, h, show, text } from './dom'
import { createMarkers } from './markers'
import { KEY } from './prompts'

export function roomHud(root: HTMLElement, leave: () => void, whistle: () => void) {
  const status = h('p', { role: 'status' }, 'Entrando a la sala')
  const invite = h('input', { type: 'text', readonly: true, hidden: true, 'aria-label': 'Enlace de invitación' })
  const copy = h('button.btn.lleno', { type: 'button', hidden: true }, 'Copiar invitación')
  const exit = h('button.btn', { type: 'button', onclick: leave }, 'Salir de la sala')
  const call = h('button.btn', { type: 'button', onclick: whistle, hidden: true }, 'Silbar', h('kbd.tecla', {}, KEY.silbar))
  const hint = h('p.indicacion', { hidden: true }, device.touch ? 'Arrastrá a la izquierda para moverte' : 'Movete con WASD o las flechas')
  const markers = createMarkers()
  const el = h('div.hud.sala', {}, markers.el,
    h('div.cabecera', {}, h('div.cartel', {}, h('b.fina', {}, 'La Boca'), status), copy, exit),
    invite, hint, call)
  el.classList.toggle('tactil', device.touch)
  root.append(el)
  document.addEventListener('keydown', e => {
    if (e.key === 'Tab' || (e.target instanceof HTMLButtonElement && (e.key === 'Enter' || e.key === ' '))) e.stopPropagation()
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
    status(label: string, url = '', playing = false) {
      text(status, label)
      text(exit, playing ? 'Salir de la sala' : 'Volver al inicio')
      if (invite.value !== url) invite.value = url
      show(copy, !!url)
      if (!url) show(invite, false)
      show(call, playing)
      show(hint, playing && !moved)
    },
    moved() { moved = true; show(hint, false) },
  }
}
