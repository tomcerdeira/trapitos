import './kiosco.css'
import { AUTORES, type Autor, PERFIL, PRODUCTOS, type Producto, precioKiosco } from '../kiosco'
import { plata } from '../rules'
import { h } from './dom'
import { buyButton, price } from './phone'
import { pic } from './pics'
import type { Sheets } from './sheet'
import type { Hud } from './types'

const CARAS = import.meta.glob<string>('./caras/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const FACES = 3

const face = (a: Autor, size: number) => h('img', { src: CARAS[`./caras/${a.user}.webp`], alt: '', width: size, height: size })

function author(a: Autor): HTMLElement {
  const name = h('b')
  name.textContent = `@${a.user}`
  const { url, red } = PERFIL[a.red]
  return h('li', {}, h('a', { href: `${url}${a.user}`, target: '_blank', rel: 'noopener' }, face(a, 40), h('span', {}, name, h('small', {}, red))))
}

/** The mouse opens it by hovering. A finger or a key opens it with a click. */
function authors(): HTMLDetailsElement {
  const byMouse = (e: Event) => (e as PointerEvent).pointerType === 'mouse'
  const el = h('details.autores', {
    onpointerenter: (e: Event) => { if (byMouse(e)) el.open = true },
    onpointerleave: (e: Event) => { if (byMouse(e)) el.open = false },
  }, h('summary', { onclick: (e: Event) => { if (byMouse(e)) e.preventDefault() } }, ...AUTORES.slice(0, FACES).map((a) => face(a, 28)), h('span', {}, `Idea de ${AUTORES.length} jugadores`)),
  h('ul', {}, ...AUTORES.map(author))) as HTMLDetailsElement
  return el
}

export const createKiosk = (sheets: Sheets): Hud['kiosco'] => ({ money, energy, barrio }, a) => {
  const full = energy >= 1
  const n = Math.round(energy * 100)
  const level = h('i')
  level.style.width = `${n}%`
  const product = (p: Producto) => h('li', {},
    h('span.cuadro', {}, pic(p.id), h('em', {}, `+${p.energy * 100}%`)), h('b', {}, p.name), h('small', {}, p.note),
    buyButton({ id: p.id, name: p.name, button: full ? { text: 'Estás lleno' } : price(precioKiosco(p, barrio), money, '', () => a.buy(p.id)) }))
  const people = authors()
  sheets.show({ kind: 'kiosco', label: 'Kiosco', onEsc: a.close }, h('section.hoja.kiosco', { 'data-scroll': true, onpointerdown: (e: Event) => { if (!people.contains(e.target as Node)) people.open = false } },
    h('header', {}, h('h2.fina', {}, 'Kiosco'), h('b.fina', {}, plata(money))),
    people,
    h('div.meta', {}, h('span', {}, `Energía ${n}%`), h('div', { 'aria-hidden': 'true' }, level)),
    h('ul.estante', {}, ...PRODUCTOS.map(product)),
    h('p', {}, 'Sin energía no corrés. Lo que se toma da ganas de mear.'),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', 'data-id': 'cerrar', onclick: a.close }, 'Volver a la cuadra'))))
}
