import { createHash } from 'node:crypto'
import { waitUntil } from '@vercel/functions'
import { PRICE } from './mercadopago.js'
import type { Payer } from './subscriptions.js'

const API = 'https://api.resend.com/emails'
const TIMEOUT_MS = 10_000
const RETRY_WAITS_MS = [1000, 4000]
const TOO_MANY = 429

class ResendError extends Error {
  constructor(readonly status: number, name: string) { super(`Resend ${status}: ${name}`) }
}

type Template = 'password-reset' | 'welcome'

class Resend {
  sendReset(to: string, username: string, link: string): void {
    this.send('password-reset', to, createHash('sha256').update(link).digest('hex'), { USERNAME: username, LINK: link })
  }

  sendWelcome({ email, username }: Payer, planId: string): void {
    this.send('welcome', email, planId, { USERNAME: username, PRICE: PRICE.toLocaleString('es-AR') })
  }

  /** Do not wait for it before the answer, or the time shows who has an account. */
  private send(template: Template, to: string, key: string, variables: Record<string, string>): void {
    const sending = this.callWithRetries(`${template}/${key}`, { from: 'Trapitos <hola@mail.trapitos.xyz>', to, reply_to: 'info@trapitos.xyz', template: { id: template, variables } })
    waitUntil(sending.then(
      (id) => console.log(template, 'email sent', id),
      (e) => console.error(template, 'email not sent', e instanceof Error ? e.message : 'unknown error'),
    ))
  }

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
