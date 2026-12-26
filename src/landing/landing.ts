const urls = import.meta.glob<string>('./*.mp4', { eager: true, query: '?url', import: 'default' })

/** Two seconds each, in the order of the opening film. */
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

if (!still) {
  const seen = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      const film = target as HTMLVideoElement
      if (!isIntersecting) { film.pause(); continue }
      load(film)
      void film.play().catch(() => {}) // the still picture stays
    }
  }, { threshold: 0.25 })
  document.querySelectorAll<HTMLVideoElement>('video[data-film]').forEach((film) => seen.observe(film))
}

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
  if (still) return
  hero.classList.remove('on')
  hero.replaceChildren()
  load(hero)
  void hero.play().catch(() => {}) // the still picture stays
})

/** The game reads this choice. */
document.querySelectorAll<HTMLAnchorElement>('.play, [data-lang]').forEach((a) => a.addEventListener('click', () => {
  try { localStorage.setItem('trapitos-idioma', a.dataset.lang ?? document.documentElement.lang) } catch (e) { console.warn('Language not saved', e) }
}))

const waitlist = document.querySelector<HTMLDialogElement>('#waitlist')!
const form = waitlist.querySelector('form')!, send = form.querySelector('button')!
const joined = document.querySelector<HTMLElement>('#joined')!, failed = document.querySelector<HTMLElement>('#failed')!
document.querySelector('#online')!.addEventListener('click', () => waitlist.showModal())
waitlist.querySelector('.close')!.addEventListener('click', () => waitlist.close())
form.addEventListener('submit', async (event) => {
  event.preventDefault()
  send.disabled = true
  failed.hidden = true
  try {
    const body = JSON.stringify({ email: new FormData(form).get('email'), lang: document.documentElement.lang })
    const answer = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body })
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    form.hidden = true
    joined.hidden = false
    joined.focus()
  } catch (e) {
    console.error('Email not saved', e)
    failed.hidden = false
  } finally { send.disabled = false }
})
