import jwt from 'jsonwebtoken'
import { type Session, type User, userRepository } from './users.js'

const COOKIE = 'Authorization'
const DAY_SECONDS = 60 * 60 * 24
const SESSION_SECONDS = 30 * DAY_SECONDS
const REMEMBERED_SECONDS = 180 * DAY_SECONDS
const ALGORITHM = 'HS256'

export function requireSecret(): string {
  const value = process.env.JWT_SECRET?.trim()
  if (!value) throw new Error('No JWT_SECRET')
  return value
}

const cookie = (value: string, maxAge: number): string => `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`
const answer = (body: object, status: number, setCookie: string): Response => Response.json(body, { status, headers: { 'set-cookie': setCookie, 'cache-control': 'no-store' } })

export const forPlayer = ({ id, email, username, look, paid }: User): Omit<User, 'version'> => ({ id, email, username, look, paid })

/** Never put the token in the body, where a script can read it. */
export function startSession(user: User, { status = 200, remember = false } = {}): Response {
  const seconds = remember ? REMEMBERED_SECONDS : SESSION_SECONDS
  const token = jwt.sign({ id: user.id, version: user.version }, requireSecret(), { algorithm: ALGORITHM, expiresIn: seconds })
  return answer({ user: forPlayer(user) }, status, cookie(token, seconds))
}

export const endSession = (): Response => answer({ ok: true }, 200, cookie('', 0))
export const sessionEnded = (): Response => answer({ error: 'session' }, 401, cookie('', 0))

export async function playerOf(request: Request): Promise<User | undefined> {
  const session = readSession(request)
  return session ? userRepository.findBySession(session) : undefined
}

function readSession(request: Request): Session | null {
  const token = request.headers.get('cookie')?.split('; ').find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const key = requireSecret()
  if (!token) return null
  try {
    const session = jwt.verify(token, key, { algorithms: [ALGORITHM] })
    return typeof session === 'object' && typeof session.id === 'string' && typeof session.version === 'string' ? { id: session.id, version: session.version } : null
  } catch { return null }
}
