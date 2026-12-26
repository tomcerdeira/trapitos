// The Trapitos ONLINE waitlist. Makes the table the first time. Run from the folder linked to Vercel: bun run waitlist
import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) throw new Error('No DATABASE_URL. Use: bun run waitlist')
const sql = neon(url)
await sql`create table if not exists waitlist (email text primary key, lang text not null, created_at timestamptz not null default now())`
// What the person wants in the game: the options they chose, and their own words.
await sql`alter table waitlist add column if not exists wants text[] not null default '{}', add column if not exists idea text`
const rows = await sql`select email, lang, created_at, array_to_string(wants, ', ') as wants, idea from waitlist order by created_at`
console.table(rows)
