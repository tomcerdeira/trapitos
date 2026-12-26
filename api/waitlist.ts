import { neon } from '@neondatabase/serverless'

const MAX_BODY = 1000
const MAX_EMAIL = 254
const answer = (status: number) => new Response(null, { status })

function read(body: string): { email: string; lang: string } | null {
  try {
    const { email, lang } = JSON.parse(body) ?? {}
    if (typeof email !== 'string') return null
    const clean = email.trim().toLowerCase()
    if (clean.length > MAX_EMAIL || !/^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(clean)) return null
    return { email: clean, lang: lang === 'es' ? 'es' : 'en' }
  } catch { return null }
}

/** The answer is the same for an email already on the list, so nobody can ask who is on it. To read the list: scripts/waitlist.mjs. */
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get('host')) return answer(403)
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BODY) return answer(413)
  const entry = read(await request.text())
  if (!entry) return answer(400)
  try {
    const sql = neon(process.env.DATABASE_URL!)
    await sql`insert into waitlist (email, lang) values (${entry.email}, ${entry.lang}) on conflict (email) do nothing`
    return answer(204)
  } catch (e) {
    console.error('waitlist email not saved', e instanceof Error ? e.message : 'unknown error')
    return answer(500)
  }
}
