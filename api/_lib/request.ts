import { TriesError } from './limits.js'
import { TakenError } from './users.js'

const MAX_BODY = 4000
const MAX_EMAIL = 254

/** Without this check, another site can use the session of a player. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  return !!origin && URL.canParse(origin) && new URL(origin).host === request.headers.get('host')
}

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return email.length <= MAX_EMAIL && /^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(email) ? email : null
}

/** Vercel writes this header, so a player cannot change it. */
export const ipOf = (request: Request): string => request.headers.get('x-real-ip') ?? 'local'

export const reply = (body: object, status = 200): Response => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
export const refuse = (status: number, error: string): Response => reply({ error }, status)

export async function answerOrFail(problem: string, answer: () => Promise<Response>): Promise<Response> {
  try { return await answer() } catch (e) {
    if (e instanceof TakenError) return refuse(409, `${e.field}-taken`)
    if (e instanceof TriesError) {
      console.warn(e.message)
      return refuse(429, 'tries')
    }
    console.error(problem, e instanceof Error ? e.message : 'unknown error')
    return refuse(500, 'server')
  }
}

export async function readForm(request: Request): Promise<Record<string, unknown> | Response> {
  if (!sameOrigin(request)) return refuse(403, 'origin')
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BODY) return refuse(413, 'invalid')
  try {
    const body: unknown = await request.json()
    return body && typeof body === 'object' ? body as Record<string, unknown> : refuse(400, 'invalid')
  } catch { return refuse(400, 'invalid') }
}
