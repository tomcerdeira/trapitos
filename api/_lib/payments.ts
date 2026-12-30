import { limitRepository } from './limits.js'
import { type Charge, mercadoPago, type Plan, type Preapproval } from './mercadopago.js'
import { resend } from './resend.js'
import { oldestValidEnd, type Subscription, subscriptionRepository } from './subscriptions.js'
import type { User } from './users.js'

export interface Payment { state: 'none' | 'waiting' | 'failed' | 'blocked' | 'paid'; renews: boolean; until: Date | null }
type Try = Preapproval & { charges: Charge[] }
interface Current { payment: Payment; saved?: Subscription; tries: Try[] }

const [LIST_CHECKS, LIST_WAIT_MS] = [6, 1000]
const LOST = ['rejected', 'cancelled', 'refunded', 'charged_back']
const newest = <T>(items: T[], date: (item: T) => string): T | undefined => [...items].sort((a, b) => Date.parse(date(b)) - Date.parse(date(a)))[0]

/** "authorized" only says that the card is valid. Only an approved charge is money. */
const approved = (t: Try): Charge[] => t.charges.filter((c) => c.payment?.status === 'approved' && c.transaction_amount >= t.auto_recurring.transaction_amount)
const lastApproved = (tries: Try[]): Charge | undefined => newest(tries.flatMap(approved), (c) => c.debit_date)

function read(tries: Try[]): Payment {
  const paid = lastApproved(tries)
  const until = paid ? mercadoPago.paidUntil(paid) : null
  const renews = tries.some((t) => t.status === 'authorized')
  if (until && until > oldestValidEnd()) return { state: 'paid', renews, until }
  const last = newest(tries, (t) => t.date_created)
  if (!last) return { state: 'none', renews, until }
  const charge = newest(last.charges, (c) => c.debit_date)
  if (last.status === 'paused' || charge?.status === 'recycling' || LOST.includes(charge?.payment?.status ?? '')) return { state: 'failed', renews, until }
  return { state: last.status === 'cancelled' ? 'none' : 'waiting', renews, until }
}

/** ponytail: a refund in the middle of the year does not close the access. Add their webhooks for that. */
class PaymentService {
  private readonly subscriptions = subscriptionRepository
  private readonly limits = limitRepository

  async check(userId: string): Promise<Payment> {
    return (await this.current(userId)).payment
  }

  async isPaid({ id, paid }: User): Promise<boolean> {
    return paid || (await this.check(id)).state === 'paid'
  }

  async start(userId: string, backUrl: string): Promise<{ url: string } | Payment> {
    const plan = await this.planToPay(userId, backUrl)
    return 'init_point' in plan ? { url: plan.init_point } : plan
  }

  async payWithCard({ id, email }: User, cardToken: string, backUrl: string, ip: string): Promise<Payment> {
    await this.limits.take({ 'card-user': id, 'card-ip': ip })
    const plan = await this.planToPay(id, backUrl)
    if (!('init_point' in plan)) return plan
    const result = await mercadoPago.payWithCard(plan.id, email, cardToken)
    if (result !== 'made') return { state: result === 'refused' ? 'failed' : 'blocked', renews: false, until: null }
    return this.listed(id)
  }

  /** The list of Mercado Pago shows a new payment some seconds late. Until then, a reload would ask the player to pay again. */
  private async listed(userId: string): Promise<Payment> {
    for (let i = 0; i < LIST_CHECKS; i++) {
      await new Promise((done) => setTimeout(done, LIST_WAIT_MS))
      const payment = await this.check(userId).catch(() => null)
      if (payment?.state === 'paid' || payment?.state === 'waiting') return payment
    }
    return { state: 'waiting', renews: true, until: null }
  }

  async stopRenewal(userId: string): Promise<Payment> {
    await this.cancelAll((await this.current(userId)).tries)
    return this.check(userId)
  }

  private async cancelAll(tries: Try[]): Promise<void> {
    await Promise.all(tries.filter((t) => t.status !== 'cancelled').map((t) => mercadoPago.cancel(t.id)))
  }

  private async planToPay(userId: string, backUrl: string): Promise<Plan | Payment> {
    const { payment, saved, tries } = await this.current(userId)
    if (payment.state === 'paid' || payment.state === 'waiting') return payment
    if (tries.some((t) => t.status !== 'cancelled')) {
      await this.cancelAll(tries)
      const late = await this.check(userId)
      if (late.state === 'paid') return late
    }
    const known = saved && await mercadoPago.updatePlan(saved.plan_id, backUrl)
    if (known) return known
    const opened = await mercadoPago.openPlan(userId, backUrl)
    if (await this.subscriptions.replace(userId, saved?.plan_id, opened.id)) return opened
    const winner = await this.subscriptions.findByUser(userId)
    const plan = winner && await mercadoPago.updatePlan(winner.plan_id, backUrl)
    if (!plan) throw new Error('No plan for the player')
    return plan
  }

  private async current(userId: string): Promise<Current> {
    const saved = await this.subscriptions.findByUser(userId)
    if (!saved) return { tries: [], payment: { state: 'none', renews: false, until: null } }
    const found = await Promise.all((await mercadoPago.preapprovals(saved.plan_id)).map(async (t) => ({ ...t, charges: await mercadoPago.charges(t.id) })))
    const tries = read(found).state === 'paid' ? await this.keepPaid(found) : found
    const payment = read(tries)
    if (payment.until && payment.until.getTime() !== saved.paid_until?.getTime()) await this.save(saved, payment.until)
    return { saved, tries, payment }
  }

  /** A player can pay in two tabs, and each payment makes a subscription that renews. */
  private keepPaid(tries: Try[]): Promise<Try[]> {
    const paid = lastApproved(tries)!
    return Promise.all(tries.map(async (t) => {
      if (t.status === 'cancelled' || t.charges.includes(paid)) return t
      try { await mercadoPago.cancel(t.id) } catch (e) {
        console.error('extra subscription not cancelled', t.id, e instanceof Error ? e.message : 'unknown error')
        return t
      }
      const alsoPaid = approved(t).some((c) => mercadoPago.paidUntil(c) > oldestValidEnd())
      if (alsoPaid) console.error('a player paid two times, refund the subscription', t.id)
      return { ...t, status: 'cancelled' as const }
    }))
  }

  private async save({ plan_id, paid_until }: Subscription, until: Date): Promise<void> {
    if (paid_until) return this.subscriptions.savePaidUntil(plan_id, until)
    const payer = await this.subscriptions.saveFirstPayment(plan_id, until)
    if (payer) resend.sendWelcome(payer, plan_id)
  }
}

export const paymentService = new PaymentService()
