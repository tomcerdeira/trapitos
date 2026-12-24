import './gente.css'
import { ESQUINAS, type Esquina, type Lugar, type Orden, type Trapito, type TrapitoId, type Trato, abreGente, animo, candidatos, costo, costoAsado, costoBanda, esquinaDe, guardan, lugares, mias, porNoche, trapito, tuParte } from '../imperio'
import { type BarrioId, type Save, barrioById, plata } from '../rules'
import { h, text } from './dom'
import { pic } from './pics'

interface Actions { order(o: Orden): void; fight(l: Lugar): void }
interface Page { body: HTMLElement; foot: HTMLElement | null }

const TRATOS: readonly [Trato, string][] = [['justo', 'Justo'], ['mitad', 'Mitad y mitad'], ['apretado', 'Apretado']]
const ANIMO = { fiel: 'Te banca en todas', bien: 'Está bien con vos', raro: 'Te mira raro', traidor: 'Te puede traicionar' } as const

const key = (l: Lugar): string => `${l.barrio}-${l.n}`
const face = (quien: TrapitoId | null): HTMLElement => h('span.cara', {}, pic(`gente-${quien ?? 'banda'}`))
const title = (quien: TrapitoId | null, name: string, barrio: BarrioId): HTMLElement => h('div.titulo', {}, face(quien), h('div', {}, h('h2', {}, name), h('em', {}, barrioById(barrio).name)))
const button = (id: string, text: string, what: string | null, onclick: (() => void) | null, soft = false): HTMLElement =>
  h(soft ? 'button.compra.suave' : 'button.compra', { type: 'button', 'data-id': id, disabled: !onclick, ...(onclick && { onclick }) }, h('b', {}, text), what && h('span', {}, what))
const trust = (leal: number): HTMLElement => {
  const fill = h('i', { class: animo(leal) })
  fill.style.width = `${Math.max(4, leal)}%`
  return h('div.confianza', { role: 'img', 'aria-label': ANIMO[animo(leal)] }, fill)
}
const skill = (name: string, n: number): HTMLElement => h('div', { role: 'img', 'aria-label': `${name}: ${n} de 3` }, h('span', {}, name), h('div.nivel', {}, ...[1, 2, 3].map((i) => h('i', { class: i <= n ? 'on' : '' }))))
const skills = (t: Trapito): HTMLElement => h('div.dotes', {}, skill('Maña', t.maña), skill('Fuerza', t.fuerza))

function police(s: Save): string | null {
  if (s.bronca) return 'La policía está enojada. Cada noche se pueden llevar a alguien.'
  return s.calma ? `La policía está paga por ${s.calma} ${s.calma === 1 ? 'día' : 'días'}.` : null
}

function row(s: Save, l: Lugar, open: (id: string) => void): HTMLElement {
  const e = esquinaDe(s, l)
  const lines: [string, string] = !e ? ['Esquina libre', 'Buscar a alguien']
    : e.contra ? [e.quien ? trapito(e.quien).name : 'Otra banda', 'Te sacó la esquina']
    : [trapito(e.quien!).name, e.preso ? 'En la comisaría' : `${plata(tuParte(e))} por noche`]
  return h('li', {}, h(`button.puesto${e?.contra ? '.contra' : ''}`, { type: 'button', 'data-id': `ver-${key(l)}`, onclick: () => open(key(l)) },
    e ? face(e.quien) : h('span.cara.nadie', {}, '+'),
    h('span.quien', {}, h('b', {}, lines[0]), h('small', {}, lines[1]), e && !e.contra ? trust(e.leal) : null)))
}

function list(s: Save, a: Actions, open: (id: string) => void): Page {
  const mine = mias(s)
  const law = police(s)
  const cost = costoAsado(s)
  const eaten = s.asado === s.day
  return {
    body: h('div.lista', { 'data-scroll': true }, h('h2', {}, mine.length === ESQUINAS ? 'La ciudad es tuya' : 'Tu gente'),
      h('p', {}, mine.length ? `Tenés ${mine.length} de ${ESQUINAS} esquinas. Esta noche te tocan ${plata(porNoche(s))}.` : 'Poné a alguien en cada esquina. Te dan una parte todas las noches.'),
      mine.length > 0 && h('p', {}, `Racha: ${s.racha} ${s.racha === 1 ? 'día' : 'días'}. Si mañana volvés al juego, te guardan ${plata(guardan(s, s.racha + 1))}.`),
      law && h(s.bronca ? 'p.ley.mal' : 'p.ley', {}, law),
      ...s.owned.map((id) => h('section.barrio', {}, h('h3', {}, barrioById(id).name), h('ul', {}, ...lugares(s).filter((l) => l.barrio === id).map((l) => row(s, l, open)))))),
    foot: mine.length ? h('div.pie', {}, button('asado', eaten ? 'Ya comieron' : `Asado para todos: ${plata(cost)}`, eaten ? null : 'Suma confianza', eaten || !cost || s.money < cost ? null : () => a.order({ que: 'asado' }))) : null,
  }
}

