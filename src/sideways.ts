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

/**
 * The game runs in a frame that CSS turns while the page is upright. Inside, all sizes and touches are sideways.
 * So it also works where the page never turns: rotation lock, and the browsers inside other apps.
 */
export function playSideways(): void {
  const url = new URL(location.href)
  url.searchParams.set('marco', '1') // a browser does not load a page inside itself
  const frame = document.createElement('iframe')
  frame.className = 'marco'
  frame.title = 'Trapitos'
  frame.src = url.href

  const ask = document.createElement('section')
  ask.className = 'gira'
  ask.setAttribute('role', 'status')
  const [phone, title, why, stuck] = [document.createElement('i'), document.createElement('h1'), document.createElement('p'), document.createElement('button')]
  stuck.type = 'button'
  ask.append(phone, title, why, stuck)

  const asking = (on: boolean) => { ask.hidden = !on; frame.inert = on }
  stuck.onclick = () => { asking(false); frame.focus() }
  const turned = () => {
    const t = words()
    title.textContent = t.title
    why.textContent = t.why
    stuck.textContent = t.stuck
    asking(upright.matches)
    if (upright.matches) frame.contentWindow?.dispatchEvent(new Event('trapitos-pausa'))
  }
  upright.addEventListener('change', turned)
  document.body.replaceChildren(frame, ask)
  turned()
}
