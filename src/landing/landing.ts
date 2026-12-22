import { startPark } from './park'

const film = document.querySelector<HTMLVideoElement>('#film')!
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

startPark(still)

// The video only downloads when it is on screen.
if (!saveData && !still) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) void film.play().catch(() => {}) // the browser may refuse: the controls are there
    else film.pause()
  }, { threshold: 0.4 }).observe(film)
}

const pick = (list: Element[], at: number): void => list.forEach((el, i) => el.classList.toggle('on', i === at))

// The clothes change with the scroll.
const wardrobe = document.querySelector<HTMLElement>('#wardrobe')!
const looks = [...wardrobe.querySelectorAll('picture')], names = [...wardrobe.querySelectorAll('li')]
addEventListener('scroll', () => {
  const r = wardrobe.getBoundingClientRect()
  if (r.bottom < 0 || r.top > innerHeight) return
  const at = Math.min(looks.length - 1, Math.max(0, Math.floor((-r.top / (r.height - innerHeight)) * looks.length)))
  pick(looks, at)
  pick(names, at)
}, { passive: true })

const barrios = [...document.querySelectorAll('.barrios li')]
barrios.forEach((li, i) => {
  for (const type of ['pointerenter', 'focus', 'click']) li.addEventListener(type, () => pick(barrios, i))
})

document.querySelector('#lang')!.addEventListener('click', () => {
  const lang = document.documentElement.lang === 'es' ? 'en' : 'es'
  document.documentElement.lang = lang
  try { localStorage.setItem('trapitos-idioma', lang) } catch (e) { console.warn('Language not saved', e) }
})
