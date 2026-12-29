import './tarea.css'
import { h, show, text } from './dom'
import type { Tarea } from './types'

const SHORT = 0.25

export function createTarea(host: HTMLElement): (t: Tarea | null) => void {
  const line = h('p')
  const [done, left] = [h('i'), h('i')]
  const box = h('div.tarea', { hidden: true, role: 'status' }, line, h('u', {}, done), h('u.reloj', {}, left))
  host.append(box)
  return (t) => {
    show(box, !!t)
    host.classList.toggle('con-manos', !!t)
    if (!t) return
    text(line, t.text)
    done.style.transform = `scaleX(${t.part})`
    left.style.transform = `scaleX(${t.left})`
    box.classList.toggle('apura', t.left < SHORT)
  }
}
