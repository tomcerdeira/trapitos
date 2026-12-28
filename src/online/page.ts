import { film, openFilm } from '../landing/film'
import phoneAv1 from './loop-phone-av1.mp4?url'
import phone264 from './loop-phone.mp4?url'
import wideAv1 from './loop-wide-av1.mp4?url'
import wide264 from './loop-wide.mp4?url'
import { hasJoined, startCount, startForms } from './waitlist'

const root = document.querySelector<HTMLElement>('#waitlist')!
const email = root.querySelector<HTMLInputElement>('#email')!

function show(step: 'wants' | 'thanks', focus = true): void {
  root.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== step })
  if (focus) root.querySelector<HTMLElement>(step === 'wants' ? 'form .said' : '[data-step=thanks] h1')!.focus()
}
if (hasJoined()) show('thanks', false)
else startCount(() => true)
startForms(root, show)
root.querySelector('.close')!.addEventListener('click', () => show('thanks'))

document.querySelector('#language')!.addEventListener('click', () => {
  try { localStorage.setItem('trapitos-idioma', document.documentElement.lang === 'es' ? 'en' : 'es') } catch (e) { console.warn('Language not saved', e) }
  location.reload()
})

const loop = document.querySelector<HTMLVideoElement>('#loop')!
const phone = matchMedia('(max-width: 760px) and (orientation: portrait)')
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
const still = saveData || matchMedia('(prefers-reduced-motion: reduce)').matches

const scenes = [...document.querySelectorAll<HTMLButtonElement>('.coming button')]
const starts = scenes.map((scene) => Number(scene.dataset.at))

function load(): void {
  const files = phone.matches ? [[phoneAv1, 'av01.0.04M.08'], [phone264, 'avc1.64001F']] : [[wideAv1, 'av01.0.08M.08'], [wide264, 'avc1.640028']]
  loop.replaceChildren(...files.map(([src, codecs]) => Object.assign(document.createElement('source'), { src, type: `video/mp4; codecs="${codecs}"` })))
  loop.load()
}
const play = (): void => { void loop.play().catch((e) => console.warn('The loop did not play', e)) }

function mark(): void {
  const now = starts.filter((at) => loop.currentTime >= at).length - 1
  scenes.forEach((scene, i) => {
    if (i !== now) return scene.removeAttribute('aria-current')
    const end = starts[i + 1] ?? loop.duration
    scene.setAttribute('aria-current', 'true')
    scene.style.setProperty('--done', String(still ? 1 : (loop.currentTime - starts[i]) / (end - starts[i])))
  })
}

function go(scene: HTMLButtonElement): void {
  if (!loop.childElementCount) load()
  const seek = (): void => { loop.currentTime = Number(scene.dataset.at) + 0.01 }
  if (loop.readyState) seek()
  else loop.addEventListener('loadedmetadata', seek, { once: true })
  if (!still) play()
}
scenes.forEach((scene) => scene.addEventListener('click', () => go(scene)))
root.addEventListener('change', ({ target }) => {
  const want = target as HTMLInputElement
  if (want.name === 'wants' && want.checked) go(scenes.find((scene) => scene.dataset.want === want.value)!)
})

loop.addEventListener('seeked', () => { loop.classList.add('on'); mark() })
let frame = 0
loop.addEventListener('playing', () => {
  loop.classList.add('on')
  const tick = (): void => {
    mark()
    if (!loop.paused) frame = requestAnimationFrame(tick)
  }
  cancelAnimationFrame(frame)
  tick()
})
phone.addEventListener('change', () => {
  if (!loop.childElementCount) return
  loop.classList.remove('on')
  load()
  if (!still) play()
})
if (!still) { load(); play() }

document.querySelector('#trailer')!.addEventListener('click', () => { loop.pause(); openFilm() })
film.addEventListener('close', () => {
  if (!still) play()
  if (film.returnValue === 'join' && !email.closest('form')!.hidden) email.focus()
})
