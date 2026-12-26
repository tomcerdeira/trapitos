import { banner } from '../online/online'

/** The film of Trapitos ONLINE. index.html opens it before the first paint. */
export const film = document.querySelector<HTMLDialogElement>('#film')!
const video = film.querySelector('video')!
const sound = film.querySelector<HTMLButtonElement>('.sound')!
const [on, off] = sound.querySelectorAll('b')
let heard = false

function toggle(): void {
  video.muted = !video.muted
  on.hidden = !video.muted
  off.hidden = video.muted
  if (video.muted) return
  if (!heard) video.currentTime = 0
  heard = true
  void video.play().catch((e) => console.warn('The film did not play', e))
}
sound.addEventListener('click', toggle)
video.addEventListener('click', toggle)

film.addEventListener('close', () => {
  video.pause()
  try { localStorage.setItem('trapitos-film', '1') } catch (e) { console.warn('The film comes back on the next visit', e) }
  if (film.returnValue === 'join') banner.click()
})
