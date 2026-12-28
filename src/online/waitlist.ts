const COUNT_EVERY = 30 * 60_000
const COUNTED = 'trapitos-anotados'
const JOINED = 'trapitos-online'

export function hasJoined(): boolean {
  try { return !!localStorage.getItem(JOINED) } catch { return false }
}

export const post = (path: string, body: object): Promise<Response> =>
  fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true })

export const markJoined = (): void => {
  try { localStorage.setItem(JOINED, '1') } catch (e) { console.warn('The next visit asks for the email again', e) }
}

async function send(form: HTMLFormElement, body: object): Promise<boolean> {
  const button = form.querySelector<HTMLButtonElement>('.join')!, failed = form.querySelector<HTMLElement>('.failed')!
  button.disabled = true
  failed.hidden = true
  try {
    const answer = await post('/api/waitlist', body)
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    return true
  } catch (e) {
    console.error('Waitlist not saved', e)
    failed.hidden = false
    return false
  } finally { button.disabled = false }
}

export function startJoin(form: HTMLFormElement, next: () => void): void {
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (!await send(form, { email: new FormData(form).get('email'), lang: document.documentElement.lang.slice(0, 2) })) return
    markJoined()
    next()
  })
}

/** The form of src/online/wants.html. */
export function startWants(form: HTMLFormElement, email: () => unknown, next: () => void): void {
  const answers = () => { const data = new FormData(form); return { wants: data.getAll('wants'), idea: String(data.get('idea')).trim() } }
  form.addEventListener('input', () => { const { wants, idea } = answers(); form.querySelector<HTMLButtonElement>('.join')!.disabled = !wants.length && !idea })
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    if (await send(form, { email: email(), ...answers() })) next()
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
