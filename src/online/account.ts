import { post } from './waitlist'

export interface User { id: string; email: string; username: string; outfit: number }

/** No script can read the session cookie. These only draw the first screen, so the page does not flash. */
const REMEMBERED = 'trapitos-jugador'
const REMEMBERED_OUTFIT = 'trapitos-atuendo'

export function rememberedPlayer(): Pick<User, 'username' | 'outfit'> | null {
  try {
    const username = localStorage.getItem(REMEMBERED)
    return username ? { username, outfit: Number(localStorage.getItem(REMEMBERED_OUTFIT)) } : null
  } catch { return null }
}

function remember(user: User | null): void {
  try {
    if (user) {
      localStorage.setItem(REMEMBERED, user.username)
      localStorage.setItem(REMEMBERED_OUTFIT, String(user.outfit))
    } else [REMEMBERED, REMEMBERED_OUTFIT].forEach((key) => localStorage.removeItem(key))
  } catch (e) { console.warn('The next visit starts at the sign-up form', e) }
}

/** null means that the session ended. undefined means that the server did not answer. */
export async function currentUser(): Promise<User | null | undefined> {
  try {
    const answer = await fetch('/api/auth/me')
    if (answer.status !== 401 && !answer.ok) throw new Error(`HTTP ${answer.status}`)
    const user = answer.ok ? (await answer.json() as { user: User }).user : null
    remember(user)
    return user
  } catch (e) {
    console.error('Session not checked', e)
    return undefined
  }
}

export async function saveOutfit(outfit: number): Promise<'saved' | 'ended' | 'failed'> {
  try {
    const answer = await post('/api/auth/outfit', { outfit })
    if (answer.status === 401) {
      remember(null)
      return 'ended'
    }
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  } catch (e) {
    console.error('Outfit not saved', e)
    return 'failed'
  }
  try { localStorage.setItem(REMEMBERED_OUTFIT, String(outfit)) } catch (e) { console.warn('The next visit starts with the old outfit', e) }
  return 'saved'
}

export async function logOut(): Promise<boolean> {
  try {
    const answer = await post('/api/auth/logout', {})
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
    remember(null)
    return true
  } catch (e) {
    console.error('Not logged out', e)
    return false
  }
}

/** Shows the message of the form that matches the code from the server. */
export function startAccount(form: HTMLFormElement, path: string, done: (user: User) => void | Promise<void>): void {
  const button = form.querySelector<HTMLButtonElement>('.join')!
  const fail = (code: string | null): void => {
    const messages = [...form.querySelectorAll<HTMLElement>('.failed')]
    const match = code && (messages.find((el) => el.dataset.error === code) ?? messages.at(-1))
    messages.forEach((el) => { el.hidden = el !== match })
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    button.disabled = true
    fail(null)
    try {
      const answer = await post(path, Object.fromEntries(new FormData(form)))
      const { user, error } = await answer.json() as { user?: User; error?: string }
      if (!user) return fail(error ?? 'server')
      remember(user)
      await done(user)
    } catch (e) {
      console.error('No answer from the server', e)
      fail('server')
    } finally { button.disabled = false }
  })
}
