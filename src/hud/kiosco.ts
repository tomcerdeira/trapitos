import './kiosco.css'
import { AUTORES, type Autor, PERFIL, PRODUCTOS, type Producto, precioKiosco } from '../kiosco'
import { plata } from '../rules'
import { h } from './dom'
import { buyButton, price } from './phone'
import { pic } from './pics'
import type { Sheets } from './sheet'
import type { Hud } from './types'

const CARAS = import.meta.glob<string>('./caras/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })

function author({ red, user }: Autor): HTMLElement {
  const name = h('span')
  name.textContent = `@${user}`
  return h('li', {}, h('a', { href: `${PERFIL[red]}${user}`, target: '_blank', rel: 'noopener' }, h('img', { src: CARAS[`./caras/${user}.webp`], alt: '', width: 32, height: 32 }), name))
}

export const createKiosk = (sheets: Sheets): Hud['kiosco'] => ({ money, energy, barrio }, a) => {
  const full = energy >= 1
  const n = Math.round(energy * 100)
  const level = h('i')
  level.style.width = `${n}%`
  const product = (p: Producto) => h('li', {},
    h('span.cuadro', {}, pic(p.id), h('em', {}, `+${p.energy * 100}%`)), h('b', {}, p.name), h('small', {}, p.note),
    buyButton({ id: p.id, name: p.name, button: full ? { text: 'Estás lleno' } : price(precioKiosco(p, barrio), money, '', () => a.buy(p.id)) }))
  sheets.show({ kind: 'kiosco', label: 'Kiosco', onEsc: a.close }, h('section.hoja.kiosco', { 'data-scroll': true },
    h('header', {}, h('h2.fina', {}, 'Kiosco'), h('b.fina', {}, plata(money))),
    h('div.autores', {}, h('span', {}, 'Idea de'), h('ul', {}, ...AUTORES.map(author))),
    h('div.meta', {}, h('span', {}, `Energía ${n}%`), h('div', { 'aria-hidden': 'true' }, level)),
    h('ul.estante', {}, ...PRODUCTOS.map(product)),
    h('p', {}, 'Sin energía no corrés. Lo que se toma da ganas de mear.'),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', 'data-id': 'cerrar', onclick: a.close }, 'Volver a la cuadra'))))
}
