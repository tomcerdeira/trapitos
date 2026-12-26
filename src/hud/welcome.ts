import { h } from './dom'
import type { Sheets } from './sheet'

const STEPS = [
  ['Estacioná autos.', 'Silbales, guialos hasta el cordón y cobrales. Cuanto más cerca, mejor.'],
  ['Comprá en el celu.', 'Ropa, y cosas para venderles a los que manejan.'],
  ['Copá otros barrios.', 'Cada uno pide su ropa y una entrada. Se viaja desde el mapa.'],
] as const

export function showWelcome(sheets: Sheets, a: { start(): void; skip(): void }): void {
  sheets.show({ kind: 'bienvenida', label: 'Bienvenida', onEsc: a.start }, h('section.hoja.novedades.bienvenida', {},
    h('h2.fina', {}, 'Sos trapito en Buenos Aires'),
    h('ul', {}, ...STEPS.map(([what, how]) => h('li', {}, h('b', {}, what), ' ', h('span', {}, how)))),
    h('p', {}, 'El juego se guarda solo en este navegador.'),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.start }, 'Enseñame'), h('button.saltar', { type: 'button', onclick: a.skip }, 'Saltar el tutorial'))))
}
