import { film, openFilm } from '../landing/film'
import phoneAv1 from './loop-phone-av1.mp4?url'
import phone264 from './loop-phone.mp4?url'
import wideAv1 from './loop-wide-av1.mp4?url'
import wide264 from './loop-wide.mp4?url'
import type { Persona } from '../persona'
import { currentUser, logOut, type Player, remember, rememberedPlayer, saveLook, startAccount, startForm, type User } from './account'
import type { Creator } from './creator'
import { findPicture, keepPicture, sameLook } from './picture'
import { levelOf } from '../levels'
import { askProgress } from './progress'
import { askPayment, type Payment, startPay, stopRenewal } from './pay'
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

const [signup, login, forgot, reset, wants] = root.querySelectorAll('form')

const inside = (): boolean => lobby.classList.contains('in')

type Step = 'signup' | 'login' | 'forgot' | 'reset' | 'pay' | 'create' | 'wants' | 'account'
const FOCUS: Record<Step, string> = { signup: 'form[data-step=signup] input', login: 'form[data-step=login] input', forgot: 'form[data-step=forgot] input', reset: 'form[data-step=reset] [type=password]', pay: '[data-step=pay] h1', create: '.maker h1', wants: 'form .said', account: '[data-step=account] h1' }
function show(step: Step, focus = true): void {
  lobby.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => { el.hidden = !el.dataset.step!.split(' ').includes(step) })
  notOut.hidden = true
  if (step !== 'pay') pay.close()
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
let player: Player | null = null, creator: Creator | null = null, visit = 0
let after: 'wants' | 'account' = 'account'

