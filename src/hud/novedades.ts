import { h } from './dom'
import type { Sheets } from './sheet'

/** The news of this update. When they change, raise NOVEDAD in src/rules.ts. */
const NEWS = [
  ['Trabajá al lado del monumento.', 'Ahora tu cuadra está al lado del lugar famoso: el Obelisco, el Puente de la Mujer, el Planetario y más.'],
  ['Partido en el Monumental.', 'En Núñez también hay día de partido: más autos, menos lugares y precio de partido.'],
  ['Monumentos nuevos.', 'El Obelisco, el Planetario, el Monumental y muchos más, hechos de nuevo a partir de fotos reales.'],
] as const

export function showNews(sheets: Sheets, a: { play(): void; close(): void }): void {
  sheets.show({ kind: 'novedades', label: 'Novedades', onEsc: a.close }, h('section.hoja.novedades', {},
    h('img', { src: new URL('./novedades.webp', import.meta.url).href, alt: '' }),
    h('h2.fina', {}, 'Cada barrio, su postal'),
    h('ul', {}, ...NEWS.map(([what, how]) => h('li', {}, h('b', {}, what), ' ', h('span', {}, how)))),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.play }, 'Jugar'), h('button.btn', { type: 'button', onclick: a.close }, 'Cerrar'))))
}
