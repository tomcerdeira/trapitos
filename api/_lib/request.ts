const MAX_BODY = 4000
const MAX_EMAIL = 254

/** A browser always sends the origin with a POST, so another site cannot use the session of a player. */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin')
  return !!origin && URL.canParse(origin) && new URL(origin).host === request.headers.get('host')
}

export function cleanEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const email = value.trim().toLowerCase()
  return email.length <= MAX_EMAIL && /^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(email) ? email : null
}

/** The page turns the code into a sentence in the player's language. */
export const refuse = (status: number, error: string): Response => Response.json({ error }, { status, headers: { 'cache-control': 'no-store' } })

export async function readForm(request: Request): Promise<Record<string, unknown> | Response> {
  if (!sameOrigin(request)) return refuse(403, 'origin')
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BODY) return refuse(413, 'invalid')
  try {
    const body: unknown = await request.json()
    return body && typeof body === 'object' ? body as Record<string, unknown> : refuse(400, 'invalid')
  } catch { return refuse(400, 'invalid') }
}
