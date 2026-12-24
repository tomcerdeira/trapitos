// Private numbers. Run from the folder linked to Vercel: bun run stats
import { neon } from '@neondatabase/serverless'
import { EVENTS } from '../src/events.ts'

const LABEL = {
  nuevo: 'New players', celular: '  on a phone or tablet', compu: '  on a computer', vuelve: 'Visits by old players',
  juega: 'Pressed Play', silba: 'Whistled at a car', estaciona: 'Parked a car', cobra: 'Earned money', 'termina-tutorial': 'Finished the tutorial',
  'salta-tutorial': 'Skipped the tutorial', 'repite-tutorial': 'Did the tutorial again', vende: 'Bought something to sell', ropa: 'Bought clothes', desafio: 'Did the daily challenge',
  rulo: 'Said yes to Rulo on day 1', contrata: 'Hired someone on the phone', 'gente-4': 'Has 4 people', traicion: 'Lost a corner to a betrayal', banda: 'Lost a corner to a gang', caja: 'Got money made while away', 'racha-3': 'Played 3 days in a row',
}
const url = process.env.DATABASE_URL
if (!url) throw new Error('No DATABASE_URL. Use: bun run stats')
const sql = neon(url)
await sql`create table if not exists stats (day date, event text, n integer not null, primary key (day, event))`
const rows = await sql`select event, sum(n)::int as total,
    coalesce(sum(n) filter (where day > (now() at time zone 'America/Argentina/Buenos_Aires')::date - 7), 0)::int as week,
    coalesce(sum(n) filter (where day = (now() at time zone 'America/Argentina/Buenos_Aires')::date), 0)::int as today
  from stats group by event`
const by = new Map(rows.map((r) => [r.event, r]))
console.table(Object.fromEntries(EVENTS.map((e) => {
  const { total = 0, week = 0, today = 0 } = by.get(e) ?? {}
  return [LABEL[e] ?? e.replace('dia-', 'Reached day ').replace('barrio-', 'Has barrios: '), { Today: today, '7 days': week, Total: total }]
})))
