import { post } from './waitlist'

const FIRST_WAIT_MS = 3000
const LONGEST_WAIT_MS = 60_000
/** Same price as api/_lib/mercadopago.ts, which decides the charge. */
const PRICE = 19_999
const SDK = 'https://sdk.mercadopago.com/js/v2'
const PUBLIC_KEY = import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY as string | undefined
const LOOK = {
  formBackgroundColor: 'transparent', inputBackgroundColor: '#2c2647', textPrimaryColor: '#f6eedd', textSecondaryColor: '#c9c2b4', errorColor: '#ffc944',
  baseColor: '#ffc944', baseColorFirstVariant: '#b8201a', baseColorSecondVariant: '#8a1512', outlinePrimaryColor: '#5a5180', outlineSecondaryColor: '#5a5180', buttonTextColor: '#fffaf0',
  fontSizeMedium: '15px', fontSizeLarge: '17px', borderRadiusMedium: '5px', inputVerticalPadding: '13px', inputHorizontalPadding: '14px', inputFocusedBoxShadow: '0 0 0 1px #ffc944', formPadding: '0px',
}

export interface Payment { state: 'none' | 'waiting' | 'failed' | 'blocked' | 'paid'; renews: boolean; until: string | null; email?: string }
interface CardForm { unmount(): void }
interface CardSettings {
  initialization: object
  customization: object
  callbacks: { onReady(): void; onSubmit(data: { token: string }): Promise<void>; onError(error: unknown): void }
}
type MercadoPago = new (key: string, options: object) => { bricks(): { create(name: 'cardPayment', id: string, settings: CardSettings): Promise<CardForm> } }

class TriesError extends Error {}

async function read<T>(answer: Response): Promise<T | null> {
  if (answer.status === 401) return null
  if (answer.status === 429) throw new TriesError()
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  return await answer.json() as T
}

/** null: the session ended. */
export const askPayment = async (): Promise<Payment | null> => read(await fetch('/api/pay'))
export const stopRenewal = async (): Promise<Payment | null> => read(await post('/api/pay/cancel', {}))

let sdk: Promise<MercadoPago> | null = null
const loadSdk = (): Promise<MercadoPago> => sdk ??= new Promise<MercadoPago>((done, fail) => {
  const script = Object.assign(document.createElement('script'), { src: SDK })
  script.onload = () => done((window as unknown as { MercadoPago: MercadoPago }).MercadoPago)
  script.onerror = () => { sdk = null; script.remove(); fail(new Error('No Mercado Pago script')) }
  document.head.append(script)
})

export function startPay(step: HTMLElement, room: string | null, paid: (email: string) => void, ended: () => void) {
  const go = step.querySelector<HTMLButtonElement>('.join')!, useCard = step.querySelector<HTMLButtonElement>('.plain')!, card = step.querySelector<HTMLElement>('#card')!, leaveCard = step.querySelector<HTMLButtonElement>('.back')!
  if (!PUBLIC_KEY) useCard.remove()
  /** Mercado Pago adds this to the address when the player comes back. */
  let back = new URLSearchParams(location.search).has('preapproval_id')
  let visit = 0, timer = 0, email = '', cardForm: CardForm | null = null

  const say = (state: string): void => {
    step.querySelectorAll<HTMLElement>('[data-pay]').forEach((el) => { el.hidden = !el.dataset.pay!.split(' ').includes(state) })
  }
  const showCard = (on: boolean): void => {
    card.hidden = leaveCard.hidden = !on
    go.hidden = useCard.hidden = on
  }
  const closeCard = (): void => {
    cardForm?.unmount()
    cardForm = null
    showCard(false)
  }
  const close = (): void => { visit++; clearTimeout(timer); closeCard() }

  async function check(wait: number, now: number): Promise<void> {
    let payment: Payment | null | undefined
    try { payment = await askPayment() } catch (e) { console.error('Payment not checked', e) }
    if (now !== visit) return
    if (payment === null) return ended()
    if (payment?.state === 'paid') return paid(payment.email!)
    if (payment) email = payment.email!
    const late = back && payment?.state === 'none' && wait < FIRST_WAIT_MS * 4
    const state = !payment ? 'offline' : late ? 'waiting' : payment.state === 'failed' && !payment.renews ? 'refused' : payment.state
    say(state)
    if (state !== 'none') timer = window.setTimeout(check, wait, Math.min(wait * 1.5, LONGEST_WAIT_MS), now)
    else back = false
  }
  const open = (address = ''): void => {
    close()
    email ||= address
    say(back ? 'waiting' : 'none')
    void check(FIRST_WAIT_MS, visit)
  }
  const wait = (): void => { back = true; open() }

  go.addEventListener('click', async () => {
    close()
    const now = visit
    go.disabled = true
    try {
      const answer = await read<Payment | { url: string }>(await post('/api/pay', { room }))
      if (now !== visit) return
      if (!answer) return ended()
      if ('url' in answer) return location.assign(answer.url)
      open()
    } catch (e) {
      console.error('Payment not started', e)
      if (now === visit) say('error')
    } finally { go.disabled = false }
  })

  async function payWithCard(token: string, now: number): Promise<void> {
    let answer: Payment | null
    try { answer = await read<Payment>(await post('/api/pay', { room, card: token })) } catch (e) {
      if (e instanceof TriesError) {
        if (now === visit) { closeCard(); say('tries') }
        return
      }
      // The charge can exist. Another try now can charge the player two times.
      console.error('No answer about the card', e)
      if (now === visit) wait()
      return
    }
    if (now !== visit) return
    if (!answer) return ended()
    if (answer.state === 'blocked') { closeCard(); return say('blocked') }
    if (answer.state !== 'failed') return wait()
    say('refused')
    step.scrollIntoView({ block: 'start' })
    throw new Error('The card was refused')
  }

  useCard.addEventListener('click', async () => {
    close()
    const now = visit
    useCard.disabled = true
    try {
      const Sdk = await loadSdk()
      if (now !== visit) return
      showCard(true)
      const made = await new Sdk(PUBLIC_KEY!, { locale: document.documentElement.lang === 'es' ? 'es-AR' : 'en-US' }).bricks().create('cardPayment', card.id, {
        initialization: { amount: PRICE, payer: { email } },
        customization: { paymentMethods: { maxInstallments: 1 }, visual: { hideFormTitle: true, style: { theme: 'dark', customVariables: LOOK } } },
        callbacks: { onReady: () => {}, onSubmit: ({ token }) => payWithCard(token, now), onError: (e) => console.error('Card form', e) },
      })
      if (now === visit) cardForm = made
      else made.unmount()
    } catch (e) {
      console.error('No card form', e)
      if (now === visit) { closeCard(); say('error') }
    } finally { useCard.disabled = false }
  })
  leaveCard.addEventListener('click', () => open())
  addEventListener('pageshow', (e) => { if (e.persisted && !step.hidden) open() })
  return { open, close }
}
