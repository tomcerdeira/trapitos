import jwt from 'jsonwebtoken'
import type { Persona } from '../../src/persona.js'

const COOKIE = 'Authorization'
const TTL_SECONDS = 60 * 60 * 24 * 7
const ALGORITHM = 'HS256'

export interface User { id: string; email: string; username: string; look: Persona | null }

export function secret(): string {
  const value = process.env.JWT_SECRET?.trim()
  if (!value) throw new Error('No JWT_SECRET')
  return value
}

const cookie = (value: string, maxAge: number): string => `${COOKIE}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`
const answer = (body: object, status: number, setCookie: string): Response => Response.json(body, { status, headers: { 'set-cookie': setCookie, 'cache-control': 'no-store' } })

/** The token goes only in the cookie, where no script can read it. */
export const startSession = ({ id, email, username, look }: User, status = 200): Response =>
  answer({ user: { id, email, username, look } }, status, cookie(jwt.sign({ id }, secret(), { algorithm: ALGORITHM, expiresIn: TTL_SECONDS }), TTL_SECONDS))

export const endSession = (body: object, status = 200): Response => answer(body, status, cookie('', 0))

export function sessionUserId(request: Request): string | null {
  const token = request.headers.get('cookie')?.split('; ').find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const key = secret()
  if (!token) return null
  try {
    const session = jwt.verify(token, key, { algorithms: [ALGORITHM] })
    return typeof session === 'object' && typeof session.id === 'string' ? session.id : null
  } catch { return null }
}
