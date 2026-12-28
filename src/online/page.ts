import { film, openFilm } from '../landing/film'
import phoneAv1 from './loop-phone-av1.mp4?url'
import phone264 from './loop-phone.mp4?url'
import wideAv1 from './loop-wide-av1.mp4?url'
import wide264 from './loop-wide.mp4?url'
import type { Persona } from '../persona'
import { currentUser, logOut, rememberedPlayer, saveLook, startAccount, type User } from './account'
import type { Creator } from './creator'
import { findPicture, keepPicture, sameLook } from './picture'
import { hasJoined, markJoined, post, startCount, startWants } from './waitlist'

const lobby = document.querySelector<HTMLElement>('.lobby')!
const root = lobby.querySelector<HTMLElement>('#waitlist')!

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
const play = (): void => { if (!inside()) void loop.play().catch((e) => console.warn('The loop did not play', e)) }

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
function roll(): void {
  if (still) return
  if (!loop.childElementCount) load()
  play()
}

const [signup, login, wants] = root.querySelectorAll('form')

const inside = (): boolean => lobby.classList.contains('in')

type Step = 'signup' | 'login' | 'create' | 'wants' | 'account'
const FOCUS: Record<Step, string> = { signup: 'form[data-step=signup] input', login: 'form[data-step=login] input', create: '.maker h1', wants: 'form .said', account: '[data-step=account] h1' }
function show(step: Step, focus = true): void {
  lobby.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => { el.hidden = !el.dataset.step!.split(' ').includes(step) })
  notOut.hidden = true
  lobby.classList.toggle('in', step === 'create' || step === 'account')
  lobby.classList.toggle('making', step === 'create')
  if (inside()) loop.pause()
  else roll()
  if (focus) root.querySelector<HTMLElement>(FOCUS[step])!.focus({ preventScroll: step === 'create' })
}

const find = <T extends HTMLElement = HTMLButtonElement>(selector: string): T => lobby.querySelector<T>(selector)!
const [maker, street, body] = [find<HTMLElement>('.maker'), find<HTMLElement>('.street'), find<HTMLImageElement>('img.body')]
const [save, cancel, notSaved, notLoaded, notOut] = [find('.save'), find('.cancel'), find('.maker [data-error=look]'), find('.maker [data-error=studio]'), find('[data-error=logout]')]

const studio = () => import('./creator')
let player: Pick<User, 'username' | 'look'> | null = null, creator: Creator | null = null, visit = 0
let after: 'wants' | 'account' = 'account'

async function home(look: Persona | null): Promise<void> {
  show('account')
  const now = ++visit
  body.classList.remove('on')
  lobby.classList.toggle('empty', !look)
  if (!look) return
  street.style.setProperty('--tall', String(look.height))
  try {
    let picture = await findPicture(look)
    if (!picture) {
      picture = await (await studio()).drawTrapito(look)
      await keepPicture(look, picture)
    }
    if (now !== visit) return
    URL.revokeObjectURL(body.src)
    body.src = URL.createObjectURL(picture)
    await body.decode()
    body.classList.add('on')
  } catch (e) { console.error('No picture of the trapito', e) }
}

async function create(from: Persona | null): Promise<void> {
  show('create')
  const now = ++visit
  save.disabled = true
  cancel.hidden = !from
  notSaved.hidden = notLoaded.hidden = true
  try {
    const opened = await (await studio()).openCreator(maker, street, from)
    if (now !== visit) return opened.close(false)
    creator = opened
    save.disabled = false
  } catch (e) {
    console.error('The 3D did not start', e)
    if (now === visit) notLoaded.hidden = false
  }
}
function leave(done: boolean): void {
  creator?.close(done)
  creator = null
  visit++
}

/** A player who opened a room without an account comes here first. Empty means a new room. */
const room = new URLSearchParams(location.search).get('sala')
if (room === null) find<HTMLElement>('.invited').remove()
let loggedIn = false

const next = (): void => {
  // Without the answer of the server, an ended session would send the player from one page to the other forever.
  if (room !== null && loggedIn && player!.look) return location.replace('/play/' + (room ? `#sala=${encodeURIComponent(room)}` : '#crear-sala'))
  if (after === 'wants') show('wants'); else void home(player!.look)
}

save.addEventListener('click', async () => {
  if (!creator || !player) return
  const made = creator, look = made.look()
  save.disabled = notSaved.hidden = true
  const answer = await saveLook(player.username, look)
  if (creator !== made) return
  save.disabled = false
  if (answer === 'failed') { notSaved.hidden = false; return }
  if (answer === 'ended') { leave(false); show('login'); return }
  player = { ...player, look }
  try { await keepPicture(look, await made.photo()) } catch (e) { console.error('No picture of the trapito', e) }
  leave(true)
  next()
})
find('.change').addEventListener('click', () => { after = 'account'; void create(player!.look) })
find('.retry').addEventListener('click', () => { void create(player!.look) })
lobby.querySelectorAll('.later').forEach((el) => el.addEventListener('click', () => { leave(true); next() }))

const enter = (user: Pick<User, 'username' | 'look'>, then: 'wants' | 'account'): void => {
  player = user
  after = then
  find('.tag span').textContent = user.username
  history.replaceState(null, '', location.pathname + location.search)
  if (user.look) next()
  else void create(null)
}
signup.addEventListener('input', () => { if (!saveData) studio().then(({ warm }) => warm()).catch((e) => console.warn('The 3D did not load early', e)) }, { once: true })
startAccount(signup, '/api/auth/signup', async (user) => {
  // We tell players that the game opened through this list.
  const answer = await post('/api/waitlist', { email: user.email, lang: document.documentElement.lang }).catch(() => null)
  if (!answer?.ok) console.error('Waitlist not saved')
  const voted = hasJoined()
  loggedIn = true
  if (answer?.ok) markJoined()
  enter(user, voted || !answer?.ok ? 'account' : 'wants')
})
startAccount(login, '/api/auth/login', (user) => { loggedIn = true; enter(user, 'account') })
startWants(wants, () => new FormData(signup).get('email'), () => { void home(player!.look) })
root.querySelector('.close')!.addEventListener('click', () => { void home(player!.look) })

const out = find('#logout')
out.addEventListener('click', async () => {
  out.disabled = true
  const gone = await logOut()
  notOut.hidden = gone
  out.disabled = false
  if (gone) { leave(true); login.reset(); signup.reset(); show('login') }
})

const asked = (): 'signup' | 'login' => location.hash === '#login' ? 'login' : 'signup'
addEventListener('hashchange', () => { if (!signup.hidden || !login.hidden) show(asked()) })
const known = rememberedPlayer()
if (known) enter(known, 'account')
else show(asked(), false)
if (known) void currentUser().then((user) => {
  if (player !== known) return
  loggedIn = !!user
  if (user === null) { leave(false); show(asked(), false) }
  else if (user && !sameLook(user.look, known.look) && !(creator && known.look)) { leave(false); enter(user, 'account') }
  else if (user?.look && room !== null && !creator) next()
})
startCount(() => true)

document.querySelector('#language')!.addEventListener('click', () => {
  try { localStorage.setItem('trapitos-idioma', document.documentElement.lang === 'es' ? 'en' : 'es') } catch (e) { console.warn('Language not saved', e) }
  location.reload()
})

document.querySelector('#trailer')!.addEventListener('click', () => { loop.pause(); openFilm() })
film.addEventListener('close', () => { if (!still) play() })
