import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) throw new Error('No DATABASE_URL. Use: bun run waitlist')
const sql = neon(url)
await sql`create table if not exists waitlist (email text primary key, lang text not null, created_at timestamptz not null default now())`
await sql`alter table waitlist add column if not exists wants text[] not null default '{}', add column if not exists idea text, add column if not exists device text, add column if not exists country text`
const rows = await sql`select email, lang, created_at, array_to_string(wants, ', ') as wants, idea, device, country from waitlist order by created_at`
console.table(rows)
