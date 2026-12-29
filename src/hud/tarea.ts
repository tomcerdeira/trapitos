import './tarea.css'
import { h, show, text } from './dom'
import type { Tarea } from './types'

const SHORT = 0.25

export function createTarea(host: HTMLElement): (t: Tarea | null) => void {
  const line = h('p')
  const [done, left] = [h('i'), h('i')]
  const [zone, needle] = [h('i'), h('b')]
  const gauge = h('div.medida', { hidden: true }, zone, needle)
  const box = h('div.tarea', { hidden: true, role: 'status' }, line, h('u', {}, done), h('u.reloj', {}, left), gauge)
  host.append(box)
  return (t) => {
    show(box, !!t)
    host.classList.toggle('con-manos', !!t)
    if (!t) return
    text(line, t.text)
    done.style.transform = `scaleX(${t.part})`
    left.style.transform = `scaleX(${t.left})`
    show(gauge, !!t.gauge)
    if (t.gauge) {
      zone.style.left = `${t.gauge.from * 100}%`
      zone.style.width = `${(t.gauge.to - t.gauge.from) * 100}%`
      needle.style.left = `${Math.min(1, t.gauge.at) * 100}%`
    }
    box.classList.toggle('apura', t.left < SHORT)
  }
}
