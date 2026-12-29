import { h } from './dom'
import type { Sheets } from './sheet'

const EMAIL = 'info@trapitos.xyz'

/** A note from the author. Each browser shows it once: `gracias` in the save. */
export function showThanks(sheets: Sheets): void {
  sheets.show({ kind: 'gracias', label: 'Gracias', onEsc: sheets.close }, h('section.hoja.gracias', {},
    h('h2.fina', {}, '¡Gracias por todo el cariño que le dieron a Trapitos!'),
    h('p', {}, 'Gracias a los que lo jugaron, a los que lo compartieron y a los que se lo pasaron a un amigo. La verdad, no me esperaba tanta difusión.'),
    h('p', {}, 'El juego todavía está en desarrollo. Falta agregar un montón de cosas y mejorar otras que ya están. Van a ver cambios seguido, y seguro que algo se rompe en el camino.'),
    h('p', {}, 'Si encuentran un error o se les ocurre una idea, escríbanme a', ' ', h('a', { href: `mailto:${EMAIL}` }, EMAIL), '. Leo todo.'),
    h('p', {}, '¡Gracias de nuevo! Esto recién empieza.'),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: sheets.close }, 'Cerrar'))))
}
