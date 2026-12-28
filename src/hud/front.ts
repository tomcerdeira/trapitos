import '@fontsource-variable/archivo/standard.css'
import '@fontsource-variable/archivo/standard-italic.css'
import './base.css'
import './front.css'
import { volver } from '../imperio'
import { type Save, aMedias, dailyNumber, rankOf } from '../rules'
import { h, show, sized, text } from './dom'
import { LANG, switchLang } from './idioma'
import { LOGO, paintLogo } from './logo'
import type { Hud } from './types'
import { updateList } from './updates'

export interface Front extends Pick<Hud, 'loading' | 'loadFailed' | 'title'> { hide(): void; lost(again: () => void): void; readonly shown: boolean }

function marca(): HTMLCanvasElement {
  const cv = h('canvas', { 'aria-hidden': 'true' })
  let last = 0
  const paint = () => {
    const w = cv.clientWidth
    if (!w || w === last) return
    last = w
    const g = sized(cv, w, (w * LOGO.h) / LOGO.w)
    g.clearRect(0, 0, w, w)
    paintLogo(g, 0, 0, w)
  }
  new ResizeObserver(paint).observe(cv)
  void document.fonts.load('italic 800 19px "Archivo Variable"').then(() => { last = 0; paint() })
  return cv
}

export function createFront(root: HTMLElement): Front {
  const bar = h('i')
  const label = h('p', { role: 'status' })
  const rail = h('div.riel', {}, bar)
  const retry = h('button.btn.lleno', { type: 'button', hidden: true })
  const carga = h('div.carga', {}, rail, label, retry)
  const menu = h('div.menu')
  const el = h('section.front', { 'aria-label': 'Trapitos' },
    h('div.telon'), h('div.sombra'),
    h('div.bloque', {}, h('h1.lector', {}, 'Trapitos'), marca(), h('div.zona', {}, carga, menu)),
    h('aside.lateral', { 'aria-label': 'Novedades' }, h('h2.fina', {}, 'Novedades'), h('div.rollo', { tabindex: 0 }, updateList())))
  const host = h('div.hud', {}, el)
  host.style.zIndex = '20'
  root.append(host)
  let shown = true
  let keys: AbortController | null = null

  let titled = false
  let progress = 1
  let failed = false
  const reveal = () => el.classList.toggle('lista', titled && progress >= 1)

  const hide = () => {
    keys?.abort()
    titled = false
    if (!shown) return
    shown = false
    el.classList.add('fuera')
  }
  const appear = () => { shown = true; el.classList.remove('fuera') }
  const stop = (why: string, button: string, again: () => void) => {
    appear()
    failed = true
    progress = 0
    reveal()
    text(label, why)
    text(retry, button)
    retry.onclick = again
    show(retry, true)
  }

  const api: Front = {
    get shown() { return shown },
    hide,
    loading(f, t) {
      if (failed) return
      if (f >= 1 && !titled && !shown) return
      appear()
      progress = f
      reveal()
      bar.style.transform = `scaleX(${f})`
      text(label, t)
    },
    loadFailed(e) {
      console.error('Falló la carga', e)
      stop('No se pudo bajar el juego. Revisá la conexión.', 'Probar de nuevo', () => location.reload())
    },
    lost(again) {
      keys?.abort()
      host.style.zIndex = '40'
      for (const other of root.children) if (other !== host) (other as HTMLElement).inert = true
      show(rail, false)
      stop('Se cortó la imagen. Tu partida está guardada.', 'Tocá para seguir', again)
      retry.focus()
    },
    title(on, save, reto, a) {
      if (failed) return
      keys?.abort()
      if (!on) return hide()
      appear()
      keys = new AbortController()
      menu.replaceChildren(...titleMenu(save, reto, a))
      titled = true
      reveal()
      addEventListener('keydown', (e) => {
        const busy = (document.activeElement as HTMLElement | null)?.closest('button, a, .rollo, [role=dialog]')
        if (progress < 1 || e.repeat || e.metaKey || e.ctrlKey || e.altKey || busy || ['Tab', 'Shift', 'Escape'].includes(e.key) || /^F\d/.test(e.key)) return
        e.preventDefault()
        a.play()
      }, { signal: keys.signal })
    },
  }
  return api
}

function titleMenu(save: Save, reto: number | null, a: Parameters<Hud['title']>[3]): HTMLElement[] {
  let muted = save.muted
  const sound = () => `Sonido: ${muted ? 'no' : 'sí'}`
  const mute = h('button', { type: 'button', onclick: () => { a.mute(); muted = !muted; text(mute, sound()) } }, sound())
  const wait = volver(save, dailyNumber(new Date()))
  const out = [
    ...(wait ? [h('p.reto', {}, wait)] : []),
    h('div.acciones', {},
      h('button.btn.lleno.jugar', { type: 'button', onclick: a.play }, aMedias(save) ? 'Continuar' : 'Jugar'),
      !!a.room && h('button.btn.amigos', { type: 'button', onclick: a.room }, 'Jugar con amigos'),
      h('button.btn.diario', { type: 'button', onclick: a.daily }, `Desafío del día ${dailyNumber(new Date())}`)),
    h('div.pie', {},
      h('button', { type: 'button', onclick: a.credits }, 'Créditos'), h('button.ver', { type: 'button', onclick: a.updates }, 'Novedades'), mute,
      h('button', { type: 'button', onclick: switchLang }, LANG === 'es' ? 'English' : 'Español'),
      save.total > 0 && h('span', {}, `${rankOf(save.total)}, día ${save.day}`)),
  ]
  return reto ? [h('p.reto', {}, 'Te desafiaron: dejá un auto a menos de ', h('b', {}, `${reto} cm`)), ...out] : out
}
