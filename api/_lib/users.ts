import { neon } from '@neondatabase/serverless'
import type { Persona } from '../../src/persona.js'
import { oldestValidEnd } from './subscriptions.js'

export interface User { id: string; email: string; username: string; look: Persona | null; paid: boolean; version: string }
export type Session = Pick<User, 'id' | 'version'>
interface Password { password_hash: string; password_salt: string }

const UNIQUE_VIOLATION = '23505'

export class TakenError extends Error {
  constructor(readonly field: 'username' | 'email') { super(`${field} taken`) }
}

class UserRepository {
  private get sql() { return neon(process.env.DATABASE_URL!) }
  private get player() {
    return this.sql`id, email, username, look, exists (select 1 from subscriptions where user_id = users.id and paid_until > ${oldestValidEnd().toISOString()}) as paid, left(md5(password_hash), 16) as version`
  }

  async findBySession({ id, version }: Session): Promise<User | undefined> {
    const [user] = await this.sql`select ${this.player} from users where id = ${id} and left(md5(password_hash), 16) = ${version}`
    return user as User | undefined
  }

  async findWithPassword(email: string): Promise<(User & Password) | undefined> {
    const [user] = await this.sql`select ${this.player}, password_hash, password_salt from users where email = ${email}`
    return user as (User & Password) | undefined
  }

  async create({ email, username, password_hash, password_salt }: Pick<User, 'email' | 'username'> & Password): Promise<User> {
    try {
      const [user] = await this.sql`insert into users (email, username, password_hash, password_salt) values (${email}, ${username}, ${password_hash}, ${password_salt}) returning id, email, username, look, false as paid, left(md5(password_hash), 16) as version`
      return user as User
    } catch (e) {
      const { code, constraint } = e as { code?: string; constraint?: string }
      if (code === UNIQUE_VIOLATION) throw new TakenError(constraint === 'users_username_key' ? 'username' : 'email')
      throw e
    }
  }

  async saveReset(email: string, tokenHash: string): Promise<string | undefined> {
    const [saved] = await this.sql`with player as (select id, username from users where email = ${email}),
      saved as (insert into resets (user_id, token_hash, expires_at) select id, ${tokenHash}, now() + interval '1 day' from player
        on conflict (user_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at returning user_id)
      select username from player join saved on user_id = id`
    return saved?.username as string | undefined
  }

  async replacePassword(tokenHash: string, { password_hash, password_salt }: Password): Promise<User | undefined> {
    const [user] = await this.sql`with used as (delete from resets where token_hash = ${tokenHash} and expires_at > now() returning user_id)
      update users set password_hash = ${password_hash}, password_salt = ${password_salt} from used where id = used.user_id
      returning ${this.player}`
    return user as User | undefined
  }

  async saveLook(id: string, look: Persona): Promise<boolean> {
    const saved = await this.sql`update users set look = ${JSON.stringify(look)}::jsonb where id = ${id} returning id`
    return saved.length > 0
  }
}

export const userRepository = new UserRepository()