function hiring(s: Save, l: Lugar, a: Actions): Page {
  const barrio = barrioById(l.barrio)
  return {
    body: h('div.lista', { 'data-scroll': true }, h('h2', {}, 'Esquina libre'), h('p', {}, `${barrio.name}. Elegí a quién poner. Mañana hay otras caras.`),
      h('ul.busca', {}, ...candidatos(s, l).map((t) => {
        const cost = costo(t.id, barrio)
        return h('li', {}, face(t.id), h('div', {}, h('b', {}, t.name), h('p', {}, t.note), skills(t)), button(`toma-${t.id}`, plata(cost), 'Contratar', s.money < cost ? null : () => a.order({ que: 'contratar', quien: t.id, ...l })))
      }))),
    foot: null,
  }
}

function enemy(e: Esquina, a: Actions): Page {
  const name = e.quien ? trapito(e.quien).name : 'Otra banda'
  return {
    body: h('div.lista.persona', { 'data-scroll': true }, title(e.quien, name, e.barrio),
      h('p', {}, e.quien ? 'Te traicionó y se quedó con la esquina.' : 'Te sacaron la esquina a trapazos.'), h('p.donde', {}, `Si ganás, te llevás ${plata(costoBanda(e))}.`)),
    foot: h('div.pie', {}, button('pelear', 'Recuperar la esquina', `Ir a ${barrioById(e.barrio).name}`, () => a.fight(e))),
  }
}

function person(e: Esquina & { quien: TrapitoId }, a: Actions): Page {
  const t = trapito(e.quien)
  let sure = false
  const fire = button('echar', 'Sacar de la esquina', null, () => {
    if (sure) return a.order({ que: 'echar', barrio: e.barrio, n: e.n })
    sure = true
    text(fire.querySelector('b')!, 'Tocá de nuevo para sacar')
  }, true)
  return {
    body: h('div.lista.persona', { 'data-scroll': true }, title(t.id, t.name, e.barrio), h('p', {}, t.note),
      e.preso ? h('p.ley.mal', {}, `Está en la comisaría. Vuelve en ${e.preso} ${e.preso === 1 ? 'noche' : 'noches'}.`) : null,
      skills(t), h('p.donde', {}, ANIMO[animo(e.leal)]), trust(e.leal),
      h('h3', {}, 'Tu parte'),
      h('div.trato', { role: 'group', 'aria-label': 'Tu parte' }, ...TRATOS.map(([id, name]) => h('button', { type: 'button', 'data-id': `trato-${id}`, 'aria-pressed': String(e.trato === id), onclick: () => a.order({ que: 'trato', trato: id, barrio: e.barrio, n: e.n }) }, h('b', {}, name), h('span', {}, plata(tuParte({ ...e, preso: 0 }, id)))))),
      h('p', {}, 'Si pedís más, pierde confianza cada noche. Sin confianza, te traiciona.')),
    foot: h('div.pie', {}, fire),
  }
}

export function gentePage(s: Save, seen: string | null, a: Actions, open: (id: string) => void): Page {
  if (!abreGente(s)) return { body: h('div.lista', {}, h('h2', {}, 'Tu gente'), h('div.vacio', {}, pic('app-gente'), h('p', {}, 'Primero aprendé el oficio. Mañana ya podés contratar.'))), foot: null }
  const l = seen ? lugares(s).find((x) => key(x) === seen) : undefined
  if (!l) return list(s, a, open)
  const e = esquinaDe(s, l)
  if (!e) return hiring(s, l, a)
  return e.contra ? enemy(e, a) : person({ ...e, quien: e.quien! }, a)
}
