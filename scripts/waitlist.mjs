// The Trapitos ONLINE waitlist. Makes the table the first time. Run from the folder linked to Vercel: bun run waitlist
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) throw new Error('No DATABASE_URL. Use: bun run waitlist')
const sql = neon(url)
await sql`create table if not exists waitlist (email text primary key, lang text not null, created_at timestamptz not null default now())`
const rows = await sql`select email, lang, created_at from waitlist order by created_at`
console.table(rows)
