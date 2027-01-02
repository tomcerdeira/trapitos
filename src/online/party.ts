import type { Gesture, Player } from '../people/types'
import { type Dust, throwPapers } from './dust'

/** The first one of each list is good for a player who still runs. */
const CHEERS: readonly Gesture[] = ['festejo', 'hinchada', 'revoleo', 'rodillas', 'baile']
const COMPLAINTS: readonly Gesture[] = ['cabeza', 'rendido', 'bronca', 'hombros']
const PAPER_SECONDS = 0.04

interface Guest { seat: number; actor: Player | undefined; isWinner: boolean; color: string }

/** The end of a match: the winners cheer under the papers and the others complain. Nobody does the same thing twice in a row. */
export function createParty(dust: Dust) {
  const turns = new Map<number, number>()
  let sincePaper = 0
  return {
    clear() { turns.clear() },
    update(dt: number, guests: readonly Guest[]) {
      const isTime = (sincePaper += dt) >= PAPER_SECONDS
      if (isTime) sincePaper = 0
      for (const { seat, actor, isWinner, color } of guests) {
        if (!actor?.root.visible) continue
        if (isTime && isWinner) throwPapers(dust, actor.pos, color)
        if (actor.currentGesture) continue
        const list = isWinner ? CHEERS : COMPLAINTS, turn = turns.get(seat) ?? 0
        turns.set(seat, turn + 1)
        actor.gesture(list[turn && actor.speed < 0.1 ? (turn + seat) % list.length : 0])
      }
    },
  }
}
