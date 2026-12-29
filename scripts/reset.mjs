import { createHash, randomBytes } from 'node:crypto'
import { neon } from '@neondatabase/serverless'

const [url, who] = [process.env.DATABASE_URL, process.argv[2]?.trim().toLowerCase()]
if (!url || !who) throw new Error('Use: bun run reset <email or player name>')
const sql = neon(url)
const [user] = await sql`select id, email, username from users where email = ${who} or lower(username) = ${who}`
if (!user) throw new Error(`No account for ${who}`)
const token = randomBytes(32).toString('base64url')
await sql`insert into resets (user_id, token_hash, expires_at) values (${user.id}, ${createHash('sha256').update(token).digest('hex')}, now() + interval '1 day')
  on conflict (user_id) do update set token_hash = excluded.token_hash, expires_at = excluded.expires_at`
console.log(`Player: ${user.username}\nSend this link ONLY to ${user.email}. It works one time, for 24 hours:\n${process.env.SITE ?? 'https://www.trapitos.xyz'}/online#reset=${token}`)
