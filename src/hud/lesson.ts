import './lesson.css'
import type { Action } from '../core/inputTypes'
import { device, h } from './dom'
import type { LessonId } from './types'

type Place = 'centro' | 'junto-boton' | 'junto-guia' | 'junto-palanca'
interface Hint { text: string; draw: () => HTMLElement; place: Place }

const key = (label: string, cls = '', delay = 0) => {
  const k = h('kbd.tecla', {}, label)
  if (cls) k.classList.add(cls)
  if (delay) k.style.setProperty('--d', `${delay}s`)
  return k
}
const row = (...k: HTMLElement[]) => h('div.dibujo.fila', {}, ...k)
const stick = (cls: string) => { const a = h('div.dibujo.aro', {}, h('i')); a.classList.add(cls); return a }
const tap = () => h('div.dibujo.toque')

const SAVED = '¡Ya sabés estacionar! El juego se guarda solo.'

const PC: Record<LessonId, Hint> = {
  mover: { text: 'Caminá hasta un lugar libre. Con Shift corrés.', place: 'centro', draw: () => h('div.dibujo.cruz', {}, key('W', 'baja'), key('A', 'baja', 0.4), key('S', 'baja', 0.8), key('D', 'baja', 1.2)) },
  silbar: { text: 'Silbale a un auto que busca lugar.', place: 'junto-boton', draw: () => row(key('Q', 'baja')) },
  guiar: { text: 'Mantené S: dale, dale. Con A y D le quebrás.', place: 'junto-guia', draw: () => row(key('A', 'baja', 1.9), key('S', 'larga'), key('D', 'baja', 2.3)) },
  frenar: { text: 'Soltá y frena. Si quedó bien, ¡ahí!', place: 'junto-guia', draw: () => row(key('Espacio', 'baja')) },
  precio: { text: 'Elegí antes de que se quemen. Lo picante no siempre lo pagan.', place: 'centro', draw: () => row(key('1', 'baja'), key('2', 'baja', 0.3), key('3', 'baja', 0.6)) },
  celu: { text: 'Ya tenés unos mangos. Abrí el celu y comprá algo para ofrecer.', place: 'centro', draw: () => row(key('Tab', 'baja')) },
  guardado: { text: SAVED, place: 'centro', draw: () => row() },
  ropa: { text: 'Cada barrio pide su ropa. Comprala en el celu.', place: 'centro', draw: () => row(key('Tab', 'baja')) },
  mapa: { text: 'Abrí el mapa y copá otro barrio. Ahí pagan más.', place: 'centro', draw: () => row(key('M', 'baja')) },
  ofrecer: { text: 'Escuchá qué necesita y ofrecele lo que le sirve.', place: 'junto-boton', draw: () => row(key('E', 'baja')) },
}
const TOUCH: Record<LessonId, Hint> = {
  mover: { text: 'Pulgar a la izquierda y caminá hasta un lugar libre. A fondo corrés.', place: 'junto-palanca', draw: () => stick('gira') },
  silbar: { text: 'Silbale a un auto que busca lugar.', place: 'junto-boton', draw: tap },
  guiar: { text: 'Pulgar para abajo: dale, dale. A los costados le quebrás.', place: 'centro', draw: () => stick('dale') },
  frenar: { text: 'Soltá y frena. Si quedó bien, tocá ¡Ahí!', place: 'centro', draw: () => stick('suelta') },
  precio: { text: 'Tocá un billete antes de que se queme. Lo picante no siempre lo pagan.', place: 'centro', draw: tap },
  celu: { text: 'Ya tenés unos mangos. Tocá Celu y comprá algo para ofrecer.', place: 'centro', draw: tap },
  guardado: { text: SAVED, place: 'centro', draw: () => row() },
  ropa: { text: 'Cada barrio pide su ropa. Tocá Celu y comprala.', place: 'centro', draw: tap },
  mapa: { text: 'Tocá Mapa y copá otro barrio. Ahí pagan más.', place: 'centro', draw: tap },
  ofrecer: { text: 'Escuchá qué necesita y ofrecele lo que le sirve.', place: 'junto-boton', draw: tap },
}
const IN_PHONE: Hint = { ...TOUCH.mapa, text: 'Tocá Celu, después Mapa, y copá otro barrio. Ahí pagan más.' }
const BUTTON: Partial<Record<LessonId, Action>> = { silbar: 'silbar', frenar: 'ahi', ofrecer: 'usar', celu: 'telefono', ropa: 'telefono', mapa: 'mapa' }

export function createLesson(host: HTMLElement, stack: HTMLElement, top: HTMLElement, glow: (a: Action | null) => void) {
  let node: HTMLElement | null = null
  let shown = ''
  return (id: LessonId | null): void => {
    const tall = innerHeight > innerWidth && device.compact
    const phone = device.touch && device.compact
    const now = id ? `${id}|${device.touch}|${phone}|${tall}` : ''
    if (now === shown) return
    shown = now
    node?.remove()
    node = null
    const inPhone = phone && id === 'mapa'
    glow(inPhone ? 'telefono' : id ? BUTTON[id] ?? null : null)
    if (!id) return
    const hint = inPhone ? IN_PHONE : (device.touch ? TOUCH : PC)[id]
    node = h('div.leccion', { role: 'status' }, hint.draw(), h('p', {}, hint.text))
    if (phone && !tall) { top.append(node); return }
    if (hint.place === 'centro' || tall) { stack.prepend(node); return }
    node.classList.add('suelta-aparte', hint.place)
    host.append(node)
  }
}
