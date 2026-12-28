import { neon } from '@neondatabase/serverless'

const LATE_CHARGE_MS = 24 * 60 * 60_000

/** Access stays open one more day, because the next charge can arrive some hours late. */
export const oldestValidEnd = (): Date => new Date(Date.now() - LATE_CHARGE_MS)

export interface Subscription { id: string; payer_email: string; paid_until: Date | null }

class SubscriptionRepository {
  private get sql() { return neon(process.env.DATABASE_URL!) }

  async findByUser(userId: string): Promise<Subscription | undefined> {
    const [subscription] = await this.sql`select id, payer_email, paid_until from subscriptions where user_id = ${userId}`
    return subscription as Subscription | undefined
  }

  /** false: another request of the same player was first. */
  async replace(userId: string, oldId: string | undefined, id: string, email: string): Promise<boolean> {
    const saved = oldId
      ? await this.sql`update subscriptions set id = ${id}, payer_email = ${email}, paid_until = null where user_id = ${userId} and id = ${oldId} returning id`
      : await this.sql`insert into subscriptions (user_id, id, payer_email) values (${userId}, ${id}, ${email}) on conflict (user_id) do nothing returning id`
    return saved.length > 0
  }

  async savePaidUntil(id: string, paidUntil: Date): Promise<void> {
    await this.sql`update subscriptions set paid_until = ${paidUntil.toISOString()} where id = ${id}`
  }
}

export const subscriptionRepository = new SubscriptionRepository()
