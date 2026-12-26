import { banner } from '../online/online'

/** The film of Trapitos ONLINE. index.html opens it before the first paint. */
export const film = document.querySelector<HTMLDialogElement>('#film')!
const video = film.querySelector('video')!
const sound = film.querySelector<HTMLButtonElement>('.sound')!
const [on, off] = sound.querySelectorAll('b')

function label(): void {
  on.hidden = !video.muted
  off.hidden = video.muted
}
video.addEventListener('volumechange', label)
label()

/** With the sound blocked, a click anywhere starts the film again with sound. After that, only the button and the film change it. */
film.addEventListener('click', (event) => {
  const target = event.target as Element
  if (target.closest('.join, .skip') || !video.muted && !target.closest('.sound, video')) return
  video.muted = !video.muted
  if (video.muted) return
  if (video.dataset.blocked !== undefined) video.currentTime = 0
  delete video.dataset.blocked
  void video.play().catch((e) => console.warn('The film did not play', e))
})

film.addEventListener('close', () => {
  video.pause()
  try { localStorage.setItem('trapitos-film', '1') } catch (e) { console.warn('The film comes back on the next visit', e) }
  if (film.returnValue === 'join') banner.click()
})
