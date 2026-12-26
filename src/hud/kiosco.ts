import './kiosco.css'
import { AUTORES } from '../autores'
import { PRODUCTOS, type Producto, precioKiosco } from '../kiosco'
import { plata } from '../rules'
import { authors } from './autores'
import { h } from './dom'
import { buyButton, price } from './phone'
import { pic } from './pics'
import type { Sheets } from './sheet'
import type { Hud } from './types'

export const createKiosk = (sheets: Sheets): Hud['kiosco'] => ({ money, energy, barrio }, a) => {
  const full = energy >= 1
  const n = Math.round(energy * 100)
  const level = h('i')
  level.style.width = `${n}%`
  const product = (p: Producto) => h('li', {},
    h('span.cuadro', {}, pic(p.id), h('em', {}, `+${p.energy * 100}%`)), h('b', {}, p.name), h('small', {}, p.note),
    buyButton({ id: p.id, name: p.name, button: full ? { text: 'Estás lleno' } : price(precioKiosco(p, barrio), money, '', () => a.buy(p.id)) }))
  const people = authors(AUTORES.kiosco)
  sheets.show({ kind: 'kiosco', label: 'Kiosco', onEsc: a.close }, h('section.hoja.kiosco', { 'data-scroll': true, onpointerdown: (e: Event) => { if (!people.contains(e.target as Node)) people.open = false } },
    h('header', {}, h('h2.fina', {}, 'Kiosco'), h('b.fina', {}, plata(money))),
    people,
    h('div.meta', {}, h('span', {}, `Energía ${n}%`), h('div', { 'aria-hidden': 'true' }, level)),
    h('ul.estante', {}, ...PRODUCTOS.map(product)),
    h('p', {}, 'Sin energía no corrés. Lo que se toma da ganas de mear.'),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', 'data-id': 'cerrar', onclick: a.close }, 'Volver a la cuadra'))))
}
