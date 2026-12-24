import { h, show } from './dom'

/** How angry the girlfriend is while they talk. */
export function createEnojo() {
  const level = h('i')
  const el = h('div.enojo', { hidden: true, role: 'meter', 'aria-label': 'Enojo de Yamila', 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('b.fina', {}, 'Enojo'), h('div', {}, level))
  let shown = -1
  return {
    el,
    set(k: number | null) {
      show(el, k !== null)
      const n = k === null ? -1 : Math.round(k * 100)
      if (n === shown) return
      shown = n
      if (k === null) return
      level.style.transform = `scaleX(${k})`
      el.setAttribute('aria-valuenow', String(n))
      el.classList.toggle('apuro', k > 0.72)
    },
  }
}
