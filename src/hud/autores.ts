import './autores.css'
import { type Autor, PERFIL } from '../autores'
import { h } from './dom'

const CARAS = import.meta.glob<string>('./caras/*.webp', { eager: true, query: '?url&no-inline', import: 'default' })
const FACES = 3

const face = (a: Autor, size: number) => h('img', { src: CARAS[`./caras/${a.user}.webp`], alt: '', width: size, height: size })

function author(a: Autor): HTMLElement {
  const name = h('b')
  name.textContent = `@${a.user}`
  const { url, red } = PERFIL[a.red]
  return h('li', {}, h('a', { href: `${url}${a.user}`, target: '_blank', rel: 'noopener' }, face(a, 40), h('span', {}, name, h('small', {}, red))))
}

export function authors(list: readonly Autor[]): HTMLDetailsElement {
  const byMouse = (e: Event) => (e as PointerEvent).pointerType === 'mouse'
  const el = h('details.autores', {
    onpointerenter: (e: Event) => { if (byMouse(e)) el.open = true },
    onpointerleave: (e: Event) => { if (byMouse(e)) el.open = false },
  }, h('summary', { onclick: (e: Event) => { if (byMouse(e)) e.preventDefault() } }, ...list.slice(0, FACES).map((a) => face(a, 28)), h('span', {}, `Idea de ${list.length} jugadores`)),
  h('ul', {}, ...list.map(author))) as HTMLDetailsElement
  return el
}
