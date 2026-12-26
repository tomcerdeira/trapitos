import { HAZANAS } from '../hazanas'
import type { Save } from '../rules'
import { h } from './dom'
import { LANG } from './idioma'
import cover from './updates/selfie.webp'

const es = LANG === 'es'
export const albumName = es ? 'Álbum' : 'Album'
export const albumCover = () => h('img', { src: cover, alt: '' })
const KEY = 'trapitos-album'
const MAX = 12
const LIMIT = 1_800_000
interface Photo { image: string; time: number }

function photos(): Photo[] {
  const raw = localStorage.getItem(KEY)
  if (!raw) return []
  let data
  try { data = JSON.parse(raw) } catch { return [] }
  return Array.isArray(data) ? data.filter((p) => typeof p?.image === 'string' && p.image.startsWith('data:image/jpeg;base64,') && typeof p.time === 'number' && Number.isFinite(new Date(p.time).getTime())).slice(0, MAX) : []
}

let failed = false
export function keepPhoto(source: HTMLCanvasElement) {
  try {
    if (!source.width || !source.height) return
    const scale = Math.min(1, 960 / Math.max(source.width, source.height))
    const canvas = h('canvas', { width: Math.round(source.width * scale), height: Math.round(source.height * scale) })
    canvas.getContext('2d')!.drawImage(source, 0, 0, canvas.width, canvas.height)
    const shot = { image: canvas.toDataURL('image/jpeg', 0.82), time: Date.now() }
    if (!shot.image.startsWith('data:image/jpeg;base64,')) { failed = true; return }
    const list = [shot, ...photos()].slice(0, MAX)
    while (list.length) {
      const raw = JSON.stringify(list)
      if (raw.length <= LIMIT) {
        try { localStorage.setItem(KEY, raw); failed = false; return }
        catch (e) { if (!(e instanceof DOMException && e.name === 'QuotaExceededError')) throw e }
      }
      list.pop()
    }
    failed = true
  } catch { failed = true }
}

const feats = ({ hazanas }: Save) => h('details.hazanas', {},
  h('summary', {}, `Hazañas: ${hazanas.length} de ${HAZANAS.length}`),
  h('ul', {}, ...HAZANAS.map((z) => {
    const done = hazanas.includes(z.id)
    return h(done ? 'li.on' : 'li', {}, h('span', {}, z.text), done && h('b', {}, 'Hecha'))
  })))

export function scrapbook(save: Save, back: () => void, close: () => void) {
  const body = h('div.lista.album', { 'data-scroll': true })
  const goals = feats(save)
  const count = h('b.saldo', { 'aria-live': 'polite' })
  const root = h('div.adentro', {},
    h('div.barra', {},
      h('button.redondo', { 'aria-label': 'Volver', onclick: back }, '‹'), count,
      h('button.redondo', { 'aria-label': 'Guardar el celu', onclick: close }, '×')), body)
  const warning = () => h('p', { role: 'alert' }, es ? 'No se pudo guardar el cambio en este dispositivo.' : 'Couldn’t save this change on this device.')
  let list: Photo[]
  try { list = photos() } catch { body.append(warning()); return root }
  const date = new Intl.DateTimeFormat(es ? 'es-AR' : 'en', { dateStyle: 'medium', timeStyle: 'short' })
  const show = (at: number) => {
    count.textContent = list.length ? `${albumName} · ${at + 1} / ${list.length}` : albumName
    body.replaceChildren(goals)
    if (failed) body.append(warning())
    if (!list.length) {
      body.append(h('div.vacio', {}, albumCover(), h('p', {}, es ? 'Sacá una foto con el celu o terminá un turno para empezar tu álbum.' : 'Take a photo with your phone or finish a shift to start your album.')))
      return
    }
    const shot = list[at]
    const actions = h('div.acciones')
    const remove = () => {
      try {
        const next = photos().filter((p) => p.time !== shot.time || p.image !== shot.image)
        localStorage.setItem(KEY, JSON.stringify(next))
        list = next
        show(Math.max(0, Math.min(at, list.length - 1)))
        ;(body.querySelector<HTMLElement>('[aria-pressed=true]') ?? root.querySelector('button'))?.focus()
      } catch { actions.replaceChildren(warning()) }
    }
    const ask = () => {
      const cancel = h('button.compra.suave', { onclick: () => { normal(); del.focus() } }, es ? 'Cancelar' : 'Cancel')
      actions.replaceChildren(cancel, h('button.compra.borrar', { onclick: remove }, es ? 'Confirmar borrado' : 'Confirm deletion'))
      cancel.focus()
    }
    const del = h('button.compra.suave', { onclick: ask }, es ? 'Borrar' : 'Delete')
    const normal = () => actions.replaceChildren(h('a.compra', { href: shot.image, download: `trapitos-${shot.time}.jpg` }, es ? 'Descargar' : 'Download'), del)
    normal()
    const strip = h('div.tira', {}, ...list.map((p, i) => h('button.ficha', {
      'aria-label': `${i + 1} · ${date.format(p.time)}`, 'aria-pressed': String(i === at),
      onclick: () => { show(i); body.querySelector<HTMLElement>('[aria-pressed=true]')?.focus() },
    }, h('img', { src: p.image, alt: '' }))))
    body.append(h('img.recuerdo', { src: shot.image, alt: `${es ? 'Foto' : 'Photo'} ${at + 1} · ${date.format(shot.time)}` }),
      h('p', {}, date.format(shot.time)), actions, strip,
      h('p', {}, es ? `Hasta ${MAX} fotos recientes en este dispositivo.` : `Up to ${MAX} recent photos on this device.`))
  }
  show(0)
  return root
}
