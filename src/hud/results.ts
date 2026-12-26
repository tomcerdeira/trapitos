import { CREDITS, MIT } from '../credits'
import type { Autor } from '../autores'
import { authors } from './autores'
import { type DailyResult, dailyAverage, plata } from '../rules'
import { animate, calm, h, text } from './dom'
import { metaLine } from './meta'
import type { Sheets } from './sheet'
import type { Hud } from './types'

export function shareButtons(a: { share(): Promise<string>; tweet(): void }): HTMLElement[] {
  const share = h('button.btn', { type: 'button', onclick: async () => {
    text(share, 'Armando la foto')
    try { text(share, await a.share()) } catch (e) { console.error('No se pudo compartir', e); text(share, 'No se pudo. Probá de nuevo') }
  } }, 'Compartir foto')
  return [share, h('button.btn', { type: 'button', onclick: a.tweet }, 'Postear en X')]
}

export const showDayEnd = (sheets: Sheets): Hud['dayEnd'] => (r, a) => {
  const { stats } = r
  const won = h('b.ganado.fina', {}, plata(0))
  const lines: [string, string][] = [
    ...(r.night.total ? [['Tu gente', `+${plata(r.night.total)}`] as [string, string]] : []), ['Autos', String(stats.parked)], ['Clavados', String(stats.perfect)], ['Choques', String(stats.crashes)],
    ['Ventas', String(stats.sold)], ['Mejor racha', String(stats.maxCombo)], ['El más cerca', Number.isFinite(stats.best) ? `${stats.best} cm` : 'Ninguno'], ['En el bolsillo', plata(r.money)],
  ]
  const aim = metaLine()
  aim.set(r.meta)
  const rows = lines.map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd.fina', {}, v)))
  const stamp = h('span.sello.fina', {}, r.rank)
  sheets.show({ kind: 'cierre', label: `Fin del día ${r.day}` }, h('section.hoja.cierre', {},
    h('div.tarjeta', {}, r.card),
    h('div', {}, h('h2.fina', {}, stats.earned > 0 ? `Día ${r.day}. Te llevaste` : `Día ${r.day}. Ni para el bondi`), won, aim.el, r.known && h('p.vuelve', {}, 'Mañana vuelve alguien que te conoce.'), ...r.night.lines.map((line) => h('p.vuelve', {}, line)), h('dl', {}, ...rows), stamp),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.next }, 'Mañana será otro día'), !!a.daily && h('button.btn', { type: 'button', onclick: a.daily }, 'Jugar el desafío de hoy'), ...shareButtons(a))))
  const steps = rows.length + 1
  animate(calm.matches ? 1 : 2100, (f) => {
    const sum = Math.min(1, f / 0.42)
    text(won, plata(stats.earned * (1 - (1 - sum) ** 3)))
    const n = Math.floor(((f - 0.35) / 0.62) * steps)
    rows.forEach((el, i) => el.classList.toggle('on', i <= n - 1 || f === 1))
    stamp.classList.toggle('on', f === 1)
  })
}

const tone = (c: number | null) => (c === null ? 'no' : c <= 28 ? 'ok' : c <= 80 ? 'casi' : 'lejos')

const history = (past: readonly DailyResult[]): HTMLElement[] => !past.length ? [] : [
  h('p.antes', {}, 'Tus promedios anteriores, en cm'),
  h('div.cuadros.antes', {}, ...[...past].reverse().map((d) => { const cm = dailyAverage(d.cms); return h('i', { class: tone(cm), 'aria-label': `Desafío ${d.n}: ${cm}\u00a0cm de promedio` }, String(cm)) })),
]

export const showDaily = (sheets: Sheets): Hud['daily'] => (r, a) => {
  if (!r.cms) {
    return sheets.show({ kind: 'desafio', label: `Desafío ${r.n}`, onEsc: a.close }, h('section.hoja', {},
      h('h2.fina', {}, `Desafío ${r.n}`),
      h('p', {}, 'Ocho autos. Los mismos para todo el mundo. Sin mejoras y sin reloj.'),
      h('p', {}, 'Gana el promedio más bajo de centímetros. Cada choque suma 200. Vale el primero que termines cada día.'),
      r.prize > 0 && h('p', {}, `Si lo terminás, te llevás ${plata(r.prize)}. Cada día seguido paga más.`),
      ...history(r.past),
      h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.start }, 'Arrancar'), h('button.btn', { type: 'button', onclick: a.close }, 'Mejor no'))))
  }
  sheets.show({ kind: 'resultado', label: `Desafío ${r.n}`, onEsc: a.close }, h('section.hoja', {},
    h('h2.fina', {}, `Desafío ${r.n}: ${dailyAverage(r.cms)}\u00a0cm de promedio`),
    h('div.cuadros', {}, ...r.cms.map((c) => h('i', { class: tone(c), 'aria-label': c === null ? 'choque' : `${c} cm` }, c === null ? '✕' : String(c)))),
    h('p', {}, r.prize ? `Premio de hoy: ${plata(r.prize)}. Mañana hay ocho autos nuevos.` : 'Mañana hay ocho autos nuevos, iguales para todo el mundo.'),
    ...history(r.past.filter((d) => d.n !== r.n)),
    r.card && h('div.tarjeta', {}, r.card),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: a.close }, 'Volver'), ...shareButtons(a))))
}

export function showCredits(sheets: Sheets, back: () => void) {
  sheets.show({ kind: 'creditos', label: 'Créditos', onEsc: back }, h('section.hoja.creditos', {},
    h('h2.fina', {}, 'Créditos'),
    h('p', {}, 'Modelos, texturas y datos hechos por otras personas. Achicamos los modelos y cambiamos algunos colores.'),
    h('ul', {}, ...CREDITS.map((c) => h('li', {},
      h('a', { href: c.url, target: '_blank', rel: 'noopener' }, c.name),
      h('span', {}, [c.author, c.license, c.note].filter(Boolean).join(' · '))))),
    h('details', {}, h('summary', {}, 'Licencia MIT de Microsoft Rocketbox'), h('p', {}, MIT)),
    h('div.cola', {}, h('button.btn.lleno', { type: 'button', onclick: back }, 'Volver'))))
}

export function showChoice(sheets: Sheets, title: string, line: string, options: string[], pick: (i: number) => void, by?: readonly Autor[]) {
  sheets.show({ kind: 'decision', label: title, onKey: (k) => { const i = Number(k) - 1; if (options[i] !== undefined) pick(i) } }, h('section.hoja', {},
    h('h2.fina', {}, title), h('p', {}, line), by ? authors(by) : null,
    h('div.cola', {}, ...options.map((o, i) => h(i ? 'button.btn' : 'button.btn.lleno', { type: 'button', onclick: () => pick(i) }, options.length > 1 && h('kbd.tecla', {}, String(i + 1)), o)))))
}
