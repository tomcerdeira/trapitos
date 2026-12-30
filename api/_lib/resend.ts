import { createHash } from 'node:crypto'
import { PRICE } from './mercadopago.js'
import type { Payer } from './subscriptions.js'

const API = 'https://api.resend.com/emails'
const TIMEOUT_MS = 10_000
const RETRY_WAITS_MS = [1000, 4000]
const TOO_MANY = 429

const day = (date: Date, lang: string): string => date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Argentina/Buenos_Aires' })

class ResendError extends Error {
  constructor(readonly status: number, name: string) { super(`Resend ${status}: ${name}`) }
}

/** The text of each email is in Resend, in the template with that name. */
type Template = 'password-reset' | 'welcome'

class Resend {
  sendReset(to: string, username: string, link: string): Promise<void> {
    return this.send('password-reset', to, createHash('sha256').update(link).digest('hex'), { USERNAME: username, LINK: link })
  }

  sendWelcome({ email, username }: Payer, planId: string, until: Date): Promise<void> {
    return this.send('welcome', email, planId, { USERNAME: username, PRICE: PRICE.toLocaleString('es-AR'), UNTIL: day(until, 'es-AR'), UNTIL_ENGLISH: day(until, 'en-US') })
  }

  private async send(template: Template, to: string, key: string, variables: Record<string, string>): Promise<void> {
    const id = await this.callWithRetries(`${template}/${key}`, { from: 'Trapitos <hola@mail.trapitos.xyz>', to, reply_to: 'info@trapitos.xyz', template: { id: template, variables } })
    console.log(template, 'email sent', id)
  }

  /** The same key on each try, or a player can get the email two times. */
  private async callWithRetries(key: string, email: object): Promise<string> {
    for (const wait of RETRY_WAITS_MS) {
      try { return await this.call(key, email) } catch (e) {
        if (e instanceof ResendError && e.status < 500 && e.status !== TOO_MANY) throw e
        await new Promise((done) => setTimeout(done, wait))
      }
    }
    return this.call(key, email)
  }

  private async call(key: string, email: object): Promise<string> {
    const token = process.env.RESEND_API_KEY?.trim()
    if (!token) throw new ResendError(401, 'no RESEND_API_KEY')
    const answer = await fetch(API, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'idempotency-key': key },
      body: JSON.stringify(email),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const { id, name } = await answer.json().catch(() => ({})) as { id?: string; name?: string }
    if (!answer.ok || !id) throw new ResendError(answer.status, name ?? 'no name')
    return id
  }
}

export const resend = new Resend()
