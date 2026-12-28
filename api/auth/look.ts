import { neon } from '@neondatabase/serverless'
import { readPersona } from '../../src/persona.js'
import { readForm, refuse } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const look = readPersona(body.look)
  if (!look) return refuse(400, 'invalid')
  try {
    const id = sessionUserId(request)
    if (!id) return endSession({ error: 'session' }, 401)
    const sql = neon(process.env.DATABASE_URL!)
    const [user] = await sql`update users set look = ${JSON.stringify(look)}::jsonb where id = ${id} returning id`
    return user ? Response.json({ look }, { headers: { 'cache-control': 'no-store' } }) : endSession({ error: 'session' }, 401)
  } catch (e) {
    console.error('look not saved', e instanceof Error ? e.message : 'unknown error')
    return refuse(500, 'server')
  }
}
