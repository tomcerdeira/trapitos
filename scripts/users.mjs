import { neon } from '@neondatabase/serverless'

const url = process.env.DATABASE_URL
if (!url) throw new Error('No DATABASE_URL. Use: bun run users')
const sql = neon(url)
await sql`create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null constraint users_email_key unique,
  username text not null,
  password_hash text not null,
  password_salt text not null,
  created_at timestamptz not null default now()
)`
await sql`create unique index if not exists users_username_key on users (lower(username))`
await sql`alter table users add column if not exists look jsonb`
await sql`create table if not exists subscriptions (
  user_id uuid primary key references users,
  plan_id text not null unique,
  paid_until timestamptz,
  created_at timestamptz not null default now()
)`
await sql`create table if not exists resets (
  user_id uuid primary key references users,
  token_hash text not null unique,
  expires_at timestamptz not null
)`
await sql`create table if not exists tries (
  key text primary key,
  n int not null,
  until timestamptz not null
)`
const rows = await sql`select email, username, look is not null as trapito, paid_until, users.created_at from users left join subscriptions on user_id = users.id order by users.created_at`
console.log(`Total accounts: ${rows.length}`)
console.table(rows)
