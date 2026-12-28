import { hasBanner } from './online/online'
import './online/online.css'
import { isPhone, playInFrame } from './sideways'

if (!window.frameElement && document.body.classList.contains('rooms')) {
  addEventListener('hashchange', ({ oldURL, newURL }) => {
    if (oldURL.includes('#sala=') || newURL.includes('#sala=')) location.reload()
  })
}

/**
 * Without a graphics card the browser draws the city on the processor, and the tab can hang or crash.
 * Google's crawler is such a browser, and its live test failed on this page. There, the text shows first and the game waits for a click.
 */
const play = () => { if (isPhone() || hasBanner()) playInFrame(); else void import('./app') }

const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
if (gl || window.frameElement) {
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  play()
} else {
  const about = document.querySelector<HTMLElement>('#about')!
  const button = about.querySelector('button')!
  about.hidden = button.hidden = false
  button.onclick = () => { about.remove(); play() }
}
