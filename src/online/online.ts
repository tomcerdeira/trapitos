import './online.css'

const COUNT_EVERY = 30 * 60_000
const COUNTED = 'trapitos-anotados'
const page = document.documentElement
if (import.meta.env.VITE_ROOM_URL && document.getElementById('c')) page.classList.add('no-online')
export const banner = document.querySelector<HTMLButtonElement>('#online')!
export const waitlist = document.querySelector<HTMLDialogElement>('#waitlist')!
export const hasBanner = (): boolean => !page.classList.contains('no-online')

const [join, tell] = waitlist.querySelectorAll('form')
let step: 'email' | 'wants' | 'thanks' = 'email'

function show(next: typeof step): void {
  step = next
  waitlist.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => { el.hidden = !el.dataset.step!.split(' ').includes(next) })
  waitlist.querySelector<HTMLElement>(next === 'wants' ? 'form .said' : '.said[data-step]')!.focus()
}

async function send(form: HTMLFormElement, body: object): Promise<boolean> {
  const button = form.querySelector<HTMLButtonElement>('.join')!, failed = form.querySelector<HTMLElement>('.failed')!
  button.disabled = true
  failed.hidden = true
  try {
    const answer = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    return true
  } catch (e) {
    console.error('Waitlist not saved', e)
    failed.hidden = false
    return false
  } finally { button.disabled = false }
}

/** 1771 is 1.7k: rounded down, so it never says more people than there are. */
const short = (n: number, locale: string): string => n < 1000 ? String(n) : `${(Math.floor(n / 100) / 10).toLocaleString(locale)}k`
const counts = document.querySelectorAll<HTMLElement>('.count')

/** The browser keeps the count, so many pages cost one request. */
function lastCount(): number | null {
  try {
    const { n, at } = JSON.parse(localStorage.getItem(COUNTED) ?? '{}') as { n?: unknown; at?: unknown }
    const age = Date.now() - Number(at)
    return typeof n === 'number' && age >= 0 && age < COUNT_EVERY ? n : null
  } catch { return null }
}

async function askCount(): Promise<number> {
  const answer = await fetch('/api/waitlist')
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  const { n } = await answer.json() as { n: number }
  try { localStorage.setItem(COUNTED, JSON.stringify({ n, at: Date.now() })) } catch (e) { console.warn('The count is asked again on the next page', e) }
  return n
}

async function count(): Promise<void> {
  if (document.hidden || !hasBanner()) return
  try {
    const n = lastCount() ?? await askCount()
    counts.forEach((el) => {
      el.querySelectorAll('b').forEach((b) => { b.textContent = short(n, b.closest('[lang]')!.getAttribute('lang') === 'es' ? 'es-AR' : 'en') })
      el.hidden = false
      el.classList.add('on')
    })
  } catch (e) {
    console.warn('No waitlist count', e)
    counts.forEach((el) => { el.hidden = !el.classList.contains('on') })
  }
}
void count()
setInterval(count, COUNT_EVERY)
document.addEventListener('visibilitychange', count)

banner.addEventListener('click', () => { waitlist.showModal(); if (step === 'email') join.querySelector('input')!.focus() })
waitlist.querySelector('.close')!.addEventListener('click', () => waitlist.close())
waitlist.addEventListener('close', () => { if (step !== 'email') page.classList.add('no-online') })

const email = () => new FormData(join).get('email')
join.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (!await send(join, { email: email(), lang: page.lang.slice(0, 2) })) return
  try { localStorage.setItem('trapitos-online', '1') } catch (e) { console.warn('The banner comes back on the next visit', e) }
  show('wants')
  if (!waitlist.open) page.classList.add('no-online')
})

const answers = () => { const data = new FormData(tell); return { wants: data.getAll('wants'), idea: String(data.get('idea')).trim() } }
tell.addEventListener('input', () => { const { wants, idea } = answers(); tell.querySelector<HTMLButtonElement>('.join')!.disabled = !wants.length && !idea })
tell.addEventListener('submit', async (event) => {
  event.preventDefault()
  if (await send(tell, { email: email(), ...answers() })) show('thanks')
})
