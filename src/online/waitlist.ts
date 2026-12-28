const COUNT_EVERY = 30 * 60_000
const COUNTED = 'trapitos-anotados'
const JOINED = 'trapitos-online'

export function hasJoined(): boolean {
  try { return !!localStorage.getItem(JOINED) } catch { return false }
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

/** The two forms of src/online/forms.html. `next` shows the step after each one. */
export function startForms(root: HTMLElement, next: (step: 'wants' | 'thanks') => void): void {
  const [join, tell] = root.querySelectorAll('form')
  const email = () => new FormData(join).get('email')
  join.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!await send(join, { email: email(), lang: document.documentElement.lang.slice(0, 2) })) return
    try { localStorage.setItem(JOINED, '1') } catch (e) { console.warn('The next visit asks for the email again', e) }
    next('wants')
  })

  const answers = () => { const data = new FormData(tell); return { wants: data.getAll('wants'), idea: String(data.get('idea')).trim() } }
  tell.addEventListener('input', () => { const { wants, idea } = answers(); tell.querySelector<HTMLButtonElement>('.join')!.disabled = !wants.length && !idea })
  tell.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (await send(tell, { email: email(), ...answers() })) next('thanks')
  })
}

/** 1771 is 1.7k: rounded down, so it never says more people than there are. */
const short = (n: number, locale: string): string => n < 1000 ? String(n) : `${(Math.floor(n / 100) / 10).toLocaleString(locale)}k`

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

export function startCount(wanted: () => boolean): void {
  const counts = document.querySelectorAll<HTMLElement>('.count')
  async function count(): Promise<void> {
    if (document.hidden || !wanted()) return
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
}
