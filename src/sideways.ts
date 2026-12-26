import { banner, waitlist } from './online/online'
import './sideways.css'

const PHONE_MAX_PX = 600
const upright = matchMedia('(orientation: portrait)')

const TEXT = {
  en: { title: 'Turn your phone', why: 'Trapitos is played sideways.', stuck: 'Rotation locked? Play anyway' },
  es: { title: 'Girá el celular', why: 'Trapitos se juega acostado.', stuck: '¿No gira? Jugá igual' },
}

/** The game's own frame is never a phone: there it just plays. */
export const isPhone = (): boolean =>
  !window.frameElement && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= PHONE_MAX_PX

function words() {
  try { return TEXT[localStorage.getItem('trapitos-idioma') === 'es' ? 'es' : 'en'] } catch { return TEXT.en }
}

/** The game in a frame below the banner of Trapitos ONLINE. Inside, all sizes and touches are those of the frame. */
export function playInFrame(): void {
  const url = new URL(location.href)
  url.searchParams.set('marco', '1') // a browser does not load a page inside itself
  const frame = document.createElement('iframe')
  frame.title = 'Trapitos'
  frame.src = url.href
  const box = document.createElement('div')
  box.className = 'marco'
  box.append(banner, frame)
  const ask = isPhone() ? turnPhone(() => { still(); frame.focus() }, () => still()) : null
  box.classList.toggle('acostado', !!ask)

  // src/app.ts reads inert: then the day stops and nothing is drawn
  const still = () => { frame.inert = waitlist.open || !!ask && !ask.hidden; banner.inert = !!ask && !ask.hidden }
  banner.addEventListener('click', still)
  waitlist.addEventListener('close', () => { still(); frame.focus() })
  // The title screen can change the language, and that loads the frame again.
  frame.addEventListener('load', () => {
    document.documentElement.lang = frame.contentDocument!.documentElement.lang
    if (!frame.inert) frame.focus()
  })
  document.body.replaceChildren(box, ...(ask ? [ask] : []), waitlist)
  still()
}

/**
 * On a phone CSS turns the frame while the page is upright.
 * So the game also works where the page never turns: rotation lock, and the browsers inside other apps.
 */
function turnPhone(playAnyway: () => void, changed: () => void): HTMLElement {
  const ask = document.createElement('section')
  ask.className = 'gira'
  ask.setAttribute('role', 'status')
  const [phone, title, why, stuck] = [document.createElement('i'), document.createElement('h1'), document.createElement('p'), document.createElement('button')]
  stuck.type = 'button'
  ask.append(phone, title, why, stuck)
  stuck.onclick = () => { ask.hidden = true; playAnyway() }
  const turned = () => {
    const t = words()
    title.textContent = t.title
    why.textContent = t.why
    stuck.textContent = t.stuck
    ask.hidden = !upright.matches
  }
  upright.addEventListener('change', () => { turned(); changed() })
  turned()
  return ask
}
