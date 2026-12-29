import type { City } from '../city/city'
import type { Input } from '../core/inputTypes'
import { createActividad } from './actividad'
import { createBarrioMap } from './barrios'
import { device, h } from './dom'
import { type Front, createFront } from './front'
import { createLesson } from './lesson'
import { askOffer } from './offer'
import { createPause, creditsFrom } from './pause'
import { createKiosk } from './kiosco'
import { createCine } from './cine'
import { createPhone } from './phone'
import { createPhoto, showShot } from './photo'
import { createPlay } from './play'
import { askPrice } from './price'
import { showThanks } from './gracias'
import { showNews } from './novedades'
import { showUpdates } from './updates'
import { showChoice, showDaily, showDayEnd } from './results'
import { createSheets } from './sheet'
import { createSpeech } from './speech'
import { createMesa } from './mesa'
import { createTele } from './tele'
import type { Hud } from './types'
import { showWelcome } from './welcome'

export function createHud(root: HTMLElement, city: City, front: Front = createFront(root)): Hud {
  const el = h('div.hud')
  const over = h('div.hud')
  over.style.zIndex = '30'
  root.append(el, over)

  const stack = h('div.apoyo')
  const feed = createActividad()
  const play = createPlay(city, feed.el)
  const map = createBarrioMap()
  const speech = createSpeech(el, stack, () => sheets.open)
  const photo = createPhoto(el)
  const tele = createTele(el)
  const cine = createCine(el)
  const sheets = createSheets(over, () => mode())
  const mesa = createMesa(el, () => sheets.open)
  const lesson = createLesson(play.el, stack, play.top, play.glow)
  const pause = createPause(sheets)
  const dayEnd = showDayEnd(sheets)
  el.prepend(play.el, map.el, stack)
  let input: Input | null = null
  let price: ReturnType<typeof askPrice> | null = null
  let tray: ReturnType<typeof askOffer> | null = null
  let cancelChoice: (() => void) | null = null
  let shooting = false
  let started = false
  let allowed = true

  const touch = (on: boolean) => {
    if (on === device.touch && el.classList.contains('tactil') === on) return
    device.touch = on
    for (const host of [el, over]) host.classList.toggle('tactil', on)
  }
  touch(device.touch)

  const mode = () => {
    const hidden = !allowed || !started || front.shown || !map.el.hidden || shooting || sheets.open
    play.el.classList.toggle('fuera', hidden)
    stack.classList.toggle('fuera', hidden)
  }

  return {
    get open() { return sheets.open },
    mount(i) { input = i; touch(i.touch); play.bind(i) },
    set(s) {
      started = true
      if (input) touch(input.touch)
      el.classList.toggle('chico', device.compact)
      mode()
      play.set(s)
      price?.poll()
      tray?.poll()
      const low = price ? 'precio' : tray ? 'oferta' : s.guide ? 'guia' : ''
      if (el.dataset.abajo !== low) el.dataset.abajo = low
    },
    minimap(c, yaw, blips, route) { if (!play.el.classList.contains('fuera')) play.minimap(c, yaw, blips, route) },
    markers: play.markers,
    visible(on) { allowed = on; mode() },
    pause: pause.set,
    lesson,
    loading: front.loading,
    loadFailed: front.loadFailed,
    title(on, save, reto, a) { if (on) { feed.clear(); speech.clear() } front.title(on, save, reto, a); mode() },
    cityMap(save, a) {
      if (a) map.open(save, a)
      else map.el.hidden = true
      speech.clear()
      mode()
    },
    placeBarrios: map.place,
    async askPrice(q) {
      price?.finish('voluntad')
      const mine = price = askPrice(el, q, input)
      el.dataset.abajo = 'precio'
      speech.say(q.plan.driver.name, q.plan.line, q.seconds, 'ya')
      const picked = await mine.done
      if (price === mine) { price = null; el.dataset.abajo = '' }
      return picked
    },
    async offer(q) {
      tray?.finish(null)
      const mine = tray = askOffer(stack, q, input)
      const picked = await mine.done
      if (tray === mine) tray = null
      return picked
    },
    say(who, line, seconds, turn) { if (turn !== 'charla') feed.add(who, line); return speech.say(who, line, seconds, turn) },
    shout(line, tone, sub, turn) { feed.add(line, sub, tone); speech.shout(line, tone, sub, turn) },
    choice(title, text, options, by) {
      cancelChoice?.()
      return new Promise<number>((ok) => {
        const pick = (i: number) => { cancelChoice = null; sheets.close(); ok(i) }
        cancelChoice = () => pick(options.length - 1)
        showChoice(sheets, title, text, options, pick, by)
      })
    },
    phone: createPhone(sheets),
    kiosco: createKiosk(sheets),
    dayEnd(r, a) { speech.clear(); dayEnd(r, a) },
    daily: showDaily(sheets),
    credits: creditsFrom(sheets, pause),
    updates: () => showUpdates(sheets),
    news: (a) => showNews(sheets, a),
    thanks: () => showThanks(sheets),
    welcome: (a) => showWelcome(sheets, a),
    tele,
    mesa,
    cine,
    photo(on, a) { shooting = on; photo.set(on, a); if (on) speech.clear(); mode() },
    shot: showShot(sheets),
    close() {
      cancelChoice?.()
      price?.finish('voluntad')
      tray?.finish(null)
      pause.drop()
      sheets.close()
    },
  }
}
