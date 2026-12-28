import { BEARDS, type Choice, EYE_COLORS, HAIRS, HAIR_COLORS, type Persona, REACH, SKINS, START, type Slider, randomPersona, readPersona } from '../persona'
import { type Studio, type View, openStudio, warm } from './studio'

export { warm }

const DRAFT = 'trapitos-borrador'
const TURN = 0.011
const at = document.documentElement.lang === 'es' ? 1 : 0

type Text = readonly [en: string, es: string]
type Knob = { slider: Slider; name: Text } | { choice: Choice; name: Text; options: readonly Text[]; colors?: readonly string[] }
const slider = (key: Slider, en: string, es: string): Knob => ({ slider: key, name: [en, es] })
const words = (choice: Choice, name: Text, options: readonly Text[]): Knob => ({ choice, name, options })
const colors = (choice: Choice, name: Text, list: readonly string[], options: readonly Text[]): Knob => ({ choice, name, options, colors: list })

const HAIR_NAMES: Record<(typeof HAIRS)[number], Text> = {
  bald: ['Bald', 'Pelado'], buzz: ['Buzz cut', 'Rapado'], short: ['Short', 'Corto'], quiff: ['Quiff', 'Jopo'], curly: ['Curly', 'Rulos'],
  afro: ['Afro', 'Afro'], long: ['Long', 'Largo'], bun: ['Bun', 'Rodete'], mohawk: ['Mohawk', 'Cresta'],
}
const BEARD_NAMES: Record<(typeof BEARDS)[number], Text> = {
  none: ['None', 'Sin barba'], stubble: ['Stubble', 'De días'], moustache: ['Moustache', 'Bigote'], goatee: ['Goatee', 'Candado'], full: ['Full', 'Completa'],
}
const HAIR_COLOR: Knob = colors('hairColor', ['Color', 'Color'], HAIR_COLORS, [['Black', 'Negro'], ['Dark brown', 'Castaño oscuro'], ['Brown', 'Castaño'], ['Light brown', 'Castaño claro'], ['Blond', 'Rubio'], ['Red', 'Colorado'], ['Gray', 'Gris'], ['White', 'Blanco']])

const PARTS: readonly { name: Text; view: View; knobs: readonly Knob[] }[] = [
  { name: ['Body', 'Cuerpo'], view: 'body', knobs: [
    colors('skin', ['Skin', 'Piel'], SKINS, SKINS.map((_, i): Text => [`Skin ${i + 1} of ${SKINS.length}`, `Piel ${i + 1} de ${SKINS.length}`])),
    slider('height', 'Short or tall', 'Bajo o alto'), slider('weight', 'Thin or fat', 'Flaco o gordo')] },
  { name: ['Hair', 'Pelo'], view: 'head', knobs: [HAIR_COLOR, words('hair', ['Hair', 'Pelo'], HAIRS.map((h) => HAIR_NAMES[h]))] },
  { name: ['Beard', 'Barba'], view: 'head', knobs: [HAIR_COLOR, words('beard', ['Beard', 'Barba'], BEARDS.map((b) => BEARD_NAMES[b]))] },
  { name: ['Face', 'Cara'], view: 'head', knobs: [slider('jaw', 'Jaw', 'Mandíbula'), slider('chin', 'Chin', 'Mentón'), slider('cheeks', 'Cheeks', 'Cachetes')] },
  { name: ['Eyes', 'Ojos'], view: 'head', knobs: [
    colors('eyeColor', ['Color', 'Color'], EYE_COLORS, [['Dark brown', 'Marrón oscuro'], ['Brown', 'Marrón'], ['Hazel', 'Miel'], ['Green', 'Verde'], ['Blue', 'Celeste'], ['Gray', 'Gris']]),
    slider('eyeSize', 'Size', 'Tamaño'), slider('eyeGap', 'Distance', 'Distancia'), slider('eyeTilt', 'Tilt', 'Inclinación'), slider('brows', 'Eyebrows', 'Cejas')] },
  { name: ['Nose', 'Nariz'], view: 'head', knobs: [slider('noseSize', 'Size', 'Tamaño'), slider('noseWidth', 'Width', 'Ancho'), slider('noseLength', 'Length', 'Largo')] },
  { name: ['Mouth', 'Boca'], view: 'head', knobs: [slider('mouthWidth', 'Width', 'Ancho'), slider('lips', 'Lips', 'Labios')] },
  { name: ['Ears', 'Orejas'], view: 'head', knobs: [slider('earSize', 'Size', 'Tamaño'), slider('earAngle', 'Sticking out', 'Separadas')] },
]

