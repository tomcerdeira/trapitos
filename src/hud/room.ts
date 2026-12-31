import './room.css'
import { device, h, show, text } from './dom'
import type { GameId } from '../online/socket'
import { createLobby, GAMES } from './lobby'
import { createMarkers } from './markers'
import { KEY } from './prompts'
import { createShouts, SHOUTS } from './shouts'

export function roomHud(root: HTMLElement, game: GameId, teamSize: number, leave: () => void, pause: () => void, whistle: () => void, shout: (id: number) => void, play: () => void) {
  const status = h('p', { role: 'status' }, 'Buscando partida')
  const again = h('button.btn.lleno', { type: 'button', hidden: true, onclick: play }, 'Jugar otra vez')
  const exit = h('button.btn', { type: 'button', onclick: leave }, 'Volver')
  const menu = h('button.btn.menu', { type: 'button', onclick: pause, hidden: true }, 'Pausa', h('kbd.tecla', {}, KEY.pausa))
  const call = h('button.btn', { type: 'button', onclick: whistle, hidden: true }, 'Silbar', h('kbd.tecla', {}, KEY.silbar))
  const hint = h('p.indicacion', { hidden: true }, device.touch ? 'Arrastrá a la izquierda para moverte' : 'Movete con WASD o las flechas')
  const markers = createMarkers()
  const shouts = createShouts(SHOUTS[game], shout)
  const where = h('b.fina', {}, GAMES[game].name)
  const title = h('p.destino.fina', { hidden: true })
  const lobby = createLobby(game, teamSize)
  const el = h('div.hud.sala', {}, markers.el, shouts.bubbles,
    h('div.cabecera', {}, h('div.cartel', {}, where, status), again, exit, menu),
    title, lobby.el, lobby.guide, hint)
  el.classList.toggle('tactil', device.touch)
  root.append(el)
  document.addEventListener('keydown', e => {
    // A clicked button keeps the focus, and Space would press it again in the middle of the game.
    if (e.key === 'Tab' || (e.key === 'Enter' && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))) e.stopPropagation()
  })
  let moved = false
  return {
    el,
    /** The button of the mini game goes next to the others. */
    act(button: HTMLElement) { el.append(h('div.manos', {}, shouts.button, call, button), shouts.menu) },
    markers,
    shouts,
    lobby,
    status(label: string, playing = false) {
      text(status, label)
      show(exit, !playing)
      show(menu, playing)
      show(call, playing)
      shouts.offer(playing)
      show(hint, playing && !moved)
    },
    /** While the camera flies to a place, only its name shows. */
    fly(place: string | null) {
      el.classList.toggle('volando', !!place)
      show(title, !!place)
      if (!place) return
      text(where, place)
      text(title, place)
    },
    offer(on: boolean) { show(again, on) },
    moved() { moved = true; show(hint, false) },
  }
}
