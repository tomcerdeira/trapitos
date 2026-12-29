/** Pesos for each year. Same price as the text in online.html. */
const PRICE = 19_999
const MONTHS = 12
const API = 'https://api.mercadopago.com'
const TIMEOUT_MS = 10_000
const [REFUSED, NOT_FOUND] = [400, 404]

export interface Plan { id: string; init_point: string }
export interface Preapproval { id: string; status: 'pending' | 'authorized' | 'paused' | 'cancelled'; date_created: string; auto_recurring: { transaction_amount: number } }
export interface Charge { status: string; debit_date: string; transaction_amount: number; payment?: { status: string } }

class MercadoPagoError extends Error {
  constructor(readonly status: number, message: string) { super(`Mercado Pago ${status}: ${message}`) }
}

async function unless<T>(status: number, call: Promise<T>): Promise<T | null> {
  try { return await call } catch (e) {
    if (!(e instanceof MercadoPagoError) || e.status !== status) throw e
    console.warn(e.message)
    return null
  }
}

/** Each player has a plan of their own. Its page asks for no email, and the plan tells who paid. */
class MercadoPago {
  private async call<T>(method: string, path: string, body?: object): Promise<T> {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()
    if (!token) throw new Error('No MERCADOPAGO_ACCESS_TOKEN')
    const answer = await fetch(API + path, {
      method,
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const data = await answer.json().catch(() => ({})) as T & { message?: string }
    if (!answer.ok) throw new MercadoPagoError(answer.status, data.message ?? 'no message')
    return data
  }

  openPlan(userId: string, backUrl: string): Promise<Plan> {
    return this.call('POST', '/preapproval_plan', {
      reason: `Trapitos ONLINE, ${MONTHS} meses`,
      external_reference: userId,
      back_url: backUrl,
      auto_recurring: { frequency: MONTHS, frequency_type: 'months', transaction_amount: PRICE, currency_id: 'ARS' },
    })
  }

  /** null: another Mercado Pago account made it, for example the test one. */
  updatePlan(id: string, backUrl: string): Promise<Plan | null> {
    return unless(NOT_FOUND, this.call<Plan>('PUT', `/preapproval_plan/${id}`, { back_url: backUrl }))
  }

  /** The search can be some seconds late, so it gives only the ids. */
  async preapprovals(planId: string): Promise<Preapproval[]> {
    const { results } = await this.call<{ results: { id: string }[] }>('GET', `/preapproval/search?preapproval_plan_id=${planId}&limit=50`)
    return Promise.all(results.map(({ id }) => this.call<Preapproval>('GET', `/preapproval/${id}`)))
  }

  async charges(id: string): Promise<Charge[]> {
    return (await this.call<{ results: Charge[] }>('GET', `/authorized_payments/search?preapproval_id=${id}`)).results
  }

  /** null: the card was refused. */
  payWithCard(planId: string, email: string, cardToken: string): Promise<Preapproval | null> {
    return unless(REFUSED, this.call<Preapproval>('POST', '/preapproval', { preapproval_plan_id: planId, payer_email: email, card_token_id: cardToken, status: 'authorized' }))
  }

  cancel(id: string): Promise<Preapproval> {
    return this.call('PUT', `/preapproval/${id}`, { status: 'cancelled' })
  }

  paidUntil(charge: Charge): Date {
    const end = new Date(charge.debit_date)
    end.setUTCMonth(end.getUTCMonth() + MONTHS)
    return end
  }
}

export const mercadoPago = new MercadoPago()
