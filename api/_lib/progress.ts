import { neon } from '@neondatabase/serverless'
import type { Progress } from '../../src/online/progress.js'
import type { User } from './users.js'

const ROOM_TIMEOUT_MS = 5000
const OUTCOMES = ['won', 'lost', 'tied']

interface Result { account: string; game: string; outcome: string; xp: number; stats: Record<string, number> }

class ProgressRepository {
  private get sql() { return neon(process.env.DATABASE_URL!) }

  async find(userId: string): Promise<Progress> {
    const [progress] = await this.sql`with mine as (select outcome, xp, created_at from results where user_id = ${userId})
      select coalesce(sum(xp), 0)::int as xp, count(*)::int as matches, count(*) filter (where outcome = 'won')::int as wins,
        count(*) filter (where created_at > coalesce((select max(created_at) from mine where outcome <> 'won'), '-infinity'))::int as streak
      from mine`
    return progress as Progress
  }

  /** The ID comes from the room server, so a result counts one time. */
  async save(id: string, userId: string, { game, outcome, xp, stats }: Result): Promise<void> {
    await this.sql`insert into results (id, user_id, game, outcome, xp, stats) values (${id}, ${userId}, ${game}, ${outcome}, ${xp}, ${JSON.stringify(stats)}::jsonb) on conflict (id) do nothing`
  }
}

export const progressRepository = new ProgressRepository()

/** The player gives only the ID. What happened in the match comes from the room server. */
async function askRoom(id: string): Promise<Result | null> {
  const room = process.env.VITE_ROOM_URL
  if (!room) throw new Error('No VITE_ROOM_URL')
  const answer = await fetch(new URL(`/results/${id}`, room.replace(/^ws/, 'http')), { signal: AbortSignal.timeout(ROOM_TIMEOUT_MS) })
  if (answer.status === 404) return null
  if (!answer.ok) throw new Error(`Room server: HTTP ${answer.status}`)
  const result = await answer.json() as Result
  if (!OUTCOMES.includes(result.outcome) || !Number.isInteger(result.xp) || result.xp < 0) throw new Error('Room server: wrong result')
  return result
}

class ProgressService {
  private readonly progress = progressRepository

  /** Null if there is no such result for this player. */
  async add({ id: userId }: Pick<User, 'id'>, resultId: string): Promise<Progress | null> {
    const result = await askRoom(resultId)
    if (result?.account !== userId.replaceAll('-', '')) return null
    await this.progress.save(resultId, userId, result)
    return this.progress.find(userId)
  }
}

export const progressService = new ProgressService()
