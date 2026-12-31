import type { BarrioId } from '../rules'

export const ROOM_URL: string = import.meta.env.VITE_ROOM_URL || (import.meta.env.DEV ? 'ws://127.0.0.1:3000/rooms' : '')
const HEARTBEAT_MS = 4000
const JOIN_TIMEOUT_MS = 8000
const RECONNECT_TIMEOUT_MS = 30_000
const SNAPSHOT_TYPE = 1
const SNAPSHOT_PLAYER_BYTES = 10

export interface Position { seat: number; x: number; z: number; heading: number; connected: boolean }
interface Joined { type: 'joined'; room_id: string; place: BarrioId; danger: PassKind; seat: number; token: string; capacity: number; half_length: number; half_width: number; fill_in_ms: number }
/** The look of a bot is empty. The last number is the experience before this match. */
export type Looks = [seat: number, look: string, name: string, xp: number][]
export type Team = 0 | 1
export type DropKind = 'trapo' | 'mate' | 'conos'
export type PassKind = 'pelota' | 'caballos' | 'taxi' | 'bicis' | 'hinchada' | 'limusina' | 'deportivo' | 'colectivo'
export interface Pass { kind: PassKind; direction: 1 | -1; z: number; sway: number; speed: number; half_length: number; half_width: number; starts_in_ms: number }
/** What a player did more than usual in the match. */
export type PrizeKind = 'hits' | 'throws' | 'falls' | 'struck' | 'run_over' | 'captures' | 'objects' | 'sent' | 'grabs'
export interface Prize { kind: PrizeKind; count: number }
export interface MatchState {
  type: 'match'
  phase: 'countdown' | 'play' | 'over'
  ends_in_ms: number
  winner: Team | null
  score: [number, number]
  corner_half_length: number
  corners: { x: number; owner: Team | null; taker: Team | null; progress: number; closed_by: Team | null }[]
  /** The middle corner gives two points. */
  is_double: boolean
  drop: { id: number; kind: DropKind; x: number; z: number } | null
  pass: Pass | null
  players: { seat: number; team: Team; down: boolean; wet_rag: boolean; mate: boolean; xp: number; prize: Prize | null }[]
}
/** `by` is null when the thing that crosses the street does it. */
export interface Struck { type: 'struck'; seat: number; by: number | null; fell: boolean }
export interface Took { type: 'took'; seat: number; kind: DropKind }
/** The two mini games. The room server uses the same names. */
export type GameId = 'copa-la-cuadra' | 'el-ultimo-en-la-calle'
/** What a player who is out can send. `amague` is only the horn. */
export type Order = 'auto' | 'moto' | 'colectivo' | 'amague'
/** A dog walker or a protest. They push the players out of their lanes. */
export type VisitorKind = 'paseador' | 'marcha'
/** Cars in one or two lanes. They come one behind the other, and the first is `START` away when the wave starts. */
export interface Wave { id: number; kind: Order | 'sodero'; lanes: number[]; count: number; direction: 1 | -1; speed: number; age_ms: number }
export interface StreetState {
  type: 'street'
  phase: 'countdown' | 'play' | 'over'
  ends_in_ms: number
  waves: Wave[]
  visitor: { kind: VisitorKind; lanes: number[]; direction: 1 | -1; age_ms: number } | null
  /** The lane where the soda truck went. */
  wet: number | null
  /** `rank` is null while the player has lives. After the match everybody has one, and 1 wins. */
  players: { seat: number; lives: number; down: boolean; safe: boolean; rank: number | null; lane: number | null; holds: number | null; xp: number; prize: Prize | null }[]
}
/** A car took a life. `by` pushed the player in front of it, and `sender` picked its lane from the sidewalk. */
export interface Crash { type: 'crash'; seat: number; by: number | null; sender: number | null; direction: 1 | -1 }
export interface Grab { type: 'grab'; seat: number; by: number }
/** A fake car: `fooled` players left its lane. */
export interface Fooled { type: 'fooled'; by: number | null; fooled: number }
export type StreetMessage = StreetState | Struck | Crash | Grab | Fooled | { type: 'swing'; seat: number }
type Message = MatchState | StreetMessage | Took | Joined | { type: 'looks'; looks: Looks } | { type: 'state'; players: Position[] } | { type: 'whistle'; seat: number } | { type: 'shout'; seat: number; id: number } | { type: 'result'; id: string } | { type: 'pong' }
export type Action = { type: 'move'; x: number; z: number } | { type: 'play'; game: GameId; team_size: number } | { type: 'lane'; lane: number; kind: Order } | { type: 'shout'; id: number } | { type: 'whistle' | 'ping' | 'leave' | 'hit' | 'grab' }

