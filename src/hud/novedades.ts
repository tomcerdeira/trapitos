import { h } from './dom'
import type { Sheets } from './sheet'

/** The news of this update. When they change, raise NOVEDAD in src/rules.ts. */
const NEWS = [
  ['Partido en la Bombonera.', 'Desde el día 2, en La Boca: más autos, menos lugares y precio de partido.'],
  ['Miralo desde adentro.', 'Entre auto y auto, date una vuelta por la cancha.'],
  ['¿No te pagan?', 'Rayá el auto, rompé el vidrio, bajale las gomas o llevátelo.'],
  ['Guerra de trapos.', 'Otro trapito te quiere sacar el laburo. Peleala o dejásela.'],
] as const

export function showNews(sheets: Sheets, a: { play(): void; close(): void }): void {
  sheets.show({ kind: 'novedades', label: 'Novedades', onEsc: a.close }, h('section.hoja.novedades', {},
    h('img', { src: new URL('./novedades.webp', import.meta.url).href, alt: '' }),
    h('h2.fina', {}, 'Llegó el día de partido'),
    h('ul', {}, ...NEWS.map(([what, how]) => h('li', {}, h('b', {}, what), ' ', h('span', {}, how)))),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.play }, 'Jugar'), h('button.btn', { type: 'button', onclick: a.close }, 'Cerrar'))))
}
