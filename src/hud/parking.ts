import './parking.css'
import type { Input } from '../core/inputTypes'
import type { CarSeen, Eye, ParkingState } from '../online/socket'
import type { Progress } from '../online/progress'
import { device, h, show, text } from './dom'
import { createLevel } from './level'
import type { Person } from './lobby'
import { KEY } from './prompts'
import { createSpeech } from './speech'

const STUCK_MS = 2000
const HEARD_MS = 2600
const WIPED_MS = 1500
/** The room server uses the same two numbers to know who lies. */
const LEAVES_LINE = 0.25
const NEAR_BEHIND = 0.45
const HALF_METER = 50
const PICK_KEYS = ['precio1', 'precio2', 'precio3', 'precio4'] as const
/** In the order of CALL in src/online/botDriver.ts. */
const CALLS = ['¡Dale, dale!', '¡Pará!', '¡Al cordón!', '¡A la calle!'] as const
const EYES: Record<Eye, { calls: readonly number[]; what: string }> = {
  back: { calls: [0, 1], what: 'Mira atrás' },
  side: { calls: [2, 3], what: 'Mira el costado' },
  both: { calls: [0, 1, 2, 3], what: 'Mira todo' },
}

export type Parker = ParkingState['players'][number] & { person: Person }

const name = (el: HTMLElement, { person }: Parker) => { el.textContent = person.name; return el } // a name is never translated
const points = (n: number) => n === 1 ? '1 punto' : `${n} puntos`

