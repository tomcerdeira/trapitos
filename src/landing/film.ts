export const film = document.querySelector<HTMLDialogElement>('#film')!
const video = film.querySelector<HTMLVideoElement>(`[lang='${document.documentElement.lang}'] video`)!
const sources = [...video.children]
const sound = film.querySelector<HTMLButtonElement>('.sound')!
const [on, off] = sound.querySelectorAll('b')

function label(): void {
  on.hidden = !video.muted
  off.hidden = video.muted
}
video.addEventListener('volumechange', label)
label()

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
  video.replaceChildren() // with no source, load() stops the download
  video.load()
  try { localStorage.setItem('trapitos-film-2', '1') } catch (e) { console.warn('The film comes back on the next visit', e) }
})

/** After a click, so it plays with sound. */
export function openFilm(): void {
  video.replaceChildren(...sources)
  video.load()
  video.muted = false
  film.returnValue = ''
  film.showModal()
  void video.play().catch((e) => console.warn('The film did not play', e))
}
