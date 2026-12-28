import { post } from './waitlist'

const FIRST_WAIT_MS = 3000
const LONGEST_WAIT_MS = 60_000

export interface Payment { state: 'none' | 'waiting' | 'failed' | 'paid'; renews: boolean; until: string | null; email?: string }

async function read<T>(answer: Response): Promise<T | null> {
  if (answer.status === 401) return null
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  return await answer.json() as T
}

/** null: the session ended. */
export const askPayment = async (): Promise<Payment | null> => read(await fetch('/api/pay'))
export const stopRenewal = async (): Promise<Payment | null> => read(await post('/api/pay/cancel', {}))

export function startPay(step: HTMLElement, room: string | null, paid: (email: string) => void, ended: () => void) {
  const form = step.querySelector('form')!, button = form.querySelector<HTMLButtonElement>('.join')!
  const email = form.querySelector<HTMLInputElement>('[name=email]')!
  /** Mercado Pago adds this to the address when the player comes back. */
  let back = new URLSearchParams(location.search).has('preapproval_id')
  let visit = 0, timer = 0

  const say = (state: string): void => {
    step.querySelectorAll<HTMLElement>('[data-pay]').forEach((el) => { el.hidden = !el.dataset.pay!.split(' ').includes(state) })
  }
  const close = (): void => { visit++; clearTimeout(timer) }

  async function check(wait: number, now: number): Promise<void> {
    let payment: Payment | null | undefined
    try { payment = await askPayment() } catch (e) { console.error('Payment not checked', e) }
    if (now !== visit) return
    if (payment === null) return ended()
    if (payment?.state === 'paid') return paid(payment.email!)
    if (payment && !email.value) email.value = payment.email!
    const late = back && payment?.state === 'none' && wait < FIRST_WAIT_MS * 4
    const state = !payment ? 'offline' : late ? 'waiting' : payment.state === 'failed' && !payment.renews ? 'refused' : payment.state
    say(state)
    if (state !== 'none') timer = window.setTimeout(check, wait, Math.min(wait * 1.5, LONGEST_WAIT_MS), now)
    else back = false
  }
  const open = (address = ''): void => {
    close()
    email.value ||= address
    say(back ? 'waiting' : 'none')
    void check(FIRST_WAIT_MS, visit)
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    close()
    const now = visit
    button.disabled = true
    try {
      const answer = await read<Payment | { url: string }>(await post('/api/pay', { email: email.value, room }))
      if (now !== visit) return
      if (!answer) return ended()
      if ('url' in answer) return location.assign(answer.url)
      open()
    } catch (e) {
      console.error('Payment not started', e)
      if (now === visit) say('error')
    } finally { button.disabled = false }
  })
  addEventListener('pageshow', (e) => { if (e.persisted && !step.hidden) open() })
  return { open, close }
}
