import './mesa.css'
import type { Carta, Palo } from '../truco'
import { h } from './dom'
import type { Hud } from './types'

const TINTA: Record<Palo, string> = { oro: '#d39a16', copa: '#b8201a', espada: '#1f5fa8', basto: '#2f7a3d' }
/** The four Spanish suits, in a box of 40 by 40. */
const DIBUJO: Record<Palo, string> = {
  oro: '<circle cx="20" cy="20" r="16"/><circle cx="20" cy="20" r="12" fill="none" stroke="#fff3cf" stroke-width="1.6"/><path d="M20 11l2.6 5.6 6.1.7-4.5 4.2 1.2 6L20 24.5l-5.4 3 1.2-6-4.5-4.2 6.1-.7z" fill="#fff3cf"/>',
  copa: '<path d="M8 5h24c0 11-4 17-9.500 18.500V29H27c2 0 3 2 3 6H10c0-4 1-6 3-6h4.500v-5.500C12 22 8 16 8 5z"/><path d="M11.500 9h17" stroke="#ffd98a" stroke-width="2.200" fill="none"/><circle cx="20" cy="15" r="2.600" fill="#ffd98a"/>',
  espada: '<path d="M20 1l4 6v19h-8V7z"/><path d="M20 5v20" stroke="#cfe3f7" stroke-width="1.400"/><path d="M9 26h22v4H9z" fill="#d39a16"/><path d="M18 30h4v6h-4z"/><circle cx="20" cy="37" r="2.400" fill="#d39a16"/>',
  basto: '<path d="M15 4c3-3 8-3 11 0 3 4 1 8-1 12-2 5-2 9-2.500 20h-5C17 25 16.500 21 14.500 16c-1.500-4-2.500-9 .5-12z"/><path d="M25 14l6-4M15 19l-6-3M23.500 23l5-2" stroke="#2f7a3d" stroke-width="3.400" stroke-linecap="round"/><path d="M18 9c1 3 1 5 .5 7" stroke="#cde8c4" stroke-width="1.600" fill="none" stroke-linecap="round"/>',
}
const FIGURA: Record<number, string> = { 10: 'Sota', 11: 'Caballo', 12: 'Rey' }
const ORDEN = ['1 de espada', '1 de basto', '7 de espada', '7 de oro', '3', '2', '1 de copa y de oro', 'Rey, caballo, sota', '7 de copa y de basto', '6', '5', '4']

function dibujo(palo: Palo): HTMLElement {
  const el = h('i')
  el.innerHTML = `<svg viewBox="0 0 40 40" fill="${TINTA[palo]}" aria-hidden="true">${DIBUJO[palo]}</svg>`
  return el
}
const cara = (c: Carta): HTMLElement[] => [h('b.fina', {}, String(c.n)), dibujo(c.palo), h('small', {}, FIGURA[c.n] ?? '')]
const pintar = (el: HTMLElement, c: Carta) => { el.style.color = TINTA[c.palo]; return el }
const nombre = (c: Carta) => `${c.n} de ${c.palo}`

export function createMesa(host: HTMLElement, covered: () => boolean): Hud['mesa'] {
  let el: HTMLElement | null = null
  let keys: AbortController | null = null
  let act: HTMLButtonElement[] = []
  let help: HTMLDetailsElement | null = null

  const close = () => { keys?.abort(); el?.remove(); el = help = null; act = [] }
  const open = () => {
    help = h('details.orden', {}, h('summary', {}, '¿Cómo se juega?'), h('div', {}, h('p', {}, 'Cada mano tiene tres vueltas. Gana la mano quien gana dos.'), h('p', {}, 'Truco sube lo que vale la mano. Envido apuesta a tus dos cartas del mismo palo.'), h('p', {}, 'De la más fuerte a la más débil:'), h('ol', {}, ...ORDEN.map((o) => h('li', {}, o)))))
    el = h('section.mesa', { 'aria-label': 'Truco' })
    host.append(el)
    keys = new AbortController()
    addEventListener('keydown', (e) => { if (!e.repeat && !covered() && !e.metaKey && !e.ctrlKey && !e.altKey) act[Number(e.key) - 1]?.click() }, { signal: keys.signal })
  }

  return (m, pick) => {
    if (!m) return close()
    if (!el) open()
    const key = (i: number) => h('kbd.tecla', {}, String(i + 1))
    const cards = m.mias.map((c, i) => pintar(h('button.naipe', { type: 'button', disabled: !m.tiro, 'aria-label': nombre(c), onclick: () => pick?.({ que: 'carta', i }) }, ...cara(c), key(i)), c) as HTMLButtonElement)
    const calls = m.cantos.map((o, i) => h(o.jugada.que === 'quiero' ? 'button.btn.lleno' : 'button.btn', { type: 'button', onclick: () => pick?.(o.jugada) }, key(i + m.mias.length), h('span', {}, o.label), o.note ? h('small', {}, o.note) : null))
    act = [...cards, ...calls]
    const played = (q: 0 | 1, i: number) => {
      const c = m.mesa[q][i]
      if (!c) return h('span.naipe.hueco')
      const won = m.vueltas[i]
      const card = pintar(h('span.naipe', { role: 'img', 'aria-label': nombre(c) }, ...cara(c)), c)
      if (i < m.vueltas.length && won !== null && won !== q) card.classList.add('pierde')
      if (m.recien === q && i === m.mesa[q].length - 1) card.classList.add(q ? 'baja' : 'subida')
      return card
    }
    el!.replaceChildren(
      h('header', {}, h('p', {}, h('span', {}, 'Vos'), h('b.fina', {}, String(m.puntos[0])), h('b.fina', {}, String(m.puntos[1])), h('span', {}, 'El Tuerto')), h('small', {}, m.mano)),
      h('p.voz', { role: 'status' }, m.dice ? h('small', {}, m.dice.de ? 'El Tuerto' : 'Vos') : null, m.dice ? m.dice.line : null),
      h('div.suyas', { 'aria-hidden': 'true' }, ...Array.from({ length: m.suyas }, () => h('span.naipe.dorso'))),
      h('div.pano', {}, ...[0, 1, 2].map((i) => h('div', {}, played(1, i), played(0, i)))),
      h('p.aviso', { role: 'status' }, m.aviso),
      h('div.cantos', {}, ...calls),
      h('div.mias', {}, ...cards),
      help!,
    )
  }
}
