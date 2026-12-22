const film = document.querySelector<HTMLVideoElement>('#film')!
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

// The video only downloads when it is on screen.
if (!saveData && !still) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting) void film.play().catch(() => {}) // the browser may refuse: the controls are there
    else film.pause()
  }, { threshold: 0.4 }).observe(film)
}

document.querySelector('#lang')!.addEventListener('click', () => {
  const lang = document.documentElement.lang === 'es' ? 'en' : 'es'
  document.documentElement.lang = lang
  try { localStorage.setItem('trapitos-idioma', lang) } catch (e) { console.warn('Language not saved', e) }
})
