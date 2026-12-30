const FIRST = 300
/** Each level costs this much more than the one before. */
const GROWTH = 100

export interface Level { level: number; into: number; need: number }

export function levelOf(xp: number): Level {
  let level = 1, into = xp, need = FIRST
  while (into >= need) {
    into -= need
    level++
    need += GROWTH
  }
  return { level, into, need }
}