function decodeSnapshot(data: ArrayBuffer, identity: Joined | null): Message | null {
  const count = (data.byteLength - 1) / SNAPSHOT_PLAYER_BYTES
  if (!identity || !Number.isInteger(count) || count < 1 || count > identity.capacity) return null
  const view = new DataView(data)
  if (view.getUint8(0) !== SNAPSHOT_TYPE) return null
  const players: Position[] = []
  const seats = new Set<number>()
  for (let offset = 1; offset < data.byteLength; offset += SNAPSHOT_PLAYER_BYTES) {
    const seat = view.getUint8(offset)
    const connected = view.getUint8(offset + 1)
    if (seat >= identity.capacity || seats.has(seat) || connected > 1) return null
    seats.add(seat)
    players.push({
      seat,
      connected: connected === 1,
      x: view.getInt32(offset + 2, true) / 1000,
      z: view.getInt16(offset + 6, true) / 1000,
      heading: view.getInt16(offset + 8, true) / 1000,
    })
  }
  return seats.has(identity.seat) ? { type: 'state', players } : null
}

async function askTicket(): Promise<string | null> {
  const answer = await fetch('/api/auth/room')
  if ([401, 402, 409].includes(answer.status)) return null
  if (!answer.ok) throw new Error(`HTTP ${answer.status}`)
  return (await answer.json() as { ticket: string }).ticket
}

export function connectRoom(receive: (message: Message) => void, status: (label: string) => void, logIn: () => void, game: GameId, teamSize: number) {
  let socket: WebSocket | null = null
  let identity: Joined | null = null
  let deadline = performance.now() + JOIN_TIMEOUT_MS
  let left = false
  let timer = 0

  const send = (message: Action) => {
    if (socket?.readyState === WebSocket.OPEN && identity) socket.send(JSON.stringify(message))
  }

  function dropped(code: number) {
    clearInterval(timer)
    if (left) return
    if (code === 4404 || code === 4400) return status('Esta partida ya cerró')
    if (code === 4429) return status('Hay muchas partidas ahora')
    if (code === 4410) return status('Entraste desde otro lugar')
    if (performance.now() >= deadline) return status('No se pudo conectar')
    status('Volviendo a conectar')
    timer = window.setTimeout(connect, 1500)
  }

  async function connect() {
    if (left) return
    let ticket: string | null = null
    if (!identity) {
      try { ticket = await askTicket() } catch (e) {
        console.error('No ticket for the room', e)
        return dropped(1006)
      }
      if (left) return
      if (!ticket) return logIn()
    }
    const ws = new WebSocket(ROOM_URL)
    ws.binaryType = 'arraybuffer'
    socket = ws
    let last = performance.now()
    ws.onopen = () => {
      const hello = identity ? { type: 'resume', room_id: identity.room_id, token: identity.token }
        : { type: 'play', ticket, game, team_size: teamSize }
      ws.send(JSON.stringify(hello))
    }
    ws.onmessage = e => {
      last = performance.now()
      const message: Message | null = typeof e.data === 'string' ? JSON.parse(e.data) : decodeSnapshot(e.data, identity)
      if (!message) return ws.close(4400)
      if (message.type === 'joined') identity = message
      deadline = last + RECONNECT_TIMEOUT_MS
      receive(message)
    }
    ws.onclose = e => dropped(e.code)
    timer = window.setInterval(() => {
      if (performance.now() - last < HEARTBEAT_MS * 2) return send({ type: 'ping' })
      ws.onopen = ws.onmessage = ws.onclose = null
      ws.close()
      dropped(1006)
    }, HEARTBEAT_MS)
  }
  const leave = () => {
    if (left) return
    left = true
    clearInterval(timer)
    send({ type: 'leave' })
    socket?.close()
  }
  void connect()
  addEventListener('pagehide', leave)
  addEventListener('pageshow', e => { if (e.persisted) location.reload() })
  document.addEventListener('visibilitychange', () => { if (document.hidden) send({ type: 'move', x: 0, z: 0 }) })
  return { send, leave }
}
