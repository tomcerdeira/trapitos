import { neon } from '@neondatabase/serverless'
import { EVENTS } from '../src/events.js'

const MAX_BODY = 1000
const done = () => new Response(null, { status: 204 })

function known(body: string): string[] {
  try {
    const list: unknown = JSON.parse(body)
    return Array.isArray(list) ? EVENTS.filter((e) => list.includes(e)) : []
  } catch { return [] }
}

/** Only adds. There is no way to read the numbers from the web: see scripts/stats.mjs. */
export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== request.headers.get('host')) return done()
  if (Number(request.headers.get('content-length') ?? Infinity) > MAX_BODY) return done()
  const events = known(await request.text())
  if (!events.length) return done()
  try {
    const sql = neon(process.env.DATABASE_URL!)
    await sql`insert into stats (day, event, n)
      select (now() at time zone 'America/Argentina/Buenos_Aires')::date, e, 1 from unnest(${events}::text[]) e
      on conflict (day, event) do update set n = stats.n + 1`
  } catch (e) { console.error('stats not saved', e) }
  return done()
}
