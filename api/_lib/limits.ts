import { createHmac } from 'node:crypto'
import { neon } from '@neondatabase/serverless'
import { requireSecret } from './session.js'

export class TriesError extends Error {
  constructor(name: string) { super(`too many tries: ${name}`) }
}

/** Tries that one person, address or email has in each window. Many phones share one address, so its limits are higher. */
const LIMITS = { 'login-pair': 10, 'login-ip': 60, 'login-email': 100, 'signup-ip': 30, 'reset-ip': 20, 'card-user': 6, 'card-ip': 30 }
export type Tries = Partial<Record<keyof typeof LIMITS, string>>

class LimitRepository {
  private get sql() { return neon(process.env.DATABASE_URL!) }

  /** The table never holds an address or an email. Sorted, so two requests cannot wait for each other. */
  private keys(tries: Tries) {
    return Object.entries(tries).map(([name, who]) => ({ name, key: createHmac('sha256', requireSecret()).update(`${name}:${who}`).digest('base64url') })).sort((a, b) => a.key < b.key ? -1 : 1)
  }

  /** Counts before the work, so many requests at the same time cannot pass. */
  async take(tries: Tries): Promise<void> {
    const keys = this.keys(tries)
    const rows = await this.sql`insert into tries (key, n, until) select k, 1, now() + interval '15 minutes' from unnest(${keys.map((k) => k.key)}::text[]) k
      on conflict (key) do update set
        n = case when tries.until < now() then 1 else tries.n + 1 end,
        until = case when tries.until < now() then excluded.until else tries.until end
      returning key, n`
    for (const { name, key } of keys) {
      if (rows.find((r) => r.key === key)!.n > LIMITS[name as keyof typeof LIMITS]) throw new TriesError(name)
    }
  }

  async giveBack(tries: Tries): Promise<void> {
    await this.sql`update tries set n = n - 1 where key = any(${this.keys(tries).map((k) => k.key)}::text[]) and n > 0`
    await this.sql`delete from tries where until < now()`
  }
}

export const limitRepository = new LimitRepository()
