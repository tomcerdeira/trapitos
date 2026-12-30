import { createHash } from 'node:crypto'

const API = 'https://api.resend.com/emails'
const TIMEOUT_MS = 10_000
const RETRY_WAITS_MS = [1000, 4000]
const TOO_MANY = 429

class ResendError extends Error {
  constructor(readonly status: number, name: string) { super(`Resend ${status}: ${name}`) }
}

class Resend {
  /** The text of the email is in Resend, in the template "password-reset". */
  async sendReset(to: string, username: string, link: string): Promise<void> {
    const id = await this.send(`password-reset/${createHash('sha256').update(link).digest('hex')}`, {
      from: 'Trapitos <hola@mail.trapitos.xyz>',
      to,
      reply_to: 'info@trapitos.xyz',
      template: { id: 'password-reset', variables: { USERNAME: username, LINK: link } },
    })
    console.log('reset email sent', id)
  }

  /** The same key on each try, or a player can get the email two times. */
  private async send(key: string, email: object): Promise<string> {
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
