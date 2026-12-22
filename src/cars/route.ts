import type { Rng } from '../rules'
import type { Lane, Roads, Turn } from './lanes'

/** Camino más corto por carriles, en metros. null si queda demasiado lejos. */
export function routeTo(roads: Roads, from: Lane, s: number, to: Lane, goal: number, max: number): { turns: Turn[]; len: number } | null {
  if (from === to && s < goal) return { turns: [], len: goal - s }
  const open: { lane: Lane; len: number; turns: Turn[] }[] = [{ lane: from, len: from.len - s, turns: [] }]
  const seen = new Set<Lane>()
  while (open.length) {
    open.sort((a, b) => a.len - b.len)
    const cur = open.shift()!
    if (cur.len > max) return null
    if (cur.turns.length && cur.lane === to) return { turns: cur.turns, len: cur.len - to.len + goal }
    if (seen.has(cur.lane)) continue
    seen.add(cur.lane)
    for (const l of roads.options(cur.lane)) {
      const turn = roads.turn(cur.lane, l)
      open.push({ lane: l, len: cur.len + turn.len + l.len, turns: [...cur.turns, turn] })
    }
  }
  return null
}

/** Un punto `dist` metros antes de llegar a `to`, con las curvas que faltan. */
export function upstream(roads: Roads, rng: Rng, to: Lane, goal: number, dist: number): { lane: Lane; s: number; turns: Turn[] } | null {
  let [lane, left] = [to, dist - goal]
  const turns: Turn[] = []
  for (let hop = 0; hop < 4; hop++) {
    if (left <= -4) return { lane, s: Math.min(-left, lane.len - 1), turns }
    const entries = roads.entries(lane)
    if (!entries.length) return goal > 6 ? { lane, s: 4, turns } : null
    const from = entries[Math.floor(rng() * entries.length)]
    const turn = roads.turn(from, lane)
    turns.unshift(turn)
    left -= turn.len + from.len
    lane = from
  }
  return null
}
