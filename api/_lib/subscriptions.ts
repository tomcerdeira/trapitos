import { neon } from '@neondatabase/serverless'
import type { User } from './users.js'

const LATE_CHARGE_MS = 24 * 60 * 60_000

export const oldestValidEnd = (): Date => new Date(Date.now() - LATE_CHARGE_MS)

export interface Subscription { plan_id: string; paid_until: Date | null }
export type Payer = Pick<User, 'email' | 'username'>

class SubscriptionRepository {
  private get sql() { return neon(process.env.DATABASE_URL!) }

  async findByUser(userId: string): Promise<Subscription | undefined> {
    const [subscription] = await this.sql`select plan_id, paid_until from subscriptions where user_id = ${userId}`
    return subscription as Subscription | undefined
  }

  async replace(userId: string, oldPlanId: string | undefined, planId: string): Promise<boolean> {
    const saved = oldPlanId
      ? await this.sql`update subscriptions set plan_id = ${planId}, paid_until = null where user_id = ${userId} and plan_id = ${oldPlanId} returning plan_id`
      : await this.sql`insert into subscriptions (user_id, plan_id) values (${userId}, ${planId}) on conflict (user_id) do nothing returning plan_id`
    return saved.length > 0
  }

  /** Gives the player only one time, also when two requests arrive together. */
  async saveFirstPayment(planId: string, paidUntil: Date): Promise<Payer | undefined> {
    const [payer] = await this.sql`update subscriptions set paid_until = ${paidUntil.toISOString()} from users where users.id = user_id and plan_id = ${planId} and paid_until is null returning email, username`
    return payer as Payer | undefined
  }

  async savePaidUntil(planId: string, paidUntil: Date): Promise<void> {
    await this.sql`update subscriptions set paid_until = ${paidUntil.toISOString()} where plan_id = ${planId}`
  }
}

export const subscriptionRepository = new SubscriptionRepository()