export function createParkingHud(host: HTMLElement, input: Input, act: { accuse(seat: number): void; call(id: number): void }) {
  const fog = h('div.vidrio', { hidden: true })
  const count = h('b.fina'), clock = h('time.fina'), double = h('span', { hidden: true }, 'Vale doble')
  const board = h('div.autos', { hidden: true }, count, clock, double)
  const list = h('ol.clavadas', { hidden: true, 'aria-label': 'Posiciones' })
  const role = h('b'), task = h('span'), part = h('p.papel', { hidden: true }, role, task)
  const behind = h('b.fina'), behindSays = h('span'), aside = h('b.fina'), asideSays = h('span')
  const back = h('p', {}, behind, behindSays), side = h('p', {}, aside, asideSays)
  const calls = CALLS.map((what, id) => h('button.btn', { type: 'button', onclick: () => act.call(id) }, h('kbd.tecla', {}, KEY[PICK_KEYS[id]]), what))
  const orders = h('div.ordenes', { hidden: true }, h('div.ve', {}, back, side), h('div', {}, ...calls))
  const hit = h('button.btn.lleno.trapazo', { type: 'button', hidden: true }, '¡Listo!', h('kbd.tecla', {}, KEY.ahi))
  input.bind(hit, 'ahi')
  const rag = h('button.btn.limpiar', { type: 'button', hidden: true, onclick: () => wipe() }, 'Limpiar el vidrio', h('kbd.tecla', {}, KEY.latigazo))
  const title = h('p'), rivals = h('div')
  const picker = h('div.marear', { hidden: true, role: 'status' }, title, rivals)
  const verdict = h('h2.fina'), ranking = h('ol.clavadas')
  const result = h('section.espera.resultado', { hidden: true, 'aria-label': 'Resultado' }, verdict, ranking)
  const onward = h('p', { role: 'timer' })
  const ending = h('div.fin', { hidden: true }, h('b.fina', {}, 'Fin de la partida'), onward)
  const level = createLevel()
  host.prepend(fog)
  host.append(board, list, part, orders, rag, picker, ending, result, level.el, level.pop)
  const speech = createSpeech(host, h('div'), () => false)
  let state: ParkingState | null = null
  let people: readonly Parker[] = []
  let mySeat = -1
  let endsAt = 0
  let choices: readonly number[] = []
  const heard = new Map<number, { id: number; until: number }>()

  const of = (seat: number | null) => people.find(p => p.seat === seat)
  const isLiar = () => state?.liar === mySeat

  function line(p: Parker, status: string, total: string) {
    const what = h('small')
    text(what, status)
    return h(p.person.me ? 'li.yo' : 'li', {}, p.person.face ? h('img', { src: p.person.face, alt: '' }) : h('i'), h('span', {}, name(h('b'), p), what), h('b.fina', {}, total))
  }

  function drawList() {
    if (!state || list.hidden) return
    const { phase, driver, liar } = state, isShown = phase === 'reveal'
    list.replaceChildren(...[...people].sort((a, b) => b.points - a.points).map(p => {
      const call = heard.get(p.seat)
      const status = call ? CALLS[call.id] : isShown && p.seat === liar ? 'Mintió' : p.seat === driver ? 'Maneja' : EYES[p.eye!].what
      const el = line(p, status, isShown ? `+${p.gained}` : String(p.points))
      el.classList.toggle('grita', !!call)
      el.classList.toggle('miente', isShown && p.seat === liar)
      return el
    }))
  }

  function pick(i: number) {
    if (state?.phase === 'drive' && !orders.hidden) {
      if (!calls[i].hidden) act.call(i)
      return true
    }
    if (picker.hidden || choices[i] === undefined) return false
    act.accuse(choices[i])
    choices = []
    show(picker, false)
    return true
  }

  function wipe() {
    if (rag.hidden) return
    show(rag, false)
    fog.classList.add('limpio')
    setTimeout(() => fog.classList.remove('limpio'), WIPED_MS)
  }

  function offer() {
    const { phase, driver, outcome } = state!, chooser = of(driver)
    choices = []
    show(picker, phase === 'vote' && !!chooser)
    if (picker.hidden) return
    const mine = driver === mySeat
    if (mine) choices = people.filter(p => p.seat !== driver).map(p => p.seat)
    rivals.replaceChildren(...choices.map((id, i) => h('button.btn', { type: 'button', onclick: () => pick(i) }, !!PICK_KEYS[i] && h('kbd.tecla', {}, KEY[PICK_KEYS[i]]), name(h('span'), of(id)!))))
    if (mine) return text(title, outcome?.good ? 'Quedó bien. Igual, uno te mintió. ¿Quién fue?' : 'Uno te mintió. ¿Quién fue?')
    title.replaceChildren(name(h('b'), chooser!), ' ', h('span', {}, isLiar() ? 'busca al mentiroso. Hacete el distraído' : 'busca al mentiroso'))
  }

  /** What this player has to do, also while they do it. */
  function tell(isNew: boolean) {
    const { phase, driver } = state!, me = of(mySeat)
    show(part, phase === 'drive')
    if (!me) return
    const drives = driver === mySeat
    const what = drives ? 'Manejás vos' : isLiar() ? '¡Sos el mentiroso!' : 'Ayudalo a estacionar'
    text(role, what)
    text(task, drives ? device.touch ? 'Pulgar abajo: atrás. Izquierda: al cordón. Derecha: a la calle' : 'S: atrás. A: al cordón. D: a la calle' : isLiar() ? 'Que quede mal, sin que se note' : 'Decile lo que ves')
    part.classList.toggle('miente', isLiar() && !drives)
    if (!isNew || phase !== 'roles') return
    const sub = drives ? 'El vidrio está empañado. Escuchá a los trapitos, pero uno miente' : isLiar() ? 'Hacé que estacione mal y que no te descubra' : me.eye === 'back' ? 'Vos mirás atrás. Uno de los otros miente' : me.eye === 'side' ? 'Vos mirás el costado. Uno de los otros miente' : 'Vos mirás todo. Uno de los otros miente'
    speech.shout(what, isLiar() && !drives ? 'mal' : 'neutro', sub, 'ya')
  }

  function finish(isNew: boolean) {
    const { winners } = state!
    const won = winners.includes(mySeat), tied = winners.length > 1
    if (won) text(verdict, tied ? 'Empate' : 'Ganaste la partida')
    else {
      const best = people.filter(p => winners.includes(p.seat)) // a winner can leave before the end of the result
      if (best.length) verdict.replaceChildren(h('span', {}, best.length > 1 ? 'Ganaron' : 'Ganó'), ' ', ...best.flatMap((p, i) => i ? [', ', name(h('span'), p)] : [name(h('span'), p)]))
    }
    ranking.replaceChildren(...[...people].sort((a, b) => b.points - a.points).map(p => line(p, points(p.points), String(p.points))))
    if (isNew) speech.shout(won ? tied ? '¡Empate!' : '¡Ganaste!' : '¡Perdiste!', won ? 'bien' : 'mal', undefined, 'ya')
  }

  function announce() {
    const { phase, outcome, accused, liar } = state!
    if (phase === 'vote') {
      const { cm, good } = outcome!
      return speech.shout(good ? '¡Entró!' : cm === null ? '¡Lo estacionaron mal!' : 'Quedó lejos', good ? 'bien' : 'mal', cm === null ? undefined : `a ${cm} cm del cordón`, 'ya')
    }
    if (phase !== 'reveal') return
    const isCaught = accused === liar, gained = of(mySeat)?.gained ?? 0
    title.replaceChildren(name(h('b'), of(liar)!), ' ', h('span', {}, isCaught ? 'mentía. ¡Lo descubrieron!' : 'mentía. Nadie se dio cuenta'))
    rivals.replaceChildren()
    show(picker, true)
    speech.shout(isLiar() ? isCaught ? '¡Te descubrieron!' : '¡Los engañaste!' : isCaught ? '¡Lo descubrieron!' : '¡Los engañó!', isCaught === isLiar() ? 'mal' : 'bien', gained ? `+${points(gained)}` : 'Sin puntos', 'ya')
  }

  return {
    hit,
    pick,
    wipe,
    earn: level.earn,
    /** The site answers after the end of the match, or too late, in the next lobby. */
    progress(now: Progress | null) { if (state?.phase === 'over') level.tell(now) },
    show(next: ParkingState, me: number, parkers: readonly Parker[]) {
      const before = state, isNew = next.phase !== before?.phase || next.round !== before.round
      state = next
      people = parkers
      mySeat = me
      endsAt = performance.now() + next.ends_in_ms
      const { phase } = next, isOver = phase === 'over', drives = next.driver === me
      if (isNew) heard.clear()
      show(board, !isOver)
      show(list, !isOver)
      show(result, isOver)
      show(ending, isOver)
      show(double, next.is_double)
      text(count, `Auto ${next.round + 1} de ${next.cars.length}`)
      drawList()
      if (isNew) {
        const eye = phase === 'drive' && !drives ? of(me)?.eye : null
        show(orders, !!eye)
        if (eye) calls.forEach((el, id) => show(el, EYES[eye].calls.includes(id)))
        show(back, eye !== 'side')
        show(side, eye !== 'back')
        for (const el of [behind, behindSays, aside, asideSays]) el.textContent = ''
        for (const el of [fog, hit, rag]) show(el, phase === 'drive' && drives)
        fog.classList.remove('limpio')
        offer()
      }
      tell(isNew)
      if (isOver) finish(isNew && !!before)
      if (isNew && before) announce()
    },
    /** What the car does now. Each trapito sees only a part of it. */
    see({ progress, rear, drift }: CarSeen) {
      if (orders.hidden) return
      const isIn = progress >= 1, leaves = Math.abs(drift) > LEAVES_LINE
      behind.textContent = `${Math.round(rear * 100)} cm`
      text(behindSays, isIn ? 'Ya está en el lugar' : rear < NEAR_BEHIND ? 'Está por chocar atrás' : 'Libre atrás')
      aside.textContent = `${Math.round(Math.abs(drift) * HALF_METER)} cm`
      text(asideSays, !leaves ? 'Viene derecho' : drift < 0 ? 'Se va a la calle' : 'Se va contra el cordón')
      back.classList.toggle('ojo', isIn || rear < NEAR_BEHIND)
      side.classList.toggle('ojo', leaves)
    },
    hear(seat: number, id: number) {
      heard.set(seat, { id, until: performance.now() + HEARD_MS })
      drawList()
    },
    /** Returns true when the server did not take this player to the next lobby, because they did not play. */
    tick() {
      level.tick()
      if (!state) return false
      const now = performance.now(), old = [...heard].filter(([, { until }]) => now > until)
      for (const [seat] of old) heard.delete(seat)
      if (old.length) drawList()
      const left = Math.max(0, Math.ceil((endsAt - now) / 1000))
      if (state.phase !== 'over') { text(clock, `0:${String(left).padStart(2, '0')}`); return false }
      const isStuck = now > endsAt + STUCK_MS
      text(onward, left > 0 ? `Vamos a otra cuadra en ${left}` : isStuck ? '¿Seguís ahí?' : 'Buscando otra cuadra')
      return isStuck
    },
    hide() {
      state = null
      heard.clear()
      for (const el of [board, list, part, orders, rag, picker, result, ending, hit, fog]) show(el, false)
      level.clear()
      speech.clear()
    },
  }
}
