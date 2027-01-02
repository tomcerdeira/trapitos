import { text } from './dom'

const STUCK_MS = 2000

export function showTimeLeft(endsAt: number, isOver: boolean, clock: HTMLElement, onward: HTMLElement): boolean {
  const now = performance.now(), left = Math.max(0, Math.ceil((endsAt - now) / 1000))
  if (!isOver) {
    text(clock, `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`)
    return false
  }
  const isStuck = now > endsAt + STUCK_MS
  text(onward, left > 0 ? `Vamos a otra cuadra en ${left}` : isStuck ? '¿Seguís ahí?' : 'Buscando otra cuadra')
  return isStuck
}
