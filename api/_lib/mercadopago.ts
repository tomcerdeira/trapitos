/** Pesos for each year. Same price as the text in online.html. */
const PRICE = 19_999
const MONTHS = 12
const API = 'https://api.mercadopago.com'
const TIMEOUT_MS = 10_000
const NOT_FOUND = 404

export interface Preapproval { id: string; status: 'pending' | 'authorized' | 'paused' | 'cancelled'; init_point: string; back_url: string; auto_recurring: { transaction_amount: number } }
export interface Charge { status: string; debit_date: string; transaction_amount: number; payment?: { status: string } }

class MercadoPagoError extends Error {
  constructor(readonly status: number, message: string) { super(`Mercado Pago ${status}: ${message}`) }
}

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

  /** null: another Mercado Pago account made it, for example the test one. */
  async find(id: string): Promise<Preapproval | null> {
    try { return await this.call<Preapproval>('GET', `/preapproval/${id}`) } catch (e) {
      if (e instanceof MercadoPagoError && e.status === NOT_FOUND) return null
      throw e
    }
  }

  async charges(id: string): Promise<Charge[]> {
    return (await this.call<{ results: Charge[] }>('GET', `/authorized_payments/search?preapproval_id=${id}`)).results
  }

  open(userId: string, email: string, backUrl: string): Promise<Preapproval> {
    return this.call('POST', '/preapproval', {
      reason: `Trapitos ONLINE, ${MONTHS} meses`,
      external_reference: userId,
      payer_email: email,
      back_url: backUrl,
      status: 'pending',
      auto_recurring: { frequency: MONTHS, frequency_type: 'months', transaction_amount: PRICE, currency_id: 'ARS' },
    })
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
