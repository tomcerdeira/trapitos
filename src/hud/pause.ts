import type { GameId } from '../online/socket'
import type { Grupo } from '../rules'
import { device, h, text } from './dom'
import { showCredits } from './results'
import type { Sheets } from './sheet'
import type { Controls, PauseActions } from './types'

const KEYS: [string[], string][] = [
  [['W', 'A', 'S', 'D'], 'Caminar'], [['Shift'], 'Correr'], [['Q'], 'Silbar'], [['E'], 'Usar'], [['F'], 'Trapazo'],
  [['M'], 'Mapa'], [['Tab'], 'Celu'], [['P'], 'Foto'],
]
const GUIDE_KEYS: [string[], string][] = [[['S'], 'Dale, dale'], [['W'], 'Para adelante'], [['A', 'D'], 'Quebrá'], [['Espacio'], '¡Ahí!']]
const SHOUT_KEYS: [string[], string] = [['1', '2', '3', '4'], 'Gritar']
const ONLINE_KEYS: Record<GameId, [string[], string][][]> = {
  'copa-la-cuadra': [KEYS.slice(0, 2), [KEYS[2], KEYS[4], SHOUT_KEYS]],
  'captura-el-trapo': [KEYS.slice(0, 2), [KEYS[2], KEYS[4], [['F'], 'Con el trapo: tirarlo'], [['Espacio'], 'Pique'], SHOUT_KEYS]],
  'el-ultimo-en-la-calle': [KEYS.slice(0, 2), [KEYS[2], KEYS[4], [['F'], 'Apretado: agarrar a uno'], SHOUT_KEYS, [['1', '2', '3'], 'Elegir el carril, si quedaste afuera'], [['F'], 'Elegir qué mandás, si quedaste afuera']]],
}
const TOUCHES: [string, string][] = [
  ['Pulgar izquierdo', 'Caminar. A fondo, correr'], ['Arrastrar a la derecha', 'Mirar'], ['Pellizcar', 'Acercar'], ['Tocar el mapita', 'Mapa'],
]
const GUIDE_TOUCHES: [string, string][] = [['Pulgar abajo', 'Dale, dale'], ['A los costados', 'Quebrá'], ['Soltar', 'Frenar']]
const ONLINE_TOUCHES: Record<GameId, [string, string][][]> = {
  'copa-la-cuadra': [TOUCHES.slice(0, 1), TOUCHES.slice(1, 2)],
  'captura-el-trapo': [TOUCHES.slice(0, 1), TOUCHES.slice(1, 2)],
  'el-ultimo-en-la-calle': [TOUCHES.slice(0, 1), TOUCHES.slice(1, 2)],
}

const VOLUMES: readonly (readonly [Grupo, string])[] = [['musica', 'Música'], ['voces', 'Voces'], ['efectos', 'Efectos'], ['calle', 'Calle']]

const line = (left: HTMLElement | string, right: string) => h('div', {}, h('dt', {}, left), h('dd', {}, right))
const touchLine = ([what, does]: [string, string]) => line(what, does)
const keyLine = ([keys, what]: [string[], string]) => line(h('span.teclas', {}, ...keys.map((k) => h('kbd.tecla', {}, k))), what)

interface Pause { set(a: PauseActions | null, controls?: Controls): void; readonly on: boolean; back(): void; drop(): void }

export function createPause(sheets: Sheets): Pause {
  let current: { a: PauseActions; controls: Controls } | null = null
  let muted = false

  const render = () => {
    if (!current) return
    const { a, controls } = current
    const keys = controls === 'teclado'
    const label = () => `Sonido: ${muted ? 'no' : 'sí'}`
    const sliders = VOLUMES.map(([g, name]) => {
      const move = (done: boolean) => () => a.tune(g, Number(range.value) / 100, done)
      const range = h('input', { type: 'range', min: 0, max: 100, step: 5, value: Math.round(a.volume[g] * 100), disabled: muted, oninput: move(false), onchange: move(true) })
      return { range, row: h('label', {}, h('span', {}, name), range) }
    })
    const sound = h('button.btn', { type: 'button', onclick: () => { muted = a.mute(); text(sound, label()); for (const s of sliders) s.range.disabled = muted } }, label())
    const resume = () => { drop(); a.resume() }
    sheets.show({ kind: 'pausa', label: 'Pausa', onEsc: resume }, h('section.hoja.pausa', {},
      h('h2.fina', {}, 'Pausa'),
      !!a.online && h('p', {}, 'La partida sigue mientras mirás esto.'),
      h('div.volumen', {}, ...sliders.map((s) => s.row)),
      h('div.controles', {}, ...(a.online ? (keys ? ONLINE_KEYS[a.online].map((k) => k.map(keyLine)) : ONLINE_TOUCHES[a.online].map((k) => k.map(touchLine))).map((lines) => h('dl', {}, ...lines)) : [
        h('dl', {}, ...(keys ? KEYS.map(keyLine) : TOUCHES.map(touchLine))),
        h('dl', {}, h('p.titulito', {}, 'Con un auto entrando'), ...(keys ? GUIDE_KEYS.map(keyLine) : GUIDE_TOUCHES.map(touchLine)))])),
      h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: resume }, 'Seguir'), sound,
        !!a.tutorial && h('button.btn', { type: 'button', onclick: () => { drop(); a.tutorial!.toggle() } }, a.tutorial.active ? 'Saltar el tutorial' : 'Repetir el tutorial'),
        !a.online && h('button.btn', { type: 'button', onclick: a.credits }, 'Créditos'),
        h('button.btn', { type: 'button', onclick: () => { drop(); a.title() } }, a.online ? 'Salir de la partida' : 'Volver al inicio'))))
  }
  const drop = () => { if (!current) return; current = null; sheets.close() }

  return {
    get on() { return current !== null },
    back: render,
    drop,
    set(a, controls = device.touch ? 'tactil' : 'teclado') {
      if (!a) return drop()
      current = { a, controls }
      muted = a.muted ?? muted
      render()
    },
  }
}

export const creditsFrom = (sheets: Sheets, pause: Pause) => () => showCredits(sheets, () => { if (pause.on) pause.back(); else sheets.close() })
