import { neon } from '@neondatabase/serverless'
import { readForm, refuse } from '../_lib/request.js'
import { endSession, sessionUserId } from '../_lib/session.js'

/** Same number as OUTFITS in src/online/room.ts. */
const OUTFITS = 12

export async function POST(request: Request): Promise<Response> {
  const body = await readForm(request)
  if (body instanceof Response) return body
  const { outfit } = body
  if (typeof outfit !== 'number' || !Number.isInteger(outfit) || outfit < 0 || outfit >= OUTFITS) return refuse(400, 'invalid')
  try {
    const id = sessionUserId(request)
    if (!id) return endSession({ error: 'session' }, 401)
    const sql = neon(process.env.DATABASE_URL!)
    const [user] = await sql`update users set outfit = ${outfit} where id = ${id} returning outfit`
    return user ? Response.json({ outfit }, { headers: { 'cache-control': 'no-store' } }) : endSession({ error: 'session' }, 401)
  } catch (e) {
    console.error('outfit not saved', e instanceof Error ? e.message : 'unknown error')
    return refuse(500, 'server')
  }
}
