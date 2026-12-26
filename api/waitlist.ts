import { neon } from '@neondatabase/serverless'

const MAX_BODY = 4000
const MAX_EMAIL = 254
const MAX_IDEA = 300
/** Must match the options in src/online/online.html. */
const WANTS = ['escondite', 'peleas', 'bandas', 'barrios', 'policias', 'voz']
const answer = (status: number) => new Response(null, { status })

interface Entry { email: string; lang: string; answers: { wants: string[]; idea: string | null } | null }

function read(body: string): Entry | null {
  try {
    const { email, lang, wants, idea } = JSON.parse(body) ?? {}
    if (typeof email !== 'string') return null
    const clean = email.trim().toLowerCase()
    if (clean.length > MAX_EMAIL || !/^[^\s@\0]+@[^\s@\0]+\.[^\s@\0]+$/.test(clean)) return null
    const text = typeof idea === 'string' ? idea.replace(/[\0\p{Cs}]/gu, '').trim() : ''
    if (text.length > MAX_IDEA) return null
    const answers = Array.isArray(wants) ? { wants: WANTS.filter((w) => wants.includes(w)), idea: text || null } : null
    return { email: clean, lang: lang === 'es' ? 'es' : 'en', answers }
  } catch { return null }
}

/** An iPad says it is a Mac, so it counts as a computer. */
const device = (agent: string): string => /iPhone|iPad|iPod/.test(agent) ? 'ios' : /Android/.test(agent) ? 'android' : 'computer'

/** Vercel sets this header from the IP address. The address itself is not saved. */
function country(headers: Headers): string | null {
  const code = headers.get('x-vercel-ip-country') ?? ''
  return /^[A-Z]{2}$/.test(code) ? code : null
}

/** Only the total, never an email. The CDN keeps it, so many visitors cost one query. */
export async function GET(): Promise<Response> {
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const [{ n }] = await sql`select count(*)::int as n from waitlist`
    return Response.json({ n }, { headers: { 'cache-control': 'public, max-age=0, s-maxage=20, stale-while-revalidate=60' } })
  } catch (e) {
    console.error('waitlist not counted', e instanceof Error ? e.message : 'unknown error')
    return answer(500)
  }
}

/**
 * Only the first answers count, so nobody can change those of another person.
 * The answer is the same for an email already on the list, so nobody can ask who is on it.
 */
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get('host')) return answer(403)
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BODY) return answer(413)
  const entry = read(await request.text())
  if (!entry) return answer(400)
  try {
    const sql = neon(process.env.DATABASE_URL!)
    const { email, lang, answers } = entry
    if (answers) await sql`update waitlist set wants = ${answers.wants}::text[], idea = ${answers.idea} where email = ${email} and wants = '{}' and idea is null`
    else await sql`insert into waitlist (email, lang, device, country) values (${email}, ${lang}, ${device(request.headers.get('user-agent') ?? '')}, ${country(request.headers)}) on conflict (email) do nothing`
    return answer(204)
  } catch (e) {
    console.error('waitlist not saved', e instanceof Error ? e.message : 'unknown error')
    return answer(500)
  }
}