async function home(look: Persona | null): Promise<void> {
  show('account')
  void showPlan(askPayment)
  void showLevel()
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

const levelBox = find<HTMLElement>('.level')
async function showLevel(): Promise<void> {
  const asked = player
  try {
    const { xp, ...counts } = await askProgress()
    if (player !== asked) return
    const { level, into, need } = levelOf(xp)
    for (const [name, value] of Object.entries({ ...counts, level, left: need - into })) levelBox.querySelectorAll(`[data-count=${name}]`).forEach((el) => { el.textContent = String(value) })
    levelBox.querySelector('u')!.style.transform = `scaleX(${into / need})`
    levelBox.hidden = false
  } catch (e) { console.error('No level', e) }
}

const plan = find<HTMLElement>('.plan'), stop = find('.stop')
async function showPlan(ask: () => Promise<Payment | null>): Promise<void> {
  const asked = player
  let line = 'error', payment: Payment | null = null
  try { payment = await ask() } catch (e) { console.error('No answer about the payment', e) }
  if (player !== asked) return
  if (payment?.until) {
    line = payment.renews ? 'renews' : 'ends'
    const day = new Date(payment.until).toLocaleDateString(document.documentElement.lang === 'es' ? 'es-AR' : 'en', { day: 'numeric', month: 'long', year: 'numeric' })
    plan.querySelectorAll('b').forEach((b) => { b.textContent = day })
  } else if (ask === askPayment) return
  plan.hidden = false
  plan.querySelectorAll<HTMLElement>('[data-plan]').forEach((el) => { el.hidden = el.dataset.plan !== line && !(line === 'error' && el.dataset.plan === 'renews') })
}
stop.addEventListener('click', async () => {
  if (!confirm(document.documentElement.lang === 'es' ? '¿Cancelar la renovación? Seguís con acceso hasta el final de tu año.' : 'Cancel the renewal? You keep your access until the end of your year.')) return
  stop.disabled = true
  await showPlan(stopRenewal)
  stop.disabled = false
})

const VOTE_AFTER_PAY = 'trapitos-votar'
let email = ''
const pay = startPay(find<HTMLElement>('[data-step=pay]'), (address) => {
  email = address
  player = { ...player!, paid: true }
  remember(player)
  enter(player, after)
}, () => { remember(null); show('login') })

const next = (): void => {
  if (after === 'wants') show('wants'); else void home(player!.look)
}

save.addEventListener('click', async () => {
  if (!creator || !player) return
  const made = creator, look = made.look()
  save.disabled = notSaved.hidden = true
  const answer = await saveLook(player, look)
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

const enter = (user: Player, then: 'wants' | 'account'): void => {
  player = user
  after = then
  find('.tag span').textContent = user.username
  history.replaceState(null, '', location.pathname)
  try {
    if (!user.paid && then === 'wants') sessionStorage.setItem(VOTE_AFTER_PAY, '1')
    else if (user.paid) sessionStorage.removeItem(VOTE_AFTER_PAY)
  } catch (e) { console.warn('No vote after the payment', e) }
  if (!user.paid) { show('pay'); pay.open(email); return }
  if (user.look) next()
  else void create(null)
}
const enterLoggedIn = (user: User, then: 'wants' | 'account'): void => {
  email = user.email
  enter(user, then)
}
signup.addEventListener('input', () => { if (!saveData) studio().then(({ warm }) => warm()).catch((e) => console.warn('The 3D did not load early', e)) }, { once: true })
startAccount(signup, '/api/auth/signup', async (user) => {
  const answer = await post('/api/waitlist', { email: user.email, lang: document.documentElement.lang }).catch(() => null)
  if (!answer?.ok) console.error('Waitlist not saved')
  const voted = hasJoined()
  if (answer?.ok) markJoined()
  enterLoggedIn(user, voted || !answer?.ok ? 'account' : 'wants')
})
startAccount(login, '/api/auth/login', (user) => enterLoggedIn(user, 'account'))
const sent = forgot.querySelector<HTMLElement>('.said')!
forgot.addEventListener('submit', () => { sent.hidden = true })
startForm(forgot, '/api/auth/forgot', () => { sent.hidden = false })
startAccount(reset, '/api/auth/reset', (user) => enterLoggedIn(user, 'account'))
startWants(wants, () => email, () => { void home(player!.look) })
root.querySelector('.close')!.addEventListener('click', () => { void home(player!.look) })

const out = find('#logout')
out.addEventListener('click', async () => {
  out.disabled = true
  const gone = await logOut()
  notOut.hidden = gone
  out.disabled = false
  if (!gone) return
  leave(true)
  email = ''
  player = null
  plan.hidden = levelBox.hidden = true
  root.querySelectorAll('form').forEach((form) => form.reset())
  show('login')
})

const RESET = '#reset='
const outside = [signup, login, forgot, reset]
const asked = (): Step => location.hash === '#login' ? 'login' : location.hash === '#forgot' ? 'forgot' : 'signup'
addEventListener('hashchange', () => {
  if (location.hash.startsWith(RESET)) location.reload()
  else if (outside.some((el) => !el.hidden)) show(asked())
})
const token = location.hash.startsWith(RESET) ? location.hash.slice(RESET.length) : ''
if (token) {
  reset.querySelector<HTMLInputElement>('[name=token]')!.value = token
  history.replaceState(null, '', location.pathname)
}
const known = token ? null : rememberedPlayer()
let vote = false
try { vote = !!sessionStorage.getItem(VOTE_AFTER_PAY) } catch (e) { console.warn('No vote after the payment', e) }
if (known) enter(known, vote ? 'wants' : 'account')
else show(token ? 'reset' : asked(), false)
if (known) void currentUser().then((user) => {
  if (player !== known) return
  if (user) email = user.email
  if (user === null) { leave(false); show(asked(), false) }
  else if (user && (user.paid !== known.paid || (!sameLook(user.look, known.look) && !(creator && known.look)))) { leave(false); enter(user, after) }
})
startCount(() => true)

document.querySelector('#language')!.addEventListener('click', () => {
  try { localStorage.setItem('trapitos-idioma', document.documentElement.lang === 'es' ? 'en' : 'es') } catch (e) { console.warn('Language not saved', e) }
  location.reload()
})

document.querySelector('#trailer')!.addEventListener('click', () => { loop.pause(); openFilm() })
film.addEventListener('close', () => { if (!still) play() })
