import { banner, waitlist } from './online/online'
import './sideways.css'

const PHONE_MAX_PX = 600

/** The game's own frame is never a phone: there it just plays. */
export const isPhone = (): boolean =>
  !window.frameElement && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= PHONE_MAX_PX

/**
 * On a phone CSS turns the frame while the page is upright, so the player only turns the phone.
 * It also works where the page never turns: rotation lock, and the browsers inside other apps.
 */
export function playInFrame(): void {
  const url = new URL(location.href)
  url.searchParams.set('marco', '1') // a browser does not load a page inside itself
  const frame = document.createElement('iframe')
  frame.title = 'Trapitos'
  frame.src = url.href
  const box = document.createElement('div')
  box.className = 'marco'
  box.classList.toggle('acostado', isPhone())
  box.append(banner, frame)

  // src/app.ts reads inert: then the day stops and nothing is drawn
  const still = () => { frame.inert = waitlist.open }
  banner.addEventListener('click', still)
  waitlist.addEventListener('close', () => { still(); frame.focus() })
  // The title screen can change the language, and that loads the frame again.
  frame.addEventListener('load', () => {
    document.documentElement.lang = frame.contentDocument!.documentElement.lang
    if (!frame.inert) frame.focus()
  })
  document.body.replaceChildren(box, waitlist)
}
