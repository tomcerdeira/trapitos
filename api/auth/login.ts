import { neon } from '@neondatabase/serverless'
import { PASSWORD_MAX, validatePassword } from '../_lib/password.js'
import { cleanEmail, readForm, refuse } from '../_lib/request.js'
import { startSession, type User } from '../_lib/session.js'

/** An unknown email takes as long as a wrong password, so the time does not tell which emails have an account. */
const NOBODY = { password_salt: 'trapitos-dummy-salt', password_hash: `${'A'.repeat(43)}=` }

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const email = cleanEmail(body.email), { password } = body
  if (!email || typeof password !== 'string' || !password || password.length > PASSWORD_MAX) return refuse(400, 'invalid')
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const [user] = await sql`select id, email, username, outfit, password_hash, password_salt from users where email = ${email}`
    const { password_salt, password_hash } = user ?? NOBODY
    const valid = await validatePassword(password_salt, password, password_hash)
    return user && valid ? startSession(user as User) : refuse(401, 'credentials')
  } catch (e) {
    console.error('login failed', e instanceof Error ? e.message : 'unknown error')
    return refuse(500, 'server')
  }
}
