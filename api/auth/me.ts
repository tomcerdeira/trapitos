import { neon } from '@neondatabase/serverless'
import { refuse } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'

export async function GET(request: Request): Promise<Response> {
  try {
    const id = sessionUserId(request)
    if (!id) return endSession({ error: 'session' }, 401)
    const sql = neon(process.env.DATABASE_URL!)
    const [user] = await sql`select id, email, username, outfit from users where id = ${id}`
    return user ? Response.json({ user }, { headers: { 'cache-control': 'no-store' } }) : endSession({ error: 'session' }, 401)
  } catch (e) {
    console.error('session not read', e instanceof Error ? e.message : 'unknown error')
    return refuse(500, 'server')
  }
}