function make<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const el = Object.assign(document.createElement(tag), props)
  el.append(...children)
  return el
}

/** A reload, or the change of language, must not lose the work of the player. */
function readDraft(): Persona | null {
  try { return readPersona(JSON.parse(sessionStorage.getItem(DRAFT) ?? 'null')) } catch { return null }
}
function keepDraft(look: Persona | null): void {
  try {
    if (look) sessionStorage.setItem(DRAFT, JSON.stringify(look))
    else sessionStorage.removeItem(DRAFT)
  } catch (e) { console.warn('A reload starts from zero', e) }
}

export interface Creator { look(): Persona; photo(): Promise<Blob>; close(done: boolean): void }

/** Puts the controls in the panel and the 3D character on the street. `from` is the look to change, or null for a new player. */
export async function openCreator(panel: HTMLElement, street: HTMLElement, from: Persona | null): Promise<Creator> {
  const [parts, knobs, random] = ['.parts', '.knobs', '.random'].map((name) => panel.querySelector<HTMLElement>(name)!)
  const canvas = make('canvas', { className: 'body' })
  const events = new AbortController(), { signal } = events
  let look = from ?? readDraft() ?? START, part = PARTS[0], studio: Studio | null = null, waiting = 0

  // Many slider events can come in one frame. The character changes once per frame.
  const wear = (): void => {
    waiting ||= requestAnimationFrame(() => { waiting = 0; studio?.wear(look) })
  }
  const set = (key: Slider | Choice, value: number): void => { look = { ...look, [key]: value }; wear() }

  function knob(k: Knob): HTMLElement {
    if ('slider' in k) {
      const input = make('input', { type: 'range', min: String(-REACH), max: String(REACH), value: String(look[k.slider]) })
      input.addEventListener('input', () => set(k.slider, input.valueAsNumber))
      return make('label', { className: 'slide' }, k.name[at], input)
    }
    const group = make('fieldset', { className: k.colors ? 'colors' : 'words' }, make('legend', { className: 'aloud' }, k.name[at]))
    k.options.forEach((name, i) => {
      const input = make('input', { type: 'radio', name: k.choice, checked: look[k.choice] === i })
      input.addEventListener('change', () => set(k.choice, i))
      const color = k.colors?.[i]
      const option = make('label', {}, input, make('span', { className: color ? 'aloud' : '' }, name[at]))
      if (color) option.style.setProperty('--color', color)
      group.append(option)
    })
    return group
  }
  function draw(): void {
    knobs.replaceChildren(...part.knobs.map(knob))
    ;[...parts.children].forEach((el, i) => el.setAttribute('aria-pressed', String(PARTS[i] === part)))
    street.classList.toggle('near', part.view === 'head')
    studio?.show(part.view)
  }

  parts.replaceChildren(...PARTS.map((p) => {
    const button = make('button', { type: 'button' }, p.name[at])
    button.addEventListener('click', () => { part = p; draw() })
    return button
  }))
  random.addEventListener('click', () => { look = randomPersona(); keepDraft(look); draw(); wear() }, { signal })
  knobs.addEventListener('change', () => keepDraft(look), { signal })
  draw()

  let x = 0
  canvas.addEventListener('pointerdown', (e) => { x = e.clientX; canvas.setPointerCapture(e.pointerId) })
  canvas.addEventListener('pointermove', (e) => { if (canvas.hasPointerCapture(e.pointerId)) { studio?.rotate((e.clientX - x) * TURN); x = e.clientX } })
  street.append(canvas)
  const size = new ResizeObserver(() => { if (canvas.clientWidth) studio?.place(street.getBoundingClientRect(), canvas.getBoundingClientRect()) })
  const close = (done: boolean): void => {
    if (done) keepDraft(null)
    events.abort()
    size.disconnect()
    cancelAnimationFrame(waiting)
    studio?.close()
    canvas.remove()
    parts.replaceChildren()
    knobs.replaceChildren()
    street.classList.remove('near')
  }
  try {
    studio = await openStudio(canvas)
    studio.wear(look)
    studio.show(part.view)
    size.observe(canvas)
    studio.run()
    canvas.classList.add('on')
  } catch (e) {
    close(false)
    throw e
  }
  return { look: () => look, photo: studio.photo, close }
}

/** Draws a finished character on a device that has no picture of it. */
export async function drawTrapito(look: Persona): Promise<Blob> {
  const studio = await openStudio(document.createElement('canvas'))
  try {
    studio.wear(look)
    return await studio.photo()
  } finally { studio.close() }
}
