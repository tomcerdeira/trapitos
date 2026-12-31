import type { Crash, Position, StreetMessage } from './socket'

const BEFORE_MS = 1700
const AFTER_MS = 1300
/** Slow motion from this long before the crash to this long after it. */
const SLOW_MS = [350, 650] as const
const SLOW = 0.3
/** Two crashes this close are one: both players flew. */
const TOGETHER_MS = 400
const GRAB_MS = 1500

type Recorded = StreetMessage | { type: 'state'; players: Position[] }
interface Entry { at: number; message: Recorded }
export interface Clip { crash: Crash; at: number; until: number; entries: Entry[] }

/** The people of a protest stand between the camera and the crash. */
export const isCrowded = ({ entries }: Clip) => entries.some(({ message }) => message.type === 'street' && message.visitor?.kind === 'marcha')

/** How fast the clip goes at this moment. */
export const paceOf = (clip: Clip, clock: number) => clock > clip.at - SLOW_MS[0] && clock < clip.at + SLOW_MS[1] ? SLOW : 1

/** Keeps the messages of the match, to play the best crash again at the end. */
export function createTape() {
  // ponytail: the whole match stays in memory, about 3000 small messages. Keep only the clips if a match gets longer.
  let log: Entry[] = []

  /** The street and the players just before `from`, and what came after. */
  function cut(crash: Crash, at: number): Clip {
    const from = at - BEFORE_MS, until = at + AFTER_MS
    const before = log.filter(e => e.at < from).reverse()
    const start = (type: 'street' | 'state') => before.filter(e => e.message.type === type).slice(0, 1)
    return { crash, at, until, entries: [...start('street'), ...start('state'), ...log.filter(e => e.at >= from && e.at <= until)] }
  }

  return {
    add(message: Recorded, at: number) { log.push({ at, message }) },
    clear() { log = [] },
    /** Null when no car hit anybody. */
    best(me: number): Clip | null {
      const crashes = log.flatMap(({ at, message }) => message.type === 'crash' ? [{ at, crash: message }] : [])
      const worth = ({ at, crash }: typeof crashes[number]) => (crash.by !== null ? 3 : 0)
        + (crashes.some(o => o.crash !== crash && Math.abs(o.at - at) < TOGETHER_MS) ? 3 : 0)
        + (log.some(e => e.message.type === 'grab' && e.message.seat === crash.seat && at > e.at && at - e.at < GRAB_MS) ? 2 : 0)
        + ([crash.seat, crash.by, crash.sender].includes(me) ? 1 : 0)
        - (isCrowded(cut(crash, at)) ? 6 : 0)
      const [top] = crashes.reverse().sort((a, b) => worth(b) - worth(a))
      return top ? cut(top.crash, top.at) : null
    },
  }
}

/** Where a player was when the clip crashed. */
export function spotOf({ entries, at, crash }: Clip): Position | undefined {
  return entries.flatMap(e => e.message.type === 'state' && e.at <= at ? e.message.players.filter(p => p.seat === crash.seat) : []).pop()
}

/** The lanes with cars when the clip crashed. */
export function redOf({ entries, at }: Clip): number[] {
  return entries.flatMap(({ at: time, message }) => message.type === 'street' && time <= at ? [message.waves.flatMap(w => w.lanes)] : []).pop() ?? []
}
