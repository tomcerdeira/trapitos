import { h } from './dom'
import type { Sheets } from './sheet'
import { LATEST, updatePic } from './updates'

/** Shows the newest update once. To show it to everyone again, raise NOVEDAD in src/rules.ts. */
export function showNews(sheets: Sheets, a: { play(): void; close(): void }): void {
  sheets.show({ kind: 'novedades', label: 'Novedades', onEsc: a.close }, h('section.hoja.novedades', {},
    h('img', { src: updatePic(LATEST), alt: '' }),
    h('h2.fina', {}, LATEST.name),
    h('ul', {}, ...LATEST.what.map((w) => h('li', {}, w))),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.play }, 'Jugar'), h('button.btn', { type: 'button', onclick: a.close }, 'Cerrar'))))
}
