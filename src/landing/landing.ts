import { withBackup } from '../backup'
import { banner } from '../online/online'
import { film } from './film'

const urls = import.meta.glob<string>('./*.mp4', { eager: true, query: '?url', import: 'default' })
const posters = import.meta.glob<string>('./{guide,price,steal,fight,joaco,santypa10,veiider,juanma}.webp', { eager: true, query: '?url', import: 'default' })

const SHOTS = [
  ['16:36', 'La Boca'], ['17:12', 'Mataderos'], ['17:42', 'San Telmo'], ['18:18', 'Palermo'],
  ['18:48', 'Núñez'], ['19:09', 'Recoleta'], ['20:18', 'Puerto Madero'], ['21:30', 'El Obelisco'],
] as const

const phone = matchMedia('(max-width: 760px) and (orientation: portrait)')
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
const still = saveData || matchMedia('(prefers-reduced-motion: reduce)').matches

function load(film: HTMLVideoElement): void {
  if (film.childElementCount) return
  const name = film.dataset.film! + (phone.matches && film.id === 'hero' ? '-phone' : '')
  for (const [file, codecs] of [[`./${name}-av1.mp4`, 'av01.0.08M.08'], [`./${name}.mp4`, 'avc1.640028']]) {
    const source = document.createElement('source')
    source.src = urls[file]
    source.type = `video/mp4; codecs="${codecs}"`
    film.append(source)
  }
  film.load()
}

const near = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue
    const video = target as HTMLVideoElement
    withBackup(posters[`./${video.dataset.film ?? video.id}.webp`], (url) => { video.poster = url })
    near.unobserve(video)
  }
}, { rootMargin: '600px' })
document.querySelectorAll('.job video, .clips video').forEach((video) => near.observe(video))

const clips = document.querySelectorAll<HTMLVideoElement>('.clips video')
clips.forEach((clip) => clip.addEventListener('play', () => clips.forEach((other) => { if (other !== clip) other.pause() })))

if (!still) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const film = target as HTMLVideoElement
      if (!isIntersecting) { film.pause(); continue }
      load(film)
      void film.play().catch(() => {})
    }
  }, { threshold: 0.25 })
  const watch = (): void => document.querySelectorAll<HTMLVideoElement>('video[data-film]').forEach((video) => seen.observe(video))
  if (film.open) film.addEventListener('close', watch, { once: true })
  else watch()
}

film.addEventListener('close', () => { if (film.returnValue === 'join') banner.click() })

const hero = document.querySelector<HTMLVideoElement>('#hero')!
const clock = document.querySelector('#clock')!, place = document.querySelector('#place')!
let shown = 0, frame = 0
hero.addEventListener('playing', () => {
  hero.classList.add('on')
  const tick = (): void => {
    if (hero.paused) return
    const at = Math.min(SHOTS.length - 1, Math.floor(hero.currentTime / 2))
    if (at !== shown) [clock.textContent, place.textContent] = SHOTS[shown = at]
    frame = requestAnimationFrame(tick)
  }
  cancelAnimationFrame(frame)
  tick()
})

phone.addEventListener('change', () => {
  if (still || film.open) return
  hero.classList.remove('on')
  hero.replaceChildren()
  load(hero)
  void hero.play().catch(() => {})
})

document.querySelectorAll<HTMLAnchorElement>('.play, [data-lang]').forEach((a) => a.addEventListener('click', () => {
  try { localStorage.setItem('trapitos-idioma', a.dataset.lang ?? document.documentElement.lang) } catch (e) { console.warn('Language not saved', e) }
}))
