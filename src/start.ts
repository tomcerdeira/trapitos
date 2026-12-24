/**
 * Without a graphics card the browser draws the city on the processor, and the tab can hang or crash.
 * Google's crawler is such a browser, and its live test failed on this page. There, the text shows first and the game waits for a click.
 */
const play = () => import('./app')

const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true })
if (gl) {
  gl.getExtension('WEBGL_lose_context')?.loseContext()
  void play()
} else {
  const about = document.querySelector<HTMLElement>('#about')!
  const button = about.querySelector('button')!
  about.hidden = button.hidden = false
  button.onclick = () => { about.remove(); void play() }
}
