import { neon } from '@neondatabase/serverless'
import { hashPassword, PASSWORD_MAX, PASSWORD_MIN } from '../_lib/password.js'
import { cleanEmail, readForm, refuse } from '../_lib/request.js'
import { secret, startSession, type User } from '../_lib/session.js'

const UNIQUE_VIOLATION = '23505'
/** Same rule as the pattern in online.html. The name goes over the head of the player, so it is short. */
const USERNAME = /^[A-Za-z0-9_.]{3,16}$/

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const email = cleanEmail(body.email), { password } = body
  const username = typeof body.username === 'string' ? body.username.trim() : ''
  if (!email || !USERNAME.test(username) || typeof password !== 'string' || password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) return refuse(400, 'invalid')
  try {
    secret() // or the account is made and the player still gets an error
    const { hash, salt } = await hashPassword(password)
    const sql = neon(process.env.DATABASE_URL!)
    const [user] = await sql`insert into users (email, username, password_hash, password_salt) values (${email}, ${username}, ${hash}, ${salt}) returning id, email, username, outfit`
    return startSession(user as User, 201)
  } catch (e) {
    const { code, constraint } = e as { code?: string; constraint?: string }
    if (code === UNIQUE_VIOLATION) return refuse(409, constraint === 'users_username_key' ? 'username-taken' : 'email-taken')
    console.error('account not created', e instanceof Error ? e.message : 'unknown error')
    return refuse(500, 'server')
  }
}
