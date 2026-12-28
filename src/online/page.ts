import { film, openFilm } from '../landing/film'
import phoneAv1 from './loop-phone-av1.mp4?url'
import phone264 from './loop-phone.mp4?url'
import wideAv1 from './loop-wide-av1.mp4?url'
import wide264 from './loop-wide.mp4?url'
import { currentUser, logOut, rememberedName, startAccount } from './account'
import { hasJoined, markJoined, post, startCount, startWants } from './waitlist'

const root = document.querySelector<HTMLElement>('#waitlist')!
const [signup, login, wants] = root.querySelectorAll('form')

function show(step: 'signup' | 'login' | 'wants' | 'account', focus = true): void {
  root.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== step })
  if (focus) root.querySelector<HTMLElement>(step === 'wants' ? 'form .said' : step === 'account' ? '[data-step=account] h1' : `form[data-step=${step}] input`)!.focus()
}

const enter = (name: string, next: 'wants' | 'account'): void => {
  root.querySelectorAll('.name').forEach((el) => { el.textContent = `${name}.` })
  history.replaceState(null, '', location.pathname)
  show(next)
}
startAccount(signup, '/api/auth/signup', async (user) => {
  // The vote is saved with the email on the waitlist, which is also how we tell people that the game opened.
  const answer = await post('/api/waitlist', { email: user.email, lang: document.documentElement.lang }).catch(() => null)
  if (!answer?.ok) console.error('Waitlist not saved')
  const voted = hasJoined()
  if (answer?.ok) markJoined()
  enter(user.username, voted || !answer?.ok ? 'account' : 'wants')
})
startAccount(login, '/api/auth/login', (user) => enter(user.username, 'account'))
startWants(wants, () => new FormData(signup).get('email'), () => show('account'))
root.querySelector('.close')!.addEventListener('click', () => show('account'))

const out = root.querySelector<HTMLButtonElement>('#logout')!
out.addEventListener('click', async () => {
  const failed = root.querySelector<HTMLElement>('[data-step=account] .failed')!
  out.disabled = true
  failed.hidden = await logOut()
  out.disabled = false
  if (failed.hidden) { login.reset(); signup.reset(); show('login') }
})

const asked = (): 'signup' | 'login' => location.hash === '#login' ? 'login' : 'signup'
addEventListener('hashchange', () => { if (!signup.hidden || !login.hidden) show(asked()) })
const known = rememberedName()
if (known) enter(known, 'account')
else show(asked(), false)
if (known) void currentUser().then((user) => { if (user === null) show(asked(), false) })
startCount(() => true)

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
film.addEventListener('close', () => { if (!still) play() })
