import { type Charge, mercadoPago, type Preapproval } from './mercadopago.js'
import { oldestValidEnd, type Subscription, subscriptionRepository } from './subscriptions.js'
import type { User } from './users.js'

export interface Payment { state: 'none' | 'waiting' | 'failed' | 'paid'; renews: boolean; until: Date | null }
interface Current { payment: Payment; saved?: Subscription; preapproval?: Preapproval | null }

const LOST = ['rejected', 'cancelled', 'refunded', 'charged_back']
const newest = (charges: Charge[]): Charge | undefined => [...charges].sort((a, b) => Date.parse(b.debit_date) - Date.parse(a.debit_date))[0]

/** "authorized" only says that the card is valid. Only an approved charge is money. */
function read({ status, auto_recurring }: Preapproval, charges: Charge[]): Payment {
  const paid = newest(charges.filter((c) => c.payment?.status === 'approved' && c.transaction_amount >= auto_recurring.transaction_amount))
  const until = paid ? mercadoPago.paidUntil(paid) : null
  const renews = status === 'authorized'
  if (until && until > oldestValidEnd()) return { state: 'paid', renews, until }
  const last = newest(charges)
  const failed = status === 'paused' || last?.status === 'recycling' || LOST.includes(last?.payment?.status ?? '')
  if (status === 'pending' || (status === 'cancelled' && !failed)) return { state: 'none', renews: false, until }
  return { state: failed ? 'failed' : 'waiting', renews, until }
}

/**
 * Nobody tells the server about a charge: it asks Mercado Pago when a player comes back.
 * ponytail: a refund in the middle of the year does not close the access. Add their webhooks for that.
 */
class PaymentService {
  private readonly subscriptions = subscriptionRepository

  async check(userId: string): Promise<Payment> {
    return (await this.current(userId)).payment
  }

  async isPaid({ id, paid }: User): Promise<boolean> {
    return paid || (await this.check(id)).state === 'paid'
  }

  /** The address of the payment page, or the state when there is nothing to pay. */
  async start(userId: string, email: string, backUrl: string): Promise<{ url: string } | Payment> {
    const { payment, saved, preapproval } = await this.current(userId)
    if (payment.state === 'paid' || payment.state === 'waiting') return payment
    if (preapproval?.status === 'pending' && saved?.payer_email === email && preapproval.back_url === backUrl) return { url: preapproval.init_point }
    if (preapproval && preapproval.status !== 'cancelled') {
      await mercadoPago.cancel(preapproval.id)
      const late = await this.check(userId)
      if (late.state === 'paid') return late
    }
    const opened = await mercadoPago.open(userId, email, backUrl)
    if (await this.subscriptions.replace(userId, saved?.id, opened.id, email)) return { url: opened.init_point }
    await mercadoPago.cancel(opened.id)
    const winner = await this.current(userId)
    return winner.preapproval?.status === 'pending' ? { url: winner.preapproval.init_point } : winner.payment
  }

  async stopRenewal(userId: string): Promise<Payment> {
    const { payment, preapproval } = await this.current(userId)
    if (!preapproval || !payment.renews) return payment
    await mercadoPago.cancel(preapproval.id)
    return this.check(userId)
  }

  private async current(userId: string): Promise<Current> {
    const saved = await this.subscriptions.findByUser(userId)
    if (!saved) return { payment: { state: 'none', renews: false, until: null } }
    const [preapproval, charges] = await Promise.all([mercadoPago.find(saved.id), mercadoPago.charges(saved.id)])
    if (!preapproval) return { saved, payment: { state: 'none', renews: false, until: saved.paid_until } }
    const payment = read(preapproval, charges)
    if (payment.until && payment.until.getTime() !== saved.paid_until?.getTime()) await this.subscriptions.savePaidUntil(saved.id, payment.until)
    return { saved, preapproval, payment }
  }
}

export const paymentService = new PaymentService()
