import type { Persona } from '../persona'
import { post } from './waitlist'

export interface User { id: string; email: string; username: string; look: Persona | null; paid: boolean }

export type Player = Pick<User, 'username' | 'look' | 'paid'>

const REMEMBERED = 'trapitos-jugador'
const REMEMBERED_LOOK = 'trapitos-aspecto'
const REMEMBERED_PAID = 'trapitos-pago'

export function rememberedPlayer(): Player | null {
  try {
    const username = localStorage.getItem(REMEMBERED)
    return username ? { username, look: JSON.parse(localStorage.getItem(REMEMBERED_LOOK) ?? 'null') as Persona | null, paid: !!localStorage.getItem(REMEMBERED_PAID) } : null
  } catch { return null }
}

export function remember(user: Player | null): void {
  try {
    if (user) localStorage.setItem(REMEMBERED, user.username)
    else localStorage.removeItem(REMEMBERED)
    if (user?.look) localStorage.setItem(REMEMBERED_LOOK, JSON.stringify(user.look))
    else localStorage.removeItem(REMEMBERED_LOOK)
    if (user?.paid) localStorage.setItem(REMEMBERED_PAID, '1')
    else localStorage.removeItem(REMEMBERED_PAID)
  } catch (e) { console.warn('The next visit starts at the sign-up form', e) }
}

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

export async function saveLook(player: Player, look: Persona): Promise<'saved' | 'ended' | 'failed'> {
  try {
    const answer = await post('/api/auth/look', { look })
    if (answer.status === 401) {
      remember(null)
      return 'ended'
    }
    if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  } catch (e) {
    console.error('Trapito not saved', e)
    return 'failed'
  }
  remember({ ...player, look })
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

export function startAccount(form: HTMLFormElement, path: string, done: (user: User) => void | Promise<void>): void {
  startForm(form, path, async ({ user }) => {
    remember(user!)
    await done(user!)
  })
}

export function startForm(form: HTMLFormElement, path: string, done: (answer: { user?: User }) => void | Promise<void>): void {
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
      const data = await answer.json() as { user?: User; error?: string }
      if (!answer.ok) return fail(data.error ?? 'server')
      await done(data)
    } catch (e) {
      console.error('No answer from the server', e)
      fail('server')
    } finally { button.disabled = false }
  })
}
